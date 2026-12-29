#!/bin/bash
# Hooks de Copilot CLI para tmux-web-bridge: traduce el JSON de cada evento al que lee un verbo
# de tmux-window-title.sh y lo llama con TWB_AGENT=copilot, que escribe copilot como el agente
# del panel. Con los nombres de evento de Claude Code (PascalCase), Copilot CLI manda casi el
# mismo JSON que Claude Code (session_id, cwd, prompt, tool_name, tool_input, notification_type,
# transcript_path), así que la máquina de estados es la de Claude Code y este adaptador solo
# arregla lo que difiere:
#
#   SessionStart      llega con el primer mensaje de una sesión nueva (source "new", con
#                     initial_prompt) o al reanudarla ("resume"): start, y un solo
#                     additionalContext con lo que context da a Claude Code (rutas como enlaces,
#                     mensajes entre agentes) y, en una sesión nueva, la instrucción de titular la
#                     ventana (prompt), que Copilot no acepta en UserPromptSubmit
#   UserPromptSubmit  state busy (🔨); no el verbo prompt, que se llevaría la instrucción del título:
#                     Copilot lanza este hook a la vez que SessionStart y no lee su salida
#   PreToolUse        tool pre; la pregunta de Copilot (AskUserQuestion) trae message y un formulario
#                     (requestedSchema) en vez de questions; el permiso que da el kit es
#                     {"permissionDecision":"allow"}
#   PostToolUse       tool post; si el resultado de un formulario de varias preguntas trae una sola
#                     respuesta, que Copilot CLI da sin el nombre de la suya, un additionalContext
#                     que se lo dice al modelo
#   Notification      permission_prompt y elicitation_dialog: state attention (con sessionId en
#                     vez de session_id); los demás tipos no cambian nada
#   Stop              state done con el último mensaje de Copilot, que no viene en el JSON: el
#                     content del último assistant.message de su events.jsonl
#   SessionEnd        clear
#
# Uso: copilot-hook.sh <evento>   (el JSON de Copilot por stdin)
#
# Un hook de Copilot nunca lo bloquea: un PreToolUse que falla o sale con otro código que 0
# deniega la herramienta, así que siempre imprime un JSON válido ({} si no hay nada que decir) y
# sale con 0, también sin jq, sin tmux, fuera de tmux o con una entrada rota. El aviso al servidor
# central va en segundo plano y no retiene la salida.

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

CWD="$(jq -r '.cwd // empty' <<< "$PAYLOAD" 2>/dev/null)"
NAME="${CWD##*/}"

# verb <JSON de entrada> <verbo y argumentos...>: un verbo de tmux-window-title.sh con la
# entrada que espera, como agente copilot. Imprime lo que el verbo imprime.
verb() {
    local input="$1"
    shift
    printf '%s' "$input" | TWB_AGENT=copilot "$WINDOW_TITLE" "$@" 2>/dev/null
}

# El texto de lo que imprime un verbo de los hooks de Claude Code.
context_of() { jq -r '.hookSpecificOutput.additionalContext // empty' 2>/dev/null; }

# El JSON de Copilot con session_id (Notification lo trae como sessionId).
NORMAL="$(jq -c '.session_id = (.session_id // .sessionId // "")' <<< "$PAYLOAD" 2>/dev/null)"

# El último mensaje de Copilot: el content del último assistant.message de su events.jsonl que
# lo tiene (el de un turno que solo llamó herramientas viene vacío). Una línea cortada por tail
# no se lee.
last_message() {
    local file="$1"
    [ -f "$file" ] || return 0
    tail -n 400 "$file" | jq -Rrs 'split("\n")
        | map(fromjson? | select(type == "object" and .type == "assistant.message" and ((.data.content // "") != "")) | .data.content)
        | last // "" | .[0:1000]' 2>/dev/null
}

# El AskUserQuestion de Copilot CLI como el de Claude Code: una pregunta por propiedad de
# requestedSchema, en el orden en que las dibuja, con las etiquetas que se ven en pantalla (ninguna
# en un campo de texto o de número) y, en default, las que propone o el texto del campo. message se
# conserva: es lo que dice el aviso. Sin formulario, la pregunta es message.
QUESTIONS='
    def shown: .title // .const | tostring;
    def choices:
        if .type == "boolean" then [{const: true, title: "Yes"}, {const: false, title: "No"}]
        else (if .type == "array" then .items // {} else . end)
            | if .enum then (.enumNames // []) as $names | [.enum | to_entries[] | {const: .value, title: ($names[.key] // .value)}]
              else .oneOf // .anyOf // [] end
        end;
    def question($key):
        choices as $choices
        | (.title // $key) as $name
        | [.default | if type == "array" then .[] else . end | select(. != null and . != "") | . as $value
            | if $choices == [] then tostring else $choices[] | select(.const == $value) | shown end] as $default
        | {header: $name, question: (.description // $name), multiSelect: (.type == "array"),
           options: [$choices[] | {label: shown}]}
          + (if $default == [] then {} else {default: $default} end);
    if .tool_name == "AskUserQuestion" and (.tool_input.questions | not) then
        .tool_input |= {message, questions: ([.requestedSchema.properties // {} | to_entries[] | .key as $key | .value | question($key)]
            as $form | if $form == [] then [{question: (.message // "")}] else $form end)}
    else . end'

# El aviso al modelo cuando de un formulario de varias preguntas le llega una sola respuesta, sin el
# nombre de la suya: con dos o más, Copilot CLI escribe «User responded: <una>=…, <otra>=…», y con
# una sola, solo su texto. Se piden dos nombres distintos porque ese texto puede empezar como uno.
# No imprime nada con cualquier otro resultado.
LONE_ANSWER='
    "User responded: " as $head
    | select(.tool_name == "AskUserQuestion")
    | (.tool_input.requestedSchema.properties | objects | keys) as $names
    | select(($names | length) > 1)
    | (.tool_result.text_result_for_llm | strings | select(startswith($head)) | ltrimstr($head)) as $answer
    | [$names[] as $name | select($answer | startswith($name + "=")) | $name] as $first
    | [$names[] as $name | select($answer | contains(", " + $name + "=")) | $name] as $later
    | select([$first[] as $one | $later[] | select(. != $one)] == [])
    | {additionalContext: ("The form you asked had \($names | length) questions and only one of them was answered. "
        + "Copilot CLI does not say which one: if the answer alone does not make it plain, ask the user.")}'

case "$EVENT" in
    SessionStart)
        source="$(jq -r '.source // empty' <<< "$PAYLOAD")"
        # Copilot dice "new" donde Claude Code dice "startup": una sesión pendiente de título.
        start="$(jq -c '{session_id: (.session_id // ""), cwd: (.cwd // ""),
            source: (if .source == "new" then "startup" else (.source // "startup") end)}' <<< "$PAYLOAD")"
        verb "$start" start "$NAME" >/dev/null
        context="$(verb "$start" context | context_of)"
        if [ "$source" != resume ]; then
            instruction="$(verb "$(jq -c '{session_id: (.session_id // ""), cwd: (.cwd // ""), prompt: (.initial_prompt // "")}' <<< "$PAYLOAD")" \
                prompt "$NAME" | context_of)"
            [ -n "$instruction" ] && context="${context:+$context

}$instruction"
        fi
        [ -n "$context" ] && ANSWER="$(jq -nc --arg m "$context" '{additionalContext: $m}')"
        ;;
    UserPromptSubmit)
        # Solo 🔨: la instrucción del título la da SessionStart, que Copilot lanza a la vez que este
        # (el verbo prompt se la llevaría aquí, donde Copilot no lee la salida).
        verb "$NORMAL" state busy "$NAME" >/dev/null
        ;;
    PreToolUse|PostToolUse)
        mapped="$(jq -c "$QUESTIONS" <<< "$NORMAL" 2>/dev/null)"
        [ -n "$mapped" ] || exit 0
        if [ "$EVENT" = PreToolUse ]; then
            out="$(verb "$mapped" tool pre "$NAME")"
            # Solo el texto «allow»: sin respuesta, jq 1.6 sale con 0 y con -e sería un sí.
            case "$(jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null <<< "$out")" in
                allow | deny)
                    ANSWER="$(jq -c '.hookSpecificOutput | {permissionDecision, permissionDecisionReason: (.permissionDecisionReason // "tmux-web-bridge")}' <<< "$out")"
                    ;;
            esac
        else
            verb "$mapped" tool post "$NAME" >/dev/null
            note="$(jq -c "$LONE_ANSWER" 2>/dev/null <<< "$PAYLOAD")"
            [ -n "$note" ] && ANSWER="$note"
        fi
        ;;
    Notification)
        case "$(jq -r '.notification_type // empty' <<< "$PAYLOAD")" in
            permission_prompt|elicitation_dialog) verb "$NORMAL" state attention "$NAME" >/dev/null ;;
        esac
        ;;
    Stop)
        message="$(last_message "$(jq -r '.transcript_path // empty' <<< "$PAYLOAD" 2>/dev/null)")"
        verb "$(jq -c --arg m "$message" '. + {last_assistant_message: $m}' <<< "$NORMAL")" state done "$NAME" >/dev/null
        ;;
    SessionEnd)
        verb "$NORMAL" clear >/dev/null
        ;;
esac
exit 0
