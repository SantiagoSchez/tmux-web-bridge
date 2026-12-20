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
    SIGNATURE="$(jq -r '[(.conversation_id // ""), (.cwd // ""), (.agent_state // ""),
        ((.tool_confirmation_pending // false) | tostring), (.conversation_title // "")]
        | map(tostring | gsub("[\n\t\u001f]"; " ")) | join("\u001f")' <<< "$INPUT" 2>/dev/null)"
    LAST=""
    [ -f "$STATE_DIR/$TMUX_PANE.agysl" ] && IFS= read -r LAST < "$STATE_DIR/$TMUX_PANE.agysl"
    if [ -n "$SIGNATURE" ] && { [ "$SIGNATURE" != "$LAST" ] || [ ! -e "$STATE_DIR/$TMUX_PANE" ]; }; then
        mkdir -p "$STATE_DIR" && printf '%s\n' "$SIGNATURE" > "$STATE_DIR/$TMUX_PANE.agysl"
        printf '%s' "$INPUT" | TWB_AGENT=agy "$KIT/tmux-window-title.sh" status >/dev/null 2>&1
    fi
    agy_watch_alive "$STATE_DIR" "$TMUX_PANE" || TWB_AGENT=agy "$KIT/tmux-window-title.sh" agy-watch >/dev/null 2>&1 </dev/null
fi

printf '%s' "$INPUT" | TWB_AGENT=agy "$KIT/statusline.sh"
exit 0
