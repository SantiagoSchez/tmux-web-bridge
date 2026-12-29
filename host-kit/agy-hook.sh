#!/bin/bash
# Hooks de agy (Antigravity CLI) para tmux-web-bridge: traduce el JSON de cada evento al que
# lee un verbo de tmux-window-title.sh y lo llama con TWB_AGENT=agy, que escribe agy como el
# agente del panel. La máquina de estados (prioridades, candado, avisos, título, permisos) es la
# de Claude Code, que no cambia; si agy renombra un campo, solo se rompe este adaptador.
#
# Uso: agy-hook.sh <SessionStart|PreInvocation|PreToolUse|PostToolUse|Stop>   (el JSON de agy por stdin)
#
#   SessionStart   llega con el primer mensaje de una conversación nueva, nunca al reanudarla:
#                  start (sesión, carpeta, pendiente de título) y un solo systemMessage con lo
#                  que context y prompt dan a Claude Code (rutas como enlaces, la frase de los
#                  mensajes entre agentes si hay token, la instrucción de titular la ventana)
#   PreInvocation  state busy; quita la pausa pendiente
#   PreToolUse     tool pre (run_command es Bash, con CommandLine como command, así que
#                  allow_rename y allow_agent juzgan la misma cadena; su permiso es
#                  {"decision":"auto_approve"}; ask_question es una pregunta); apunta la
#                  herramienta en <panel>.lasttool para el aviso de un permiso por confirmar
#   PostToolUse    tool post
#   Stop           fullyIdle y sin continuación: state done con el último mensaje del transcript
#                  y el título de reserva de la ventana; cualquier otro Stop es una pausa
#                  (escribe <panel>.pause: la status line pasa a idle también durante ella)
#
# Un hook de agy nunca lo bloquea: siempre imprime un JSON válido ({} si no hay nada que decir)
# y sale con 0, también sin jq, sin tmux, fuera de tmux o con una entrada rota. El aviso al
# servidor central va en segundo plano y no retiene la salida; el vigilante que SessionStart
# arranca (agy-watch de tmux-window-title.sh) tampoco: va sin entrada ni salida.

set -u

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WINDOW_TITLE="$KIT/tmux-window-title.sh"
EVENT="${1:-}"
ANSWER='{}'
trap 'printf "%s\n" "$ANSWER"; exit 0' EXIT

PAYLOAD=""
[ -t 0 ] || PAYLOAD="$(cat)"
[ -n "${TMUX:-}" ] && [ -n "${TMUX_PANE:-}" ] || exit 0
command -v jq >/dev/null 2>&1 || exit 0
# Se mira lo que jq imprime y no su código: jq 1.6 sale con 0 con -e cuando no hay entrada.
[ "$(jq -r 'type' 2>/dev/null <<< "$PAYLOAD")" = object ] || exit 0
# shellcheck source=host-kit/lib.sh
. "$KIT/lib.sh" 2>/dev/null || exit 0
STATE_DIR="$(state_dir "$TMUX")"

CWD="$(jq -r '.cwd // empty' <<< "$PAYLOAD" 2>/dev/null)"
NAME="${CWD##*/}"

# verb <JSON de entrada> <verbo y argumentos...>: un verbo de tmux-window-title.sh con la
# entrada que espera, como agente agy. Imprime lo que el verbo imprime.
verb() {
    local input="$1"
    shift
    printf '%s' "$input" | TWB_AGENT=agy "$WINDOW_TITLE" "$@" 2>/dev/null
}

# El texto de lo que imprime un verbo de los hooks de Claude Code.
context_of() { jq -r '.hookSpecificOutput.additionalContext // empty' 2>/dev/null; }

# El título de la ventana a una palabra entera y 30 caracteres como mucho, sin saltos.
title_cut() {
    local t="$1" head
    t="${t//[[:cntrl:]]/ }"
    while [[ "$t" == *"  "* ]]; do t="${t//  / }"; done
    t="${t# }"
    t="${t% }"
    if [ "${#t}" -gt 30 ]; then
        head="${t:0:30}"
        if [ "${t:30:1}" = " " ] || [[ "$head" != *" "* ]]; then t="$head"; else t="${head% *}"; fi
    fi
    printf '%s' "${t% }"
}

# El último mensaje de agy: el content del último PLANNER_RESPONSE del transcript que lo tiene
# (el de un turno cancelado no lo tiene). Una línea cortada por tail no se lee.
last_message() {
    local file="$1"
    [ -f "$file" ] || return 0
    tail -n 200 "$file" | jq -Rrs 'split("\n")
        | map(fromjson? | select(type == "object" and .type == "PLANNER_RESPONSE" and ((.content // "") != "")) | .content)
        | last // "" | .[0:1000]' 2>/dev/null
}

# El título de reserva (D4): agy no renombró la ventana en el primer turno. Solo si la
# instrucción se pidió en SessionStart (<panel>.agyask guarda el nombre de la ventana entonces)
# y sigue siendo un título generado con ese mismo nombre: el dueño o agy no la han renombrado.
title_fallback() {
    local ask="$STATE_DIR/$TMUX_PANE.agyask" asked="" win title=""
    [ -f "$ask" ] || return 0
    IFS= read -r asked < "$ask"
    rm -f "$ask"
    [ -f "$STATE_DIR/$TMUX_PANE.agytitle" ] && IFS= read -r title < "$STATE_DIR/$TMUX_PANE.agytitle"
    title="$(title_cut "$title")"
    [ -n "$title" ] || return 0
    win="$(tmux display-message -p -t "$TMUX_PANE" '#{window_id}' 2>/dev/null)"
    [ -n "$win" ] || return 0
    [ "$(tmux show-options -w -t "$win" -qv @name_auto 2>/dev/null)" = 1 ] || return 0
    [ "$(tmux display-message -p -t "$win" '#W' 2>/dev/null)" = "$asked" ] || return 0
    tmux_arg "$title"
    tmux rename-window -t "$win" -- "$TMUX_ARG" 2>/dev/null
}

# tool_payload: la herramienta de un PreToolUse o PostToolUse como la de Claude Code, en la
# primera línea, y en la segunda lo que dirá el aviso de un permiso por confirmar.
tool_payload() {
    jq -rc '(.toolCall.name // "") as $n | (.toolCall.args // {}) as $a
        | ({session_id: (.conversationId // ""), cwd: (.cwd // ""),
            tool_name: (if $n == "run_command" then "Bash" elif $n == "ask_question" then "AskUserQuestion" else $n end),
            tool_input: (if $n == "run_command" then {command: ($a.CommandLine // "")}
                         elif $n == "ask_question" then {questions: [$a.questions[]? | {question: (.question // ""),
                             multiSelect: (.is_multi_select == true), options: [.options[]? | {label: .}]}]}
                         else {} end)} | tojson),
           (($n | if . == "" then "tool" else . end)
            + (if ($a.toolSummary // "") != "" then ": " + $a.toolSummary else "" end)
            + (if ($a.CommandLine // "") != "" then " (" + $a.CommandLine + ")" else "" end)
            | gsub("[\\n\\t]+"; " ") | .[0:300])' <<< "$1" 2>/dev/null
}

case "$EVENT" in
    SessionStart)
        start="$(jq -c '{session_id: (.conversationId // ""), cwd: (.cwd // ""), source: "startup", prompt: (.lastUserInput // "")}' <<< "$PAYLOAD")"
        verb "$start" start "$NAME" >/dev/null
        # agy no avisa al salir: el vigilante del panel (D3) borra la marca cuando ya no corre.
        agy_watch_alive "$STATE_DIR" "$TMUX_PANE" || verb "" agy-watch >/dev/null </dev/null
        context="$(verb "$start" context | context_of)"
        instruction="$(verb "$start" prompt "$NAME" | context_of)"
        # La instrucción de titular la ventana se pidió: su nombre de ahora, para saber luego
        # si alguien la renombró (title_fallback).
        if [ -n "$instruction" ]; then
            tmux display-message -p -t "$TMUX_PANE" '#W' > "$STATE_DIR/$TMUX_PANE.agyask" 2>/dev/null
            context="${context:+$context

}$instruction"
        fi
        [ -n "$context" ] && ANSWER="$(jq -nc --arg m "$context" '{injectSteps: [{systemMessage: {systemMessage: $m}}]}')"
        ;;
    PreInvocation)
        rm -f "$STATE_DIR/$TMUX_PANE.pause"
        state=""
        [ -f "$STATE_DIR/$TMUX_PANE" ] && IFS=$'\t' read -r state _ < "$STATE_DIR/$TMUX_PANE"
        [ "$state" = busy ] && exit 0
        verb "$(jq -c '{session_id: (.conversationId // ""), cwd: (.cwd // "")}' <<< "$PAYLOAD")" state busy "$NAME" >/dev/null
        ;;
    PreToolUse|PostToolUse)
        { IFS= read -r mapped; IFS= read -r last; } < <(tool_payload "$PAYLOAD")
        [ -n "$mapped" ] || exit 0
        if [ "$EVENT" = PreToolUse ]; then
            mkdir -p "$STATE_DIR" && printf '%s\n' "$last" > "$STATE_DIR/$TMUX_PANE.lasttool"
            out="$(verb "$mapped" tool pre "$NAME")"
            # Solo el texto «allow»: sin respuesta, jq 1.6 sale con 0 y con -e sería un sí.
            case "$(jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null <<< "$out")" in
                allow) ANSWER='{"decision":"auto_approve"}' ;;
                deny) ANSWER="$(jq -c '{decision: "deny", reason: .hookSpecificOutput.permissionDecisionReason}' <<< "$out")" ;;
            esac
        else
            verb "$mapped" tool post "$NAME" >/dev/null
        fi
        ;;
    Stop)
        { IFS= read -r fully; IFS= read -r continuation; } < <(jq -r '(.fullyIdle // false), (.continuationActive // false)' <<< "$PAYLOAD" 2>/dev/null)
        if [ "$fully" = true ] && [ "$continuation" != true ]; then
            message="$(last_message "$(jq -r '.transcriptPath // empty' <<< "$PAYLOAD" 2>/dev/null)")"
            # La carpeta, la del JSON: en $CWD le faltarían los saltos de línea del final.
            verb "$(jq -c --arg m "$message" '{session_id: (.conversationId // ""), cwd: (.cwd // ""), last_assistant_message: $m}' <<< "$PAYLOAD")" \
                state done "$NAME" >/dev/null
            title_fallback
        else
            mkdir -p "$STATE_DIR" && jq -c '{agy: {fullyIdle: (.fullyIdle // false), continuationActive: (.continuationActive // false)}}' \
                <<< "$PAYLOAD" > "$STATE_DIR/$TMUX_PANE.pause" 2>/dev/null
        fi
        ;;
esac
exit 0
