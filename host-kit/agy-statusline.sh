#!/bin/bash
# Status line de agy (Antigravity CLI) para tmux-web-bridge: avisa al kit de lo que los hooks de
# agy no ven y después pinta la línea con statusline.sh.
#
# agy la repinta decenas de veces por segundo con el mismo JSON. Para no lanzar un proceso de
# tmux cada vez, guarda en <panel>.agysl una firma de lo que le importa al kit (conversación,
# carpeta, agent_state, confirmación pendiente y título): si no cambió, solo pinta, sin llamar a
# tmux; si cambió (o el panel no tiene estado: se recargó), llama al verbo status de
# tmux-window-title.sh, que decide el estado con el candado del panel.
#
# La cuenta y la cuota (JSON: email, plan_tier y quota, los cuatro cubos que agy lleva de Gemini y
# de los modelos de terceros) se publican aparte, con el mismo jq: @agent_account en el panel y, en
# la opción global @agent_quota, una entrada por email, "<email> <hora> <g5> <g5 reset> <gw> <gw reset>
# <t5> <t5 reset> <tw> <tw reset> <plan>" separadas por ';' (usos en % enteros, reinicios y hora en
# segundos de epoch, sumando reset_in_seconds a la hora actual: sin leer fechas, que GNU y BSD
# leen distinto; un cubo que agy no da va como "- 0"; el plan es el plan_tier de agy hasta el
# final de la entrada, con sus espacios, sin ';' ni saltos de línea, y "-" si agy no lo da). Las
# entradas de otros emails se quedan una semana, como las de @agent_rate_limits. Como la firma,
# <panel>.agyq guarda lo último publicado (email, usos y plan, y cuándo): si no cambió y hace
# menos de un minuto, no se llama a tmux.
#
# Si ningún vigilante tiene el panel (o murió), arranca uno (verbo agy-watch): agy no avisa al
# salir, y el vigilante borra la marca del panel en cuanto agy ya no corre. Con uno vivo, esa
# comprobación es leer un fichero y un kill -0, sin procesos nuevos ni tmux.
#
# Nunca falla: sale con 0 también sin jq o fuera de tmux (entonces, sin pintar nada).

set -u

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INPUT="$(cat)"
command -v jq >/dev/null 2>&1 || exit 0

if [ -n "${TMUX:-}" ] && [ -n "${TMUX_PANE:-}" ] && . "$KIT/lib.sh" 2>/dev/null; then
    STATE_DIR="$(state_dir "$TMUX")"
    # Una sola llamada a jq: la firma, el email, la clave de la cuota (email y usos), la hora y
    # las ocho cifras y el plan, separados por \036 (RS), que no es un espacio y no se pierde si un campo va vacío.
    IFS=$'\036' read -r SIGNATURE Q_EMAIL Q_KEY Q_NOW Q_FIELDS Q_PLAN < <(jq -r '
        def use: if type == "object" and (.remaining_fraction | type) == "number"
            then (100 - .remaining_fraction * 100 | round | if . < 0 then 0 elif . > 100 then 100 else . end | tostring) else "-" end;
        def reset($now): if type == "object" and (.reset_in_seconds | type) == "number" then ($now + .reset_in_seconds | floor | tostring) else "0" end;
        (now | floor) as $now
        | (.email | if type == "string" and test("^[^@\\s;]+@[^@\\s;]+$") then . else "" end) as $email
        | (.quota | if type == "object" and $email != "" then . else null end) as $q
        | (.plan_tier | if type == "string" then gsub("[;\n\u001e\u001f]"; "") | sub("^\\s+"; "") | sub("\\s+$"; "") else "" end | if . == "" then "-" else . end) as $plan
        | ["gemini-5h", "gemini-weekly", "3p-5h", "3p-weekly"] as $ids
        | ([(.conversation_id // ""), (.cwd // ""), (.agent_state // ""),
            ((.tool_confirmation_pending // false) | tostring), (.conversation_title // "")]
            | map(tostring | gsub("[\n\t\u001f\u001e]"; " ")) | join("\u001f"))
          + "\u001e" + $email
          + "\u001e" + ($email + " " + ($ids | map($q[.] | use) | join(" ")) + " " + $plan)
          + "\u001e" + ($now | tostring)
          + "\u001e" + (if $q then ($ids | map($q[.] | use + " " + reset($now)) | join(" ")) else "" end)
          + "\u001e" + $plan
    ' <<< "$INPUT" 2>/dev/null)
    LAST=""
    [ -f "$STATE_DIR/$TMUX_PANE.agysl" ] && IFS= read -r LAST < "$STATE_DIR/$TMUX_PANE.agysl"
    if [ -n "$SIGNATURE" ] && { [ "$SIGNATURE" != "$LAST" ] || [ ! -e "$STATE_DIR/$TMUX_PANE" ]; }; then
        mkdir -p "$STATE_DIR" && printf '%s\n' "$SIGNATURE" > "$STATE_DIR/$TMUX_PANE.agysl"
        printf '%s' "$INPUT" | TWB_AGENT=agy "$KIT/tmux-window-title.sh" status >/dev/null 2>&1
    fi
    # La cuenta y la cuota, solo si cambiaron (el email o algún uso) o hace un minuto que no se publican.
    if [ -n "$Q_EMAIL" ]; then
        Q_LAST_KEY="" Q_LAST_AT=0
        [ -f "$STATE_DIR/$TMUX_PANE.agyq" ] && IFS=$'\036' read -r Q_LAST_KEY Q_LAST_AT < "$STATE_DIR/$TMUX_PANE.agyq"
        if [ "$Q_KEY" != "$Q_LAST_KEY" ] || [ $((Q_NOW - ${Q_LAST_AT:-0})) -ge 60 ] 2>/dev/null; then
            Q_KEEP=""
            if [ -n "$Q_FIELDS" ]; then
                IFS=';' read -ra Q_ENTRIES <<< "$(tmux show-options -gqv @agent_quota 2>/dev/null)"
                for e in "${Q_ENTRIES[@]+"${Q_ENTRIES[@]}"}"; do
                    read -r q_email q_at _ <<< "$e"
                    [ -n "$q_email" ] && [ "$q_email" != "$Q_EMAIL" ] || continue
                    # Las demás cuentas se quedan, salvo si llevan una semana sin leerse.
                    [ $((Q_NOW - q_at)) -lt 604800 ] 2>/dev/null && Q_KEEP+="$e;"
                done
                tmux set-option -gq @agent_quota "${Q_KEEP}$Q_EMAIL $Q_NOW $Q_FIELDS $Q_PLAN" \; set-option -pq -t "$TMUX_PANE" @agent_account "$Q_EMAIL" 2>/dev/null
            else
                tmux set-option -pq -t "$TMUX_PANE" @agent_account "$Q_EMAIL" 2>/dev/null
            fi
            printf '%s\036%s\n' "$Q_KEY" "$Q_NOW" > "$STATE_DIR/$TMUX_PANE.agyq"
        fi
    fi
    agy_watch_alive "$STATE_DIR" "$TMUX_PANE" || TWB_AGENT=agy "$KIT/tmux-window-title.sh" agy-watch >/dev/null 2>&1 </dev/null
fi

printf '%s' "$INPUT" | TWB_AGENT=agy "$KIT/statusline.sh"
exit 0
