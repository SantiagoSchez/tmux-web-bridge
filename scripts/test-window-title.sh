#!/usr/bin/env bash
# Prueba de host-kit/tmux-window-title.sh: cuándo le dice al hub que ya estás viendo un
# panel (viewed), cuándo deja ✅ en un panel terminado y cuándo un fin de turno es una
# pausa (trabajo en segundo plano, o texto en la cola de Claude Code) que no avisa, y que la espera del candado de estados acaba
# pase lo que pase con su carpeta. Ejecuta el script de verdad contra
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
# Por su ruta física: en macOS /tmp enlaza a /private/tmp y tmux da las carpetas sin el enlace.
T="$(cd "$T" && pwd -P)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" TMUX_TMPDIR="$T/tmux" XDG_CONFIG_HOME="$T/config"
unset TMUX TMUX_PANE CLAUDE_CONFIG_DIR
# The default socket of the test's own TMUX_TMPDIR (where the sentinel lives): always through
# env -u TMUX -u TMUX_PANE, since a tmux with TMUX set uses that socket and ignores TMUX_TMPDIR.
tmd() { env -u TMUX -u TMUX_PANE tmux "$@"; }
SOCKET=twbwt
tm() { tmux -L "$SOCKET" -f /dev/null "$@"; }
PIDS=()
# Los vigilantes de agy (<panel>.agywatch) que dejó el servidor de tmux de la prueba: ninguno
# debe sobrevivirla.
kill_watchers() {
    local f pid
    for f in /tmp/tmux-window-state-"$(id -u)"-"${SERVER_PID:-none}"/*.agywatch; do
        [ -f "$f" ] || continue
        IFS= read -r pid < "$f" || true
        [ -n "$pid" ] && kill "$pid" 2>/dev/null || true
    done
}
# Después del aislamiento, y solo con él: un kill-server sin él cerraría el tmux de verdad.
cleanup() {
    trap - ERR
    if [ "${TMUX_TMPDIR:-}" = "$T/tmux" ]; then
        kill_watchers
        tm kill-server 2>/dev/null || true
        tmux -L twbwtv -f /dev/null kill-server 2>/dev/null || true
        tmd kill-server 2>/dev/null || true
    fi
    # Con +: el Bash 3.2 de macOS da por sin definir un array vacío.
    for pid in ${PIDS[@]+"${PIDS[@]}"}; do kill "$pid" 2>/dev/null || true; done
    [ -z "${LOCK_PID:-}" ] || kill "$LOCK_PID" 2>/dev/null || true
    # Los sleep que mantenían abierta la entrada de cada cliente (hijos de este script).
    pkill -P $$ -x sleep 2>/dev/null || true
    # Un caso del candado cortado a medias deja la carpeta de estados sin permiso de escritura.
    chmod u+w /tmp/tmux-window-state-"$(id -u)"-"${SERVER_PID:-none}" 2>/dev/null || true
    rm -rf /tmp/tmux-window-state-"$(id -u)"-"${SERVER_PID:-none}"
    if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi
}
trap cleanup EXIT
mkdir -p "$HOME" "$TMUX_TMPDIR" "$XDG_CONFIG_HOME/tmux-web-bridge" "$T/bin"

# Los agentes falsos: $T/fake/<agente> <segundos> arranca una copia de bash con el nombre del
# agente, que espera sin hijos y sin leer de la terminal, como un sleep. Una copia y no un
# enlace: en macOS tmux llama a la orden de un panel como el fichero al que lleva el enlace. Y
# de un bash instalado aparte (Homebrew), porque macOS mata la copia de sus propios programas.
AGENT_BASH="$(command -v bash)"
mkdir -p "$T/fake/bin"
mkfifo "$T/fake/never"
printf 'exec 3<> "${0%%/*}/never"\nread -r -t "$1" -u 3 _\nexit 0\n' > "$T/fake/idle.sh"
for agent in claude agy copilot; do
    cp "$AGENT_BASH" "$T/fake/bin/$agent"
    printf '#!/bin/sh\nexec %q %q "$@"\n' "$T/fake/bin/$agent" "$T/fake/idle.sh" > "$T/fake/$agent"
    chmod +x "$T/fake/$agent"
done
"$T/fake/bin/agy" -c : || {
    echo "Una copia de ${AGENT_BASH} no arranca: pon delante en el PATH un bash instalado aparte, como el de Homebrew (macOS mata la copia del suyo)." >&2
    exit 1
}
: > "$T/hub.log"

# Un tmux en el socket por defecto (también aislado): el script no debe tocarlo.
tmd -f /dev/null new-session -d -s centinela

# ------------------------------------------------------------ hub falso
# Guarda cada cuerpo en hub.log y su cabecera Authorization en hub.auth. Si existe hub.delay,
# tarda esos milisegundos en responder.
node -e '
const http = require("http"), fs = require("fs");
const [log, portFile, delayFile] = process.argv.slice(1);
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    fs.appendFileSync(log, body.replace(/\n/g, " ") + "\n");
    fs.appendFileSync(log.replace(/\.log$/, ".auth"), (req.headers.authorization || "") + "\n");
    res.setHeader("Content-Type", "application/json");
    // Con hub.delay (milisegundos) responde tarde, después de guardar lo recibido.
    setTimeout(() => res.end("{\"pushed\":false}"), fs.existsSync(delayFile) ? Number(fs.readFileSync(delayFile)) : 0);
  });
});
server.listen(0, "127.0.0.1", () => fs.writeFileSync(portFile, String(server.address().port)));
' "$T/hub.log" "$T/hub.port" "$T/hub.delay" >/dev/null 2>&1 &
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
same() {  # descripción salida esperada
    if [ "$2" = "$3" ]; then ok "$1"; else ko "$1 — salió: $(printf '%q' "$2")"; fi
}

# ------------------------------------------------------------ escenario
# Un tmux nuevo por caso: la sesión main con dos ventanas; el panel que avisa es el de la 0.
new_server() {
    local _
    kill_watchers
    tm kill-server 2>/dev/null || true
    # Hasta que el servidor anterior no muere, su socket sigue ahí y un new-session puede acabar
    # en «server exited unexpectedly».
    if [ -n "${SERVER_PID:-}" ]; then
        for _ in $(seq 100); do kill -0 "$SERVER_PID" 2>/dev/null || break; sleep 0.02; done
    fi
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
    return 1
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
# Desde aquí una orden que falla no corta la prueba: cuenta como una comprobación fallida y las
# demás corren. La de un subshell la cuenta quien lo abre, por su código de salida, y va al fd 9
# para que no acabe en el fichero al que la orden mandaba su salida.
set +e
set -E
exec 9>&1
# shellcheck disable=SC2154  # _code se asigna dentro del propio trap
trap '_code=$?; [ "$BASH_SUBSHELL" != 0 ] || ko "Falló la orden de la línea $LINENO (salió con $_code): $BASH_COMMAND" >&9' ERR

echo "Las variables del kit y de sus pruebas delante de un carácter que no es ASCII"
# En una locale UTF-8, el Bash de macOS toma su primer byte como parte del nombre y, con set -u,
# el script muere («title?: unbound variable»). Sin grep -P, que BSD no tiene; comentarios aparte.
unbraced="$(cd "$REPO" && LC_ALL=C grep -nE '\$[A-Za-z_][A-Za-z0-9_]*[^ -~'$'\t'']' host-kit/*.sh scripts/test-*.sh |
    grep -v '^[^:]*:[0-9]*:[[:space:]]*#' || true)"
if [ -z "$unbraced" ]; then ok "…todas llevan llaves"; else ko "…sin llaves:"$'\n'"$unbraced"; fi

echo "La terminal web del panel tiene delante el panel y acabas de escribir en ella"
new_server
client new-session -t main -s _tw-prueba \; select-window -t :0
wait_clients 1
finish
expect "…el aviso no va como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
expect "…y lleva el token de la máquina" "$(tail -n 1 "$T/hub.auth")" '^Bearer TOKEN-PRUEBA$'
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
    case "$kind" in
        teammate) echo "Claude cierra el turno con un compañero del que no llegó ningún hook («teammate»)" ;;
        *) echo "Claude cierra el turno con una tarea «${kind}» en segundo plano" ;;
    esac
    web_terminal
    WAIT=20 finish real "{\"last_assistant_message\":\"Espero\",\"background_tasks\":[{\"id\":\"w1\",\"type\":\"$kind\",\"status\":\"running\",\"description\":\"tarea\"}],\"session_crons\":[]}"
    expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
    expect "…y el panel sigue con 🔨" "$ICON" '^🔨$'
    expect "…y el registro de la pausa la lista" \
        "$(jq -r '[.background_tasks[] | "\(.type) \(.id)"] | join(",")' "/tmp/tmux-window-state-$(id -u)-$SERVER_PID/$PANE.pause" 2>/dev/null || echo 'sin registro')" "^$kind w1\$"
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

# Lo que se escribe mientras Claude Code trabaja espera en su cola y abre otro turno en cuanto
# este acaba, sin hook que lo diga: el transcript (transcript_path del Stop) anota cada texto
# encolado y cada uno que sale. Las líneas tienen las claves y el orden de las de Claude Code
# 2.1.358.
TRANSCRIPT="$T/transcript.jsonl"
STOP_QUEUE="{\"last_assistant_message\":\"Listo\",\"transcript_path\":\"$TRANSCRIPT\",\"background_tasks\":[],\"session_crons\":[]}"
q() {  # operación [contenido]: una línea queue-operation
    jq -cn --arg op "$1" --argjson has "$(($# > 1))" --arg content "${2:-}" \
        '{type: "queue-operation", operation: $op, timestamp: "2026-01-01T00:00:00.000Z", sessionId: "s1"}
         + (if $has == 1 then {content: $content} else {} end)' >> "$TRANSCRIPT"
}
line() {  # tipo contenido-en-JSON [claves de más en JSON]: una línea user o assistant
    local more="${3:-}"
    [ -n "$more" ] || more='{}'
    jq -cn --arg type "$1" --argjson content "$2" --argjson more "$more" \
        '{parentUuid: "u0", isSidechain: false, promptId: "p1", type: $type, message: {role: $type, content: $content}} + $more' >> "$TRANSCRIPT"
}
typed() { line user "$(jq -cn --arg text "$1" '$text')"; }
answer() { line assistant '[{"type":"text","text":"Hecho"}]'; }
new_transcript() { : > "$TRANSCRIPT"; typed 'arregla el login'; answer; }
queued_in_pause() { jq -r '.queued // "sin queued"' "$(pause_file)" 2>/dev/null || echo 'sin registro'; }
expect_queued() {  # textos en espera
    web_terminal
    WAIT=20 finish real "$STOP_QUEUE"
    expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
    expect "…y el panel sigue con 🔨" "$ICON" '^🔨$'
    same "…y el registro de la pausa dice cuántos esperan" "$(queued_in_pause)" "$1"
}
expect_done() {  # [JSON del Stop]
    web_terminal
    finish real "${1:-$STOP_QUEUE}"
    expect "…avisa al hub, no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
    expect "…y el panel pasa a ✅" "$ICON" '^✅$'
}

echo "Claude cierra el turno con un texto en su cola"
new_transcript
q enqueue 'y revisa también el registro'
answer
expect_queued 1
avisos_antes="$(wc -l < "$T/hub.log")"
q dequeue
typed 'y revisa también el registro'
answer
finish real "$STOP_QUEUE"
expect "…al acabar el turno siguiente, el hub recibe un solo aviso" "$(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^1$'
expect "…y el panel pasa a ✅" "$ICON" '^✅$'
expect "…y no queda registro de pausa" "$([ -e "$(pause_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

echo "Claude leyó dentro del turno lo que estaba en su cola"
new_transcript
q enqueue 'usa la rama principal'
q remove 'usa la rama principal'
answer
expect_done

echo "En la cola de Claude solo hay órdenes (/model, !ls)"
new_transcript
q enqueue '/model'
q enqueue '!ls'
expect_done

echo "De la cola sale una orden y el texto que había detrás sigue esperando"
new_transcript
q enqueue '/model'
q enqueue 'sigue con las pruebas'
q dequeue
expect_queued 1

echo "Claude Code se cerró con un texto en la cola y la conversación se reanudó después"
new_transcript
q enqueue 'esto se quedó sin leer'
typed 'continúa donde lo dejaste'
answer
expect_done

echo "Dos textos esperan y Claude Code los toma a la vez"
new_transcript
q enqueue 'primero'
q enqueue 'segundo'
expect_queued 2
avisos_antes="$(wc -l < "$T/hub.log")"
q dequeue
q dequeue
typed 'primero'
typed 'segundo'
answer
finish real "$STOP_QUEUE"
expect "…al acabar el turno siguiente, el hub recibe un solo aviso" "$(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^1$'

echo "Los textos de la cola vuelven al cuadro de escritura (popAll)"
new_transcript
q enqueue 'primero'
q enqueue 'segundo'
q popAll 'primero'
q popAll 'segundo'
expect_done
new_transcript
q enqueue 'primero'
q enqueue 'segundo'
q popAll
expect_done

echo "Lo que espera es un aviso de Claude Code (una tarea en segundo plano que acabó)"
new_transcript
q enqueue '<task-notification><task-id>b1</task-id></task-notification>'
expect_queued 1

echo "Entre el texto encolado y el final del turno, Claude Code escribe líneas suyas como user"
new_transcript
q enqueue 'y el registro'
line user '"<system-reminder>…</system-reminder>"' '{"isMeta":true}'
line user '"Resumen de la conversación hasta aquí"' '{"isCompactSummary":true}'
expect_queued 1

echo "El texto de una herramienta nombra la cola o un mensaje del usuario"
new_transcript
typed 'mira {"type":"queue-operation","operation":"enqueue","content":"falso"}'
line user '[{"type":"tool_result","tool_use_id":"t1","content":"{\"type\":\"queue-operation\",\"operation\":\"enqueue\",\"content\":\"falso\"}"}]' \
    '{"toolUseResult":{"type":"queue-operation","operation":"enqueue","content":"falso"}}'
expect_done
new_transcript
q enqueue 'y el registro'
line user '[{"type":"tool_result","tool_use_id":"t1","content":"ok"}]' \
    '{"toolUseResult":{"message":{"role":"user","content":"no es una línea"}}}'
expect_queued 1

echo "Claude cierra el turno con un subagente en segundo plano y un texto en su cola"
new_transcript
q enqueue 'y el registro'
web_terminal
WAIT=20 finish real "$(jq -c --arg path "$TRANSCRIPT" '. + {transcript_path: $path}' <<< "$STOP_SUBAGENT")"
expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
same "…y el registro de la pausa lista las dos cosas" \
    "$(jq -r '"\([.background_tasks[].id] | join(",")) \(.queued)"' "$(pause_file)" 2>/dev/null || echo 'sin registro')" 'a1 1'

# Con la duda, es un final: nunca un panel en 🔨 para siempre.
echo "El transcript del Stop no existe"
rm -f "$TRANSCRIPT"
expect_done
echo "El transcript tiene una línea de la cola que no es JSON"
new_transcript
q enqueue 'y el registro'
printf '{"type":"queue-operation","operation":"deq\n' >> "$TRANSCRIPT"
expect_done
echo "La línea de la cola no trae el texto"
new_transcript
q enqueue
expect_done

# Los transcripts pasan de los 100 MB y una línea, de varios: el kit solo lee el final.
echo "Antes del texto encolado hay una línea de varios MB, y la lectura empieza a mitad de ella"
new_transcript
{ printf '{"parentUuid":"u0","isSidechain":false,"type":"user","message":{"role":"user","content":[{"type":"tool_result","content":"'
  head -c 6000000 /dev/zero | tr '\0' 'A'
  printf '"}]}}\n'; } >> "$TRANSCRIPT"
q enqueue 'y el registro'
answer
expect_queued 1

echo "Copilot CLI no tiene esa cola: con el mismo JSON, es un final"
new_transcript
q enqueue 'y el registro'
web_terminal
TWB_AGENT=copilot finish real "$STOP_QUEUE"
expect "…avisa al hub, no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"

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
expect "…ni de abrir otros" "[$(agent_context | grep -c 'launch' || true)]" '^\[0\]$'
expect "…ni de twb-agent.sh" "[$(agent_context | grep -c twb-agent.sh || true)]" '^\[0\]$'
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
expect "…con él, dice que puede escribir a otros agentes y cómo aprenderlo, con la ruta entera" \
    "$(agent_context)" "message.*agents.*\"$AGENT_CMD\" help"
expect "…y que para abrir otro agente use launch, no ssh ni tmux" \
    "$(agent_context)" "launch another agent.*\"$AGENT_CMD\" launch.*instead of ssh or tmux"
expect "…sin perder lo de las rutas" "$(agent_context)" 'Markdown link'
expect "…y nombra a los agentes con los que puede hablar: Claude Code, Antigravity y Copilot CLI" \
    "$(agent_context)" 'agents \(Claude Code, Antigravity or Copilot CLI\)'
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"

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
    "$AGENT_CMD reply 42 <<'FIN'"$'\n'"Hecho."$'\n\n'"Dos párrafos."$'\n'"FIN" \
    "\"$AGENT_CMD\" send mac 'api' 'tests de «pago»' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "$AGENT_CMD send dev-box 'mi tienda 🚀' '\$(no se ejecuta) \"dobles\"; #1' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" machines" \
    "$AGENT_CMD machines 'shop'" \
    "\"$AGENT_CMD\" machines 'projects/mi tienda'" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' <<'TWB_MSG'"$'\n'"Cobra \$(no se ejecuta)"$'\n'"TWB_MSG" \
    "$AGENT_CMD launch auto 'shop' 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --base 'develop' --agent claude <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --worktree 'feature/pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --agent agy <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4.3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "$AGENT_CMD send 4 <<'FIN'"$'\n'"Hola"$'\n'"FIN" \
    "\"$AGENT_CMD\" send 9999.9999 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 1234 'Pagos de \$(no se ejecuta)' --worktree 'feature/pagos' --base 'develop' --agent claude <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG"; do
    pre_tool Bash "$cmd"
    expect "…$(head -n 1 <<< "${cmd#*twb-agent.sh}")" "$(decision)" '^allow$'
done

# Los 100 caracteres de un nombre los cuenta el hub: el hook no puede negar uno por sus bytes,
# tampoco cuando Claude corre sin locale UTF-8.
LONG_NAME="$(printf '🚀%.0s' $(seq 100))"
for locale in C C.UTF-8; do
    LC_ALL="$locale" pre_tool Bash "\"$AGENT_CMD\" send mac '$LONG_NAME' 'diseño ñandú' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" 2>/dev/null
    expect "…nombres largos, con acentos y emoji, con LC_ALL=$locale" "$(decision)" '^allow$'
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
    "bash \"$AGENT_CMD\" list" \
    "\"$AGENT_CMD\" send mac \"\$(touch $T/nada)\" 'tests' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac api 'tests' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' tests <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests'\$(touch $T/nada) <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' \$(touch $T/nada) <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'te"$'\n'"sts' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'te"$'\t'"sts' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'x'\\''\$(touch $T/nada)' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'x'; touch $T/nada; : 'y' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' '' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests' 'otra' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac:%3 'api' 'tests' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests' <<TWB_MSG"$'\n'"\$(touch $T/nada)"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests' <<'TWB_MSG'"$'\n'"hola"$'\n'"TWB_MSG"$'\n'"touch $T/nada"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests' <<'TWB_MSG' > $T/nada"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests' <<'TWB_MSG'; touch $T/nada"$'\n'"hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send mac 'api' 'tests'" \
    "\"$AGENT_CMD\" machines shop" \
    "\"$AGENT_CMD\" machines \"shop\"" \
    "\"$AGENT_CMD\" machines 'shop' 'api'" \
    "\"$AGENT_CMD\" machines 'shop'\$(touch $T/nada)" \
    "\"$AGENT_CMD\" machines; touch $T/nada" \
    "\"$AGENT_CMD\" launch mac \"\$(touch $T/nada)\" 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' \"Pagos\" <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac shop 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --worktree \"feature/pagos\" <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --worktree feature/pagos <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --base 'develop' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --agent claude --worktree 'x' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --agent \$(touch $T/nada) <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --skip-permissions <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' <<TWB_MSG"$'\n'"\$(touch $T/nada)"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG"$'\n'"touch $T/nada"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' <<'TWB_MSG' > $T/nada"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos'; touch $T/nada <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4.3.1 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 12345 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4.12345 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4. <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send .3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4 3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4.3; touch $T/nada <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send \$(touch $T/nada) <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4.3\$(touch $T/nada) <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 12345 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3.1 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space \$(touch $T/nada) 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 \"Pagos\" <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 Pagos <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 \"\$(touch $T/nada)\" <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos'\$(touch $T/nada) <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'shop' 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch 'Pagos' --space 3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --space 3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 'shop' 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space=3 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos' --agent claude --worktree 'x' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos' --base 'develop' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos'; touch $T/nada <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" send 4.3 <<TWB_MSG"$'\n'"\$(touch $T/nada)"$'\n'"TWB_MSG" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG"$'\n'"touch $T/nada" \
    "\"$AGENT_CMD\" send 4.3" \
    "\"$AGENT_CMD\" launch --space 3 'Pagos'" \
    "\"$AGENT_CMD\" launch mac 'shop' 'Pagos'"; do
    pre_tool Bash "$cmd"
    expect "…$(tr '\n' ' ' <<< "${cmd#*twb-agent.sh}" | cut -c1-60)" "$PRE_OUT|" '^[|]$'
done

echo "Abrir otro agente por fuera de twb se rechaza, con el token de mensajes"
pre_tool Bash 'tmux new-window claude'
expect "…sin token, launch no funciona y no se rechaza" "$PRE_OUT|" '^[|]$'
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
pre_tool Bash 'tmux new-window -n tests '\''claude "Run the tests"'\'''
expect "…una ventana nueva con un agente" "$(decision)" '^deny$'
expect "…y la razón nombra launch y la ayuda, con su ruta" \
    "$(printf '%s' "$PRE_OUT" | jq -r '.hookSpecificOutput.permissionDecisionReason' 2>/dev/null)" \
    "\"$AGENT_CMD\" launch.*\"$AGENT_CMD\" help"
for cmd in \
    "tmux send-keys -t '=shop:' 'claude \"Run the tests\"' Enter" \
    "tmux send-keys -t %3 claude Enter" \
    "tmux send -t %3 'cd ~/shop && claude' C-m" \
    "tmux send-keys -t %3 C-c 'agy' Enter" \
    "tmux new-session -d -s tests claude" \
    "tmux new -ds tests 'claude --model opus'" \
    "tmux neww -d 'cd /w && copilot'" \
    "tmux split-window -h -c /w ~/.local/bin/agy -i 'Run the tests'" \
    "tmux respawn-pane -k -t %2 \"bash -lc 'exec claude --dangerously-skip-permissions'\"" \
    "tmux respawn-window -k -t %2 'env FOO=1 nohup claude'" \
    "tmux display-popup -E claude" \
    "tmux new-window -d \\; send-keys 'claude' Enter" \
    "cd /w && tmux new-window claude 2>&1 | head" \
    "pane=\$(tmux new-window -P -F '#{pane_id}' claude)" \
    "if tmux has-session -t x; then tmux new-window -t x claude; fi" \
    "cat > notas <<'EOF'"$'\n'"it's \"done\""$'\n'"EOF"$'\n'"tmux new-window claude" \
    "ssh mac \"tmux new-session -d -s tests claude\"" \
    "ssh mac claude" \
    "ssh -p 2222 dev@mac 'cd ~/shop && claude \"Fix it\"'" \
    "ssh -t mac -o BatchMode=yes 'agy'" \
    "bash -c 'tmux new-window claude'"; do
    pre_tool Bash "$cmd"
    expect "…$(tr '\n' ' ' <<< "$cmd" | cut -c1-60)" "$(decision)" '^deny$'
done

echo "Lo que no abre un agente en una ventana, o solo lo nombra, no se rechaza"
for cmd in \
    "tmux send-keys -t '=shop:' 'claude --resume 1a2b' Enter" \
    "tmux new-window 'claude -c'" \
    "tmux new-window 'claude --continue'" \
    "tmux send-keys -t %3 'agy --conversation 1a2b' Enter" \
    "tmux new-window 'claude -p \"Summarise\" > out.txt'" \
    "ssh mac 'claude --version'" \
    "ssh mac claude mcp list" \
    "ssh mac claude update" \
    "tmux -S /tmp/test.sock new-session -d claude" \
    "tmux -L pruebas new-window claude" \
    "env -u TMUX TMUX_TMPDIR=/tmp/x tmux -f /dev/null new-session -d claude" \
    "ssh mac 'tmux -L pruebas new-session -d claude'" \
    "git commit -m 'tmux new-window claude'" \
    "git commit -m \"\$(cat <<'EOF'"$'\n'"feat: \"tmux\" new-window claude"$'\n\n'"ssh mac claude"$'\n'"EOF"$'\n'")\"" \
    "git commit -m \"\$(printf \"a; tmux new-window claude\")\"" \
    "echo 'tmux new-window claude'" \
    "rg 'tmux new-window claude' docs" \
    "ls # tmux new-window claude" \
    "tmux send-keys -t %3 'claude is done, check the diff' Enter" \
    "tmux send-keys -t %3 'Please do not run tmux new-window claude' Enter" \
    "tmux send-keys -t %3 -X cancel; echo claude" \
    "tmux new-window -n claude 'pnpm test'" \
    "tmux new-window -c ~/.claude" \
    "ssh mac ls ~/.claude" \
    "ssh claude uptime" \
    "which claude && tmux list-windows" \
    "claude -p 'x' && claude mcp list" \
    "tmux new-window 'claude \"sin cerrar'" \
    "echo \"it's; tmux new-window claude"; do
    pre_tool Bash "$cmd"
    expect "…$(tr '\n' ' ' <<< "$cmd" | cut -c1-60)" "$PRE_OUT|" '^[|]$'
done
pre_tool Bash "\"$AGENT_CMD\" send dev-box:%3 <<'TWB_MSG'"$'\n'"Run tmux new-window claude"$'\n'"TWB_MSG"
expect "…un mensaje que las nombra pasa como cualquier send" "$(decision)" '^allow$'
pre_tool Read 'tmux new-window claude'
expect "…ni otra herramienta que no sea Bash" "$PRE_OUT|" '^[|]$'
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"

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
old_sid=''  # con set -u, una lectura fallida no corta la prueba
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

# ------------------------------------------------------------ los compañeros de un panel
# <panel>.teammates: una línea «<working|idle>\t<agent_id>\t<nombre>» por compañero del panel. Un
# compañero es el agente cuyo agent_id empieza por a<agent_type>-; el de un subagente es
# a<16 hex> y no deja marca. Se ejecutan las órdenes de host-kit/claude-hooks.json tal como las
# ejecuta Claude Code (sh -c, el JSON por stdin), con los JSON con la forma de los que capturó
# Claude Code 2.1.356 y nombres genéricos.
ALFA=aalfa-0123456789abcdef
BETA=abeta-fedcba9876543210
SUB=a0123456789abcdef
NESTED=afedcba9876543210
hook_commands() {  # evento [carpeta del kit]: sus órdenes, una por línea
    jq -r --arg e "$1" '.hooks[$e][]?.hooks[].command' "$REPO/host-kit/claude-hooks.json" |
        sed "s#@KIT@#${2:-$REPO/host-kit}#g"
}
claude_hook() {  # evento JSON: ejecuta sus órdenes; deja en HOOK_OUT lo que imprimen y en HOOK_CODE el peor código
    local cmd code out
    HOOK_OUT="" HOOK_CODE=0
    while IFS= read -r cmd; do
        code=0
        out="$(printf '%s' "$2" | env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" CLAUDE_PROJECT_DIR="$CWD_A" sh -c "$cmd" 2>&1)" || code=$?
        HOOK_OUT="$HOOK_OUT$out"
        [ "$code" -le "$HOOK_CODE" ] || HOOK_CODE="$code"
    done < <(hook_commands "$1")
}
teammate_json() {  # evento agent_id agent_type [filtro de jq]
    jq -nc --arg e "$1" --arg id "$2" --arg name "$3" --arg cwd "$CWD_A" \
        '{session_id: "s1", transcript_path: "/tmp/s1.jsonl", cwd: $cwd, prompt_id: "p1", agent_id: $id, agent_type: $name}
         + (if $e == "SubagentStart" then {} else {effort: {level: "high"}, model: "claude-model", context_window: {context_window_size: 1000000}} end)
         + {hook_event_name: $e}
         + (if $e == "StopFailure" then {error: "model_not_found", last_assistant_message: "There\u0027s an issue with the selected model"}
            elif $e == "SubagentStop" then {stop_hook_active: false, last_assistant_message: "OK",
                background_tasks: [{id: "t1", type: "teammate", status: "running", description: "Reply OK"}], session_crons: []}
            else {} end)
         | '"${4:-.}"
}
# El SubagentStop de un compañero al que interrumpes con Esc en su vista llega sin su respuesta.
INTERRUPTED='del(.last_assistant_message)'
teammate_event() {  # evento agent_id agent_type [filtro de jq]
    claude_hook "$1" "$(teammate_json "$@")"
}
# El PreToolUse de un agente (agent_id vacío: de la sesión principal), con las claves en el
# orden en que las manda Claude Code: agent_id y agent_type antes que tool_input.
teammate_tool() {  # agent_id agent_type [tool_input en JSON]
    # Aparte: dentro de ${3:-…}, Bash 3.2 deja la \ de una \}.
    local input='{"command":"sleep 4"}'
    claude_hook PreToolUse "$(jq -nc --arg id "$1" --arg name "$2" --arg cwd "$CWD_A" --argjson input "${3:-$input}" \
        '{session_id: "s1", cwd: $cwd, permission_mode: "auto"}
         + (if $id == "" then {} else {agent_id: $id, agent_type: $name} end)
         + {hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: $input, tool_use_id: "u1"}')"
}
session_end() {  # reason
    claude_hook SessionEnd "$(jq -nc --arg r "$1" --arg cwd "$CWD_A" '{session_id: "s1", cwd: $cwd, hook_event_name: "SessionEnd", reason: $r}')"
}
teammate_marks() {
    local f
    f="$(state_file).teammates"
    [ -f "$f" ] || { echo 'sin marcas'; return 0; }
    sort "$f" | tr '\t' '|' | paste -sd ' ' -
}
# Claude trabajando en un panel nuevo, con alfa idle y beta trabajando.
two_teammates() {
    new_server
    printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
    printf '{"session_id":"s1","cwd":"%s"}' "$CWD_A" | hook state busy prueba
    teammate_event SubagentStart "$ALFA" alfa
    teammate_event SubagentStart "$BETA" beta
    teammate_event SubagentStop "$ALFA" alfa
}

echo "Arrancan dos compañeros (SubagentStart)"
new_server
avisos_antes="$(wc -l < "$T/hub.log")"
teammate_event SubagentStart "$ALFA" alfa
expect "…el hook sale con 0 y sin imprimir nada" "$HOOK_CODE|$HOOK_OUT" '^0[|]$'
teammate_event SubagentStart "$BETA" beta
expect "…cada uno queda marcado como trabajando, con su nombre" "$(teammate_marks)" "^working[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"
expect "…y el panel no cambia de estado ni de agente, ni avisa al hub" \
    "$([ -e "$(state_file)" ] && echo 'con estado' || echo 'sin estado') $(( $(wc -l < "$T/hub.log") - avisos_antes ))" '^sin estado 0$'

echo "Un compañero se queda sin nada que hacer (SubagentStop)"
teammate_event SubagentStop "$ALFA" alfa
expect "…el hook sale con 0 y sin imprimir nada" "$HOOK_CODE|$HOOK_OUT" '^0[|]$'
expect "…queda marcado como idle, y el otro sigue trabajando" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "Un mensaje despierta al compañero idle (SubagentStart con el mismo agent_id)"
teammate_event SubagentStart "$ALFA" alfa
expect "…vuelve a estar trabajando, en una sola línea" "$(teammate_marks)" "^working[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "Se para un compañero mientras trabaja (SubagentStop)"
teammate_event SubagentStop "$BETA" beta
expect "…queda marcado como idle: la marca no se quita" "$(teammate_marks)" "^idle[|]$BETA[|]beta working[|]$ALFA[|]alfa\$"
teammate_event SubagentStop "$SUB" ""
expect "…y el SubagentStop interno de un agente que no estaba no cambia nada" "$HOOK_CODE $(teammate_marks)" "^0 idle[|]$BETA[|]beta working[|]$ALFA[|]alfa\$"

echo "Un SubagentStop sin agent_id no cambia ninguna marca"
teammate_event SubagentStop "$ALFA" alfa 'del(.agent_id)'
expect "…no cambia ninguna marca" "$HOOK_CODE $(teammate_marks)" "^0 idle[|]$BETA[|]beta working[|]$ALFA[|]alfa\$"

echo "Interrumpes a un compañero con Esc en su vista (SubagentStop, y sigue abierto)"
two_teammates
teammate_event SubagentStop "$BETA" beta "$INTERRUPTED"
expect "…el hook sale con 0 y sin imprimir nada" "$HOOK_CODE|$HOOK_OUT" '^0[|]$'
expect "…queda marcado como idle" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa idle[|]$BETA[|]beta\$"

echo "Un verbo que el kit no conoce no cambia ninguna marca"
two_teammates
for verb in stop fail ""; do
    teammate_json SubagentStop "$BETA" beta | hook teammate "$verb"
done
expect "…las marcas se quedan como estaban" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "El trabajo de un compañero falla por un error de la API (StopFailure, sin SubagentStop)"
two_teammates
teammate_event StopFailure "$BETA" beta
expect "…el hook sale con 0 y sin imprimir nada" "$HOOK_CODE|$HOOK_OUT" '^0[|]$'
expect "…queda marcado como idle: sigue abierto, a la espera de un mensaje" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa idle[|]$BETA[|]beta\$"
teammate_event SubagentStart "$BETA" beta
expect "…y el mensaje siguiente lo devuelve a trabajar" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "El turno de la sesión principal falla (StopFailure sin agent_id)"
two_teammates
teammate_event StopFailure "" "" 'del(.agent_id, .agent_type)'
expect "…el hook sale con 0 y sin imprimir nada" "$HOOK_CODE|$HOOK_OUT" '^0[|]$'
expect "…las marcas se quedan como estaban" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

# Cada paso en un panel nuevo, para que la marca que dejara uno no tape lo que hace el siguiente.
echo "Un subagente arranca, para, falla y usa una herramienta"
for step in SubagentStart SubagentStop StopFailure PreToolUse; do
    new_server
    case "$step" in
        PreToolUse) teammate_tool "$SUB" general-purpose ;;
        *) teammate_event "$step" "$SUB" Explore ;;
    esac
    expect "…$step no deja marca" "$HOOK_CODE $(teammate_marks)" '^0 sin marcas$'
done

echo "Un agent_id que no es el de un compañero de ese agent_type"
new_server
teammate_event SubagentStart "$ALFA" beta
expect "…con el agent_type de otro no deja marca" "$(teammate_marks)" '^sin marcas$'
new_server
teammate_event SubagentStart "$ALFA" ""
expect "…sin agent_type, tampoco" "$(teammate_marks)" '^sin marcas$'
new_server
teammate_tool "$ALFA" beta
expect "…ni al usar una herramienta" "$(teammate_marks)" '^sin marcas$'

echo "Un nombre de compañero con un tabulador y un salto de línea"
new_server
RARE="$(printf 'al\tfa\nbis')"
teammate_event SubagentStart "a$RARE-0123456789abcdef" "$RARE"
expect "…no rompe la línea de su marca" "$(teammate_marks)" "^working[|]aal fa bis-0123456789abcdef[|]al fa bis\$"

echo "Ocho compañeros arrancan a la vez"
new_server
pids=()
for n in 1 2 3 4 5 6 7 8; do
    teammate_event SubagentStart "an$n-000000000000000$n" "n$n" &
    pids+=("$!")
done
wait "${pids[@]}"
expect "…no se pierde ninguna marca" "$(cut -f3 "$(state_file).teammates" 2>/dev/null | sort | paste -sd ' ' -)" '^n1 n2 n3 n4 n5 n6 n7 n8$'

echo "Un compañero idle usa una herramienta con Claude trabajando (otro hook le impidió parar)"
two_teammates
teammate_tool "$ALFA" alfa
expect "…vuelve a estar trabajando, con su nombre" "$(teammate_marks)" "^working[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"
expect "…y el hook sale con 0 y sin imprimir nada" "$HOOK_CODE|$HOOK_OUT" '^0[|]$'

echo "Un compañero idle usa una herramienta con Claude sin trabajar (vía lenta)"
two_teammates
printf '{"session_id":"s1","cwd":"%s","last_assistant_message":"Listo"}' "$CWD_A" | hook state done prueba
teammate_tool "$ALFA" alfa
expect "…vuelve a estar trabajando" "$(teammate_marks)" "^working[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"
expect "…y el panel pasa a 🔨" "$(pane_option @pane_icon)" '^🔨$'

echo "La sesión principal usa una herramienta, y un compañero que ya trabaja, otra"
two_teammates
teammate_tool "" ""
teammate_tool "$BETA" beta
expect "…las marcas se quedan como estaban" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "La entrada de una herramienta de la sesión principal trae un agent_id (el de un compañero idle)"
teammate_tool "" "" "{\"agent_id\":\"$ALFA\",\"agent_type\":\"alfa\"}"
expect "…no lo despierta: no es él quien la usa" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

# El kit no se enteró de su arranque (una sesión anterior a su actualización): su primera
# herramienta es lo único que dice que trabaja.
echo "Un compañero sin ninguna marca usa una herramienta (no hay fichero de marcas)"
new_server
teammate_tool "" ""
expect "…la de la sesión principal no crea el fichero" "$(teammate_marks)" '^sin marcas$'
teammate_tool "$BETA" beta
expect "…la suya lo marca trabajando, con su nombre" "$(teammate_marks)" "^working[|]$BETA[|]beta\$"

echo "Claude Code limpia la conversación (/clear) con compañeros abiertos"
two_teammates
session_end clear
expect "…SessionEnd conserva las marcas" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"
expect "…y borra el estado del panel" "$([ -e "$(state_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'
session_start clear
expect "…y el SessionStart que sigue, también" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "Claude Code compacta la conversación"
two_teammates
session_start compact
expect "…las marcas se conservan" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa working[|]$BETA[|]beta\$"

echo "La sesión de Claude Code termina"
two_teammates
session_end other
expect "…las marcas desaparecen" "$(teammate_marks)" '^sin marcas$'
two_teammates
hook clear </dev/null
expect "…y también con un clear sin entrada" "$(teammate_marks)" '^sin marcas$'

for source in startup resume; do
    echo "Empieza una sesión ($source) en un panel que se quedó con marcas"
    two_teammates
    session_start "$source"
    expect "…las marcas desaparecen" "$(teammate_marks)" '^sin marcas$'
done

# Volver a un kit anterior deja estos hooks en settings.json: su script no conoce el verbo,
# imprime el uso y sale con 2, que en SubagentStop Claude Code lee como «no pares».
echo "Los hooks de los compañeros con un kit que no conoce el verbo"
mkdir -p "$T/oldkit"
printf '#!/bin/sh\necho "uso: fuera"\necho "uso: error" >&2\nexit 2\n' > "$T/oldkit/tmux-window-title.sh"
chmod +x "$T/oldkit/tmux-window-title.sh"
for event in SubagentStart SubagentStop StopFailure; do
    ran=0 results=""
    while IFS= read -r cmd; do
        ran=$((ran + 1)) code=0
        out="$(printf '{}' | sh -c "$cmd" 2>&1)" || code=$?
        results="$results$code|$out;"
    done < <(hook_commands "$event" "$T/oldkit")
    expect "…$event: su orden sale con 0 y sin imprimir nada" "$ran $results" '^1 0[|];$'
done

# ------------------------------------------------------------ el fin de turno con compañeros
# El Stop lista igual al compañero que trabaja y al que no, con un id que no es su agent_id: el
# kit los cuenta con las marcas que dejan sus hooks.
TEAM1='{"id":"t1","type":"teammate","status":"running","description":"Reply OK and finish"}'
TEAM2='{"id":"t2","type":"teammate","status":"running","description":"Count files"}'
SUB_TASK="{\"id\":\"$SUB\",\"type\":\"subagent\",\"status\":\"running\",\"description\":\"Revisar\",\"agent_type\":\"Explore\"}"
WORKFLOW_TASK='{"id":"w1","type":"workflow","status":"running","description":"flujo"}'
stop_with() {  # tareas en segundo plano [despertares programados]
    printf '{"last_assistant_message":"Listo","background_tasks":[%s],"session_crons":[%s]}' "$1" "${2:-}"
}
# Un panel abierto solo en la terminal web, con el compañero alfa arrancado y ya idle.
idle_alfa() {
    web_terminal
    teammate_event SubagentStart "$ALFA" alfa
    teammate_event SubagentStop "$ALFA" alfa
}
# Lo que lista el registro de la pausa: «tipo id estado descripción» de cada tarea y «cron id».
paused() {
    jq -r '[(.background_tasks[] | "\(.type) \(.id) \(.status) \(.description)"), (.session_crons[] | "cron \(.id)")]
        | sort | join("; ")' "$(pause_file)" 2>/dev/null || echo 'sin registro'
}
expect_pause() {  # fin de turno (JSON) registro
    WAIT=20 finish real "$1"
    expect "…no avisa al hub" "$VIEWED" '^sin aviso$'
    expect "…y el panel sigue con 🔨" "$ICON" '^🔨$'
    expect "…y el registro de la pausa es «$2»" "$(paused)" "^$2\$"
}
expect_finish() {  # fin de turno (JSON)
    local before
    before="$(wc -l < "$T/hub.log")"
    finish real "$1"
    expect "…el hub recibe un solo aviso" "$(( $(wc -l < "$T/hub.log") - before ))" '^1$'
    expect "…no como visto" "$VIEWED" "^prueba $PANE viewed=false\$"
    expect "…el panel pasa a ✅" "$ICON" '^✅$'
    expect "…y no queda registro de pausa" "$([ -e "$(pause_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'
}

echo "Claude cierra el turno con sus dos compañeros idle"
idle_alfa
teammate_event SubagentStart "$BETA" beta
teammate_event SubagentStop "$BETA" beta
expect_finish "$(stop_with "$TEAM1,$TEAM2")"

echo "Claude cierra el turno con un compañero idle y otro trabajando"
idle_alfa
teammate_event SubagentStart "$BETA" beta
expect_pause "$(stop_with "$TEAM1,$TEAM2")" "teammate $BETA running beta"

echo "Claude cierra el turno después de que un mensaje despertara al compañero idle"
idle_alfa
teammate_event SubagentStart "$ALFA" alfa
expect_pause "$(stop_with "$TEAM1")" "teammate $ALFA running alfa"

echo "Claude cierra el turno con un compañero que otro hook no dejó quedar idle y ha usado una herramienta"
idle_alfa
teammate_tool "$ALFA" alfa
expect_pause "$(stop_with "$TEAM1")" "teammate $ALFA running alfa"

echo "Claude cierra el turno con un compañero idle y un subagente en segundo plano"
idle_alfa
teammate_event SubagentStart "$SUB" Explore
expect_pause "$(stop_with "$SUB_TASK,$TEAM1")" "subagent $SUB running Revisar"

# Un subagente de un subagente manda su SubagentStart y background_tasks no lo lista.
echo "Claude cierra el turno con un compañero idle y un subagente que ha lanzado otro"
idle_alfa
teammate_event SubagentStart "$SUB" Explore
teammate_event SubagentStart "$NESTED" general-purpose
expect_pause "$(stop_with "$SUB_TASK,$TEAM1")" "subagent $SUB running Revisar"

echo "Claude cierra el turno con un compañero al que interrumpiste (Esc en su vista)"
web_terminal
teammate_event SubagentStart "$ALFA" alfa
teammate_event SubagentStop "$ALFA" alfa "$INTERRUPTED"
expect_finish "$(stop_with "$TEAM1")"

# El compañero que falla sigue en background_tasks como running; el subagente sale de ella.
echo "Claude cierra el turno con un compañero cuyo trabajo falló por un error de la API"
web_terminal
teammate_event SubagentStart "$ALFA" alfa
teammate_event StopFailure "$ALFA" alfa
expect_finish "$(stop_with "$TEAM1")"

echo "Claude cierra el turno con un compañero idle y un subagente que falló"
idle_alfa
teammate_event SubagentStart "$SUB" Explore
teammate_event StopFailure "$SUB" Explore
expect_finish "$(stop_with "$TEAM1")"

# Alfa se cierra estando idle (ningún hook): su marca se queda. A beta otro hook no le deja
# parar: su SubagentStop lo marca idle y solo su herramienta dice que sigue trabajando.
echo "Claude cierra el turno con un compañero que otro hook no dejó parar, junto a uno idle ya cerrado"
idle_alfa
teammate_event SubagentStart "$BETA" beta
teammate_event SubagentStop "$BETA" beta
teammate_tool "$BETA" beta
expect_pause "$(stop_with "$TEAM2")" "teammate $BETA running beta"

echo "Claude cierra el turno con un compañero idle y un workflow en segundo plano"
idle_alfa
expect_pause "$(stop_with "$TEAM1,$WORKFLOW_TASK")" 'workflow w1 running flujo'

echo "Claude cierra el turno con un compañero idle y un despertar programado"
idle_alfa
expect_pause "$(stop_with "$TEAM1" '{"id":"c1","schedule":"*/20 * * * *","recurring":true,"prompt":"/loop"}')" 'cron c1'

# El parado sale de background_tasks; su marca se queda, en idle.
echo "Claude cierra el turno con un compañero idle, y otro parado mientras trabajaba"
idle_alfa
teammate_event SubagentStart "$BETA" beta
teammate_event SubagentStop "$BETA" beta
expect_finish "$(stop_with "$TEAM1")"
expect "…y la marca del parado queda en idle" "$(teammate_marks)" "^idle[|]$ALFA[|]alfa idle[|]$BETA[|]beta\$"

echo "Claude cierra el turno con un compañero idle tras un /clear"
idle_alfa
session_end clear
session_start clear
expect_finish "$(stop_with "$TEAM1")"

echo "Claude cierra el turno con dos compañeros y marcas de uno solo, idle"
idle_alfa
expect_pause "$(stop_with "$TEAM1,$TEAM2")" 'teammate t1 running Reply OK and finish; teammate t2 running Count files'

echo "Claude cierra el turno con un compañero trabajando y otro del que no sabe nada"
web_terminal
teammate_event SubagentStart "$BETA" beta
expect_pause "$(stop_with "$TEAM1,$TEAM2")" 'teammate t1 running Reply OK and finish; teammate t2 running Count files'

# Las únicas marcas escritas a mano: una línea cortada al lado de la de alfa. Ni se salta ni
# cuenta como idle: con cualquiera de las dos cosas saldría un «Terminado» en falso.
echo "Claude cierra el turno con un compañero idle y una línea de marca cortada en su primera palabra"
idle_alfa
printf 'work\n' >> "$(state_file).teammates"
expect_pause "$(stop_with "$TEAM1")" 'teammate t1 running Reply OK and finish'

echo "Claude cierra el turno con dos compañeros, uno idle y una línea de marca idle sin su agente"
idle_alfa
printf 'idle\n' >> "$(state_file).teammates"
expect_pause "$(stop_with "$TEAM1,$TEAM2")" 'teammate t1 running Reply OK and finish; teammate t2 running Count files'

# Sin compañeros en background_tasks, una marca que se quedó (un SubagentStop que no llegó) no
# retiene nada.
echo "Claude cierra el turno sin compañeros y con la marca de trabajando de un compañero que ya no está"
web_terminal
teammate_event SubagentStart "$BETA" beta
expect_finish "$STOP_SHELL"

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
# Claude falso apunta en resumed.log su carpeta y sus argumentos; otro, el agente falso claude,
# es un Claude en marcha sin conversación guardada.
printf '#!/bin/sh\nprintf "%%s %%s\\n" "$PWD" "$*" >> %q\n' "$T/resumed.log" > "$T/fake/claude-rec"
chmod +x "$T/fake/claude-rec"
resumed() {
    for _ in $(seq 50); do [ -s "$T/resumed.log" ] && break; sleep 0.1; done
    tail -n 1 "$T/resumed.log" 2>/dev/null
}
reload_pane() {  # modo
    : > "$T/resumed.log"
    env TMUX_WEB_CLAUDE_CMD="$T/fake/claude-rec" TMUX="$TMUX_VALUE" "$KIT_SCRIPT" reload "$PANE" "$@" </dev/null
}
# Cierra con `close`, como los atajos: delante de un cliente de verdad (un panel de otro tmux de
# la prueba, al que se le teclea) que contesta y al popup. Sin agente, cierra sin preguntar.
# No imprime nada si close sale con 0.
tmv() { tmux -L twbwtv -f /dev/null "$@"; }
tmv new-session -d -s holder
close_yes() {  # pane|window|session id
    local client pid asked=""
    tmv new-session -d -s v -x 80 -y 24 "env -u TMUX -u TMUX_PANE TERM=xterm-256color tmux -u -L $SOCKET -f /dev/null attach -t main"
    wait_clients 1
    client="$(tm list-clients -F '#{client_name}' | head -1)"
    env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" close "$1" "$2" "$client" >/dev/null &
    pid=$!
    for _ in $(seq 100); do
        kill -0 "$pid" 2>/dev/null || break
        if [ -z "$asked" ] && tmv capture-pane -p -t v: | grep -qF '(y/n)'; then
            sleep 0.2
            tmv send-keys -t v: y
            asked=1
        fi
        sleep 0.1
    done
    # Un popup sin contestar se cierra al irse su cliente, y close termina.
    tmv kill-session -t =v 2>/dev/null || true
    wait "$pid" || echo "close salió con error"
    for _ in $(seq 50); do [ -z "$(tm list-clients 2>/dev/null)" ] && break; sleep 0.1; done
}
close_pane() {
    close_yes pane "$PANE"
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

# ------------------------------------------------------------ agy
# agy (Antigravity CLI) no usa los hooks de Claude: host-kit/agy-hook.sh traduce los suyos a
# los verbos de tmux-window-title.sh y host-kit/agy-statusline.sh (su status line) avisa de lo
# que los hooks no ven (un permiso por confirmar, Esc, una conversación reanudada). Los JSON
# tienen la forma de los que capturó agy 1.6.1, con carpetas genéricas. El panel tiene que
# tener un agy corriendo (el agente falso agy): agy no avisa al salir, así que el kit no cree el
# estado de un agy que ya no corre en el panel.
KIT_AGY_HOOK="$REPO/host-kit/agy-hook.sh"
KIT_AGY_SL="$REPO/host-kit/agy-statusline.sh"
# El vigilante de agy mira cada 2 s si agy sigue en el panel; la prueba, cada 0,3 s.
export TWB_AGY_WATCH_INTERVAL=0.3
AGY_CONV=f22e01a2-453e-4e3a-b1db-c161a7f41730
AGY_CWD=/home/dev/shop
AGY_TRANSCRIPT="$T/agy/transcript_full.jsonl"
AGY_PROMPT='arregla el login en el móvil, que no guarda la sesión'
mkdir -p "$T/agy"

# El transcript de la conversación: lo último que dijo agy es el content del último
# PLANNER_RESPONSE que lo tiene (el turno cancelado de después no lo tiene).
agy_transcript() {  # último mensaje
    {
        jq -nc --arg p "$AGY_PROMPT" '{step_index: 0, source: "USER_EXPLICIT", type: "USER_INPUT", status: "DONE", content: ("<USER_REQUEST>\n" + $p + "\n</USER_REQUEST>")}'
        jq -nc '{step_index: 1, source: "MODEL", type: "PLANNER_RESPONSE", status: "DONE", content: "Voy a mirarlo."}'
        jq -nc '{step_index: 2, source: "MODEL", type: "RUN_COMMAND", status: "DONE"}'
        jq -nc --arg m "$1" '{step_index: 3, source: "MODEL", type: "PLANNER_RESPONSE", status: "DONE", content: $m}'
        jq -nc '{step_index: 4, source: "MODEL", type: "PLANNER_RESPONSE", status: "CANCELED", thinking: "Planning the next step."}'
    } > "$AGY_TRANSCRIPT"
}
agy_event() {  # evento [filtro de jq]: el JSON de un hook
    jq -nc --arg ev "$1" --arg conv "$AGY_CONV" --arg cwd "$AGY_CWD" --arg tp "$AGY_TRANSCRIPT" --arg p "$AGY_PROMPT" \
        '{artifactDirectoryPath: ("/home/dev/.gemini/antigravity-cli/brain/" + $conv), conversationId: $conv, cwd: $cwd,
          hookEventName: $ev, lastUserInput: $p, modelName: "gemini-4-neon-high", rootConversationId: $conv,
          transcriptPath: $tp, workspacePaths: [$cwd]}' | jq -c "${2:-.}"
}
agy_stop() {  # fullyIdle (true|false) [continuationActive]
    agy_event Stop ". + {continuationActive: ${2:-false}, error: \"\", executionNum: 0, fullyIdle: $1, terminationReason: \"NO_TOOL_CALL\"}"
}
agy_tool() {  # evento herramienta argumentos-JSON
    agy_event "$1" ". + {stepIdx: 10, toolCall: {id: \"call_1\", name: \"$2\", args: $3}}"
}
agy_cmd_args() {  # orden [resumen]
    jq -nc --arg c "$1" --arg s "${2:-Run a command}" '{CommandLine: $c, WaitMsBeforeAsync: 10000, toolSummary: $s}'
}
AGY_QUESTION_ARGS='{"questions":[{"is_multi_select":false,"options":["Red","Blue"],"question":"Do you prefer red or blue?"}]}'
agy_status() {  # agent_state [true: confirmación pendiente] [título de la conversación]
    jq -nc --arg conv "$AGY_CONV" --arg cwd "$AGY_CWD" --arg st "$1" --arg pending "${2:-false}" --arg title "${3:-}" \
        '{cwd: $cwd, session_id: $conv, conversation_id: $conv,
          transcript_path: "/home/dev/.gemini/antigravity/brain/none/.system_generated/logs/transcript.jsonl",
          model: {id: "Gemini Neon (High)", display_name: "Gemini Neon (High)", effort: "high"},
          workspace: {current_dir: $cwd, project_dir: $cwd}, version: "1.6.1",
          context_window: {total_input_tokens: 22936, total_output_tokens: 645, context_window_size: 1048576,
                           used_percentage: 4.4, remaining_percentage: 95.6,
                           current_usage: {input_tokens: 18658, output_tokens: 113, cache_creation_input_tokens: 0, cache_read_input_tokens: 0}},
          product: "antigravity", agent_state: $st, cycle_mode: "auto", sandbox: {enabled: false}, terminal_width: 140}
         + (if $title != "" then {conversation_title: $title} else {} end)
         + (if $pending == "true" then {tool_confirmation_pending: true} else {} end)'
}

agy_hook() {  # evento JSON: deja en HOOK_OUT lo que imprime y en HOOK_CODE su código de salida
    HOOK_CODE=0
    HOOK_OUT="$(printf '%s' "$2" | env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_AGY_HOOK" "$1" 2>/dev/null)" || HOOK_CODE=$?
}
agy_line() {  # JSON de la status line: deja en LINE_OUT lo que dibuja y en LINE_CODE su código de salida
    LINE_CODE=0
    LINE_OUT="$(printf '%s' "$1" | env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_AGY_SL" 2>/dev/null)" || LINE_CODE=$?
}
new_agy() {  # un tmux nuevo con un agy corriendo en el panel
    new_server
    tm respawn-pane -k -t "$PANE" -c "$HOME" "$T/fake/agy 600"
    for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = agy ] && break; sleep 0.1; done
    agy_transcript "Listo."
}
agy_state() { cut -f1 "$(state_file)" 2>/dev/null || echo 'sin estado'; }
agy_icon() { pane_option @pane_icon; }
hub_lines() { wc -l < "$T/hub.log" | tr -d ' '; }
wait_notice() {  # nº de avisos de antes: espera a uno nuevo
    for _ in $(seq 50); do [ "$(hub_lines)" -gt "$1" ] && return 0; sleep 0.1; done
    return 0
}
last_notice() { tail -n 1 "$T/hub.log" | jq -r '"\(.state)|\(.message)"' 2>/dev/null || echo 'sin aviso'; }
injected() { printf '%s' "$HOOK_OUT" | jq -r '.injectSteps[0].systemMessage.systemMessage // empty' 2>/dev/null | tr '\n' ' '; }
agy_file() { printf '%s' "$(state_file).$1"; }
alive() { [ -n "${1:-}" ] && [ "$1" != 0 ] && kill -0 "$1" 2>/dev/null && echo vivo || echo muerto; }
watch_pid() { cat "$(agy_file agywatch)" 2>/dev/null || true; }
wait_until() {  # hasta 8 s a que la orden $@ salga con 0
    for _ in $(seq 80); do "$@" && return 0; sleep 0.1; done
    return 1
}
dead() { [ "$(alive "$1")" = muerto ]; }
not_agy() { [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" != agy ]; }

echo "agy empieza una conversación nueva (SessionStart) en una máquina sin token de mensajes"
new_agy
avisos_antes="$(hub_lines)"
agy_hook SessionStart "$(agy_event SessionStart)"
expect "…termina bien" "$HOOK_CODE" '^0$'
expect "…responde con un solo injectSteps con un systemMessage" \
    "$(printf '%s' "$HOOK_OUT" | jq -c '[(.injectSteps | length), (.injectSteps[0].systemMessage.systemMessage | type)]' 2>/dev/null || echo 'no es JSON')" '^\[1,"string"\]$'
expect "…y nada más: ni el formato de los hooks de Claude" \
    "$(printf '%s' "$HOOK_OUT" | jq -c 'keys' 2>/dev/null)" '^\["injectSteps"\]$'
expect "…con las rutas como enlaces Markdown a la ruta absoluta" "$(injected)" 'Markdown link.*absolute path'
expect "…sin hablar de mensajes entre agentes (no hay token)" "[$(injected | grep -c 'twb-agent.sh' || true)]" '^\[0\]$'
expect "…y con la instrucción de titular la ventana" "$(injected)" 'tmux rename-window -t "\$TMUX_PANE"'
expect "…el panel queda con @agent agy, su conversación y su carpeta" "$(agent_options)" "^agy[|]$AGY_CONV[|]$AGY_CWD\$"
expect "…el fichero de estado lleva busy, el nombre y la conversación, y <panel>.agent el agente" \
    "$(tr '\t' '|' < "$(state_file)")|$(cat "$(state_file).agent")" "^busy[|]shop[|]$AGY_CONV[|]agy\$"
expect "…el panel muestra 🔨" "$(agy_icon)" '^🔨$'
expect "…la ventana queda fijada y marcada como título generado" "$(win_option @name_pinned)$(win_option @name_auto)" '^11$'
sleep 0.3
expect "…y no avisa al hub" "$(( $(hub_lines) - avisos_antes ))" '^0$'

echo "agy empieza una conversación nueva en una máquina con token de mensajes"
new_agy
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
agy_hook SessionStart "$(agy_event SessionStart)"
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
expect "…le dice que puede escribir a otros agentes y cómo aprenderlo, con la ruta entera" "$(injected)" "message.*agents.*\"$AGENT_CMD\" help"
expect "…y que para abrir otro use launch, no ssh ni tmux" "$(injected)" "\"$AGENT_CMD\" launch.*instead of ssh or tmux"
expect "…sin perder lo de las rutas ni el título" "$(injected)" 'Markdown link.*tmux rename-window'
expect "…en un solo mensaje" "$(printf '%s' "$HOOK_OUT" | jq '.injectSteps | length' 2>/dev/null)" '^1$'
expect "…y nombra a los agentes con los que puede hablar: Claude Code, Antigravity y Copilot CLI" "$(injected)" 'agents \(Claude Code, Antigravity or Copilot CLI\)'

echo "agy empieza una conversación en una ventana que el dueño nombró"
new_agy
hook rename "$(window_of_pane)" api </dev/null
agy_hook SessionStart "$(agy_event SessionStart)"
expect "…el mensaje lleva las rutas" "$(injected)" 'Markdown link'
expect "…pero no la instrucción de titular" "[$(injected | grep -c 'rename-window' || true)]" '^\[0\]$'
expect "…y la ventana sigue llamándose api" "$(tm display-message -p -t "$PANE" '#W')" '^api$'

echo "agy empieza una conversación con los títulos apagados desde el panel"
new_agy
tm set-option -g @twb_window_titles_off 1
agy_hook SessionStart "$(agy_event SessionStart)"
expect "…no pide el título" "[$(injected | grep -c 'rename-window' || true)]" '^\[0\]$'
expect "…ni fija la ventana" "$(win_option @name_pinned)|" '^[|]$'

echo "agy empieza una conversación con un comando suelto como primer mensaje"
new_agy
agy_hook SessionStart "$(agy_event SessionStart '. + {lastUserInput: "/model"}')"
expect "…no pide el título" "[$(injected | grep -c 'rename-window' || true)]" '^\[0\]$'

echo "agy empieza una invocación (PreInvocation)"
new_agy
agy_line "$(agy_status idle)"
expect "…con la status line sola, el panel queda en idle" "$(agy_state)|$(agy_icon)" '^idle[|]🤖$'
mkdir -p "$(dirname "$(pause_file)")"
echo '{"background_tasks":[]}' > "$(pause_file)"
agy_hook PreInvocation "$(agy_event PreInvocation '. + {initialNumSteps: 1, invocationNum: 0}')"
expect "…responde {} y termina bien" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
expect "…el panel pasa a 🔨" "$(agy_state)|$(agy_icon)" '^busy[|]🔨$'
expect "…y quita la pausa pendiente" "$([ -e "$(pause_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'
agy_hook PostInvocation "$(agy_event PostInvocation '. + {initialNumSteps: 1, invocationNum: 0}')"
expect "…PostInvocation no cambia nada y responde {}" "$HOOK_OUT $HOOK_CODE $(agy_state)" '^\{\} 0 busy$'

pre_agy() {  # herramienta argumentos-JSON: deja en HOOK_OUT lo que imprime el hook PreToolUse
    agy_hook PreToolUse "$(agy_tool PreToolUse "$1" "$2")"
}
approved() { printf '%s' "$HOOK_OUT" | jq -c . 2>/dev/null || echo 'no es JSON'; }

echo "agy ejecuta la orden exacta de renombrar su ventana"
new_agy
agy_line "$(agy_status idle)"
pre_agy run_command "$(agy_cmd_args "$RENAME_CMD 'Login en el móvil'" "Rename the tmux window")"
expect "…el hook la aprueba con la forma de agy" "$(approved) $HOOK_CODE" '^\{"decision":"auto_approve"\} 0$'
expect "…y el panel pasa a 🔨" "$(agy_state)" '^busy$'
pre_agy run_command "$(agy_cmd_args "$RENAME_CMD 'Login en el móvil'")"
expect "…también con agy ya trabajando" "$(approved)" '^\{"decision":"auto_approve"\}$'

echo "agy ejecuta órdenes que el hook no aprueba"
pre_agy run_command "$(agy_cmd_args "$RENAME_CMD 'Login' \\; run-shell 'touch $T/no-debe-existir'")"
expect "…un renombrado encadenado con otra orden de tmux: {}" "$(approved) $HOOK_CODE" '^\{\} 0$'
pre_agy run_command "$(agy_cmd_args "git status")"
expect "…otra orden: {}" "$(approved)" '^\{\}$'
pre_agy write_to_file "$(agy_cmd_args "$RENAME_CMD 'Login'")"
expect "…otra herramienta con la misma orden: {}" "$(approved)" '^\{\}$'

echo "agy ejecuta twb-agent.sh"
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" list")"
expect "…una forma de su ayuda se aprueba" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" send dev-box:%3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG")"
expect "…un send con su here-document también" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" send mac 'api' 'tests de «pago»' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG")"
expect "…y uno a una ventana por su nombre" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" machines 'shop'")"
expect "…machines, con su carpeta" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" launch mac 'shop' 'Pagos' --worktree 'feature/pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG")"
expect "…y un launch con sus opciones" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" launch mac \"shop\" 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG")"
expect "…con un nombre entre comillas dobles, no" "$(approved)" '^\{\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" send 4.3 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG")"
expect "…un send por el número de la lista" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" launch --space 3 'Pagos' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG")"
expect "…y un launch en un espacio por su número" "$(approved)" '^\{"decision":"auto_approve"\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" launch --space 3 \"Pagos\" <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG")"
expect "…con el título entre comillas dobles, no" "$(approved)" '^\{\}$'
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
pre_agy run_command "$(agy_cmd_args "tmux new-window claude")"
expect "…abrir un agente por fuera de twb se le niega, con su formato" "$(approved)" '^\{"decision":"deny","reason":".*twb-agent.sh\\" launch.*\}$'
pre_agy run_command "$(agy_cmd_args "tmux -S $T/otro.sock new-session -d claude")"
expect "…en un tmux aparte, no" "$(approved)" '^\{\}$'
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" send mac \"\$(touch $T/nada)\" 'tests' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG")"
expect "…con un nombre que la shell expandiría, no" "$(approved)" '^\{\}$'
pre_agy run_command "$(agy_cmd_args "\"$AGENT_CMD\" list; rm -rf $T/nada")"
expect "…una orden encadenada después, no" "$(approved)" '^\{\}$'

# jq 1.6 sale con 0 con -e cuando no hay entrada (desde la 1.7, con 4): quien mirase solo su
# código tomaría por un sí que «tool pre» no responda nada. Un jq que lo imita.
mkdir -p "$T/jq16"
cat > "$T/jq16/jq" <<EOF
#!/bin/sh
case "\$1" in
    -e|-ce)
        in="\$(cat)"
        [ -n "\$in" ] || exit 0
        printf '%s\n' "\$in" | "$(command -v jq)" "\$@" ;;
    *) exec "$(command -v jq)" "\$@" ;;
esac
EOF
chmod +x "$T/jq16/jq"
with_jq16() { local -x PATH="$T/jq16:$PATH"; "$@"; }

echo "agy con un jq que sale con 0 sin entrada: solo aprueba lo que el kit permite"
with_jq16 pre_agy run_command "$(agy_cmd_args "rm -rf build")"
expect "…una orden cualquiera no se aprueba: {}" "$(approved) $HOOK_CODE" '^\{\} 0$'
with_jq16 pre_agy view_file '{"AbsolutePath":"/home/dev/shop/notas.md"}'
expect "…ni una herramienta que no es una orden" "$(approved)" '^\{\}$'
with_jq16 pre_agy run_command "$(agy_cmd_args "$RENAME_CMD 'Login'")"
expect "…y la de renombrar la ventana se sigue aprobando" "$(approved)" '^\{"decision":"auto_approve"\}$'
agy_hook Stop "$(agy_stop true)"  # un estado que un PreInvocation cambiaría
with_jq16 agy_hook PreInvocation ""
expect "…y un hook sin entrada no cambia nada: {}" "$(approved) $HOOK_CODE $(agy_state)" '^\{\} 0 done$'

echo "agy hace una pregunta (ask_question)"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
avisos_antes="$(hub_lines)"
pre_agy ask_question "$AGY_QUESTION_ARGS"
wait_notice "$avisos_antes"
expect "…responde {}" "$(approved)" '^\{\}$'
expect "…el panel pasa a 🙋" "$(agy_state)|$(agy_icon)" '^question[|]🙋$'
expect "…y el hub recibe un aviso con el texto de la pregunta" "$(last_notice)" '^question[|]Do you prefer red or blue[?]$'
agy_hook PostToolUse "$(agy_tool PostToolUse ask_question "$AGY_QUESTION_ARGS")"
expect "…al responder, el panel vuelve a 🔨" "$(agy_state)|$(agy_icon)" '^busy[|]🔨$'

echo "agy termina un turno con trabajo pendiente (un Stop con fullyIdle false)"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
avisos_antes="$(hub_lines)"
agy_hook Stop "$(agy_stop false)"
sleep 0.5
expect "…responde {} y termina bien" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
expect "…el panel sigue en 🔨" "$(agy_state)|$(agy_icon)" '^busy[|]🔨$'
expect "…sin aviso al hub" "$(( $(hub_lines) - avisos_antes ))" '^0$'
expect "…y deja el registro de la pausa" "$([ -e "$(pause_file)" ] && echo 'está' || echo 'no está')" '^está$'
agy_hook Stop "$(agy_stop true true)"
expect "…con una continuación activa también es una pausa" "$(agy_state)" '^busy$'

echo "agy cierra el turno de verdad (Stop con fullyIdle true)"
agy_transcript "Tests en verde."
avisos_antes="$(hub_lines)"
agy_hook Stop "$(agy_stop true)"
wait_notice "$avisos_antes"
expect "…el panel pasa a ✅" "$(agy_state)|$(agy_icon)" '^done[|]✅$'
expect "…el hub recibe un aviso con el último mensaje" "$(last_notice)" '^done[|]Tests en verde[.]$'
expect "…y la pausa desaparece" "$([ -e "$(pause_file)" ] && echo 'sigue' || echo 'no está')" '^no está$'

echo "agy cierra el turno y el hub tarda en responder al aviso (los hooks de agy nunca lo bloquean)"
agy_transcript "Listo, sin esperar."
avisos_antes="$(hub_lines)"
echo 3000 > "$T/hub.delay"
HOOK_STARTED="$(node -e 'console.log(Date.now())')"
agy_hook Stop "$(agy_stop true)"
HOOK_MS=$(( $(node -e 'console.log(Date.now())') - HOOK_STARTED ))
rm -f "$T/hub.delay"
expect "…el hook vuelve antes de que el hub conteste (menos de 1,5 s, con 3 s de espera)" \
    "$([ "$HOOK_MS" -lt 1500 ] && echo 'vuelve a tiempo' || echo "tardó $HOOK_MS ms")" '^vuelve a tiempo$'
expect "…y termina bien" "$HOOK_CODE" '^0$'
wait_notice "$avisos_antes"
expect "…el aviso llega al hub" "$(last_notice)" '^done[|]Listo, sin esperar[.]$'

echo "agy cierra el turno con un mensaje largo"
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_transcript "$(printf 'a%.0s' $(seq 300))"
avisos_antes="$(hub_lines)"
agy_hook Stop "$(agy_stop true)"
wait_notice "$avisos_antes"
expect "…el aviso lleva 200 caracteres" "$(tail -n 1 "$T/hub.log" | jq -r '.message | length' 2>/dev/null)" '^200$'

echo "agy cierra el turno con el panel delante de una terminal"
new_agy
client attach -t main
wait_clients 1
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
avisos_antes="$(hub_lines)"
agy_hook Stop "$(agy_stop true)"
wait_notice "$avisos_antes"
expect "…el aviso va como visto y el panel pasa a 🤖" "$(tail -n 1 "$T/hub.log" | jq -r '.viewed' 2>/dev/null)|$(agy_icon)" '^true[|]🤖$'

echo "agy pide confirmar una orden (su status line lo dice)"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line "$(agy_status working)"
pre_agy run_command "$(agy_cmd_args "npm test" "Run the unit tests")"
avisos_antes="$(hub_lines)"
agy_line "$(agy_status tool_use true)"
wait_notice "$avisos_antes"
expect "…la status line termina bien y dibuja la línea" "$LINE_CODE $LINE_OUT" '^0 .*Gemini Neon'
expect "…el panel pasa a 💬" "$(agy_state)|$(agy_icon)" '^attention[|]💬$'
expect "…y el aviso nombra la herramienta y lo que va a hacer" "$(last_notice)" '^attention[|].*run_command.*Run the unit tests.*npm test'
agy_line "$(agy_status working)"
expect "…al confirmarla, el panel vuelve a 🔨" "$(agy_state)|$(agy_icon)" '^busy[|]🔨$'
agy_line "$(agy_status tool_use true)"
agy_hook PostToolUse "$(agy_tool PostToolUse run_command "$(agy_cmd_args "npm test")")"
expect "…y también si lo dice el hook PostToolUse" "$(agy_state)" '^busy$'

echo "agy hace una pregunta y su status line dice solo tool_use"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
pre_agy ask_question "$AGY_QUESTION_ARGS"
agy_line "$(agy_status tool_use)"
expect "…el panel sigue en 🙋" "$(agy_state)" '^question$'

echo "El dueño interrumpe a agy con Esc (la status line pasa a idle, sin ningún hook)"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line "$(agy_status working)"
avisos_antes="$(hub_lines)"
agy_line "$(agy_status idle)"
sleep 1.7
expect "…el panel pasa a 🤖" "$(agy_state)|$(agy_icon)" '^idle[|]🤖$'
expect "…sin aviso al hub" "$(( $(hub_lines) - avisos_antes ))" '^0$'

echo "Un comando de agy pasa a segundo plano (Stop con fullyIdle false y la status line en idle)"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line "$(agy_status working)"
agy_hook Stop "$(agy_stop false)"
avisos_antes="$(hub_lines)"
agy_line "$(agy_status idle)"
sleep 1.7
expect "…el panel sigue en 🔨" "$(agy_state)|$(agy_icon)" '^busy[|]🔨$'
expect "…sin aviso al hub" "$(( $(hub_lines) - avisos_antes ))" '^0$'
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line "$(agy_status working)"
agy_hook Stop "$(agy_stop true)"
agy_line "$(agy_status idle)"
sleep 1.7
expect "…y cuando agy cierra el turno de verdad, el panel queda en ✅ (la status line no lo rebaja)" "$(agy_state)|$(agy_icon)" '^done[|]✅$'

echo "La status line pasa a idle y agy empieza otro turno antes de un segundo"
new_agy
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line "$(agy_status working)"
agy_line "$(agy_status idle)"
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line "$(agy_status working)"
sleep 1.7
expect "…el panel sigue en 🔨" "$(agy_state)" '^busy$'

# Una status line que no cambia (agy la repinta hasta cada 300 ms) solo dibuja: ni un
# verbo del kit ni una llamada a tmux. Un tmux falso delante en el PATH apunta cada llamada.
mkdir -p "$T/spy"
# Las del vigilante de agy (un proceso suyo, que mira cada pocas décimas) no son de la status line.
printf '#!/bin/sh\ncase "$(ps -o args= -p "$PPID" 2>/dev/null)" in *agy-watch-loop*) ;; *) printf "%%s\\n" "$*" >> %q ;; esac\nexec %q "$@"\n' "$T/spy.log" "$(command -v tmux)" > "$T/spy/tmux"
chmod +x "$T/spy/tmux"
agy_line_spied() {  # JSON de la status line: deja en SPY_CALLS las llamadas a tmux
    : > "$T/spy.log"
    LINE_OUT="$(printf '%s' "$1" | env PATH="$T/spy:$PATH" TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_AGY_SL" 2>/dev/null)"
    SPY_CALLS="$(wc -l < "$T/spy.log" | tr -d ' ')"
}
echo "La status line de agy se repinta sin que nada haya cambiado"
new_agy
agy_line_spied "$(agy_status working)"
expect "…el primer dibujo sí avisa al kit (llama a tmux)" "$SPY_CALLS" '^[1-9]'
agy_line_spied "$(agy_status working)"
expect "…el segundo, igual, no llama a tmux" "$SPY_CALLS" '^0$'
expect "…y dibuja el modelo, la carpeta y el contexto" "$LINE_OUT" 'Gemini Neon \(High\).*shop.*4%'
expect "…sin los límites de uso 5h y 7d, que son de Claude" "[$(printf '%s' "$LINE_OUT" | grep -cE '5h|7d' || true)]" '^\[0\]$'
agy_hook PreInvocation "$(agy_event PreInvocation)"
agy_line_spied "$(agy_status working)"
expect "…con el estado cambiado a mano y el mismo JSON, no vuelve a tocarlo" "$(agy_state)|$SPY_CALLS" '^busy[|]0$'
agy_line_spied "$(agy_status working "false" "A title")"
expect "…un JSON con otro título sí avisa al kit, que lo guarda" "$(cat "$(agy_file agytitle)" 2>/dev/null)" '^A title$'

echo "agy repinta tras recargar el panel (el estado se borró y la firma quedó)"
rm -f "$(state_file)" "$(state_file).agent"
agy_line "$(agy_status working "false" "A title")"
expect "…el panel vuelve a quedar marcado" "$(agent_options)|$(agy_state)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]idle\$"

echo "agy reanuda una conversación (solo la status line, sin SessionStart)"
new_agy
agy_line "$(agy_status idle)"
expect "…el panel queda marcado con agy, su conversación y su carpeta" "$(agent_options)" "^agy[|]$AGY_CONV[|]$AGY_CWD\$"
expect "…en idle, con el agente en <panel>.agent" "$(tr '\t' '|' < "$(state_file)")|$(cat "$(state_file).agent")|$(agy_icon)" "^idle[|]shop[|]$AGY_CONV[|]agy[|]🤖\$"
expect "…y la carpeta guardada" "$(cat "$(cwd_file)")" "^$AGY_CWD\$"

# La status line de agy trae el email de la cuenta y su cuota (los cuatro cubos). El kit
# los publica en @agent_account del panel y en @agent_quota (global, una entrada por email:
# "<email> <hora> <g5> <g5 reset> <gw> <gw reset> <t5> <t5 reset> <tw> <tw reset> <plan>", usos
# en % enteros y reinicios en segundos de epoch; un cubo que agy no da va como "- 0"; el plan es
# el plan_tier de agy, con sus espacios, hasta el final de la entrada, y "-" si agy no lo da).
# Como la status line se repinta decenas de veces por segundo, solo escribe en tmux cuando
# cambia la cuenta, el plan o algún uso, o cuando pasó un minuto desde la última vez.
AGY_FIXTURE="$REPO/server/src/fixtures/agy-statusline.json"
quota_line() {  # email [filtro de jq sobre el JSON]: la status line de agy con la cuota del fixture
    agy_status idle | jq -c --arg e "$1" --slurpfile f "$AGY_FIXTURE" '. + {email: $e, quota: $f[0].quota}' | jq -c "${2:-.}"
}
quota_option() { tm show-options -gqv @agent_quota; }
quota_file() { printf '%s' "$(state_file).agyq"; }
entry_of() {  # email: su entrada de @agent_quota
    quota_option | tr ';' '\n' | grep "^$1 " || true
}

echo "agy dice su cuenta y su cuota en la status line"
new_agy
tm set-option -g @agent_rate_limits "40 2000000000 20 2000500000 1900000000 s1@example.com"
before="$("$REAL_DATE" +%s)"
agy_line "$(jq -c '. + {agent_state: "idle", conversation_id: "'"$AGY_CONV"'", session_id: "'"$AGY_CONV"'", cwd: "'"$AGY_CWD"'"}' "$AGY_FIXTURE")"
after="$("$REAL_DATE" +%s)"
expect "…la status line sigue saliendo con 0" "$LINE_CODE" '^0$'
expect "…el panel queda con @agent_account igual al email" "$(pane_option @agent_account)" '^ana@example\.com$'
read -r q_email q_at q_g5 q_g5r q_gw q_gwr q_t5 q_t5r q_tw q_twr q_plan <<< "$(entry_of ana@example.com)"
expect "…@agent_quota lleva una sola entrada, la de ese email" "$(quota_option | tr ';' '\n' | grep -c .)" '^1$'
expect "…con los usos en % enteros (100 - lo que queda)" "$q_g5 $q_gw $q_t5 $q_tw" '^2 2 0 0$'
expect "…la hora de la lectura" "$([ "${q_at:-0}" -ge "$before" ] && [ "${q_at:-0}" -le "$after" ] && echo dentro || echo "fuera: ${q_at:-nada}")" '^dentro$'
expect "…y los reinicios, ahora más reset_in_seconds (0 donde agy no lo da)" \
    "$((${q_g5r:-0} - ${q_at:-0})) $((${q_gwr:-0} - ${q_at:-0})) ${q_t5r:-} ${q_twr:-}" '^6520 520447 0 0$'
expect "…y el plan de agy al final de la entrada, con sus espacios" "$q_plan" '^Google AI Pro$'
expect "…@agent_rate_limits, que es de Claude Code, queda como estaba" "$(tm show-options -gqv @agent_rate_limits)" '^40 2000000000 20 2000500000 1900000000 s1@example[.]com$'

echo "agy da un plan raro o no lo da"
new_agy
agy_line "$(quota_line ana@example.com '.plan_tier = "Google; AI\nPro"')"
expect "…el «;» y los saltos de línea no entran en el plan, y una entrada sigue siendo una" "$(quota_option)|$(quota_option | tr ';' '\n' | grep -c .)" '^ana@example[.]com [0-9]+ 2 [0-9]+ 2 [0-9]+ 0 0 0 0 Google AIPro[|]1$'
agy_line "$(quota_line ana@example.com 'del(.plan_tier)')"
expect "…sin plan_tier, el plan es «-»" "$(entry_of ana@example.com | awk '{print $NF}')" '^-$'
agy_line "$(quota_line ana@example.com '.plan_tier = ""')"
expect "…con un plan vacío, también «-»" "$(entry_of ana@example.com | awk '{print $NF}')" '^-$'
agy_line "$(quota_line ana@example.com '.plan_tier = "Google AI Ultra"')"
expect "…un plan que cambia se publica aunque la cuenta y los usos sigan igual" "$(entry_of ana@example.com | cut -d' ' -f11-)" '^Google AI Ultra$'

echo "agy no da algún cubo de la cuota"
new_agy
agy_line "$(quota_line ana@example.com '.quota |= del(.["3p-5h"], .["3p-weekly"])')"
read -r q_email q_at q_g5 q_g5r q_gw q_gwr q_t5 q_t5r q_tw q_twr _ <<< "$(entry_of ana@example.com)"
expect "…el cubo que falta viaja como «- 0»" "$q_g5 $q_gw $q_t5 $q_t5r $q_tw $q_twr" '^2 2 - 0 - 0$'
agy_line "$(quota_line ana@example.com '.quota["gemini-5h"] |= del(.reset_in_seconds)')"
expect "…un reinicio que agy no da queda en 0" "$(entry_of ana@example.com | awk '{print $4}')" '^0$'

echo "Dos cuentas de agy en la misma máquina"
new_agy
now="$("$REAL_DATE" +%s)"
tm set-option -g @agent_quota "viejo@example.com $((now - 8 * 86400)) 10 1 10 1 10 1 10 1;trabajo@example.com $((now - 3600)) 20 5 30 6 - 0 - 0;ana@example.com $((now - 100)) 50 5 50 5 50 5 50 5"
agy_line "$(quota_line ana@example.com)"
expect "…las de otros emails de menos de una semana se quedan, la de más de una semana se va y la del mismo email se reemplaza (la de ana, al final)" \
    "$(quota_option | tr ';' '\n' | awk '{print $1 ":" $3}' | paste -sd, -)" '^trabajo@example\.com:20,ana@example\.com:2$'
expect "…las de otros emails se quedan tal cual" "$(entry_of trabajo@example.com)" "^trabajo@example\\.com $((now - 3600)) 20 5 30 6 - 0 - 0\$"
agy_line "$(quota_line trabajo@example.com '.quota["gemini-5h"].remaining_fraction = 0.5')"
expect "…cada email tiene su entrada, la de trabajo con lo nuevo" "$(entry_of trabajo@example.com | awk '{print $3}')|$(quota_option | tr ';' '\n' | grep -c .)" '^50[|]2$'
expect "…y el panel pasa a la cuenta de trabajo" "$(pane_option @agent_account)" '^trabajo@example\.com$'

echo "agy repinta con la misma cuota"
new_agy
agy_line "$(quota_line ana@example.com)"
tm set-option -g @agent_quota "centinela"
tm set-option -p -t "$PANE" @agent_account "centinela"
agy_line "$(quota_line ana@example.com '.quota["gemini-5h"].reset_in_seconds -= 1')"
expect "…con la cuenta y los usos igual, no llama a tmux" "$(quota_option)|$(pane_option @agent_account)" '^centinela[|]centinela$'
agy_line "$(quota_line ana@example.com '.quota["gemini-weekly"].remaining_fraction = 0.5')"
expect "…con un uso distinto, publica" "$(entry_of ana@example.com | awk '{print $5}')" '^50$'
tm set-option -g @agent_quota "centinela"
q_key=''
IFS=$'\036' read -r q_key _ < "$(quota_file)"
printf '%s\036%s\n' "$q_key" "$(( $("$REAL_DATE" +%s) - 120 ))" > "$(quota_file)"
agy_line "$(quota_line ana@example.com '.quota["gemini-weekly"].remaining_fraction = 0.5')"
expect "…y pasado un minuto, publica aunque nada cambie (la hora de la lectura)" "$(entry_of ana@example.com | awk '{print $5}')" '^50$'

echo "agy sin email o sin cuota en la status line"
new_agy
agy_line "$(agy_status idle)"
expect "…sin email ni cuota, no cambia nada" "[$(quota_option)]|[$(pane_option @agent_account)]" '^\[\]\|\[\]$'
agy_line "$(quota_line ana@example.com 'del(.quota)')"
expect "…con email y sin cuota, solo pone la cuenta del panel" "[$(quota_option)]|$(pane_option @agent_account)" '^\[\][|]ana@example\.com$'
new_agy
agy_line "$(quota_line ana@example.com 'del(.email)')"
expect "…con cuota y sin email, no publica nada: no sabe de quién es" "[$(quota_option)]|[$(pane_option @agent_account)]" '^\[\]\|\[\]$'
agy_line "$(quota_line 'dos palabras@example.com')"
expect "…un email con espacios no entra en @agent_quota" "[$(quota_option)]|[$(pane_option @agent_account)]" '^\[\]\|\[\]$'

echo "El panel de agy se olvida"
new_agy
agy_line "$(quota_line ana@example.com)"
expect "…con su cuota guardada en <panel>.agyq" "$([ -e "$(quota_file)" ] && echo está || echo falta)" '^está$'
hook clear </dev/null
expect "…clear borra también ese fichero" "$([ -e "$(quota_file)" ] && echo sigue || echo no está)" '^no está$'

echo "agy arranca y la status line aún no tiene conversación (autenticando)"
new_agy
agy_line "$(agy_status authenticating | jq -c '.conversation_id = "" | .session_id = ""')"
expect "…el panel queda marcado con agy, sin conversación" "$(agent_options)" "^agy[|][|]$AGY_CWD\$"
agy_line "$(agy_status working)"
expect "…y al conocerla, la guarda" "$(agent_options)" "^agy[|]$AGY_CONV[|]$AGY_CWD\$"

# Los hooks de agy fallan abiertos: sin jq, sin tmux o con una entrada rota responden {} y
# terminan bien; la status line termina bien también.
mkdir -p "$T/nojq"
for t in cat tmux id sleep basename dirname sed cut tr date head tail ps pgrep awk mkdir rm; do
    [ -e "$T/nojq/$t" ] || ln -s "$(command -v "$t")" "$T/nojq/$t" 2>/dev/null || true
done
echo "agy ejecuta un hook de la máquina sin jq"
new_agy
for ev in SessionStart PreInvocation PreToolUse PostToolUse PostInvocation Stop; do
    OUT="$(printf '%s' "$(agy_tool "$ev" run_command "$(agy_cmd_args "$RENAME_CMD 'Login'")")" |
        env PATH="$T/nojq" TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_AGY_HOOK" "$ev" 2>/dev/null)" && CODE=0 || CODE=$?
    expect "…$ev: {} y termina bien" "$OUT $CODE" '^\{\} 0$'
done
OUT="$(printf '%s' "$(agy_status idle)" | env PATH="$T/nojq" TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_AGY_SL" 2>/dev/null)" && CODE=0 || CODE=$?
expect "…la status line termina bien" "$CODE" '^0$'
expect "…y el panel no se ha tocado" "$([ -e "$(state_file)" ] && echo 'lo toca' || echo 'no')" '^no$'

echo "agy ejecuta un hook fuera de tmux, con una entrada rota o con un evento desconocido"
for ev in SessionStart PreToolUse Stop; do
    OUT="$(printf '%s' "$(agy_event "$ev")" | env -u TMUX -u TMUX_PANE "$KIT_AGY_HOOK" "$ev" 2>/dev/null)" && CODE=0 || CODE=$?
    expect "…$ev fuera de tmux: {} y termina bien" "$OUT $CODE" '^\{\} 0$'
done
agy_hook PreToolUse 'esto no es JSON {'
expect "…una entrada que no es JSON: {} y termina bien" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
agy_hook Stop ''
expect "…una entrada vacía: {} y termina bien" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
agy_hook SubagentStart "$(agy_event SubagentStart)"
expect "…un evento que el kit no conoce: {} y termina bien" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
OUT="$(printf '%s' "$(agy_status idle)" | env -u TMUX -u TMUX_PANE "$KIT_AGY_SL" 2>/dev/null)" && CODE=0 || CODE=$?
expect "…la status line fuera de tmux dibuja y termina bien" "$CODE $OUT" '^0 .*Gemini Neon'

# El título de la ventana: la instrucción del primer mensaje la pide en SessionStart; si agy no
# renombra la ventana, el Stop del primer turno usa el título que agy dio a la conversación
# (conversation_title, en inglés) recortado a una palabra entera de 30 caracteres como mucho.
first_turn() {  # título de la conversación (vacío: ninguno)
    agy_hook SessionStart "$(agy_event SessionStart)"
    agy_line "$(agy_status working "false" "$1")"
}
end_turn() { agy_hook Stop "$(agy_stop true)"; }
window_name() { tm display-message -p -t "$PANE" '#W'; }

echo "agy no renombra la ventana en el primer turno de una conversación nueva"
new_agy
first_turn "Fix mobile login session"
expect "…antes de que acabe el turno, la ventana se llama como el kit la nombró" "$(window_name)" '^shop$'
end_turn
expect "…al acabar, se llama como el título de agy" "$(window_name)" '^Fix mobile login session$'
expect "…y sigue fijada y marcada como título generado" "$(win_option @name_pinned)$(win_option @name_auto)" '^11$'
tm rename-window -t "$PANE" 'Otro título'
agy_hook PreInvocation "$(agy_event PreInvocation)"
end_turn
expect "…y no vuelve a renombrarla en el turno siguiente" "$(window_name)" '^Otro título$'

echo "El título de agy es más largo de 30 caracteres"
new_agy
first_turn "Fix the mobile login session expiry bug"
end_turn
expect "…se recorta en una palabra entera" "$(window_name)" '^Fix the mobile login session$'
new_agy
first_turn "Refactor the checkout flow for mobile"
end_turn
expect "…y si el corte cae justo tras una palabra, la conserva" "$(window_name)" '^Refactor the checkout flow for$'
new_agy
first_turn "Internationalization-and-localization-refactoring"
end_turn
expect "…una sola palabra de más de 30 caracteres se corta a 30" "$(window_name)" '^Internationalization-and-local$'

echo "agy renombra su ventana durante el primer turno"
new_agy
first_turn "Fix mobile login session"
tm rename-window -t "$PANE" 'Login en el móvil'
end_turn
expect "…el Stop respeta el nombre que puso" "$(window_name)" '^Login en el móvil$'

echo "El dueño renombra la ventana a mano durante el primer turno"
new_agy
first_turn "Fix mobile login session"
hook rename "$(window_of_pane)" api </dev/null
end_turn
expect "…el Stop respeta el nombre del dueño" "$(window_name)" '^api$'

echo "Una ventana que el dueño nombró antes de la conversación"
new_agy
hook rename "$(window_of_pane)" deploy </dev/null
first_turn "Fix mobile login session"
end_turn
expect "…el Stop no la renombra" "$(window_name)" '^deploy$'

echo "Con los títulos apagados desde el panel"
new_agy
tm set-option -g @twb_window_titles_off 1
first_turn "Fix mobile login session"
end_turn
expect "…el Stop no renombra la ventana" "$(window_name)" '^shop$'

echo "Una conversación reanudada (sin SessionStart)"
new_agy
agy_line "$(agy_status idle "false" "Fix mobile login session")"
agy_hook PreInvocation "$(agy_event PreInvocation)"
end_turn
expect "…no se pide ni se pone título" "$(window_name)|$(win_option @name_pinned)" '^shop[|]$'

echo "agy aún no ha titulado la conversación cuando acaba el primer turno"
new_agy
first_turn ""
end_turn
expect "…la ventana conserva su nombre" "$(window_name)" '^shop$'

echo "La sesión de agy se cierra (clear)"
new_agy
first_turn "Fix mobile login session"
pre_agy run_command "$(agy_cmd_args "npm test" "Run the unit tests")"
wpid="$(watch_pid)"
hook clear </dev/null
left=""
for f in "" .agent .cwd .title .pause .since .agysl .agyq .agytitle .agyask .lasttool .agywatch; do
    [ -e "$(state_file)$f" ] && left="$left ${f:-state}"
done
expect "…borra el estado y todos los ficheros del adaptador" "[$left]" '^\[\]$'
wait_until dead "${wpid:-0}" || true
expect "…y el vigilante, sin su fichero, termina" "$(alive "${wpid:-0}")" '^muerto$'

# agy no avisa al salir: ningún hook corre. Lo que queda es el estado de un agy que ya no
# está, y refresh lo quita cuando el árbol de procesos del panel no tiene ningún agy. El
# estado de un Claude Code, que puede correr bajo una shell sin control de trabajos, se queda.
echo "agy sale y el panel vuelve a la shell (sin ningún hook)"
new_agy
first_turn "Fix mobile login session"
expect "…con agy corriendo, el panel está marcado" "$(agent_options)|$(agy_state)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]busy\$"
hook refresh </dev/null
expect "…un refresh con agy corriendo no toca nada" "$(agent_options)|$(agy_state)|$(agy_icon)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]busy[|]🔨\$"
kill_watchers  # aquí lo que se prueba es refresh, no el vigilante
tm respawn-pane -k -t "$PANE" -c "$HOME" sh
for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" != agy ] && break; sleep 0.1; done
hook refresh </dev/null
expect "…refresh quita @agent, @agent_session, @agent_cwd e icono" "$(agent_options)|$(agy_icon)|" '^[|][|][|][|]$'
left=""
for f in "" .agent .cwd .title .agysl .agyq .agytitle .agyask .lasttool; do
    [ -e "$(state_file)$f" ] && left="$left ${f:-state}"
done
expect "…y borra su estado y sus ficheros" "[$left]" '^\[\]$'
expect "…y el icono de la ventana" "$(win_option @win_state)|" '^[|]$'

echo "agy sale y el panel vuelve a la shell: refresh-all"
new_agy
agy_line "$(agy_status idle)"
kill_watchers  # aquí lo que se prueba es refresh-all, no el vigilante
tm respawn-pane -k -t "$PANE" -c "$HOME" sh
for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" != agy ] && break; sleep 0.1; done
hook refresh-all </dev/null
expect "…también se queda sin estado" "$(agent_options)|$(agy_state)" '^[|][|][|]sin estado$'

echo "agy corre bajo una shell que no se reemplaza por él"
new_agy
tm respawn-pane -k -t "$PANE" -c "$HOME" "sh -c '$T/fake/agy 600; true'"
sleep 0.5
agy_line "$(agy_status idle)"
hook refresh </dev/null
expect "…su estado se queda: el árbol del panel tiene un agy" "$(agent_options)|$(agy_state)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]idle\$"

# El vigilante de agy (D3): agy no avisa al salir, y el kit solo se entera con un evento de tmux
# (el foco, el cierre del panel), que puede tardar horas. Lo arranca SessionStart, o la status
# line si ningún vigilante tiene el panel (<panel>.agywatch guarda su pid); cada
# TWB_AGY_WATCH_INTERVAL segundos mira si el árbol de procesos del panel tiene un agy y, cuando
# no, borra la marca, el estado y los ficheros del adaptador y refresca el icono de la ventana.
agy_unmarked() { [ ! -e "$(state_file)" ] && [ -z "$(pane_option @agent)" ]; }
adapter_files_left() {
    local f left=""
    for f in "" .agent .cwd .since .pause .title .agysl .agyq .agytitle .agyask .lasttool .agywatch; do
        [ -e "$(state_file)$f" ] && left="$left ${f:-state}"
    done
    printf '[%s]' "$left"
}
back_to_shell() {  # agy sale y el panel pasa a una shell, sin ningún hook
    tm respawn-pane -k -t "$PANE" -c "$HOME" "${1:-sh}"
}

echo "agy sale y no llega ningún otro evento de tmux (el vigilante)"
new_agy
first_turn "Fix mobile login session"
pid1="$(watch_pid)"
expect "…con agy corriendo, un vigilante tiene el panel" "$(alive "${pid1:-0}")" '^vivo$'
sleep 1
expect "…y no toca la marca mientras agy corre" "$(agent_options)|$(agy_state)|$(agy_icon)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]busy[|]🔨\$"
back_to_shell
wait_until agy_unmarked || true
expect "…sin hook ni refresh, el panel se queda sin @agent, sesión, carpeta, estado e icono" \
    "$(agent_options)|$(agy_state)|$(agy_icon)" '^[|][|][|]sin estado[|]$'
expect "…el icono de la ventana también" "$(win_option @win_state)|$(win_option @win_icon)" '^[|]$'
expect "…y no queda ningún fichero del adaptador, ni el del vigilante" "$(adapter_files_left)" '^\[\]$'
wait_until dead "${pid1:-0}" || true
expect "…y el vigilante terminó" "$(alive "${pid1:-0}")" '^muerto$'

echo "agy corre bajo una shell que sigue viva cuando agy sale (sin control de trabajos)"
new_agy
back_to_shell "sh -c '$T/fake/agy 3; sleep 600'"
for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" != sh ] || [ "$(pgrep -P "$(tm display-message -p -t "$PANE" '#{pane_pid}')" -x agy 2>/dev/null | wc -l)" -gt 0 ] && break; sleep 0.1; done
first_turn "Fix mobile login session"
expect "…mientras agy corre, la marca se queda aunque tmux diga otro proceso" "$(agent_options)|$(agy_state)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]busy\$"
wait_until agy_unmarked || true
expect "…cuando agy sale y la shell sigue, la marca y el estado se van" "$(agent_options)|$(agy_state)" '^[|][|][|]sin estado$'
expect "…con la shell todavía viva en el panel" "$(pgrep -P "$(tm display-message -p -t "$PANE" '#{pane_pid}')" -x sleep | wc -l | tr -d ' ')" '^1$'
kill_watchers

echo "agy empieza otra vez en un panel que ya tiene su vigilante"
new_agy
first_turn "Fix mobile login session"
pid1="$(watch_pid)"
agy_hook SessionStart "$(agy_event SessionStart)"
agy_line "$(agy_status working "false" "Another title")"
expect "…SessionStart y un cambio de la status line no lo sustituyen" "$(watch_pid)|$(alive "${pid1:-0}")" "^$pid1[|]vivo\$"
expect "…y es el único vigilante de ese panel" "$(ps -eo args= | grep -c "agy-watch-loop $PANE\$" || true)" '^1$'

echo "El vigilante de un panel murió (lo mataron a mano)"
kill "$pid1" 2>/dev/null || true
wait_until dead "$pid1" || true
agy_line "$(agy_status working "false" "Another title")"
pid2="$(watch_pid)"
expect "…la status line, aunque no cambie nada, arranca otro" "$([ "${pid2:-$pid1}" != "$pid1" ] && echo distinto || echo igual)|$(alive "${pid2:-0}")" '^distinto[|]vivo$'

echo "Los hooks y la status line de agy vuelven aunque el vigilante siga corriendo"
# Un vigilante que heredase la salida de un hook mantendría abierta la tubería de quien la lee
# (agy lee la de sus hooks y la de su status line): la prueba la lee con cat.
returns() {  # ruta del script y sus argumentos; la entrada, por stdin: ¿vuelve en menos de 5 s?
    local input hp i
    input="$(cat)"
    ( printf '%s' "$input" | env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$@" 2>/dev/null | cat > "$T/returns.out" ) &
    hp=$!
    for i in $(seq 50); do kill -0 "$hp" 2>/dev/null || break; sleep 0.1; done
    if kill -0 "$hp" 2>/dev/null; then kill "$hp" 2>/dev/null || true; echo 'sigue esperando'; else echo 'vuelve'; fi
}
new_agy
expect "…SessionStart, que arranca el vigilante, vuelve" "$(agy_event SessionStart | returns "$KIT_AGY_HOOK" SessionStart)" '^vuelve$'
expect "…con su respuesta" "$(cat "$T/returns.out")" 'injectSteps'
kill_watchers
rm -f "$(agy_file agywatch)"
expect "…el verbo agy-watch, con su salida en una tubería, también (no depende de las redirecciones de quien lo llama)" \
    "$(printf '' | returns "$KIT_SCRIPT" agy-watch)" '^vuelve$'
kill_watchers
rm -f "$(agy_file agywatch)"
expect "…la status line, que lo arranca si no hay otro, también" "$(agy_status working | returns "$KIT_AGY_SL")" '^vuelve$'
expect "…y el vigilante quedó vivo" "$(alive "$(watch_pid || echo 0)")" '^vivo$'

echo "Una status line llega después de que agy saliera"
new_agy
first_turn "Fix mobile login session"
back_to_shell
wait_until agy_unmarked || true
agy_line "$(agy_status working "false" "Late title")"
expect "…no vuelve a marcar el panel" "$(agent_options)|$(agy_state)" '^[|][|][|]sin estado$'
wait_until dead "$(watch_pid || echo 0)" || true
expect "…ni deja un vigilante" "$(adapter_files_left)" '^\[\]$'

# Reanudar un agy: al recargar el panel, al cerrarlo y en el popup de cierre (agent_resume y
# agent_of_command de lib.sh). Un agy falso que apunta en resumed.log su carpeta y sus
# argumentos va delante en el PATH de la shell que lanza reload (la shell por defecto de tmux es
# un envoltorio que lo pone: tmux no pasa a los paneles el PATH de su entorno); el agy en
# marcha del panel es el agente falso de siempre.
mkdir -p "$T/rec"
printf '#!/bin/sh\nPATH=%q:"$PATH"; export PATH\nexec /bin/sh "$@"\n' "$T/rec" > "$T/rec/sh"
chmod +x "$T/rec/sh"
printf '#!/bin/sh\nprintf "%%s %%s\\n" "$PWD" "$*" >> %q\n' "$T/resumed.log" > "$T/rec/agy"
chmod +x "$T/rec/agy"
reload_agy() {
    : > "$T/resumed.log"
    tm set-option -g default-shell "$T/rec/sh"
    env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" reload "$PANE" "$@" </dev/null
}
saved_agy() {  # deja el estado de un agy con su conversación, como lo deja la status line
    mkdir -p "$(dirname "$(state_file)")"
    printf 'idle\tshop\t%s\n' "$AGY_CONV" > "$(state_file)"
    printf 'agy\n' > "$(state_file).agent"
}
touch_agy_files() {
    for f in .cwd .since .title .agysl .agyq .agytitle .agyask .lasttool .agywatch; do : > "$(state_file)$f"; done
}

echo "Recargar un panel con la conversación de agy guardada"
new_agy
saved_agy
touch_agy_files
reload_agy
expect "…sin modo elegido, la reanuda con agy --conversation y su modo por defecto" "$(resumed)" "^$HOME --conversation $AGY_CONV\$"
left=""
for f in "" .agent .cwd .since .title .agysl .agyq .agytitle .agyask .lasttool .agywatch; do
    [ -e "$(state_file)$f" ] && left="$left ${f:-state}"
done
expect "…y borra su estado y todos los ficheros del adaptador" "[$left]" '^\[\]$'

echo "Recargar un panel con la conversación de agy guardada y el modo auto"
new_agy
saved_agy
reload_agy auto
expect "…la reanuda con agy --mode auto --conversation" "$(resumed)" "^$HOME --mode auto --conversation $AGY_CONV\$"

echo "Recargar un panel con la conversación de agy guardada saltándose los permisos"
new_agy
saved_agy
reload_agy skip
expect "…la reanuda con agy --dangerously-skip-permissions --conversation" "$(resumed)" "^$HOME --dangerously-skip-permissions --conversation $AGY_CONV\$"

echo "Recargar un panel con un agy que no guardó su conversación"
new_agy
reload_agy auto
expect "…reanuda la más reciente de su carpeta con agy --mode auto -c" "$(resumed)" "^$HOME --mode auto -c\$"
new_agy
reload_agy skip
expect "…y con el modo de saltarse los permisos, agy --dangerously-skip-permissions -c" "$(resumed)" "^$HOME --dangerously-skip-permissions -c\$"

echo "Cerrar un panel con la conversación de agy guardada"
new_agy
saved_agy
expect "…copia cómo reanudarla con agy --conversation" "$(close_pane)" "^cd ~ && agy --conversation $AGY_CONV\$"

echo "Cerrar un panel con un agy que no guardó su conversación"
new_agy
expect "…lo reconoce por su proceso y copia agy -c" "$(close_pane)" '^cd ~ && agy -c$'

echo "Cerrar una ventana con un Claude y un agy"
new_agy
tm split-window -d -t main:0 -c "$HOME" "$T/fake/claude 600"
for _ in $(seq 50); do [ "$(tm list-panes -t main:0 -F '#{pane_current_command}' | sort | paste -sd ' ' -)" = "agy claude" ] && break; sleep 0.1; done
popup="$(printf 'n' | env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" close-popup window main:0 2>/dev/null)"
expect "…el popup cuenta cada agente por su nombre" "$popup" 'Hay un Claude y un Antigravity abiertos:'
expect "…y da el comando de cada uno" "$(printf '%s' "$popup" | grep -c -e 'claude --continue' -e 'agy -c' | tr -d ' ')" '^2$'
tm kill-pane -t main:0.1
popup="$(printf 'n' | env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" close-popup window main:0 2>/dev/null)"
expect "…con solo el agy, dice «un Antigravity abierto»" "$popup" 'Hay un Antigravity abierto:'

echo "Recargar un panel cuyo agy ya salió, antes de que el kit limpiara la marca"
new_agy
saved_agy
touch_agy_files
back_to_shell
wait_until not_agy || true
expect "…el estado de agy sigue ahí (ningún vigilante lo limpió)" "$(agy_state)" '^idle$'
reload_agy
expect "…no abre ningún agy" "[$(resumed)]" '^\[\]$'
expect "…y borra la marca y sus ficheros" "$(agent_options)|$(adapter_files_left)" '^[|][|][|]\[\]$'

echo "Cerrar con un panel cuyo agy ya salió y un Claude vivo"
new_agy
saved_agy
tm split-window -d -t main:0 -c "$HOME" "$T/fake/claude 600"
back_to_shell
for _ in $(seq 50); do [ "$(tm list-panes -t main:0 -F '#{pane_current_command}' | sort | paste -sd ' ' -)" = "claude sh" ] && break; sleep 0.1; done
popup="$(printf 'n' | env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" close-popup window main:0 2>/dev/null)"
expect "…el popup cuenta solo al Claude" "$popup" 'Hay un Claude abierto:'
expect "…y no nombra a Antigravity ni da un agy --conversation" "$(printf '%s' "$popup" | grep -c -e Antigravity -e 'agy --conversation' | tr -d ' ')" '^0$'
new_agy
saved_agy
back_to_shell
wait_until not_agy || true
expect "…cerrar el panel solo no copia ningún comando" "[$(close_pane)]" '^\[\]$'

echo "Un Claude Code corre bajo una shell, sin control de trabajos"
new_server
printf '{"session_id":"s1","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba
hook refresh </dev/null
expect "…un refresh no le quita el estado ni el agente" "$(agent_options)|$(tr '\t' '|' < "$(state_file)")" "^claude[|]s1[|]$CWD_A[|]idle[|]prueba[|]s1\$"
hook refresh-all </dev/null
expect "…ni refresh-all" "$(agent_options)|$(agy_icon)" "^claude[|]s1[|]$CWD_A[|]🤖\$"

# ------------------------------------------------------------ Copilot CLI
# Copilot CLI no tiene un hook al arrancar (su SessionStart llega con el primer mensaje), pero
# pone el título de su panel al abrirse: pane-title-changed lo marca 🤖. Su adaptador
# (copilot-hook.sh) traduce los eventos a los verbos del kit, y agent_resume sabe reanudarlo.
KIT_COPILOT_HOOK="$REPO/host-kit/copilot-hook.sh"
COPILOT_CONV=6f1c2d3e-4a5b-4c6d-8e7f-90123456789a
COPILOT_CWD=/home/dev/shop
COPILOT_TRANSCRIPT="$T/copilot/events.jsonl"
mkdir -p "$T/copilot"
copilot_transcript() {  # último mensaje
    {
        jq -nc --arg p "arregla el login" '{type: "user.message", data: {content: $p}}'
        jq -nc '{type: "assistant.message", data: {content: "Voy a mirarlo."}}'
        jq -nc --arg m "$1" '{type: "assistant.message", data: {content: $m}}'
    } > "$COPILOT_TRANSCRIPT"
}
copilot_hook() {  # evento JSON: deja en HOOK_OUT lo que imprime y en HOOK_CODE su código
    HOOK_CODE=0
    HOOK_OUT="$(printf '%s' "$2" | env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_COPILOT_HOOK" "$1" 2>/dev/null)" || HOOK_CODE=$?
}
copilot_event() {  # evento [filtro de jq]
    jq -nc --arg ev "$1" --arg conv "$COPILOT_CONV" --arg cwd "$COPILOT_CWD" --arg tp "$COPILOT_TRANSCRIPT" \
        '{session_id: $conv, cwd: $cwd, timestamp: 0, transcript_path: $tp}' | jq -c "${2:-.}"
}
new_copilot() {  # un tmux nuevo con un copilot falso corriendo y su título
    new_server
    tm respawn-pane -k -t "$PANE" -c "$HOME" "$T/fake/copilot 600"
    for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = copilot ] && break; sleep 0.1; done
    tm select-pane -t "$PANE" -T 'GitHub Copilot'
    copilot_transcript "Listo."
}

echo "Copilot CLI abre su panel y pone el título (pane-title-changed)"
new_copilot
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null
expect "…el panel pasa a 🤖 con su agente copilot y su carpeta" \
    "$(tr '\t' '|' < "$(state_file)")|$(cat "$(state_file).agent")|$(agy_icon)" \
    "^idle[|]${HOME##*/}[|][|]copilot[|]🤖\$"
expect "…y publica @agent, sin sesión ni carpeta todavía" "$(agent_options)" '^copilot[|][|]$'

echo "Copilot CLI empieza una conversación en una máquina con token de mensajes"
new_copilot
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
copilot_hook SessionStart "$(copilot_event SessionStart '. + {source: "new", initial_prompt: "arregla el login"}')"
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
expect "…le dice que para abrir otro agente use launch, no ssh ni tmux" \
    "$(printf '%s' "$HOOK_OUT" | jq -r .additionalContext | tr '\n' ' ')" "\"$AGENT_CMD\" help.*\"$AGENT_CMD\" launch.*instead of ssh or tmux"

echo "Copilot CLI empieza una conversación nueva (SessionStart, con el primer mensaje)"
new_copilot
avisos_antes="$(hub_lines)"
copilot_hook SessionStart "$(copilot_event SessionStart '. + {source: "new", initial_prompt: "arregla el login"}')"
expect "…termina bien y responde con un JSON de Copilot" "$HOOK_CODE $(printf '%s' "$HOOK_OUT" | jq -c 'keys' 2>/dev/null)" '^0 \["additionalContext"\]$'
expect "…con las rutas como enlaces Markdown" "$(printf '%s' "$HOOK_OUT" | jq -r .additionalContext)" 'Markdown link.*absolute path'
expect "…y con la instrucción de titular la ventana" "$(printf '%s' "$HOOK_OUT" | jq -r .additionalContext)" 'tmux rename-window -t "\$TMUX_PANE"'
expect "…el panel queda trabajando, con su agente, su conversación y su carpeta" \
    "$(tr '\t' '|' < "$(state_file)")|$(cat "$(state_file).agent")|$(agent_options)" \
    "^busy[|]shop[|]$COPILOT_CONV[|]copilot[|]copilot[|]$COPILOT_CONV[|]$COPILOT_CWD\$"
expect "…el panel muestra 🔨" "$(agy_icon)" '^🔨$'
expect "…la ventana queda pendiente de un título generado" "$(win_option @name_pinned)$(win_option @name_auto)" '^11$'
sleep 0.3
expect "…y no avisa al hub al empezar" "$(( $(hub_lines) - avisos_antes ))" '^0$'

echo "Un mensaje más de Copilot (UserPromptSubmit) y un permiso (Notification, con sessionId)"
copilot_hook UserPromptSubmit "$(copilot_event UserPromptSubmit '. + {prompt: "sigue"}')"
expect "…el mensaje no cambia la salida ni el estado" "$(printf '%s' "$HOOK_OUT" | tr -d '[:space:]')|$(agy_icon)" '^\{\}[|]🔨$'
copilot_hook Notification "$(copilot_event Notification '. + {notification_type: "permission_prompt", sessionId: .session_id} | del(.session_id)')"
expect "…el permiso deja el panel pidiendo atención (💬)" "$(agy_icon)" '^💬$'

echo "Copilot CLI reanuda una sesión: su SessionStart (resume) y el UserPromptSubmit corren a la vez"
for order in "UserPromptSubmit SessionStart" "SessionStart UserPromptSubmit"; do
    new_copilot
    env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null
    for ev in $order; do
        copilot_hook "$ev" "$(copilot_event "$ev" '. + {source: "resume", prompt: "sigue"}')"
    done
    expect "…$order: el panel queda trabajando, con su sesión" \
        "$(tr '\t' '|' < "$(state_file)")|$(agy_icon)|$(agent_options)" \
        "^busy[|]shop[|]$COPILOT_CONV[|]🔨[|]copilot[|]$COPILOT_CONV[|]$COPILOT_CWD\$"
done
echo "…y el resume de Claude Code (/resume de un panel que quedó trabajando) sigue volviendo a 🤖"
new_server
hook state busy prueba </dev/null
printf '{"session_id":"s2","cwd":"%s","source":"resume"}' "$CWD_A" | hook start prueba
expect "…Claude Code queda en 🤖" "$(agy_icon)" '^🤖$'
new_copilot
copilot_hook SessionStart "$(copilot_event SessionStart '. + {source: "new"}')"

echo "Copilot pide una pregunta (PreToolUse de AskUserQuestion, con message en vez de questions)"
copilot_hook PreToolUse "$(copilot_event PreToolUse '. + {tool_name: "AskUserQuestion", tool_input: {message: "¿Qué color?", choices: ["rojo", "verde"]}}')"
expect "…el panel queda con la pregunta (🙋)" "$(agy_icon)" '^🙋$'
expect "…y el hook no deniega la herramienta" "$(printf '%s' "$HOOK_OUT" | tr -d '[:space:]')" '^\{\}$'

echo "Copilot ejecuta twb-agent.sh"
copilot_bash() {
    copilot_hook PreToolUse "$(copilot_event PreToolUse | jq -c --arg c "$1" '. + {tool_name: "Bash", tool_input: {command: $c}}')"
}
copilot_bash "\"$AGENT_CMD\" send mac 'api' 'tests de «pago»' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG"
expect "…un send a una ventana por su nombre se aprueba" \
    "$(printf '%s' "$HOOK_OUT" | jq -r .permissionDecision 2>/dev/null)" '^allow$'
copilot_bash "\"$AGENT_CMD\" send mac \"\$(touch $T/nada)\" 'tests' <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG"
expect "…con un nombre que la shell expandiría, no" "$HOOK_OUT" '^\{\}$'
copilot_bash "\"$AGENT_CMD\" launch auto 'shop' 'Pagos' --agent copilot <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG"
expect "…un launch con sus opciones, sí" "$(printf '%s' "$HOOK_OUT" | jq -r .permissionDecision 2>/dev/null)" '^allow$'
copilot_bash "\"$AGENT_CMD\" launch mac shop 'Pagos' <<'TWB_MSG'"$'\n'"Cobra"$'\n'"TWB_MSG"
expect "…con la carpeta sin comillas, no" "$HOOK_OUT" '^\{\}$'
copilot_bash "\"$AGENT_CMD\" send 4 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG"
expect "…un send por el número de la lista, sí" "$(printf '%s' "$HOOK_OUT" | jq -r .permissionDecision 2>/dev/null)" '^allow$'
copilot_bash "\"$AGENT_CMD\" launch --space 3 'Pagos' --agent copilot <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG"
expect "…y un launch en un espacio por su número" "$(printf '%s' "$HOOK_OUT" | jq -r .permissionDecision 2>/dev/null)" '^allow$'
copilot_bash "\"$AGENT_CMD\" send 4.3.1 <<'TWB_MSG'"$'\n'"Hola"$'\n'"TWB_MSG"
expect "…con un número mal escrito, no" "$HOOK_OUT" '^\{\}$'
printf 'TOKEN-AGENTE\n' > "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"
copilot_bash "ssh mac claude"
expect "…abrir un agente por fuera de twb se le niega, con su formato" \
    "$(printf '%s' "$HOOK_OUT" | jq -r '"\(.permissionDecision)|\(.permissionDecisionReason)"' 2>/dev/null)" '^deny[|].*twb-agent.sh" launch'
copilot_bash "$RENAME_CMD 'tests' && tmux new-window claude"
expect "…también detrás de renombrar la ventana, que sola se aprueba" \
    "$(printf '%s' "$HOOK_OUT" | jq -r .permissionDecision 2>/dev/null)" '^deny$'
copilot_bash "ssh mac uptime"
expect "…otra orden por ssh, no" "$HOOK_OUT" '^\{\}$'
rm "$XDG_CONFIG_HOME/tmux-web-bridge/agent-token"

echo "Copilot con un jq que sale con 0 sin entrada: solo aprueba lo que el kit permite"
with_jq16 copilot_hook PreToolUse "$(copilot_event PreToolUse '. + {tool_name: "Bash", tool_input: {command: "rm -rf build"}}')"
expect "…una orden cualquiera no se aprueba: {}" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
with_jq16 copilot_hook PreToolUse "$(copilot_event PreToolUse | jq -c --arg c "$RENAME_CMD 'Login'" '. + {tool_name: "Bash", tool_input: {command: $c}}')"
expect "…y la de renombrar la ventana se sigue aprobando" \
    "$(printf '%s' "$HOOK_OUT" | jq -r .permissionDecision 2>/dev/null)" '^allow$'
with_jq16 copilot_hook SessionEnd ""
expect "…y un hook sin entrada no cambia nada" "$HOOK_OUT|$([ -e "$(state_file)" ] && echo sigue || echo no)" '^\{\}[|]sigue$'

echo "Copilot termina el turno (Stop)"
avisos_antes="$(hub_lines)"
copilot_hook Stop "$(copilot_event Stop '. + {stopReason: "end_turn"}')"
expect "…el panel pasa a ✅" "$(agy_icon)" '^✅$'
sleep 0.3
expect "…y el aviso lleva el último mensaje de su events.jsonl" "$(last_notice)" '^done\|Listo\.$'

echo "Copilot sale sin SessionEnd: un cambio de título con el proceso ya ido limpia su marca"
new_copilot
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null
tm respawn-pane -k -t "$PANE" -c "$HOME" /bin/sh
for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = sh ] && break; sleep 0.1; done
tm select-pane -t "$PANE" -T 'sh'
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null
expect "…el estado desaparece y el panel queda sin icono" \
    "$([ -e "$(state_file)" ] && echo sigue || echo no)|$(agent_options)|$(agy_icon)" '^no[|][|][|][|]$'

echo "Cambia el título de un panel sin agente con el candado del kit en manos de otro"
new_server
kit_lock="$(dirname "$(state_file)")/.lock"
# «GitHub Copilot» en una shell: el título que llega por ssh de otra máquina, aquí no corre.
for title in 'vim notas.md' 'GitHub Copilot'; do
    mkdir -p "$kit_lock"
    : > "$kit_lock/otro"
    tm select-pane -t "$PANE" -T "$title"
    env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null && CODE=0 || CODE=$?
    # Esperarlo acaba robándolo (y soltándolo al salir): si sigue ahí, no se ha puesto a la cola.
    expect "…con el título «${title}», sale sin esperarlo y el candado sigue siendo del otro" \
        "$CODE $([ -e "$kit_lock/otro" ] && echo sigue || echo robado)" '^0 sigue$'
done
rm -rf "$kit_lock"

# La espera del candado de estados (lock) acaba pase lo que pase con la carpeta. macOS no trae
# timeout: lock_end mata al que no acaba a tiempo. Un mkdir delante en el PATH avisa (waiting)
# cuando el de un candado falla y, con busy, hace como que otro se adelanta siempre; con slow,
# cada intento tarda, como en una máquina cargada.
REAL_MKDIR="$(command -v mkdir)"
mkdir -p "$T/lockspy"
cat > "$T/lockspy/mkdir" <<EOF
#!/bin/sh
case "\$*" in
    */.lock)
        [ ! -e "$T/lockspy/slow" ] || sleep 0.1
        if [ -e "$T/lockspy/busy" ]; then "$REAL_MKDIR" -p "\$@" 2>/dev/null
        else "$REAL_MKDIR" "\$@" && exit 0
        fi
        : > "$T/lockspy/waiting"
        exit 1 ;;
esac
exec "$REAL_MKDIR" "\$@"
EOF
chmod +x "$T/lockspy/mkdir"
lock_scene() {  # un tmux nuevo con su carpeta de estados vacía
    new_server
    kit_state="$(dirname "$(state_file)")"
    kit_lock="$kit_state/.lock"
    rm -f "$T/lockspy/waiting" "$T/lockspy/busy" "$T/lockspy/slow"
    mkdir -p "$kit_state"
}
lock_start() {  # JSON del hook, verbo y argumentos: en el panel y en segundo plano
    printf '%s' "$1" > "$T/lockspy/payload"
    shift
    env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" PATH="$T/lockspy:$PATH" "$KIT_SCRIPT" "$@" \
        < "$T/lockspy/payload" > "$T/lockspy/out" 2>&1 &
    LOCK_PID=$!
}
lock_end() {  # segundos: deja en RESULT el código de salida o «sigue esperando», y en OUTPUT lo impreso
    local _
    for _ in $(seq "$(($1 * 10))"); do kill -0 "$LOCK_PID" 2>/dev/null || break; sleep 0.1; done
    if kill -0 "$LOCK_PID" 2>/dev/null; then
        kill "$LOCK_PID" 2>/dev/null || true
        wait "$LOCK_PID" 2>/dev/null || true
        RESULT='sigue esperando'
    else
        wait "$LOCK_PID" && RESULT=0 || RESULT=$?
    fi
    LOCK_PID=""
    OUTPUT="$(head -c 2000 "$T/lockspy/out")"
}
lock_left() { [ -d "$kit_lock" ] && echo candado || echo libre; }

echo "La carpeta de estados desaparece mientras el kit espera su turno"
lock_scene
mkdir "$kit_lock"
lock_start '{}' state busy prueba
wait_until test -e "$T/lockspy/waiting" || true
# De una vez (mv): un rm podría cruzarse con quien espera, que coge el candado recién borrado.
mv "$kit_state" "$T/lockspy/gone"
lock_end 8
expect "…la vuelve a crear, apunta su estado y acaba" "$RESULT|$OUTPUT|$(agy_state)|$(lock_left)" '^0[|][|]busy[|]libre$'

echo "Hay un fichero donde va la carpeta de estados"
lock_scene
rmdir "$kit_state"
: > "$kit_state"
for verb in 'state busy' prompt; do
    # shellcheck disable=SC2086
    lock_start '{"prompt":"hola"}' $verb prueba
    lock_end 8
    expect "…$verb se rinde en unos segundos, sin imprimir nada ni fallar" "$RESULT|$OUTPUT" '^0[|]$'
done
lock_start '{"tool_name":"Bash","tool_input":{"command":"tmux rename-window -t \"$TMUX_PANE\" '\''login'\''"}}' tool pre prueba
lock_end 8
expect "…tool pre se rinde y el permiso de titular la ventana sale igual" "$RESULT|$OUTPUT" \
    '^0[|]\{.*"permissionDecision":"allow".*\}$'
rm -f "$kit_state"

echo "La carpeta de estados no deja escribir"
lock_scene
chmod u-w "$kit_state"
lock_start '{}' state busy prueba
lock_end 8
expect "…el kit se rinde en unos segundos, sin imprimir nada ni fallar" "$RESULT|$OUTPUT|$(agy_state)" '^0[|][|]sin estado$'
chmod u+w "$kit_state"

echo "La carpeta de estados no deja escribir y tiene el candado de otro"
lock_scene
mkdir "$kit_lock"
chmod u-w "$kit_state"
lock_start '{}' state busy prueba
lock_end 8
expect "…se rinde en unos segundos y el candado sigue siendo del otro" "$RESULT|$OUTPUT|$(lock_left)" '^0[|][|]candado$'
chmod u+w "$kit_state"

echo "El candado es de un proceso que murió"
lock_scene
mkdir "$kit_lock"
before=$SECONDS
lock_start '{}' state busy prueba
lock_end 10
expect "…lo toma, apunta su estado y lo suelta" "$RESULT|$OUTPUT|$(agy_state)|$(lock_left)" '^0[|][|]busy[|]libre$'
expect "…después de esperarlo unos 2 s" "$([ $((SECONDS - before)) -ge 1 ] && echo esperó || echo 'no esperó')" '^esperó$'

# Lo que no se ve mirando la carpeta (un disco lleno): otro se adelanta en cada intento. Con los
# intentos lentos, el límite es de tiempo y no de intentos.
echo "El candado nunca queda libre aunque la carpeta deje escribir"
lock_scene
: > "$T/lockspy/busy"
: > "$T/lockspy/slow"
before=$SECONDS
lock_start '{}' state busy prueba
lock_end 14
expect "…se rinde, sin fallar, y no suelta el candado de otro" "$RESULT|$OUTPUT|$(agy_state)|$(lock_left)" '^0[|][|]sin estado[|]candado$'
expect "…después de esperarlo unos 10 s" "$([ $((SECONDS - before)) -ge 8 ] && echo esperó || echo 'no esperó')" '^esperó$'
rm -f "$T/lockspy/busy" "$T/lockspy/slow"

# El vigilante de agy espera el mismo candado y no tiene un hook siguiente que lo repita.
echo "agy sale mientras la carpeta de estados no deja escribir"
new_agy
first_turn "Fix mobile login session"
kit_state="$(dirname "$(state_file)")"
chmod u-w "$kit_state"
back_to_shell
# Más de lo que tarda en rendirse (unos 2 s).
sleep 5
chmod u+w "$kit_state"
wait_until agy_unmarked || true
expect "…el vigilante lo vuelve a intentar y quita la marca" "$(agent_options)|$(agy_state)" '^[|][|][|]sin estado$'

# ------------------------------------------------------------ preguntas hechas a la vez
# Varias preguntas a la vez quedan en @agent_questions del panel, que el servidor central lee con
# su pantalla: una línea de JSON en ASCII. Se va con cualquier otro cambio de estado.
questions() { pane_option @agent_questions; }
asked() { questions | jq -c "${1:-del(.at)}" 2>/dev/null || echo 'no es JSON'; }
listed() { [ -n "$(questions)" ] && echo lista || echo nada; }
claude_ask() {  # tool_input: el PreToolUse de AskUserQuestion de Claude Code
    jq -nc --argjson input "$1" --arg cwd "$CWD_A" '{session_id: "s1", cwd: $cwd, tool_name: "AskUserQuestion", tool_input: $input}' |
        hook tool pre prueba >/dev/null
}
claude_answered() {
    jq -nc --arg cwd "$CWD_A" '{session_id: "s1", cwd: $cwd, tool_name: "AskUserQuestion"}' | hook tool post prueba >/dev/null
}
copilot_ask() {  # tool_input [evento]
    copilot_hook "${2:-PreToolUse}" "$(copilot_event PreToolUse | jq -c --argjson input "$1" '. + {tool_name: "AskUserQuestion", tool_input: $input}')"
}
THREE='{"questions":[
  {"header":"Base","question":"¿Qué base de datos?","multiSelect":false,"options":[{"label":"PostgreSQL","description":"La de siempre"},{"label":"SQLite"}]},
  {"header":"Extras","question":"¿Qué extras?","multiSelect":true,"options":[{"label":"Correo"},{"label":"Exportar"}]},
  {"header":"Sitio","question":"¿Dónde se aloja?","multiSelect":false,"options":[{"label":"Nube"},{"label":"Local"}]}]}'
ONE='{"questions":[{"header":"Base","question":"¿Qué base de datos?","multiSelect":false,"options":[{"label":"PostgreSQL"},{"label":"SQLite"}]}]}'

echo "Claude Code hace tres preguntas a la vez, la segunda de varias respuestas"
new_server
before="$("$REAL_DATE" +%s)"
claude_ask "$THREE"
after="$("$REAL_DATE" +%s)"
same "…@agent_questions lleva las tres en orden, con sus opciones y sin las descripciones" "$(asked)" \
    '{"questions":[{"header":"Base","text":"¿Qué base de datos?","options":["PostgreSQL","SQLite"],"multiple":false},{"header":"Extras","text":"¿Qué extras?","options":["Correo","Exportar"],"multiple":true},{"header":"Sitio","text":"¿Dónde se aloja?","options":["Nube","Local"],"multiple":false}]}'
same "…con cuándo se preguntaron" "$(asked ".at >= $before and .at <= $after")" true
same "…en una sola línea de ASCII" "$(questions | wc -l | tr -d ' ')|$(questions | LC_ALL=C grep -c '[^ -~]')" '1|0'
same "…y el panel queda con la pregunta" "$(agy_state)|$(agy_icon)" 'question|🙋'

echo "Las preguntas se contestan y Claude sigue"
was="$(listed)"
claude_answered
same "…el panel no tiene @agent_questions y vuelve a 🔨" "$was|$(listed)|$(agy_icon)" 'lista|nada|🔨'

echo "Claude Code hace una sola pregunta"
new_server
avisos_antes="$(hub_lines)"
claude_ask "$ONE"
wait_notice "$avisos_antes"
same "…sin @agent_questions, con el estado y el aviso de cualquier pregunta" "$(listed)|$(agy_state)|$(last_notice)" \
    'nada|question|question|¿Qué base de datos?'
claude_ask "$THREE"
was="$(listed)"
claude_ask "$ONE"
same "…y una sola después de varias quita las de antes" "$was|$(listed)|$(agy_state)" 'lista|nada|question'

echo "Mientras la pregunta espera, otras cosas que no cambian el estado"
new_server
claude_ask "$THREE"
printf '{"session_id":"s1","cwd":"%s","message":"Claude needs your permission"}' "$CWD_A" | hook state attention prueba
same "…la Notification de la propia pregunta deja la lista" "$(listed)|$(agy_state)" 'lista|question'
for phase in pre post; do
    printf '{"session_id":"s1","cwd":"%s","agent_id":"a0123456789abcdef","agent_type":"Explore","tool_name":"Read"}' "$CWD_A" |
        hook tool "$phase" prueba
done
printf '{"session_id":"s1","cwd":"%s","tool_name":"Bash","duration_ms":5}' "$CWD_A" | hook tool post prueba
same "…y las herramientas de un subagente o en paralelo, también" "$(listed)|$(agy_state)" 'lista|question'

# Lo que cambia el estado o quita el agente del panel se lleva la lista, sin que llegue la
# respuesta (un Esc no corre ningún hook).
after_list() {  # descripción orden...: pide tres preguntas y la orden quita la lista
    local desc="$1" was
    shift
    new_server    # nunca en una subshell: el siguiente espera a que muera el servidor de este
    claude_ask "$THREE"
    was="$(listed)"
    "$@" >/dev/null 2>&1
    same "$desc" "$was|$(listed)" 'lista|nada'
}
plan_review() { printf '{"session_id":"s1","cwd":"%s","tool_name":"ExitPlanMode"}' "$CWD_A" | hook tool pre prueba; }
turn_end() { printf '%s' "$STOP_DONE" | hook state done prueba; }
next_prompt() { printf '{"session_id":"s1","cwd":"%s","prompt":"sigue"}' "$CWD_A" | hook prompt prueba; }
next_session() { printf '{"session_id":"s2","cwd":"%s","source":"startup"}' "$CWD_A" | hook start prueba; }
echo "Algo cambia el estado del panel sin que la pregunta se conteste"
after_list "…un ExitPlanMode quita la lista" plan_review
after_list "…el fin del turno, también" turn_end
after_list "…un mensaje tuyo, también" next_prompt
after_list "…una sesión nueva en el panel, también" next_session
after_list "…SessionEnd (clear), también" hook clear
new_server
tm set-option -p -t "$PANE" @agent_questions '{"at":1,"questions":[]}'
hook refresh </dev/null
same "…y un panel sin agente no se queda con una lista de antes" "$(listed)" nada

echo "Unas preguntas que tmux no admite en una opción"
long_list() {  # carácter veces: dos preguntas, la primera con un texto así de largo
    jq -nc --arg c "$1" --argjson n "$2" '{questions: [{question: ([range($n) | $c] | join("")), options: [{label: "Sí"}]}, {question: "¿Seguro?", options: [{label: "Sí"}]}]}'
}
new_server
claude_ask "$(long_list a 11500)"
same "…por debajo de 12 000 bytes se publican" "$(asked '.questions[0].text | length')" 11500
was="$(listed)"
claude_ask "$(long_list a 12000)"
same "…por encima no, y el panel muestra la pregunta" "$was|$(listed)|$(agy_state)|$(agy_icon)" 'lista|nada|question|🙋'
claude_ask "$THREE"
was="$(listed)"
claude_ask "$(long_list ñ 2100)"
same "…contados como van en ASCII, seis bytes por cada ñ" "$was|$(listed)|$(agy_state)" 'lista|nada|question'

echo "Un texto con lo que tmux o la shell podrían leer"
ODD_TEXT="-t #{pane_id} #(touch $T/marca) \"comillas\" 'simples' \\ barra \$HOME \${x} 100% y"$'\n'"otra línea;"
new_server
claude_ask "$(jq -nc --arg t "$ODD_TEXT" '{questions: [{header: "-h;", question: $t, options: [{label: "-n"}, {label: "#{session_name};"}]}, {question: $t, options: []}]}')"
same "…llega entero a la opción" "$(asked '.questions[0].text')" "$(jq -nc --arg t "$ODD_TEXT" '$t')"
same "…y sus opciones también" "$(asked '[.questions[0].header, .questions[0].options[]]')" '["-h;","-n","#{session_name};"]'
same "…y lo que tmux imprime al leerla en un formato es el mismo JSON" \
    "$(tm display-message -p -t "$PANE" '#{@agent_questions}' | jq -c '.questions[0].text' 2>/dev/null || echo 'no es JSON')" \
    "$(jq -nc --arg t "$ODD_TEXT" '$t')"
same "…sin ejecutar nada" "$([ -e "$T/marca" ] && echo ejecutó || echo nada)" nada
same "…y sin un «\$» suelto, al que tmux 3.4 pondría una \\ delante" "$(questions | grep -c '\$')" 0

echo "agy hace dos preguntas a la vez"
AGY_TWO='{"questions":[{"is_multi_select":false,"options":["Red","Blue"],"question":"Do you prefer red or blue?"},{"is_multi_select":true,"options":["Cats","Dogs"],"question":"Which pets?"}]}'
AGY_LISTED='{"questions":[{"text":"Do you prefer red or blue?","options":["Red","Blue"],"multiple":false},{"text":"Which pets?","options":["Cats","Dogs"],"multiple":true}]}'
new_agy
agy_line "$(agy_status idle)"
avisos_antes="$(hub_lines)"
pre_agy ask_question "$AGY_TWO"
wait_notice "$avisos_antes"
same "…@agent_questions lleva las dos, sin nombre" "$(asked)" "$AGY_LISTED"
same "…y el aviso es el de siempre, con la primera" "$(last_notice)" 'question|Do you prefer red or blue?'
was="$(listed)"
agy_hook PostToolUse "$(agy_tool PostToolUse ask_question "$AGY_TWO")"
same "…al contestarlas se van" "$was|$(listed)|$(agy_state)" 'lista|nada|busy'
with_jq16 pre_agy ask_question "$AGY_TWO"
same "…y con jq 1.6 llegan igual" "$(asked)" "$AGY_LISTED"

echo "Copilot CLI pide a la vez una base de datos, los extras de un informe y su nombre"
COPILOT_FORM='{"message":"¿Cómo montamos el informe?","requestedSchema":{"type":"object","properties":{
  "base":{"type":"string","title":"Base","description":"¿Qué base de datos?","enum":["PostgreSQL","SQLite","MySQL"]},
  "extras":{"type":"array","title":"Extras","description":"¿Qué extras?","items":{"type":"string","enum":["Correo","Exportar","Avisos"]}},
  "nombre":{"type":"string","title":"Nombre","description":"¿Cómo se llama?"}},
  "required":["base","extras","nombre"]}}'
new_copilot
copilot_hook SessionStart "$(copilot_event SessionStart '. + {source: "new"}')"
avisos_antes="$(hub_lines)"
copilot_ask "$COPILOT_FORM"
wait_notice "$avisos_antes"
same "…@agent_questions lleva las tres en orden, la tercera sin opciones, y lo que dice de ellas" "$(asked)" \
    '{"message":"¿Cómo montamos el informe?","questions":[{"header":"Base","text":"¿Qué base de datos?","options":["PostgreSQL","SQLite","MySQL"],"multiple":false},{"header":"Extras","text":"¿Qué extras?","options":["Correo","Exportar","Avisos"],"multiple":true},{"header":"Nombre","text":"¿Cómo se llama?","options":[],"multiple":false}]}'
same "…el aviso dice lo de todas" "$(last_notice)" 'question|¿Cómo montamos el informe?'
was="$(listed)"
copilot_ask "$COPILOT_FORM" PostToolUse
same "…al contestarlas se van" "$was|$(listed)|$(agy_state)" 'lista|nada|busy'

echo "Copilot CLI pide cada tipo de dato que sabe pedir"
COPILOT_TYPES='{"message":"Segunda tanda","requestedSchema":{"properties":{
  "base":{"type":"string","title":"Base","description":"¿Qué base?","oneOf":[{"const":"pg","title":"PostgreSQL grande"},{"const":"sq","title":"SQLite"}]},
  "zona":{"type":"string","description":"¿Qué zona?","enum":["n","s"],"enumNames":["Norte","Sur"]},
  "sino":{"type":"boolean","title":"Avisar","description":"¿Avisamos?"},
  "libre":{"type":"string","title":"Nombre"},
  "num":{"type":"integer","title":"Copias","description":"¿Cuántas?"},
  "ancho":{"type":"number","title":"Ancho","description":"¿Cuánto mide?"},
  "varios":{"type":"array","items":{"anyOf":[{"const":"a","title":"Alfa"},{"const":"b","title":"Beta"}]}}}}}'
TYPES_LISTED='{"message":"Segunda tanda","questions":[{"header":"Base","text":"¿Qué base?","options":["PostgreSQL grande","SQLite"],"multiple":false},{"header":"zona","text":"¿Qué zona?","options":["Norte","Sur"],"multiple":false},{"header":"Avisar","text":"¿Avisamos?","options":["Yes","No"],"multiple":false},{"header":"Nombre","text":"Nombre","options":[],"multiple":false},{"header":"Copias","text":"¿Cuántas?","options":[],"multiple":false},{"header":"Ancho","text":"¿Cuánto mide?","options":[],"multiple":false},{"header":"varios","text":"varios","options":["Alfa","Beta"],"multiple":true}]}'
new_copilot
copilot_ask "$COPILOT_TYPES"
same "…con las etiquetas de la pantalla, en su orden" "$(asked)" "$TYPES_LISTED"
with_jq16 copilot_ask "$COPILOT_TYPES"
same "…y con jq 1.6 igual" "$(asked)" "$TYPES_LISTED"

echo "Copilot CLI propone respuestas"
new_copilot
copilot_ask '{"message":"Dos","requestedSchema":{"properties":{
  "region":{"type":"string","title":"Región","enum":["Norte","Sur"],"default":"Sur"},
  "base":{"type":"string","title":"Base","enum":["PostgreSQL","SQLite"]}}}}'
same "…la primera lleva la segunda opción propuesta y la segunda, ninguna" "$(asked '[.questions[].default]')" '[["Sur"],null]'
COPILOT_DEFAULTS='{"message":"Datos","requestedSchema":{"properties":{
  "nombre":{"type":"string","default":"Informe"},
  "copias":{"type":"integer","default":2},
  "fin":{"type":"boolean","default":false},
  "ya":{"type":"boolean","default":true},
  "extras":{"type":"array","items":{"enum":["Correo","Exportar","Avisos"]},"default":["Correo","Avisos"]},
  "base":{"type":"string","oneOf":[{"const":"pg","title":"PostgreSQL"},{"const":"sq","title":"SQLite"}],"default":"sq"},
  "zona":{"type":"string","enum":["n","s"],"enumNames":["Norte","Sur"],"default":"s"},
  "vacio":{"type":"string","default":""},
  "ajeno":{"type":"string","enum":["a"],"default":"z"}}}}'
DEFAULTS_LISTED='[["Informe"],["2"],["No"],["Yes"],["Correo","Avisos"],["SQLite"],["Sur"],null,null]'
copilot_ask "$COPILOT_DEFAULTS"
same "…como las etiquetas que propone, o el texto de un campo" "$(asked '[.questions[].default]')" "$DEFAULTS_LISTED"
with_jq16 copilot_ask "$COPILOT_DEFAULTS"
same "…y con jq 1.6 igual" "$(asked '[.questions[].default]')" "$DEFAULTS_LISTED"

echo "Copilot CLI hace una sola pregunta, con formulario o sin él"
new_copilot
avisos_antes="$(hub_lines)"
copilot_ask '{"message":"¿Cómo lo llamamos?","requestedSchema":{"properties":{"nombre":{"type":"string","description":"El nombre del informe"}}}}'
wait_notice "$avisos_antes"
same "…con una propiedad, sin @agent_questions, y el aviso dice su message" "$(listed)|$(last_notice)" 'nada|question|¿Cómo lo llamamos?'
new_copilot
avisos_antes="$(hub_lines)"
copilot_ask '{"message":"¿Qué color?","choices":["rojo","verde"]}'
wait_notice "$avisos_antes"
same "…sin requestedSchema, igual" "$(listed)|$(agy_state)|$(last_notice)" 'nada|question|question|¿Qué color?'

# El resultado de un formulario es el texto que Copilot CLI da a su modelo (PostToolUse). Con una
# sola respuesta de varias no dice de qué pregunta es: el hook lo avisa con additionalContext. Los
# textos son los de Copilot CLI 1.0.129.
LONE_FORM='{"message":"¿Cómo montamos el informe?","requestedSchema":{"type":"object","properties":{
  "base":{"type":"string","title":"Base","enum":["PostgreSQL","SQLite"]},
  "nota":{"type":"string","title":"Nota"},
  "copias":{"type":"integer","title":"Copias"}}}}'
SINGLE_FORM='{"message":"¿Qué área?","requestedSchema":{"type":"object","properties":{"area":{"type":"string","enum":["Ventas","Compras"]}}}}'
# Nombres con caracteres que una expresión regular leería de otra forma.
ODD_FORM='{"message":"Dos","requestedSchema":{"type":"object","properties":{"a.b (1)":{"type":"string"},"c*[2]":{"type":"string"}}}}'
copilot_answered() {  # texto del resultado [tool_input] [filtro de jq]: el PostToolUse de un formulario
    local payload
    payload="$(copilot_event PostToolUse | jq -c --argjson input "${2:-$LONE_FORM}" --arg text "$1" \
        '. + {hook_event_name: "PostToolUse", tool_use_id: "call_1", tool_name: "AskUserQuestion", tool_input: $input,
              tool_result: {result_type: "success", text_result_for_llm: $text}}' | jq -c "${3:-.}")"
    copilot_hook PostToolUse "$payload"
}
# Lo que imprime el hook: su código, las claves de su JSON y el aviso.
printed() { printf '%s|%s' "$HOOK_CODE" "$(printf '%s' "$HOOK_OUT" | jq -r '"\(keys | join(","))|\(.additionalContext // "")"' 2>/dev/null || echo 'no es JSON')"; }
noted() {  # descripción preguntas
    expect "$1" "$(printed)" "^0[|]additionalContext[|].*had $2 questions.*only one of them was answered.*Copilot CLI does not say which"
}
silent() { same "$1" "$HOOK_CODE|$HOOK_OUT" '0|{}'; }

echo "Copilot CLI da a su modelo una sola respuesta de varias, sin decir de qué pregunta"
new_copilot
copilot_answered 'User responded: 3'
noted "…el hook avisa al modelo de que había 3 preguntas y solo se contestó una" 3
with_jq16 copilot_answered 'User responded: 3'
noted "…y con jq 1.6 también" 3
copilot_answered 'User responded: base=x'
noted "…un texto suelto que parece un nombre, también" 3
with_jq16 copilot_answered 'User responded: base=x'
noted "…y con jq 1.6" 3
copilot_answered 'User responded: Correo, Avisos'
noted "…dos casillas de una sola pregunta, también" 3
with_jq16 copilot_answered 'User responded: Correo, Avisos'
noted "…y con jq 1.6" 3
copilot_answered 'User responded: base=x, base=y'
noted "…un texto que repite un solo nombre, también" 3
copilot_answered 'User responded: ver, copias=3'
noted "…un texto que no empieza por un nombre, también" 3
copilot_answered 'User responded: 3' "$ODD_FORM"
noted "…con nombres raros, también" 2

echo "Copilot CLI da a su modelo un resultado que no necesita aviso"
new_copilot
copilot_answered 'User responded: nota=(sin contestar), copias=3'
silent "…dos respuestas con sus nombres: {}"
with_jq16 copilot_answered 'User responded: nota=(sin contestar), copias=3'
silent "…y con jq 1.6"
copilot_answered 'User responded: base=PostgreSQL, copias=3'
silent "…también con la primera pregunta: {}"
copilot_answered 'User responded: a.b (1)=x, c*[2]=y' "$ODD_FORM"
silent "…y con nombres raros: {}"
copilot_answered 'User responded: Ventas' "$SINGLE_FORM"
silent "…la respuesta de un formulario de una pregunta: {}"
with_jq16 copilot_answered 'User responded: Ventas' "$SINGLE_FORM"
silent "…y con jq 1.6"
copilot_answered 'User accepted but provided no values.'
silent "…enviado sin respuestas: {}"
copilot_answered 'The user is not available to respond and will review your work later. Work autonomously and make good decisions.'
silent "…rechazado: {}"
copilot_answered 'User cancelled the request.'
silent "…cancelado: {}"
copilot_answered 'Output too large to read at once (29.3 KB). Saved to: /tmp/copilot-tool-output.txt'
silent "…una salida que Copilot no da entera: {}"
copilot_answered 'User responded: 3' '{"message":"¿Qué color?","choices":["rojo","verde"]}'
silent "…una pregunta sin formulario: {}"
copilot_answered 'User responded: 3' "$LONE_FORM" '.tool_name = "Bash"'
silent "…otra herramienta: {}"
copilot_answered 'User responded: 3' "$LONE_FORM" 'del(.tool_result)'
silent "…un resultado que no llega: {}"
copilot_answered 'User responded: 3' "$LONE_FORM" '.tool_result.text_result_for_llm = 3'
silent "…un resultado que no es un texto: {}"
copilot_answered 'User responded: 3' '{"requestedSchema":{"properties":"base"}}'
silent "…un formulario roto: {}"

# Copilot deniega una herramienta si su hook falla: sin jq, fuera de tmux o con una entrada rota,
# el del kit responde {} y termina bien.
echo "Copilot ejecuta un hook en una máquina sin jq, fuera de tmux o con una entrada rota"
new_copilot
for ev in SessionStart UserPromptSubmit PreToolUse PostToolUse Notification Stop SessionEnd; do
    OUT="$(copilot_event "$ev" | env PATH="$T/nojq" TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_COPILOT_HOOK" "$ev" 2>/dev/null)" && CODE=0 || CODE=$?
    expect "…$ev sin jq: {} y termina bien" "$OUT $CODE" '^\{\} 0$'
    OUT="$(copilot_event "$ev" | env -u TMUX -u TMUX_PANE "$KIT_COPILOT_HOOK" "$ev" 2>/dev/null)" && CODE=0 || CODE=$?
    expect "…$ev fuera de tmux: {} y termina bien" "$OUT $CODE" '^\{\} 0$'
    copilot_hook "$ev" 'esto no es JSON {'
    expect "…$ev con una entrada que no es JSON: {} y termina bien" "$HOOK_OUT $HOOK_CODE" '^\{\} 0$'
done

# La sesión de un Copilot reanudado se sabe desde su título, por la línea de órdenes de sus
# procesos. Un Copilot falso con su mismo árbol: la shell (con su línea), el lanzador, cuyos
# argumentos son solo «copilot», y su hijo, el binario, con las opciones. Los dos son una copia de
# bash llamada copilot (como los agentes falsos del principio); el hijo se queda leyendo de la terminal y, con Ctrl+C, sale sin error (como
# Copilot, que lee la tecla y se cierra solo: la shell sigue con lo que venga después).
OTHER_CONV=0a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d
mkdir -p "$T/resume/bin" "$T/resume/native"
cp "$AGENT_BASH" "$T/resume/bin/copilot"
cp "$AGENT_BASH" "$T/resume/native/copilot"
cat > "$T/resume/launch" <<EOF
#!/usr/bin/env bash
{
    printf '%q ' "$T/resume/native/copilot" -c 'trap "exit 0" INT; read -r -t 600 _; :' copilot "\$@"
    printf '</dev/tty\n:\n'
} > "$T/resume/launcher.sh"
exec -a copilot "$T/resume/bin/copilot" < "$T/resume/launcher.sh"
EOF
chmod +x "$T/resume/launch"
native_running() { pgrep -f "$T/resume/native/copilot -c" >/dev/null; }
copilot_up() {  # espera al binario del Copilot falso y le pone su título
    wait_until native_running || true
    for _ in $(seq 50); do [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = copilot ] && break; sleep 0.1; done
    tm select-pane -t "$PANE" -T 'GitHub Copilot'
}
# Un tmux nuevo con un Copilot lanzado con las opciones dadas. La línea de la shell nombra otra
# conversación: de ella no se lee nada. COLUMNS corto: ps no debe recortar las líneas.
copilot_with() {
    local line
    new_server
    line=": --resume=$OTHER_CONV ; $(printf '%q ' "$T/resume/launch" "$@"); exec /bin/sh"
    tm respawn-pane -k -t "$PANE" -c "$HOME" bash --norc --noprofile -ic "$line"
    copilot_up
}
title_changed() { env COLUMNS=40 TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null; }
marked_session() {  # agente del panel, sesión de su fichero de estado y @agent_session
    local sid=""
    IFS=$'\037' read -r _ _ sid <<< "$(tr '\t' '\037' < "$(state_file)")"
    printf '%s|%s|%s' "$(cat "$(state_file).agent")" "$sid" "$(pane_option @agent_session)"
}

echo "Copilot CLI reanudado con --resume=<id> pone su título"
copilot_with "--resume=$COPILOT_CONV"
title_changed
expect "…el panel queda marcado con esa sesión, sin ningún mensaje" "$(marked_session)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CONV\$"

echo "Con el id aparte (--resume <id>), sin permisos y con un prompt"
copilot_with --resume "$COPILOT_CONV" --yolo -i "arregla el login"
title_changed
expect "…también se sabe la sesión" "$(marked_session)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CONV\$"

echo "Copilot CLI abierto sin --resume"
copilot_with --yolo
title_changed
expect "…el panel queda marcado sin sesión (la de la línea de la shell no es la suya)" "$(marked_session)" '^copilot[|][|]$'

echo "Un prompt que nombra un --resume=<id>"
for flag in -i --prompt; do
    copilot_with "$flag" "explica copilot --resume=$OTHER_CONV y para"
    title_changed
    expect "…con $flag, no se toma por la sesión" "$(marked_session)" '^copilot[|][|]$'
done

echo "Un --resume que no lleva un id"
copilot_with --resume=fix-the-login --yolo
title_changed
expect "…el panel queda sin sesión" "$(marked_session)" '^copilot[|][|]$'

# El copilot que abre la recarga apunta su carpeta y sus argumentos y sigue corriendo como el falso.
printf '#!/bin/sh\nprintf "%%s %%s\\n" "$PWD" "$*" >> %q\nexec %q "$@"\n' "$T/resumed.log" "$T/resume/launch" > "$T/rec/copilot"
chmod +x "$T/rec/copilot"
reload_copilot() {
    : > "$T/resumed.log"
    tm set-option -g default-shell "$T/rec/sh"
    env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" reload "$PANE" "$@" </dev/null
}

echo "Recargar dos veces un Copilot CLI sin escribirle nada"
copilot_with "--resume=$COPILOT_CONV"
title_changed
reload_copilot
expect "…la primera reanuda su sesión" "$(resumed)" "^$HOME --resume=$COPILOT_CONV\$"
copilot_up
title_changed
reload_copilot
expect "…y la segunda, la misma, no la última de la carpeta" "$(resumed)" "^$HOME --resume=$COPILOT_CONV\$"
copilot_up
title_changed
expect "…y al cerrarlo se copia cómo reanudar esa sesión" "$(close_pane)" "^cd ~ && copilot --resume=$COPILOT_CONV\$"

echo "Recargar un Copilot CLI que es la propia orden del panel, sin una shell debajo"
new_server
tm respawn-pane -k -t "$PANE" -c "$HOME" "exec $(printf '%q ' "$T/resume/launch" "--resume=$COPILOT_CONV")"
copilot_up
title_changed
reload_copilot
expect "…el panel no se cierra con él: reanuda su sesión" "$(resumed)" "^$HOME --resume=$COPILOT_CONV\$"
expect "…y sigue siendo el mismo, que al salir se cerrará como cualquier otro" \
    "$(tm list-panes -t main:0 -F '#{pane_id} #{pane_dead}')|$(tm show-options -pqv -t "$PANE" remain-on-exit)" "^$PANE 0[|]\$"

# Un Copilot al que no le basta un Ctrl+C (el primero interrumpe, el segundo cierra) y que bloquea
# su sesión mientras corre: si se cierra él, quita el candado; matado, lo deja. Cada arranque apunta
# si encontró la sesión libre.
mkdir -p "$T/twice"
cat > "$T/twice/native.sh" <<EOF
if [ -e "$T/twice/lock" ]; then echo bloqueada; else echo libre; fi >> "$T/twice/log"
n=0
trap 'n=\$((n + 1)); [ "\$n" -lt 2 ] || { rm -f "$T/twice/lock"; exit 0; }' INT
: > "$T/twice/lock"
while :; do read -r -t 600 _ || [ "\$?" -gt 128 ] || exit 1; done
EOF
cat > "$T/twice/launch" <<EOF
#!/usr/bin/env bash
{
    printf '%q ' "$T/resume/native/copilot" -c 'source "$T/twice/native.sh"' copilot "\$@"
    printf '</dev/tty\n:\n'
} > "$T/twice/launcher.sh"
exec -a copilot "$T/resume/bin/copilot" < "$T/twice/launcher.sh"
EOF
chmod +x "$T/twice/launch"
printf '#!/bin/sh\nprintf "%%s %%s [%%s]\\n" "$PWD" "$*" "$COPILOT_ALLOW_ALL" >> %q\nexec %q "$@"\n' "$T/resumed.log" "$T/twice/launch" > "$T/rec/copilot"
# twice_with <-ic|-c>: un tmux nuevo cuyo panel es una shell con ese Copilot en primer plano, con
# control de trabajos o sin él. La sesión se la da su hook: sin control de trabajos tmux ve la
# shell, no a Copilot.
twice_with() {
    new_server
    rm -f "$T/twice/lock"
    tm respawn-pane -k -t "$PANE" -c "$HOME" bash --norc --noprofile "$1" \
        "$(printf '%q ' "$T/twice/launch" "--resume=$COPILOT_CONV"); exec /bin/sh"
    wait_until test -e "$T/twice/lock" || true
    copilot_hook SessionStart "$(copilot_event SessionStart '. + {source: "resume", cwd: env.HOME}')"
}
# Recarga y deja en TWICE cómo encontró la sesión el Copilot nuevo.
reload_twice() {
    : > "$T/twice/log"
    reload_copilot "$@"
    wait_until test -s "$T/twice/log" || true
    TWICE="$(cat "$T/twice/log")"
}

echo "Recargar un Copilot CLI que necesita dos Ctrl+C, bajo una shell interactiva"
twice_with -ic
reload_twice
expect "…se cierra solo y suelta su sesión antes de que abra el nuevo" "$TWICE" '^libre$'
expect "…que la reanuda, con sus permisos de siempre" "$(resumed)" "^$HOME --resume=$COPILOT_CONV \[\]\$"

echo "Lo mismo bajo una shell sin control de trabajos (tmux new-window 'copilot; exec bash')"
twice_with -c
expect "…tmux ve la shell, no a Copilot" "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" '^bash$'
reload_twice
expect "…también se cierra solo y suelta su sesión" "$TWICE" '^libre$'
expect "…y el nuevo la reanuda" "$(resumed)" "^$HOME --resume=$COPILOT_CONV \[\]\$"

echo "Recargar un Copilot CLI sin pedir permisos (skip)"
twice_with -ic
reload_twice skip
expect "…abre con --yolo y COPILOT_ALLOW_ALL=true, en la misma sesión" \
    "$(resumed)|$TWICE" "^$HOME --yolo --resume=$COPILOT_CONV \[true\][|]libre\$"

echo "Reanudar Copilot: agent_resume elige --resume con su id y --continue sin él"
copilot_resume() {
    env -u TMUX -u TMUX_PANE bash -c 'source "$1"; agent_resume copilot "$2" "$3"' _ "$REPO/host-kit/lib.sh" "$1" "$2" | tr '\t' '|'
}
expect "…con id" "$(copilot_resume "$COPILOT_CONV" /home/dev/shop)" "^/home/dev/shop[|]copilot --resume=$COPILOT_CONV\$"
expect "…sin id" "$(copilot_resume - /home/dev/shop)" '^/home/dev/shop[|]copilot --continue$'

# ------------------------------------------------------------ the agent starts the kit
# The cases above call the kit from outside the pane. For real it is the agent that starts it (agy
# its status line and hooks, Copilot CLI its hooks), so whoever checks that the agent is still
# there descends from it. The pgrep of macOS leaves out its own ancestors and the one of Linux
# does not: on Linux these calls get first in their PATH one that removes from the real answer what
# macOS would leave out. On macOS they get the real one.
INSIDE="$T/inside"
INSIDE_PATH="$PATH"
mkdir -p "$INSIDE/pgrep"
if [ "$OS" = Linux ]; then
    printf '#!/bin/bash\nREAL=%q\n' "$(command -v pgrep)" > "$INSIDE/pgrep/pgrep"
    cat >> "$INSIDE/pgrep/pgrep" <<'EOF'
own=" " pid=$$
while [ "${pid:-0}" -gt 0 ]; do
    own="$own$pid "
    pid="$(ps -o ppid= -p "$pid" | tr -d ' ')"
done
code=1
while read -r found; do
    case "$own" in *" $found "*) continue ;; esac
    printf '%s\n' "$found"
    code=0
done < <("$REAL" "$@")
exit "$code"
EOF
    chmod +x "$INSIDE/pgrep/pgrep"
    INSIDE_PATH="$INSIDE/pgrep:$PATH"
fi

# The fake agent: a copy of bash named claude, agy or copilot (a copy, like the fake agents at the top)
# that runs, as its children, the commands the test leaves in the folder, and exits once quit
# shows up (or the folder is gone).
cp "$AGENT_BASH" "$INSIDE/claude"
cp "$AGENT_BASH" "$INSIDE/agy"
cp "$AGENT_BASH" "$INSIDE/copilot"
cat > "$INSIDE/agent.sh" <<'EOF'
dir="$1"
: > "$dir/ready"
while [ -d "$dir" ] && [ ! -e "$dir/quit" ]; do
    if [ -e "$dir/run" ]; then
        mv "$dir/run" "$dir/running"
        code=0
        bash "$dir/running" < "$dir/stdin" > "$dir/stdout" 2> /dev/null || code=$?
        echo "$code" > "$dir/code.tmp"
        mv "$dir/code.tmp" "$dir/code"
    fi
    sleep 0.05
done
EOF
pane_command_is() { [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = "$1" ]; }
new_inside() {  # claude|agy|copilot: a new tmux whose pane is a shell that has started that agent
    new_server
    rm -f "$INSIDE"/{ready,run,running,stdin,stdout,code,quit}
    tm respawn-pane -k -t "$PANE" -c "$HOME" bash --norc --noprofile -ic \
        "$(printf '%q ' "$INSIDE/$1" "$INSIDE/agent.sh" "$INSIDE"); exec /bin/sh"
    wait_until test -e "$INSIDE/ready" || true
    wait_until pane_command_is "$1" || true
}
# inside <input> <command> [args...]: the pane's agent runs it, with the pane's TMUX and TMUX_PANE.
# Leaves its exit code in INSIDE_CODE and what it prints in INSIDE_OUT.
inside() {
    local input="$1"
    shift
    rm -f "$INSIDE/code" "$INSIDE/stdout"
    printf '%s' "$input" > "$INSIDE/stdin"
    printf '%q ' env PATH="$INSIDE_PATH" TWB_AGY_WATCH_INTERVAL="$TWB_AGY_WATCH_INTERVAL" "$@" > "$INSIDE/run.tmp"
    mv "$INSIDE/run.tmp" "$INSIDE/run"
    wait_until test -e "$INSIDE/code" || true
    INSIDE_CODE="$(cat "$INSIDE/code" 2>/dev/null || echo 'did not run')"
    INSIDE_OUT="$(cat "$INSIDE/stdout" 2>/dev/null || true)"
}
# What the kit says of the pane: "@agent|@agent_session|@agent_cwd|state|icon".
marked() { printf '%s|%s|%s' "$(agent_options)" "$(agy_state)" "$(agy_icon)"; }

echo "agy starts its status line and hooks itself, under the shell that started it"
new_inside agy
agy_transcript "Listo."
inside '' pgrep -P "$(tm display-message -p -t "$PANE" '#{pane_pid}')"
expect "…from inside, pgrep leaves out agy, a child of the pane's shell" "$INSIDE_CODE|$INSIDE_OUT" '^1[|]$'
inside "$(agy_status idle)" "$KIT_AGY_SL"
expect "…the first draw marks the pane, idle 🤖" "$INSIDE_CODE|$(marked)" "^0[|]agy[|]$AGY_CONV[|]$AGY_CWD[|]idle[|]🤖\$"
inside "$(agy_event PreInvocation)" "$KIT_AGY_HOOK" PreInvocation
expect "…on a message, 🔨" "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]busy[|]🔨\$"
inside "$(agy_status working "false" "Another title")" "$KIT_AGY_SL"
expect "…a repaint while it works keeps it" \
    "$(cat "$(agy_file agytitle)" 2>/dev/null)|$(marked)" "^Another title[|]agy[|]$AGY_CONV[|]$AGY_CWD[|]busy[|]🔨\$"
inside "$(agy_status tool_use true)" "$KIT_AGY_SL"
expect "…the one asking to confirm a command, 💬" "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]attention[|]💬\$"
inside "$(agy_status working)" "$KIT_AGY_SL"
expect "…and the one that goes on, 🔨" "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]busy[|]🔨\$"
inside "$(agy_stop true)" "$KIT_AGY_HOOK" Stop
expect "…at the end of the turn, ✅" "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]done[|]✅\$"
inside "$(agy_status idle)" "$KIT_AGY_SL"
expect "…the next repaint draws the line" "$INSIDE_OUT" 'Gemini Neon'
expect "…and keeps the mark, conversation, folder and ✅" "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]done[|]✅\$"
expect "…with a live watcher" "$(alive "$(watch_pid)")" '^vivo$'
: > "$INSIDE/quit"
wait_until agy_unmarked || true
expect "…once agy exits, the pane has no mark, conversation, folder, state or icon" \
    "$(marked)" '^[|][|][|]sin estado[|]$'
expect "…and none of the adapter's files" "$(adapter_files_left)" '^\[\]$'

echo "Copilot CLI starts its hooks itself, under the shell that started it"
new_inside copilot
copilot_transcript "Listo."
tm select-pane -t "$PANE" -T 'GitHub Copilot'
title_changed
expect "…just opened, 🤖" "$(marked)" '^copilot[|][|][|]idle[|]🤖$'
inside "$(copilot_event SessionStart '. + {source: "new", initial_prompt: "arregla el login"}')" "$KIT_COPILOT_HOOK" SessionStart
expect "…on the first message, 🔨 with its conversation and folder" \
    "$INSIDE_CODE|$(marked)" "^0[|]copilot[|]$COPILOT_CONV[|]$COPILOT_CWD[|]busy[|]🔨\$"
inside "$(copilot_event PreToolUse '. + {tool_name: "AskUserQuestion", tool_input: {message: "¿Qué color?"}}')" "$KIT_COPILOT_HOOK" PreToolUse
expect "…with a question, 🙋" "$(marked)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CWD[|]question[|]🙋\$"
inside "$(copilot_event PostToolUse '. + {tool_name: "AskUserQuestion", tool_input: {message: "¿Qué color?"}}')" "$KIT_COPILOT_HOOK" PostToolUse
expect "…once answered, 🔨" "$(marked)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CWD[|]busy[|]🔨\$"
inside "$(copilot_event Stop '. + {stopReason: "end_turn"}')" "$KIT_COPILOT_HOOK" Stop
expect "…at the end of the turn, ✅" "$(marked)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CWD[|]done[|]✅\$"
: > "$INSIDE/quit"
wait_until pane_command_is sh || true
tm select-pane -t "$PANE" -T 'sh'
title_changed
expect "…once Copilot exits without SessionEnd and the title changes, the pane is clean" \
    "$(marked)" '^[|][|][|]sin estado[|]$'

# The end of a replaced agent: the one a reload or respawn-pane -k kills can run its SessionEnd
# after the new one has started in the pane. A hook run from here, outside the pane's process
# tree, is that late one; the end of the pane's own agent runs from inside it.
copilot_start() { copilot_event SessionStart '. + {source: "new", initial_prompt: "arregla el login"}'; }
copilot_end() { copilot_event SessionEnd '. + {reason: "complete"}'; }
claude_start() {  # session_id source
    printf '{"session_id":"%s","cwd":"%s","source":"%s"}' "$1" "$CWD_A" "$2"
}
claude_end() {  # reason
    printf '{"session_id":"s1","cwd":"%s","hook_event_name":"SessionEnd","reason":"%s"}' "$CWD_A" "$1"
}
# replaced_by claude|agy|copilot: respawn-pane -k kills what runs in the pane and starts that
# fake agent, in a process of its own.
replaced_by() {
    tm respawn-pane -k -t "$PANE" -c "$HOME" "$T/fake/$1 600"
    wait_until pane_command_is "$1" || true
}
CLEARED='^[|][|][|]sin estado[|]$'

echo "The old Claude Code's session ends after the resumed one has started"
new_server
replaced_by claude
claude_start s1 startup | hook start prueba
replaced_by claude
claude_start s1 resume | hook start prueba
session_end other
expect "…the pane keeps its mark, conversation, folder, state and icon" \
    "$(marked)" "^claude[|]s1[|]$CWD_A[|]idle[|]🤖\$"
hook clear </dev/null
expect "…and a clear by hand, with no payload, still clears it" "$(marked)" "$CLEARED"

echo "A Claude Code replaced by one that has not started its session"
new_server
replaced_by claude
claude_start s1 startup | hook start prueba
replaced_by claude
session_end other
expect "…the old one's SessionEnd clears the old state" "$(marked)" "$CLEARED"

echo "A late end on a pane with no <pane>.agent file"
new_server
replaced_by claude
claude_start s1 startup | hook start prueba
replaced_by claude
claude_start s1 resume | hook start prueba
rm "$(state_file).agent"
session_end other
expect "…it is read as Claude Code's, which runs there, and keeps its state" \
    "$(marked)" "^claude[|]s1[|]$CWD_A[|]idle[|]🤖\$"

echo "The old Copilot CLI's session ends after the new one has marked the pane"
new_copilot
copilot_hook SessionStart "$(copilot_start)"
replaced_by copilot
copilot_hook SessionStart "$(copilot_start | jq -c --arg s "$OTHER_CONV" '.session_id = $s')"
copilot_hook SessionEnd "$(copilot_end)"
expect "…the pane keeps its mark, conversation, folder, state and icon" \
    "$(marked)" "^copilot[|]$OTHER_CONV[|]$COPILOT_CWD[|]busy[|]🔨\$"
hook clear </dev/null
expect "…and a clear by hand clears it, without marking it again by its title" "$(marked)" "$CLEARED"

echo "A Claude Code replaced by a Copilot CLI ends after the new one has marked the pane"
new_server
replaced_by claude
claude_start s1 startup | hook start prueba
replaced_by copilot
tm select-pane -t "$PANE" -T 'GitHub Copilot'
copilot_hook SessionStart "$(copilot_start)"
session_end other
expect "…the pane keeps Copilot CLI's mark, conversation, folder, state and icon" \
    "$(marked)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CWD[|]busy[|]🔨\$"

echo "A Claude Code replaced by agy ends after agy has marked the pane"
new_server
replaced_by claude
claude_start s1 startup | hook start prueba
replaced_by agy
agy_line "$(agy_status idle)"
session_end other
expect "…the pane keeps agy's mark, conversation, folder, state and icon" \
    "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]idle[|]🤖\$"

echo "A Claude Code's session ends after agy has marked an empty pane"
new_server
replaced_by agy
agy_line "$(agy_status idle)"
session_end other
expect "…the pane keeps agy's mark, conversation, folder, state and icon" \
    "$(marked)" "^agy[|]$AGY_CONV[|]$AGY_CWD[|]idle[|]🤖\$"

# A Copilot CLI sends SessionStart with its first message: until then only its title says that it
# is there. busy_copilot_replaced leaves a busy one, on COPILOT_CONV, replaced by one resumed on
# OTHER_CONV to which nothing has been sent.
other_copilot_running() { pgrep -f "$T/resume/native/copilot -c .*--resume=$OTHER_CONV" >/dev/null; }
busy_copilot_replaced() {  # [launcher of the new one]
    copilot_with "--resume=$COPILOT_CONV"
    title_changed
    copilot_hook SessionStart "$(copilot_start)"
    expect "…the old one is busy on its conversation" "$(marked_session)|$(agy_state)" \
        "^copilot[|]$COPILOT_CONV[|]$COPILOT_CONV[|]busy\$"
    tm respawn-pane -k -t "$PANE" -c "$HOME" "exec $(printf '%q ' "${1:-$T/resume/launch}" "--resume=$OTHER_CONV")"
    [ -n "${1:-}" ] || wait_until other_copilot_running || true
    wait_until pane_command_is copilot || true
}

echo "A Copilot CLI restarted before its first message: the old one ends before the new title"
busy_copilot_replaced
tm select-pane -t "$PANE" -T 'dev-box'
copilot_hook SessionEnd "$(copilot_end)"
expect "…with no title yet, the old one's state goes" "$(marked)" "$CLEARED"
tm select-pane -t "$PANE" -T 'GitHub Copilot'
title_changed
expect "…and the title marks the pane, idle, with the new conversation" \
    "$(marked)" "^copilot[|]$OTHER_CONV[|][|]idle[|]🤖\$"

echo "A Copilot CLI restarted before its first message: the old one ends after the new title"
busy_copilot_replaced
tm select-pane -t "$PANE" -T 'GitHub Copilot'
title_changed
copilot_hook SessionEnd "$(copilot_end)"
expect "…the pane ends marked, idle, with the new conversation" \
    "$(marked)" "^copilot[|]$OTHER_CONV[|][|]idle[|]🤖\$"

# The real order: respawn-pane leaves the old title up, the old one ends while only the new one's
# launcher (whose arguments are just «copilot») runs, and only then the program opens and sets the
# title. This launcher starts its binary once the test creates $T/gate/open.
mkdir -p "$T/gate"
cat > "$T/gate/launch" <<EOF
#!/usr/bin/env bash
{
    printf 'until [ -e %q ]; do sleep 0.05; done\n' "$T/gate/open"
    printf '%q ' "$T/resume/native/copilot" -c 'trap "exit 0" INT; read -r -t 600 _; :' copilot "\$@"
    printf '</dev/tty\n:\n'
} > "$T/gate/launcher.sh"
exec -a copilot "$T/resume/bin/copilot" < "$T/gate/launcher.sh"
EOF
chmod +x "$T/gate/launch"
# A busy Copilot CLI replaced by that one, and its old end come while the program is not open.
ended_while_opening() {
    rm -f "$T/gate/open"
    busy_copilot_replaced "$T/gate/launch"
    copilot_hook SessionEnd "$(copilot_end)"
}
open_program() {
    : > "$T/gate/open"
    wait_until other_copilot_running || true
    tm select-pane -t "$PANE" -T 'GitHub Copilot'
    title_changed
}

echo "A Copilot CLI whose program opens late: the old one ends while the old title is up"
ended_while_opening
expect "…with only its launcher running, the old title marks the pane, with no conversation" \
    "$(tm display-message -p -t "$PANE" '#{pane_title}')|$(marked)" '^GitHub Copilot[|]copilot[|][|][|]idle[|]🤖$'
open_program
expect "…and its title, the same text, ends it idle with the new conversation" \
    "$(marked)" "^copilot[|]$OTHER_CONV[|][|]idle[|]🤖\$"

# Until that title the new one can report a state, with no conversation in it.
state_and_name() { cut -f1,2 "$(state_file)"; }
for reported in 'UserPromptSubmit busy 🔨' 'Stop done ✅'; do
    read -r event state icon <<< "$reported"
    echo "A Copilot CLI with no known conversation, $state when its title arrives"
    ended_while_opening
    copilot_hook "$event" "$(copilot_event "$event")"
    expect "…marked with no conversation, $state" "$(marked)" "^copilot[|][|][^|]*[|]${state}[|]${icon}\$"
    before="$(state_and_name)"
    open_program
    expect "…the title gives it the new conversation and leaves it $state" \
        "$(marked)" "^copilot[|]$OTHER_CONV[|][^|]*[|]${state}[|]${icon}\$"
    same "…with the state and name it had" "$(state_and_name)" "$before"
done

echo "A title on a Copilot CLI whose conversation is known, another one than its --resume"
copilot_with "--resume=$COPILOT_CONV"
copilot_hook SessionStart "$(copilot_start | jq -c --arg s "$OTHER_CONV" '.session_id = $s')"
title_changed
expect "…leaves its conversation and state" "$(marked_session)|$(agy_state)" "^copilot[|]$OTHER_CONV[|]$OTHER_CONV[|]busy\$"

echo "A node program takes the place of a Copilot CLI, whose title is still up"
new_copilot
copilot_hook SessionStart "$(copilot_start)"
tm respawn-pane -k -t "$PANE" -c "$HOME" "exec node -e 'setInterval(() => {}, 1000)'"
wait_until pane_command_is node || true
expect "…tmux calls it node, and the title is the old one" \
    "$(tm display-message -p -t "$PANE" '#{pane_current_command}|#{pane_title}')" '^node[|]GitHub Copilot$'
copilot_hook SessionEnd "$(copilot_end)"
expect "…the old one's SessionEnd leaves no mark, conversation, folder, state or icon" "$(marked)" "$CLEARED"

echo "Claude Code ends its own session, its SessionEnd hook run from inside the pane"
new_inside claude
inside "$(claude_start s1 startup)" "$KIT_SCRIPT" start prueba
expect "…with its mark and state" "$(marked)" "^claude[|]s1[|]$CWD_A[|]idle[|]🤖\$"
inside "$(claude_end clear)" sh -c "$(hook_commands SessionEnd)"
expect "…on /clear, the pane has no mark, conversation, folder, state or icon" \
    "$INSIDE_CODE|$(marked)" '^0[|][|][|][|]sin estado[|]$'
inside "$(claude_start s2 clear)" "$KIT_SCRIPT" start prueba
expect "…and the next SessionStart marks it again" "$(marked)" "^claude[|]s2[|]$CWD_A[|]idle[|]🤖\$"
inside "$(claude_end prompt_input_exit)" sh -c "$(hook_commands SessionEnd)"
expect "…on /exit, no mark, conversation, folder, state or icon" \
    "$INSIDE_CODE|$(marked)" '^0[|][|][|][|]sin estado[|]$'

echo "Copilot CLI ends its own session, its SessionEnd hook run from inside the pane"
new_inside copilot
tm select-pane -t "$PANE" -T 'GitHub Copilot'
inside "$(copilot_start)" "$KIT_COPILOT_HOOK" SessionStart
expect "…with its mark and state" "$(marked)" "^copilot[|]$COPILOT_CONV[|]$COPILOT_CWD[|]busy[|]🔨\$"
inside "$(copilot_end)" "$KIT_COPILOT_HOOK" SessionEnd
expect "…SessionEnd leaves no mark, conversation, folder, state or icon, its title still up" \
    "$INSIDE_CODE|$(marked)" '^0[|][|][|][|]sin estado[|]$'

echo "Claude Code is killed and only a shell takes its place"
new_server
running_claude
claude_start s1 startup | hook start prueba
tm respawn-pane -k -t "$PANE" -c "$HOME" /bin/sh
session_end other
expect "…its late SessionEnd clears the pane" "$(marked)" "$CLEARED"

# In the same process of the pane, as when a shell launched both: only the agent that runs there
# tells them apart.
echo "The marked Claude Code has gone and an unmarked Copilot CLI with its title runs in the pane"
new_copilot
claude_start s1 startup | hook start prueba
session_end other
expect "…its SessionEnd clears Claude Code's state and marks Copilot CLI, idle" \
    "$(marked)" '^copilot[|][|][|]idle[|]🤖$'

# ------------------------------------------------------------ carpetas y nombres raros
# Un nombre de carpeta puede llevar órdenes de tmux (#(…)), tabuladores, saltos de línea,
# comillas o acabar en ;: se usa entero y como texto, y nada de él se ejecuta. Las órdenes de
# estos nombres dejan un fichero «marca» si llegan a correr (cd; lo deja en $HOME).
ODD="$(mkdir -p "$T/odd" && cd "$T/odd" && pwd -P)"
mkdir -p "$T/pasted"
printf '#!/bin/sh\nprintf "%%s %%s" "$PWD" "$*"\n' > "$T/pasted/claude"
chmod +x "$T/pasted/claude"
marks() { find "$T" -name marca | wc -l | tr -d ' '; }
# La carpeta del panel, entera en PANE_DIR: $(…) le quitaría los saltos de línea del final de su
# nombre. Con -u: sin él, un cliente sin locale UTF-8 recibe _ en vez de los tabuladores.
# tmux 3.4 imprime «\$» por un «$» seguido de letra, _ o {: aquí se le quita esa \ (ninguna
# carpeta de la prueba lleva un «\$»).
TMUX_34=""
case "$(tmux -V)" in 'tmux 3.4'*) TMUX_34=1 ;; esac
read_pane_dir() {
    local d='$'
    PANE_DIR="$(tm -u display-message -p -t "$PANE" '#{pane_current_path}'; printf x)"
    PANE_DIR="${PANE_DIR%x}"; PANE_DIR="${PANE_DIR%$'\n'}"
    [ -z "$TMUX_34" ] || PANE_DIR="${PANE_DIR//\\$d/$d}"
}
in_dir() { read_pane_dir; [ "$PANE_DIR" = "$1" ]; }
pane_runs() { [ "$(tm display-message -p -t "$PANE" '#{pane_current_command}')" = "$1" ]; }
# Un tmux nuevo cuyo panel es una shell (la orden por defecto, como la de cualquier panel) en la
# carpeta $1. La carpeta llega por un fichero: en un argumento, tmux la expandiría o la partiría.
in_folder() {
    new_server
    find "$T" -name marca -delete
    mkdir -p "$1"
    printf '%s' "$1" > "$T/target"
    tm set-option -g default-shell /bin/sh
    # Con la orden: sin ella volvería a arrancar la shell de quien lanza la prueba.
    tm respawn-pane -k -t "$PANE" /bin/sh
    # Con la x detrás: sin ella, $(cat) se comería el salto de línea del final del nombre.
    tm send-keys -t "$PANE" "d=\$(cat '$T/target'; echo x); cd \"\${d%x}\"" Enter
    wait_until in_dir "$1" || true
}
claude_in_folder() {  # carpeta: un Claude (sin estado) en marcha en ella
    in_folder "$1"
    tm send-keys -t "$PANE" "'$T/fake/claude' 600" Enter
    wait_until pane_runs claude || true
}
# Lo que dejan los hooks de Claude Code, que pasan como nombre el de la carpeta.
claude_session() {  # carpeta id
    jq -nc --arg sid "$2" '{session_id: $sid, source: "startup"}' | hook start "${1##*/}"
}
# Recarga desde $T, para que una orden que se colara dejase su marca dentro. La espera da
# tiempo a las órdenes de un #(…), que tmux lanza aparte.
reload_in_t() { (cd "$T" && reload_pane "$@"); sleep 0.5; }
recorded() { resumed >/dev/null; cat "$T/resumed.log"; }
# El comando copiado, pegado en una shell, con un claude que dice su carpeta y sus argumentos.
pasted() { (cd "$T" && env PATH="$T/pasted:$PATH" bash --norc --noprofile -c "$1"); }
popup_of_pane() { printf 'n' | env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" close-popup pane "$PANE" 2>/dev/null; }
# close desde $T, para que una orden que se colara dejase su marca dentro.
copied() { (cd "$T" && close_yes pane "$PANE"); tm -u show-buffer 2>/dev/null || true; }

for dir in "$ODD/x#(cd; touch marca)y" "$ODD/w#[x];" "$ODD/a\$b \${c} \$_d \\"; do
    echo "Recargar una shell sin agente en la carpeta «${dir##*/}»"
    in_folder "$dir"
    reload_in_t
    read_pane_dir
    same "…la shell nueva arranca en ella" "$PANE_DIR" "$dir"
    same "…y nada de su nombre se ejecuta" "$(marks)" 0

    echo "Recargar un panel con un Claude en la carpeta «${dir##*/}»"
    in_folder "$dir"
    claude_session "$dir" abc-123
    reload_in_t
    same "…lo reanuda en ella con su conversación" "$(recorded)" "$dir --resume abc-123"
    same "…y nada de su nombre se ejecuta" "$(marks)" 0
done

for dir in "$ODD/a"$'\t'"touch marca;" "$ODD/a"$'\n'"b"; do
    echo "Recargar un panel con un Claude en una carpeta con $(printf '%q' "${dir##*/}")"
    in_folder "$dir"
    claude_session "$dir" abc-123
    reload_in_t
    same "…lo reanuda en la carpeta entera con su conversación" "$(recorded)" "$dir --resume abc-123"
    same "…y nada de su nombre se ejecuta" "$(marks)" 0

    echo "Cerrar un panel con un Claude en esa carpeta"
    in_folder "$dir"
    claude_session "$dir" abc-123
    expect "…el popup cuenta un solo Claude" "$(popup_of_pane)" 'Hay un Claude abierto:'
    same "…y el comando copiado, pegado, entra en ella y reanuda" "$(pasted "$(copied)")" "$dir --resume abc-123"
    same "…sin ejecutar nada de su nombre" "$(marks)" 0
done

echo "Cerrar un Claude sin sesión en una carpeta cuyo nombre imita otra línea de la lista"
dir="$ODD/a"$'\n'"%9"$'\t'"claude"$'\t'"1"$'\t'"0"$'\t'"9"
claude_in_folder "$dir"
popup="$(popup_of_pane)"
expect "…el popup cuenta un solo Claude" "$popup" 'Hay un Claude abierto:'
same "…y el comando copiado, pegado, entra en ella" "$(pasted "$(copied)")" "$dir --continue"

echo "Cerrar un Claude en una carpeta con caracteres de control"
dir="$ODD/e"$'\e'"[31m"$'\r'"f"
claude_in_folder "$dir"
popup="$(popup_of_pane)"
same "…el popup no lleva ninguno" "$(printf '%s' "$popup" | tr -d '\n' | tr -cd '[:cntrl:]' | wc -c | tr -d ' ')" 0
cmd="$(copied)"
same "…ni el comando copiado" "$(printf '%s' "$cmd" | tr -cd '[:cntrl:]' | wc -c | tr -d ' ')" 0
same "…que pegado entra en ella" "$(pasted "$cmd")" "$dir --continue"

echo "Cerrar un Claude en una carpeta cuyo nombre son solo caracteres de control"
dir="$ODD/"$'\001'
claude_in_folder "$dir"
expect "…el popup le pone ? por nombre y no descuadra sus columnas" "$(popup_of_pane | tr '\n' ' ')" \
    '🤖 [?] · abierto +sin id de sesión guardado'

# Un id de sesión lo escribe el hook del agente, y también cualquier programa de la máquina: solo
# se usa el que tiene la forma de un id.
for bad in 'abc;cd;touch marca' '--dangerously-skip-permissions'; do
    echo "Recargar y cerrar un Claude con el id de sesión «${bad}»"
    dir="$ODD/tienda"
    in_folder "$dir"
    claude_session "$dir" "$bad"
    reload_in_t
    same "…al recargar se reanuda como sin id" "$(recorded)" "$dir --continue"
    same "…sin ejecutar nada" "$(marks)" 0
    in_folder "$dir"
    claude_session "$dir" "$bad"
    expect "…el popup dice que no hay id" "$(popup_of_pane)" 'sin id de sesión guardado'
    same "…y el comando copiado, pegado, también" "$(pasted "$(copied)")" "$dir --continue"
    same "…sin ejecutar nada" "$(marks)" 0
done

echo "Un id con otros caracteres, para cada agente"
resume_of() {  # agente id
    env -u TMUX -u TMUX_PANE bash -c 'source "$1"; agent_resume "$2" "$3" /home/dev/shop' _ "$REPO/host-kit/lib.sh" "$1" "$2" | tr '\t' '|'
}
for case in 'claude:claude --continue' 'agy:agy -c' 'copilot:copilot --continue'; do
    same "…${case%%:*} reanuda como sin id" "$(resume_of "${case%%:*}" 'x$(touch marca)')" "/home/dev/shop|${case#*:}"
done
same "…y uno con letras, dígitos, punto, _ y - se usa" "$(resume_of claude 'A.b_c-9')" '/home/dev/shop|claude --resume A.b_c-9'

# Una carpeta cuyo nombre acaba en salto de línea, con la hermana sin él: quien la leyera sin
# el salto entraría en la otra.
END_DIR="$ODD/end"$'\n'
mkdir -p "$ODD/end" "$END_DIR"

echo "Recargar una shell sin agente en una carpeta acabada en un salto de línea"
in_folder "$END_DIR"
reload_in_t
read_pane_dir
same "…la shell nueva arranca en ella y no en su hermana" "$PANE_DIR" "$END_DIR"

echo "Recargar un panel con un Claude en esa carpeta"
in_folder "$END_DIR"
claude_session "$END_DIR" abc-123
reload_in_t
same "…lo reanuda en ella" "$(recorded)" "$END_DIR --resume abc-123"

echo "Cerrar un panel con un Claude en esa carpeta"
in_folder "$END_DIR"
claude_session "$END_DIR" abc-123
same "…el comando copiado, pegado, entra en ella y reanuda" "$(pasted "$(copied)")" "$END_DIR --resume abc-123"

echo "Una conversación que arrancó en una carpeta acabada en un salto de línea"
mkdir -p "$HOME/.claude/projects/p"
jq -nc --arg cwd "$END_DIR" '{cwd: $cwd}' > "$HOME/.claude/projects/p/fin-salto.jsonl"
in_folder "$ODD/tienda"
claude_session "$ODD/tienda" fin-salto
reload_in_t
same "…al recargar se reanuda en la suya" "$(recorded)" "$END_DIR --resume fin-salto"
in_folder "$ODD/tienda"
claude_session "$ODD/tienda" fin-salto
same "…y el comando copiado al cerrar, también" "$(pasted "$(copied)")" "$END_DIR --resume fin-salto"
rm "$HOME/.claude/projects/p/fin-salto.jsonl"

echo "Claude cambia a una carpeta acabada en un salto de línea"
new_server
jq -nc --arg cwd "$ODD/otra;" '{session_id: "s1", cwd: $cwd, source: "startup"}' | hook start prueba
same "…con @agent_cwd en la de antes" "$(cwd_option)" "$ODD/otra;"
jq -nc --arg cwd "$END_DIR" '{session_id: "s1", cwd: $cwd, tool_name: "Bash"}' | hook tool pre prueba
same "…se queda en ella: ni la nueva, que tmux no lleva, ni su hermana" "$(cwd_option)" "$ODD/otra;"

echo "agy termina un turno en una carpeta acabada en un salto de línea"
new_agy
AGY_CWD="$ODD/otra;"
first_turn ""
same "…con @agent_cwd en la de antes" "$(cwd_option)" "$ODD/otra;"
AGY_CWD="$END_DIR"
end_turn
same "…se queda en ella, no en la hermana de la nueva" "$(cwd_option)" "$ODD/otra;"

echo "agy pide un permiso en una carpeta acabada en un salto de línea"
new_agy
AGY_CWD="$ODD/otra;"
first_turn ""
AGY_CWD="$END_DIR"
agy_line "$(agy_status working true)"
same "…el panel pide el permiso" "$(agy_state)" attention
same "…y @agent_cwd se queda en la de antes" "$(cwd_option)" "$ODD/otra;"
AGY_CWD=/home/dev/shop

# Los nombres que pone el kit quedan como se dan: tmux no los expande como formato.
for name in 'x#{pane_id}y' 'semi;' '-a'; do
    echo "Claude empieza en una carpeta llamada «${name}»"
    new_server
    printf '{"session_id":"s1","source":"startup"}' | hook start "$name"
    same "…la ventana se llama así" "$(window_name)" "$name"
done

echo "Renombrar una ventana con el verbo rename"
for name in 'issue #{42} #(date)' 'done;' 'notas #[x];' ';'; do
    hook rename "$(window_of_pane)" "$name" </dev/null
    same "…queda «${name}»" "$(window_name)" "$name"
done

for name in 'Fix #{42}' 'Fix it;' '-a fix'; do
    echo "El título de agy es «${name}»"
    new_agy
    first_turn "$name"
    end_turn
    same "…la ventana se llama como lo dio agy" "$(window_name)" "$name"
done

echo "Claude trabaja en una carpeta cuyo nombre acaba en ;"
new_server
printf '{"session_id":"s1;","cwd":"%s","source":"startup"}' "$ODD/fin;" | hook start prueba
same "…@agent_cwd la lleva entera" "$(cwd_option)" "$ODD/fin;"
same "…y @agent_session, el id tal cual lo dio el hook" "$(tm show-options -p -t "$PANE" -qv @agent_session)" 's1;'

echo "…y pasa a mitad de turno a otra acabada en ;"
use_tool_in() { printf '{"session_id":"s1","cwd":"%s","tool_name":"Bash"}' "$1" | hook tool pre prueba; }
use_tool_in "$ODD/fin;"
use_tool_in "$ODD/otra;"
same "…@agent_cwd la lleva entera sin volver a pintar la ventana" "$(cwd_option)" "$ODD/otra;"

echo "Copilot CLI abre su panel en una carpeta con un tabulador en el nombre"
in_folder "$ODD/c"$'\t'"d"
tm send-keys -t "$PANE" "'$T/fake/copilot' 600" Enter
wait_until pane_runs copilot || true
tm select-pane -t "$PANE" -T 'GitHub Copilot'
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null
same "…el panel queda marcado" "$(cat "$(state_file).agent" 2>/dev/null)" copilot
same "…y la ventana se llama como la carpeta, sin el tabulador" "$(window_name)" cd

echo "Copilot CLI abre su panel en una carpeta con un «\$» en el nombre"
in_folder "$ODD/e\$f"
tm send-keys -t "$PANE" "'$T/fake/copilot' 600" Enter
wait_until pane_runs copilot || true
tm select-pane -t "$PANE" -T 'GitHub Copilot'
env TMUX="$TMUX_VALUE" "$KIT_SCRIPT" title-changed "$PANE" </dev/null
same "…el nombre de la carpeta se guarda entero" "$(cut -f2 "$(state_file)" 2>/dev/null)" 'e$f'

# Cerrar una ventana lanza a la vez los hooks de foco y de cierre del kit (run-shell, que enseña
# en el panel el estado de una orden que falla): lo que les desaparece a mitad no es un fallo.
# Un tmux delante en el PATH lo cierra justo antes de la orden que lo pinta.
vanishing() {  # las dos primeras palabras de la orden que llega tarde, la que se lo quita, y el verbo
    local before="$1" first="$2"; shift 2
    mkdir -p "$T/vanish"
    printf '#!/bin/sh\n[ "$1 $2" != %q ] || %q %s 2>/dev/null\nexec %q "$@"\n' \
        "$before" "$(command -v tmux)" "$first" "$(command -v tmux)" > "$T/vanish/tmux"
    chmod +x "$T/vanish/tmux"
    code=0
    env TMUX="$TMUX_VALUE" PATH="$T/vanish:$PATH" "$KIT_SCRIPT" "$@" </dev/null >/dev/null 2>&1 || code=$?
}
echo "La ventana se cierra mientras el hook de foco la está pintando"
new_server
vanishing "set-window-option -t" "kill-window -t main:0" focus "$PANE"
expect "…focus sale con 0" "$code" '^0$'

echo "Un espacio se cierra mientras refresh-all lo está pintando"
new_server
tm new-session -d -s zz -c "$HOME"
vanishing "set-option -t" "kill-session -t =zz" refresh-all
expect "…refresh-all sale con 0" "$code" '^0$'

echo "El tmux del socket por defecto"
expect "…sigue con su sesión y sin iconos del kit" \
    "$(tmd list-sessions -F '#{session_name}' 2>/dev/null)|$(tmd show-options -p -t centinela -qv @pane_icon 2>/dev/null)" '^centinela[|]$'

echo "El servidor de tmux se cierra con un vigilante en marcha"
new_agy
first_turn "Fix mobile login session"
pid1="$(watch_pid)"
expect "…el vigilante corre" "$(alive "${pid1:-0}")" '^vivo$'
tm kill-server
wait_until dead "${pid1:-0}" || true
expect "…y termina solo, sin tmux al que mirar" "$(alive "${pid1:-0}")" '^muerto$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
