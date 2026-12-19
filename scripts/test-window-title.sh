#!/usr/bin/env bash
# Prueba de host-kit/tmux-window-title.sh: cuándo le dice al hub que ya estás viendo un
# panel (viewed), cuándo deja ✅ en un panel terminado y cuándo un fin de turno es una
# pausa (trabajo en segundo plano) que no avisa. Ejecuta el script de verdad contra
# un tmux propio (socket y TMUX_TMPDIR de una carpeta temporal) y un hub falso en un puerto
# de loopback que guarda lo que recibe en /api/notify. KEEP=1 conserva la carpeta.
#
# La terminal web del panel es un cliente de tmux en una sesión agrupada _tw-…, como la
# abre server/src/terminal.ts; una terminal de la máquina es un cliente con attach. Los dos
# se conectan con script(1), que les da un pty.
#
# En Linux y en macOS. En macOS el script decide si lo estás viendo preguntando a lsappinfo
# y osascript si Ghostty está a la vista: el test pone delante en el PATH unos falsos que
# responden lo que diga $T/ghostty (front, por defecto, u oculto), para no depender de
# tu escritorio. El script(1) de util-linux y el de BSD se llaman de forma distinta.
#
# Uso: scripts/test-window-title.sh

set -euo pipefail

OS="$(uname -s)"
case "$OS" in
    Linux|Darwin) ;;
    *) echo "scripts/test-window-title.sh: solo funciona en Linux y macOS, no en $OS." >&2; exit 1 ;;
esac
for tool in node script jq curl tmux; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
KIT_SCRIPT="$REPO/host-kit/tmux-window-title.sh"
REAL_DATE="$(command -v date)"

# En /tmp y no en $TMPDIR: la ruta del socket de tmux tiene un límite de ~100 caracteres.
T="$(mktemp -d /tmp/twbwt.XXXXXX)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" TMUX_TMPDIR="$T/tmux" XDG_CONFIG_HOME="$T/config"
unset TMUX TMUX_PANE
# The default socket of the test's own TMUX_TMPDIR (where the sentinel lives): always through
# env -u TMUX -u TMUX_PANE, since a tmux with TMUX set uses that socket and ignores TMUX_TMPDIR.
tmd() { env -u TMUX -u TMUX_PANE tmux "$@"; }
SOCKET=twbwt
tm() { tmux -L "$SOCKET" -f /dev/null "$@"; }
PIDS=()
# Después del aislamiento, y solo con él: un kill-server sin él cerraría el tmux de verdad.
cleanup() {
    if [ "${TMUX_TMPDIR:-}" = "$T/tmux" ]; then
        tm kill-server 2>/dev/null || true
        tmd kill-server 2>/dev/null || true
    fi
    for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
    # Los sleep que mantenían abierta la entrada de cada cliente (hijos de este script).
    pkill -P $$ -x sleep 2>/dev/null || true
    rm -rf /tmp/tmux-window-state-"$(id -u)"-"${SERVER_PID:-none}"
    if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi
}
trap cleanup EXIT
mkdir -p "$HOME" "$TMUX_TMPDIR" "$XDG_CONFIG_HOME/tmux-web-bridge" "$T/bin"
: > "$T/hub.log"

# Un tmux en el socket por defecto (también aislado): el script no debe tocarlo.
tmd -f /dev/null new-session -d -s centinela

# ------------------------------------------------------------ hub falso
# Guarda cada cuerpo en hub.log y su cabecera Authorization en hub.auth. A un task-done
# responde lo que diga task-done.answer ({"done":true} si no existe).
node -e '
const http = require("http"), fs = require("fs");
const [log, portFile, answerFile] = process.argv.slice(1);
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    fs.appendFileSync(log, body.replace(/\n/g, " ") + "\n");
    fs.appendFileSync(log.replace(/\.log$/, ".auth"), (req.headers.authorization || "") + "\n");
    res.setHeader("Content-Type", "application/json");
    if (body.includes("\"task-done\"")) res.end(fs.existsSync(answerFile) ? fs.readFileSync(answerFile) : "{\"done\":true}");
    else res.end("{\"pushed\":false}");
  });
});
server.listen(0, "127.0.0.1", () => fs.writeFileSync(portFile, String(server.address().port)));
' "$T/hub.log" "$T/hub.port" "$T/task-done.answer" >/dev/null 2>&1 &
PIDS+=("$!")
for _ in $(seq 50); do [ -s "$T/hub.port" ] && break; sleep 0.1; done
[ -s "$T/hub.port" ] || { echo "El hub falso no arrancó" >&2; exit 1; }
printf 'HUB_URL=http://127.0.0.1:%s\nHOST_ID=prueba\nNOTIFY_TOKEN=TOKEN-PRUEBA\n' "$(cat "$T/hub.port")" \
    > "$XDG_CONFIG_HOME/tmux-web-bridge/notify.env"

# El reloj del script 150 s por delante: un cliente que acaba de conectarse lleva 150 s
# sin actividad. tmux solo cambia client_activity con pulsaciones de verdad.
cat > "$T/bin/date" <<EOF
#!/bin/sh
if [ "\$#" = 1 ] && [ "\$1" = "+%s" ]; then
    echo \$(( \$("$REAL_DATE" +%s) + 150 ))
else
    exec "$REAL_DATE" "\$@"
fi
EOF
chmod +x "$T/bin/date"

# macOS: Ghostty a la vista o no, según $T/ghostty. lsappinfo front da un ASN cualquiera
# y info dice qué app es; osascript nunca ve un quick terminal desplegado.
if [ "$OS" = Darwin ]; then
    mkdir -p "$T/mac"
    echo front > "$T/ghostty"
    cat > "$T/mac/lsappinfo" <<EOF
#!/bin/sh
case "\$1" in
    front) echo 'ASN:0x0-0x1:' ;;
    info)
        if [ "\$(cat "$T/ghostty")" = front ]; then
            echo '"CFBundleIdentifier"="com.mitchellh.ghostty"'
        else
            echo '"CFBundleIdentifier"="com.apple.finder"'
        fi ;;
esac
EOF
    printf '#!/bin/sh\necho false\n' > "$T/mac/osascript"
    chmod +x "$T/mac/lsappinfo" "$T/mac/osascript"
    export PATH="$T/mac:$PATH"
fi

FAILS=0
ok() { printf '\033[32m✓\033[0m %s\n' "$1"; }
ko() { printf '\033[31m✗\033[0m %s\n' "$1"; FAILS=$((FAILS + 1)); }
expect() {  # descripción salida patrón
    if printf '%s' "$2" | grep -qE "$3"; then ok "$1"; else ko "$1 — salió: $2"; fi
}

# ------------------------------------------------------------ escenario
# Un tmux nuevo por caso: la sesión main con dos ventanas; el panel que avisa es el de la 0.
new_server() {
    tm kill-server 2>/dev/null || true
    rm -rf /tmp/tmux-window-state-"$(id -u)"-"${SERVER_PID:-none}"
    tm new-session -d -s main -x 80 -y 24 -c "$HOME"
    tm new-window -d -t main
    tm select-window -t main:0
    PANE="$(tm display-message -p -t main:0 '#{pane_id}')"
    SERVER_PID="$(tm display-message -p '#{pid}')"
    TMUX_VALUE="$(tm display-message -p '#{socket_path}'),$SERVER_PID,0"
}

# Un cliente de tmux con su propio pty que se queda conectado. Uso: client <argumentos de tmux>
# (cada uno una palabra; las órdenes encadenadas, con un ';' suelto).
client() {
    if [ "$OS" = Darwin ]; then
        sleep 3600 2>/dev/null | script -q /dev/null tmux -L "$SOCKET" -f /dev/null "$@" >/dev/null 2>&1 &
    else
        sleep 3600 2>/dev/null | script -qfc "tmux -L $SOCKET -f /dev/null $(printf '%q ' "$@")" /dev/null >/dev/null 2>&1 &
    fi
    PIDS+=("$!")
}

# Espera a que haya $1 clientes conectados.
wait_clients() {
    for _ in $(seq 50); do
        [ "$(tm list-clients 2>/dev/null | wc -l)" -ge "$1" ] && return 0
        sleep 0.1
    done
    echo "No se conectaron $1 clientes de tmux" >&2
    exit 1
}

# Claude termina el turno en el panel: el hook Stop, con el reloj de $1 (real o adelantado)
# y el JSON del hook de $2. Deja en VIEWED lo que recibió el hub y en ICON el icono del
# panel. WAIT (décimas de segundo, 50 por defecto) es lo que espera al aviso: los casos
# que no esperan ninguno lo acortan.
finish() {
    local path="$PATH" before payload="${2:-$STOP_DONE}"
    [ "${1:-real}" = adelantado ] && path="$T/bin:$PATH"
    before="$(wc -l < "$T/hub.log")"
    printf '%s' "$payload" |
        env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" PATH="$path" "$KIT_SCRIPT" state done prueba
    for _ in $(seq "${WAIT:-50}"); do
        [ "$(wc -l < "$T/hub.log")" -gt "$before" ] && break
        sleep 0.1
    done
    if [ "$(wc -l < "$T/hub.log")" -gt "$before" ]; then
        VIEWED="$(tail -n 1 "$T/hub.log" | jq -r '"\(.host) \(.pane) viewed=\(.viewed)"' 2>/dev/null || echo 'aviso ilegible')"
    else
        VIEWED='sin aviso'
    fi
    ICON="$(tm show-options -p -t "$PANE" -qv @pane_icon)"
}

# El JSON del hook Stop. Claude Code (2.1.x) pasa background_tasks y session_crons:
# lo que sigue en segundo plano y lo que lo volverá a despertar. Los antiguos, ninguno.
STOP_DONE='{"last_assistant_message":"Listo"}'
STOP_EMPTY='{"last_assistant_message":"Listo","background_tasks":[],"session_crons":[]}'
STOP_SUBAGENT='{"last_assistant_message":"Espero al subagente","background_tasks":[{"id":"a1","type":"subagent","status":"running","description":"Revisar","agent_type":"Explore"}],"session_crons":[]}'
STOP_CRON='{"last_assistant_message":"Vuelvo en 20 min","background_tasks":[],"session_crons":[{"id":"c1","schedule":"*/20 * * * *","recurring":true,"prompt":"/loop"}]}'
STOP_SHELL='{"last_assistant_message":"Servidor arrancado","background_tasks":[{"id":"b1","type":"shell","status":"running","description":"pnpm dev","command":"pnpm dev"}],"session_crons":[]}'

# ------------------------------------------------------------ casos
echo "La terminal web del panel tiene delante el panel y acabas de escribir en ella"
new_server
client new-session -t main -s _tw-prueba \; select-window -t :0
wait_clients 1
finish
expect "…el aviso no va como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel se queda con ✅" "$ICON" '^✅$'

echo "Una terminal de la máquina tiene delante el panel y acabas de usarla"
new_server
client attach -t main
wait_clients 1
finish
expect "…el aviso va como visto" "$VIEWED" "^prueba $PANE viewed=true\$"
expect "…y el panel pasa a 🤖" "$ICON" '^🤖$'

echo "Una terminal de la máquina tiene delante otra ventana de la misma sesión"
new_server
client attach -t main \; select-window -t :1
wait_clients 1
finish
expect "…el aviso no va como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel se queda con ✅" "$ICON" '^✅$'

# No lo estás viendo aunque la terminal tenga el panel delante. En Linux, porque lleva
# 150 s sin usarse; en macOS, porque Ghostty no está a la vista.
if [ "$OS" = Darwin ]; then
    echo "Una terminal de la máquina tiene delante el panel, pero Ghostty no está a la vista"
else
    echo "Una terminal de la máquina tiene delante el panel, pero lleva 150 s sin usarse"
fi
new_server
client attach -t main
wait_clients 1
if [ "$OS" = Darwin ]; then
    echo oculto > "$T/ghostty"
    finish
    echo front > "$T/ghostty"
else
    finish adelantado
fi
expect "…el aviso no va como visto" "$VIEWED" "^prueba $PANE viewed=false\$"

# Fin de turno con trabajo en segundo plano que despertará a Claude: es una pausa. El panel
# está abierto solo en la terminal web, así que un final de verdad sí avisaría.
web_terminal() {
    new_server
    client new-session -t main -s _tw-prueba \; select-window -t :0
    wait_clients 1
}

echo "Claude cierra el turno con un subagente en segundo plano"
web_terminal
WAIT=20 finish real "$STOP_SUBAGENT"
expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
expect "…y el panel sigue con 🔨" "$ICON" '^🔨$'

echo "Claude cierra el turno con un /loop programado y nada en segundo plano"
web_terminal
WAIT=20 finish real "$STOP_CRON"
expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
expect "…y el panel sigue con 🔨" "$ICON" '^🔨$'

echo "Claude cierra el turno con solo un comando shell en segundo plano (un servidor)"
web_terminal
finish real "$STOP_SHELL"
expect "…avisa al hub, no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel pasa a ✅" "$ICON" '^✅$'

echo "Claude cierra el turno sin nada en segundo plano ni programado"
web_terminal
finish real "$STOP_EMPTY"
expect "…avisa al hub, no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel pasa a ✅" "$ICON" '^✅$'

# Lo que Claude Code mete en background_tasks y nunca lo despierta: su propio trabajo
# (dream, la consolidación de memoria; auto-mode scan) y un tipo que el kit no conoce.
STOP_INTERNAL='{"last_assistant_message":"Listo","background_tasks":[{"id":"d1","type":"dream","status":"running","description":"dreaming"},{"id":"m1","type":"auto-mode scan","status":"running","description":"scanning for auto-mode setup"},{"id":"b1","type":"shell","status":"running","description":"pnpm dev","command":"pnpm dev"}],"session_crons":[]}'
STOP_UNKNOWN='{"last_assistant_message":"Listo","background_tasks":[{"id":"x1","type":"future-thing","status":"running","description":"algo nuevo"}],"session_crons":[]}'

echo "Claude cierra el turno con solo trabajo interno de Claude Code (dream, auto-mode scan) y un shell"
web_terminal
finish real "$STOP_INTERNAL"
expect "…avisa al hub, no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel pasa a ✅" "$ICON" '^✅$'

echo "Claude cierra el turno con solo una tarea de un tipo que el kit no conoce"
web_terminal
finish real "$STOP_UNKNOWN"
expect "…avisa al hub, no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel pasa a ✅" "$ICON" '^✅$'

# Los demás tipos que sí despiertan a Claude (subagent ya tiene su caso arriba).
for kind in workflow monitor teammate "cloud session" "MCP task"; do
    echo "Claude cierra el turno con una tarea «${kind}» en segundo plano"
    web_terminal
    WAIT=20 finish real "{\"last_assistant_message\":\"Espero\",\"background_tasks\":[{\"id\":\"w1\",\"type\":\"$kind\",\"status\":\"running\",\"description\":\"tarea\"}],\"session_crons\":[]}"
    expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
    expect "…y el panel sigue con 🔨" "$ICON" '^🔨$'
done

echo "Claude espera a un subagente y, cuando acaba, termina de verdad"
web_terminal
avisos_antes="$(wc -l < "$T/hub.log")"
WAIT=20 finish real "$STOP_SUBAGENT"
finish real "$STOP_EMPTY"
expect "…el hub recibe un solo aviso" "$(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^1$'
expect "…no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y el panel pasa a ✅" "$ICON" '^✅$'

# Lo que retuvo cada pausa queda en <pane>.pause, junto al estado del panel: solo lo que
# despierta a Claude, sin el texto de su respuesta.
STOP_MIXED='{"last_assistant_message":"Texto de la respuesta","background_tasks":[{"id":"a1","type":"subagent","status":"running","description":"Revisar","agent_type":"Explore"},{"id":"b1","type":"shell","status":"running","description":"pnpm dev","command":"pnpm dev"}],"session_crons":[{"id":"c1","schedule":"*/20 * * * *","recurring":true,"prompt":"/loop"}]}'
pause_file() { printf '%s' "/tmp/tmux-window-state-$(id -u)-$SERVER_PID/$PANE.pause"; }

echo "Claude cierra el turno con un subagente, un shell y un /loop"
web_terminal
WAIT=20 finish real "$STOP_MIXED"
expect "…el registro de la pausa lista el subagente y el /loop, no el shell" \
    "$(jq -r '[.background_tasks[].id, .session_crons[].id] | join(",")' "$(pause_file)" 2>/dev/null || echo 'sin registro')" '^a1,c1$'
expect "…y no guarda el texto de la respuesta" \
    "$(grep -c 'Texto de la respuesta' "$(pause_file)" 2>/dev/null || true)" '^0$'
finish real "$STOP_EMPTY"
expect "…cuando termina de verdad, el registro desaparece" \
    "$([ -e "$(pause_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

echo "Claude cierra el turno con un subagente y luego se cierra su sesión"
web_terminal
WAIT=20 finish real "$STOP_SUBAGENT"
expect "…la pausa deja registro" "$([ -e "$(pause_file)" ] && echo 'está' || echo 'no está')" '^está$'
env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_SCRIPT" clear </dev/null
expect "…al cerrarse la sesión, el registro desaparece" \
    "$([ -e "$(pause_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

echo "Claude empieza una sesión en un panel (hook SessionStart, context)"
new_server
CONTEXT="$(env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_SCRIPT" context </dev/null)"
expect "…le pasa el contexto del hook SessionStart" \
    "$(printf '%s' "$CONTEXT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null || echo 'no es JSON')" '^SessionStart$'
expect "…que pide las rutas como enlaces Markdown a la ruta absoluta" \
    "$(printf '%s' "$CONTEXT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null)" 'Markdown link.*absolute path'
expect "…solo en sus respuestas en la terminal" \
    "$(printf '%s' "$CONTEXT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null)" 'only for your replies in the terminal'
expect "…y no en lo que publica: commits, pull requests, issues, tarjetas" \
    "$(printf '%s' "$CONTEXT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null)" 'commit messages, pull requests, issues, comments or tracker cards'
expect "…y no toca el estado del panel" \
    "$([ -e "/tmp/tmux-window-state-$(id -u)-$SERVER_PID/$PANE" ] && echo 'lo toca' || echo 'no')" '^no$'
expect "…fuera de un panel no dice nada" \
    "$(env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" context </dev/null | wc -c | tr -d ' ')" '^0$'
AGENT_CMD="$REPO/host-kit/twb-agent.sh"
agent_context() { env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_SCRIPT" context </dev/null | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null; }
expect "…sin token de mensajes, no habla de los mensajes entre agentes" "[$(agent_context | grep -c 'agents' || true)]" '^\[0\]$'
expect "…ni de twb-agent.sh" "[$(agent_context | grep -c twb-agent.sh || true)]" '^\[0\]$'
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
expect "…con él, dice que puede escribir a otros agentes y cómo aprenderlo, con la ruta entera" \
    "$(agent_context)" "message.*agents.*\"$AGENT_CMD\" help"
expect "…sin perder lo de las rutas" "$(agent_context)" 'Markdown link'
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"

# El agente de una tarea del tablero «Tareas» la marca como hecha (task-done): el kit se lo
# dice al hub en primer plano, con el token de la máquina, y cuenta si lo consiguió.
task_done() {  # deja en OUT la salida, en ERR los errores y en CODE el código de salida
    CODE=0
    OUT="$(env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_SCRIPT" task-done </dev/null 2>"$T/task-done.err")" || CODE=$?
    ERR="$(cat "$T/task-done.err")"
}

echo "El agente de una tarea del tablero la marca como hecha (task-done)"
new_server
avisos_antes="$(wc -l < "$T/hub.log")"
task_done
expect "…el hub recibe un aviso task-done de ese panel" \
    "$(tail -n 1 "$T/hub.log" | jq -r '"\(.host) \(.pane) \(.state)"' 2>/dev/null || echo 'sin aviso')" "^prueba $PANE task-done\$"
expect "…uno solo" "$(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^1$'
expect "…con el token de la máquina" "$(tail -n 1 "$T/hub.auth")" '^Bearer TOKEN-PRUEBA$'
expect "…y el kit dice que la tarea está hecha" "$CODE $OUT" '^0 .*hecha'

echo "El agente marca como hecha una tarea que el hub no tiene en Doing en ese panel"
echo '{"done":false}' > "$T/task-done.answer"
task_done
rm -f "$T/task-done.answer"
expect "…el kit lo dice y termina con error" "$CODE $ERR" '^1 .*no tiene ninguna tarea en Doing'

echo "Alguien ejecuta task-done fuera de tmux"
CODE=0
avisos_antes="$(wc -l < "$T/hub.log")"
OUT="$(env -u TMUX -u TMUX_PANE "$KIT_SCRIPT" task-done </dev/null 2>"$T/task-done.err")" || CODE=$?
ERR="$(cat "$T/task-done.err")"
expect "…no avisa al hub" "$(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^0$'
expect "…y dice que no está en tmux, con error" "$CODE $ERR" '^1 .*tmux'

echo "El agente marca una tarea como hecha en una máquina sin notify.env"
mv "$XDG_CONFIG_HOME/tmux-web-bridge/notify.env" "$T/notify.env.aparte"
avisos_antes="$(wc -l < "$T/hub.log")"
task_done
mv "$T/notify.env.aparte" "$XDG_CONFIG_HOME/tmux-web-bridge/notify.env"
expect "…no avisa al hub" "$(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^0$'
expect "…y dice que falta notify.env, con error" "$CODE $ERR" '^1 .*notify\.env'

# La carpeta de Claude: el cwd del JSON de cada hook, en @agent_cwd del panel, que el hub
# toma como carpeta del panel. Lanzado desde un shell sin control de trabajos, tmux daría
# la del shell, que no se mueve cuando Claude entra en un worktree.
hook() {  # orden [argumentos...]; el JSON del hook por stdin
    env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_SCRIPT" "$@"
}
cwd_option() { tm show-options -p -t "$PANE" -qv @agent_cwd; }
cwd_file() { printf '%s' "/tmp/tmux-window-state-$(id -u)-$SERVER_PID/$PANE.cwd"; }
mtime() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null || echo 'no está'; }
CWD_A="$T/proyecto"
CWD_B="$T/proyecto/.claude/worktrees/feature-12-login"

echo "Claude empieza una sesión en un panel (hook SessionStart, start)"
new_server
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
expect "…publica su carpeta en @agent_cwd" "$(cwd_option)" "^$CWD_A\$"

echo "Claude, ya trabajando, entra en un worktree (PostToolUse por la vía rápida)"
printf '{"session_id":"s1","cwd":"%s"}' "$CWD_A" | hook state busy prueba
printf '{"session_id":"s1","cwd":"%s","tool_name":"EnterWorktree","tool_input":{"cwd":"/no/esta"}}' "$CWD_B" | hook tool post prueba
expect "…@agent_cwd pasa al worktree" "$(cwd_option)" "^$CWD_B\$"

echo "La siguiente herramienta, en la misma carpeta"
antes="$(mtime "$(cwd_file)")"
sleep 1.1
printf '{"session_id":"s1","cwd":"%s","tool_name":"Bash"}' "$CWD_B" | hook tool pre prueba
expect "…no reescribe la carpeta guardada" "$(mtime "$(cwd_file)")" "^$antes\$"
expect "…y @agent_cwd sigue en el worktree" "$(cwd_option)" "^$CWD_B\$"

echo "Claude sale del worktree y termina el turno (Stop)"
printf '{"session_id":"s1","cwd":"%s","last_assistant_message":"Listo"}' "$CWD_A" | hook state done prueba
expect "…@agent_cwd vuelve a la carpeta del proyecto" "$(cwd_option)" "^$CWD_A\$"

echo "Un hook sin carpeta válida (relativa, vacía o sin cwd)"
printf '{"session_id":"s1","cwd":"relativa/x"}' | hook state busy prueba
printf '{"session_id":"s1","cwd":""}' | hook tool post prueba
printf '{"session_id":"s1"}' | hook state done prueba
expect "…deja @agent_cwd como estaba" "$(cwd_option)" "^$CWD_A\$"

# Un subagente con su propio worktree (isolation: "worktree"): sus hooks llevan agent_id y su
# cwd, que no es el de la sesión principal.
CWD_AGENTE="$T/proyecto/.claude/worktrees/agent-a1"
echo "Un subagente usa una herramienta en su worktree mientras Claude trabaja (vía rápida)"
printf '{"session_id":"s1","cwd":"%s"}' "$CWD_A" | hook state busy prueba
printf '{"session_id":"s1","agent_id":"a1","agent_type":"general-purpose","cwd":"%s","tool_name":"Bash"}' "$CWD_AGENTE" | hook tool post prueba
expect "…@agent_cwd sigue en la carpeta de la sesión principal" "$(cwd_option)" "^$CWD_A\$"

echo "Un subagente usa una herramienta en su worktree con Claude sin trabajar (vía lenta)"
printf '{"session_id":"s1","cwd":"%s","last_assistant_message":"Listo"}' "$CWD_A" | hook state done prueba
printf '{"session_id":"s1","agent_id":"a1","agent_type":"general-purpose","cwd":"%s","tool_name":"Bash"}' "$CWD_AGENTE" | hook tool pre prueba
expect "…@agent_cwd sigue en la carpeta de la sesión principal" "$(cwd_option)" "^$CWD_A\$"

echo "La sesión de Claude se cierra (SessionEnd, clear)"
hook clear </dev/null
expect "…quita @agent_cwd del panel" "$(cwd_option)|" '^[|]$'
expect "…y borra la carpeta guardada" "$([ -e "$(cwd_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

# Un Claude que muere sin SessionEnd (kill, cuelgue) deja su estado y su carpeta: los quita
# la recarga del panel. TMUX_WEB_CLAUDE_CMD=true para que la recarga no arranque un Claude.
echo "Claude muere sin cerrar su sesión (sin SessionEnd)"
new_server
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_B" | hook start prueba
hook refresh </dev/null
expect "…@agent_cwd se queda con su última carpeta" "$(cwd_option)" "^$CWD_B\$"
env TMUX_WEB_CLAUDE_CMD=true TMUX="$TMUX_VALUE" "$KIT_SCRIPT" reload "$PANE" </dev/null
expect "…al recargar el panel, desaparece" "$(cwd_option)|" '^[|]$'
expect "…y se borra la carpeta guardada" "$([ -e "$(cwd_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

echo "Un panel sin Claude con un @agent_cwd que se quedó atrás"
new_server
tm set-option -p -t "$PANE" @agent_cwd "$CWD_A"
hook refresh </dev/null
expect "…refresh se lo quita" "$(cwd_option)|" '^[|]$'

# El título de la ventana a partir del primer prompt: SessionStart (start) deja el panel
# pendiente de título con source startup o clear; UserPromptSubmit (prompt) marca 🔨 y, si
# estaba pendiente, la ventana no tiene un nombre fijado a mano y el ajuste no está apagado,
# le pide a Claude que renombre su ventana (additionalContext) y la marca como título generado.
window_of_pane() { tm display-message -p -t "$PANE" '#{window_id}'; }
win_option() { tm show-options -w -t "$PANE" -qv "$1"; }
title_file() { printf '%s' "/tmp/tmux-window-state-$(id -u)-$SERVER_PID/$PANE.title"; }
session_start() {  # source
    printf '{"session_id":"s1","cwd":"%s","source":"%s"}' "$CWD_A" "$1" | hook start prueba
}
send_prompt() {  # texto del prompt; deja en PROMPT_OUT lo que el hook imprime
    PROMPT_OUT="$(jq -nc --arg p "$1" --arg cwd "$CWD_A" '{session_id: "s1", cwd: $cwd, prompt: $p}' | hook prompt prueba 2>/dev/null)" || true
}
instruction() { printf '%s' "$PROMPT_OUT" | jq -r '.hookSpecificOutput.additionalContext // empty' 2>/dev/null || echo 'no es JSON'; }

echo "Primer prompt de una sesión nueva (startup) en una ventana sin nombre fijado"
new_server
session_start startup
send_prompt "arregla el login en el móvil, que no guarda la sesión"
expect "…el hook es el de UserPromptSubmit" \
    "$(printf '%s' "$PROMPT_OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null || echo 'no es JSON')" '^UserPromptSubmit$'
expect "…pide renombrar la ventana con la orden de tmux de su panel" "$(instruction)" 'tmux rename-window -t "\$TMUX_PANE"'
expect "…con un resumen de 2 a 6 palabras en el idioma del prompt, de 30 caracteres como mucho" "$(instruction)" '2 to 6 words.*language of the prompt.*30 characters'
expect "…y luego hacer lo que pide el prompt" "$(instruction)" 'Then do what'
expect "…la ventana queda fijada" "$(win_option @name_pinned)" '^1$'
expect "…y marcada como título generado" "$(win_option @name_auto)" '^1$'
expect "…el panel pasa a 🔨" "$(tm show-options -p -t "$PANE" -qv @pane_icon)" '^🔨$'
expect "…y deja de estar pendiente de título" "$([ -e "$(title_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

echo "Claude no renombra la ventana y llega el segundo prompt"
send_prompt "y el registro también"
expect "…no se vuelve a pedir" "$PROMPT_OUT|" '^[|]$'
expect "…y la ventana conserva su nombre" "$(tm display-message -p -t "$PANE" '#W')" '^prueba$'

echo "Una ventana con un nombre puesto a mano (rename)"
new_server
hook rename "$(window_of_pane)" deploy </dev/null
session_start startup
send_prompt "revisa el despliegue"
expect "…no se pide título" "$PROMPT_OUT|" '^[|]$'
expect "…y la ventana sigue llamándose deploy" "$(tm display-message -p -t "$PANE" '#W')" '^deploy$'

echo "Una ventana lanzada por el tablero (fijada sin título generado)"
new_server
tm set-option -w -t "$PANE" @name_pinned 1
session_start startup
send_prompt "Haz el issue https://github.com/acme/shop/issues/42"
expect "…no se pide título" "$PROMPT_OUT|" '^[|]$'

echo "Con los títulos apagados desde el panel (@twb_window_titles_off 1)"
new_server
tm set-option -g @twb_window_titles_off 1
session_start startup
send_prompt "arregla el login"
expect "…no se pide título" "$PROMPT_OUT|" '^[|]$'
expect "…ni se fija la ventana" "$(win_option @name_pinned)|" '^[|]$'

echo "Una sesión reanudada (resume)"
new_server
session_start resume
send_prompt "sigue con lo de ayer"
expect "…no se pide título" "$PROMPT_OUT|" '^[|]$'

echo "Una sesión nueva que se compacta antes de su primer prompt"
new_server
session_start startup
session_start compact
send_prompt "arregla el login"
expect "…el primer prompt pide el título" "$(instruction)" 'tmux rename-window'

echo "Una sesión que se compacta después de su primer prompt"
new_server
session_start startup
send_prompt "arregla el login"
session_start compact
send_prompt "sigue con el registro"
expect "…no vuelve a pedir título" "$PROMPT_OUT|" '^[|]$'

echo "Con los títulos encendidos de nuevo desde el panel (@twb_window_titles_off 0)"
new_server
tm set-option -g @twb_window_titles_off 0
session_start startup
send_prompt "arregla el login"
expect "…se pide título" "$(instruction)" 'tmux rename-window'

# El permiso del renombrado: el hook PreToolUse (tool pre) deja pasar solo la orden exacta.
pre_tool() {  # herramienta y orden; deja en PRE_OUT lo que el hook imprime
    PRE_OUT="$(jq -nc --arg tool "$1" --arg cmd "$2" --arg cwd "$CWD_A" \
        '{session_id: "s1", cwd: $cwd, tool_name: $tool, tool_input: {command: $cmd}}' | hook tool pre prueba 2>/dev/null)" || true
}
decision() { printf '%s' "$PRE_OUT" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null || echo 'no es JSON'; }
RENAME_CMD='tmux rename-window -t "$TMUX_PANE"'

echo "Claude renombra su ventana con la orden de la instrucción"
new_server
session_start startup
send_prompt "arregla el login en el móvil"
pre_tool Bash "$RENAME_CMD 'Login en el móvil'"
expect "…el hook PreToolUse la deja pasar sin pedir permiso" "$(decision)" '^allow$'
expect "…como hook de PreToolUse" "$(printf '%s' "$PRE_OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null)" '^PreToolUse$'
pre_tool Bash "$RENAME_CMD 'Login en el móvil'"
expect "…también con Claude ya trabajando (la vía rápida)" "$(decision)" '^allow$'

echo "Órdenes que el hook no deja pasar"
pre_tool Bash "$RENAME_CMD 'Login' \\; run-shell 'touch $T/no-debe-existir'"
expect "…un renombrado encadenado con otra orden de tmux" "$PRE_OUT|" '^[|]$'
pre_tool Bash "$RENAME_CMD 'Login;'"
expect "…un título que termina la orden de tmux" "$PRE_OUT|" '^[|]$'
pre_tool Bash "$RENAME_CMD 'Issue #41'"
expect "…un título con #" "$PRE_OUT|" '^[|]$'
pre_tool Bash "$RENAME_CMD 'Login'\"'\"'s'"
expect "…un título con una comilla" "$PRE_OUT|" '^[|]$'
pre_tool Bash "tmux rename-window -t 2 'Login'"
expect "…otra ventana" "$PRE_OUT|" '^[|]$'
pre_tool Bash "git status"
expect "…otra orden" "$PRE_OUT|" '^[|]$'
pre_tool Write "$RENAME_CMD 'Login'"
expect "…otra herramienta" "$PRE_OUT|" '^[|]$'

echo "Las órdenes de twb-agent.sh que pasan sin pedir permiso"
for cmd in \
    "\"$AGENT_CMD\" list" \
    "$AGENT_CMD help" \
    "\"$AGENT_CMD\" status 42" \
    "\"$AGENT_CMD\" send dev-box:%3 <<'TWB_MSG'"$'\n'"Hola, soy el agente de «checkout».\$(no se ejecuta)"$'\n'"TWB_MSG" \
    "$AGENT_CMD reply 42 <<'FIN'"$'\n'"Hecho."$'\n\n'"Dos párrafos."$'\n'"FIN"; do
    pre_tool Bash "$cmd"
    expect "…$(head -n 1 <<< "${cmd#*twb-agent.sh}")" "$(decision)" '^allow$'
done

echo "Las de twb-agent.sh que se dejan a los permisos de Claude"
for cmd in \
    "\"$AGENT_CMD\" list; rm -rf $T/nada" \
    "\"$AGENT_CMD\" list && touch $T/nada" \
    "\"$AGENT_CMD\" list | sh" \
    "\"$AGENT_CMD\" status 42 \$(touch $T/nada)" \
    "\"$AGENT_CMD\" send dev-box:%3 <<TWB_MSG"$'\n'"\$(touch $T/nada)"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send dev-box:%3 <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG"$'\n'"touch $T/nada"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send dev-box:%3 <<'TWB_MSG'"$'\n'"hola" \
    "\"$AGENT_CMD\" send dev-box:%3 <<'TWB_MSG' > $T/nada"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send dev-box <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" list"$'\n'"touch $T/nada" \
    "\"$AGENT_CMD\" borra 42" \
    "\"/otra/carpeta/host-kit/twb-agent.sh\" list" \
    "bash \"$AGENT_CMD\" list"; do
    pre_tool Bash "$cmd"
    expect "…$(tr '\n' ' ' <<< "${cmd#*twb-agent.sh}" | cut -c1-60)" "$PRE_OUT|" '^[|]$'
done

echo "Un comando suelto como primer prompt (/model)"
new_server
session_start startup
send_prompt "/model"
expect "…no pide título" "$PROMPT_OUT|" '^[|]$'
send_prompt "revisa los tests del parser"
expect "…el prompt siguiente sí" "$(instruction)" 'tmux rename-window'

echo "Un comando con texto como primer prompt (/review …)"
new_server
session_start startup
send_prompt "/review revisa el parser"
expect "…pide el título" "$(instruction)" 'tmux rename-window'

echo "Un título generado y un /clear (SessionEnd y SessionStart clear)"
new_server
session_start startup
send_prompt "arregla el login"
tm rename-window -t "$PANE" 'Login en el móvil'
hook clear </dev/null
session_start clear
send_prompt "ahora revisa el registro"
expect "…el primer prompt tras /clear pide otro título" "$(instruction)" 'tmux rename-window'

echo "Un título generado renombrado a mano (rename) y un /clear"
hook rename "$(window_of_pane)" login </dev/null
expect "…deja de ser un título generado" "$(win_option @name_auto)|" '^[|]$'
hook clear </dev/null
session_start clear
send_prompt "y ahora el perfil"
expect "…no se pide título" "$PROMPT_OUT|" '^[|]$'
expect "…y la ventana sigue llamándose login" "$(tm display-message -p -t "$PANE" '#W')" '^login$'

echo "Un título generado devuelto a nombre automático a mano (rename vacío)"
new_server
session_start startup
send_prompt "arregla el login"
hook rename "$(window_of_pane)" "" </dev/null
expect "…deja de estar fijada" "$(win_option @name_pinned)|" '^[|]$'
expect "…y de ser un título generado" "$(win_option @name_auto)|" '^[|]$'
hook clear </dev/null
session_start startup
send_prompt "revisa el perfil"
expect "…la sesión nueva vuelve a pedir título" "$(instruction)" 'tmux rename-window'

echo "Una sesión fuera de tmux"
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | env -u TMUX -u TMUX_PANE "$KIT_SCRIPT" start prueba
PROMPT_OUT="$(jq -nc --arg cwd "$CWD_A" '{session_id: "s1", cwd: $cwd, prompt: "arregla el login"}' |
    env -u TMUX -u TMUX_PANE "$KIT_SCRIPT" prompt prueba 2>/dev/null)" || true
expect "…no se pide título" "$PROMPT_OUT|" '^[|]$'

# El agente del panel: start lo marca con @agent (claude: todos los hooks son de Claude Code),
# @agent_session y @agent_cwd, y guarda el agente en <panel>.agent, junto al fichero de estado, que
# sigue con sus tres columnas: un kit anterior, si se vuelve a él, lo lee bien.
state_file() { printf '%s' "/tmp/tmux-window-state-$(id -u)-$SERVER_PID/$PANE"; }
pane_option() { tm show-options -p -t "$PANE" -qv "$1"; }
agent_options() { printf '%s|%s|%s' "$(pane_option @agent)" "$(pane_option @agent_session)" "$(pane_option @agent_cwd)"; }

echo "Claude empieza una sesión: el panel queda marcado con su agente"
new_server
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
expect "…con @agent, @agent_session y @agent_cwd" "$(agent_options)" "^claude[|]s1[|]$CWD_A\$"
expect "…el fichero de estado lleva el estado idle, y <panel>.agent el agente" \
    "$(tr '\t' '|' < "$(state_file)")|$(cat "$(state_file).agent")" '^idle[|]prueba[|]s1[|]claude$'
IFS=$'\t' read -r _ _ old_sid < "$(state_file)"
expect "…y un kit anterior, que lo lee con IFS de tabulador, toma el session_id entero" "$old_sid" '^s1$'
expect "…y la ventana queda en idle" "$(win_option @win_state)" '^idle$'

echo "Una sesión sin session_id (la columna del id, vacía)"
printf '{"cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
expect "…no toma el agente por el id" "$(agent_options)" "^claude[|][|]$CWD_A\$"

echo "Claude cierra la sesión (SessionEnd, clear)"
hook clear </dev/null
expect "…refresh quita @agent, @agent_session y @agent_cwd juntos" "$(agent_options)" '^[|][|]$'

echo "Un fichero de estado sin <panel>.agent (de un kit anterior)"
new_server
mkdir -p "$(dirname "$(state_file)")"
printf 'busy\tprueba\ts3\n' > "$(state_file)"
hook refresh </dev/null
expect "…se lee como de claude" "$(agent_options)" '^claude[|]s3[|]$'

# Un kit anterior guardaba la conversación y la carpeta en @claude_session y @claude_cwd, y
# llamaba claude al estado de un agente en espera. migrate, al cargar el kit, lo pasa todo.
echo "Un panel que dejó un kit anterior, y migrate"
new_server
mkdir -p "$(dirname "$(state_file)")"
printf 'claude\tprueba\ts9\n' > "$(state_file)"
printf '%s\n' "$CWD_A" > "$(state_file).cwd"
tm set-option -p -t "$PANE" @claude_session s9
tm set-option -p -t "$PANE" @claude_cwd "$CWD_A"
tm set-option -p -t "$PANE" @claude_account s1@example.com
tm set-option -g @claude_rate_limits "40 2000000000 20 2000500000 1900000000 s1@example.com"
tm set-option -g @claude_limits_in_status 1
tm set-option -w -t "$PANE" @win_state claude
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" migrate </dev/null
expect "…pasa la conversación y la carpeta a @agent_session y @agent_cwd, con @agent claude" "$(agent_options)" "^claude[|]s9[|]$CWD_A\$"
expect "…y la cuenta a @agent_account" "$(pane_option @agent_account)" '^s1@example[.]com$'
expect "…quita @claude_session, @claude_cwd y @claude_account" "$(pane_option @claude_session)|$(pane_option @claude_cwd)|$(pane_option @claude_account)" '^[|][|]$'
expect "…pasa los límites a @agent_rate_limits y quita los globales de antes" \
    "$(tm show-options -gqv @agent_rate_limits)|$(tm show-options -gqv @claude_rate_limits)|$(tm show-options -gqv @claude_limits_in_status)" \
    '^40 2000000000 20 2000500000 1900000000 s1@example[.]com[|][|]$'
expect "…reescribe el estado claude como idle, con el agente" "$(tr '\t' '|' < "$(state_file)")|$(cat "$(state_file).agent")" '^idle[|]prueba[|]s9[|]claude$'
expect "…y vuelve a pintar la ventana" "$(win_option @win_state)" '^idle$'
antes="$(mtime "$(state_file)")|$(agent_options)|$(win_option @win_state)"
sleep 1.1
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" migrate </dev/null
expect "…una segunda vez no cambia nada" "$(mtime "$(state_file)")|$(agent_options)|$(win_option @win_state)" "^$antes\$"

echo "migrate después de que la statusline nueva escribiera ya los límites de su cuenta"
new_server
tm set-option -g @claude_rate_limits "40 2000000000 20 2000500000 1900000000 s1@example.com;70 2000000000 30 2000500000 1900000000 s2@example.com"
tm set-option -g @agent_rate_limits "45 2000000000 22 2000500000 1900000100 s1@example.com"
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" migrate </dev/null
expect "…guarda la lectura nueva de esa cuenta y las demás cuentas de antes" \
    "$(tm show-options -gqv @agent_rate_limits)|$(tm show-options -gqv @claude_rate_limits)" \
    '^45 2000000000 22 2000500000 1900000100 s1@example[.]com;70 2000000000 30 2000500000 1900000000 s2@example[.]com[|]$'

# Reanudar al recargar el panel y al cerrarlo: el comando del agente (agent_resume). Un
# Claude falso apunta en resumed.log su carpeta y sus argumentos; otro, un enlace a sleep
# llamado claude, es un Claude en marcha sin conversación guardada.
mkdir -p "$T/fake"
printf '#!/bin/sh\nprintf "%%s %%s\\n" "$PWD" "$*" >> %q\n' "$T/resumed.log" > "$T/fake/claude-rec"
chmod +x "$T/fake/claude-rec"
ln -sf "$(command -v sleep)" "$T/fake/claude"
resumed() {
    for _ in $(seq 50); do [ -s "$T/resumed.log" ] && break; sleep 0.1; done
    tail -n 1 "$T/resumed.log" 2>/dev/null
}
reload_pane() {  # modo
    : > "$T/resumed.log"
    env TMUX_WEB_CLAUDE_CMD="$T/fake/claude-rec" TMUX="$TMUX_VALUE" "$KIT_SCRIPT" reload "$PANE" "$@" </dev/null
}
close_pane() {
    printf 'y' | env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" close-popup pane "$PANE" >/dev/null
    tm show-buffer 2>/dev/null
}
running_claude() {
    tm respawn-pane -k -t "$PANE" -c "$HOME" "$T/fake/claude 600"
    for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = claude ] && break; sleep 0.1; done
}

echo "Recargar un panel con la conversación s1 guardada"
new_server
tm set-option -g default-shell /bin/sh
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
reload_pane auto
expect "…la reanuda con --resume y el modo elegido" "$(resumed)" "^$HOME --permission-mode auto --resume s1\$"

echo "Recargar un panel con un Claude que no guardó su conversación"
new_server
tm set-option -g default-shell /bin/sh
running_claude
reload_pane
expect "…reanuda la más reciente de su carpeta con --continue" "$(resumed)" "^$HOME --continue\$"

echo "Cerrar un panel con la conversación s1 guardada"
new_server
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
expect "…copia cómo reanudarla con claude --resume" "$(close_pane)" '^cd ~ && claude --resume s1$'

echo "Cerrar un panel con un Claude que no guardó su conversación"
new_server
running_claude
expect "…copia cómo reanudarlo con claude --continue" "$(close_pane)" '^cd ~ && claude --continue$'

echo "El tmux del socket por defecto"
expect "…sigue con su sesión y sin iconos del kit" \
    "$(tmd list-sessions -F '#{session_name}' 2>/dev/null)|$(tmd show-options -p -t centinela -qv @pane_icon 2>/dev/null)" '^centinela[|]$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
