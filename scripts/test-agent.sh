#!/usr/bin/env bash
# Prueba de host-kit/twb-agent.sh, la orden con la que un agente (Claude Code o Antigravity) habla con los
# de otras ventanas y máquinas a través del hub. Ejecuta el script de verdad contra un hub
# falso en un puerto de loopback, que guarda cada petición (método, ruta, cabecera
# Authorization y cuerpo) y responde como el hub. Sin tmux: basta con TMUX_PANE. Un curl
# falso delante en el PATH apunta sus argumentos, para comprobar que el token no va en la
# línea de órdenes. KEEP=1 conserva la carpeta.
#
# En Linux y en macOS.
#
# Uso: scripts/test-agent.sh

set -euo pipefail

OS="$(uname -s)"
case "$OS" in
    Linux|Darwin) ;;
    *) echo "scripts/test-agent.sh: solo funciona en Linux y macOS, no en $OS." >&2; exit 1 ;;
esac
for tool in node jq curl; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
AGENT="$REPO/host-kit/twb-agent.sh"
T="$(mktemp -d "${TMPDIR:-/tmp}/twbag.XXXXXX")"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" XDG_CONFIG_HOME="$T/config"
unset TMUX TMUX_PANE
CONF="$XDG_CONFIG_HOME/tmux-web-bridge"
PIDS=()
cleanup() {
    for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
    if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi
}
trap cleanup EXIT
mkdir -p "$HOME" "$CONF" "$T/bin" "$T/req"

# El curl falso: apunta sus argumentos, uno por línea, y llama al de verdad.
REAL_CURL="$(command -v curl)"
cat > "$T/bin/curl" <<EOF
#!/bin/sh
printf '%s\n' "\$@" >> "$T/curl.args"
exec "$REAL_CURL" "\$@"
EOF
chmod +x "$T/bin/curl"
export PATH="$T/bin:$PATH"

# ------------------------------------------------------------ hub falso
# Cada petición deja req/N.line («MÉTODO RUTA AUTH») y req/N.body (el cuerpo, tal cual).
node -e '
const http = require("http"), fs = require("fs");
const [dir, portFile] = process.argv.slice(1);
const TOKEN = "Bearer TOKEN-AGENTE";
let n = 0;
// Los extremos de un mensaje, como los manda el hub.
const end = (host, hostName, space, windowName, address, agent) => ({ host, hostName, space, windowName, address, ...(agent ? { agent } : {}) });
const shop = end("dev-box", "Dev box", "shop", "checkout", "dev-box:%5", "Claude Code");
const api = end("mac", "Mac", "api", "tests", "mac:%2", "Antigravity");
const closed = end("mac", "Mac", "api", "tests", null);
const machines = [
  { host: "dev-box", hostName: "Dev box", spaces: ["shop"] },
  { host: "mac", hostName: "Mac", spaces: ["api", "blog", "diseño «web»"] },
  { host: "linux-box", hostName: "Linux box", spaces: [] },
];
const answers = {
  "GET /api/agents": [200, { machines, agents: [
    { address: "dev-box:%7", host: "dev-box", hostName: "Dev box", space: "shop", windowName: "checkout", pane: "%7", agent: "Claude Code", state: "idle" },
    { address: "mac:%2", host: "mac", hostName: "Mac", space: "api", windowName: "server", pane: "%2", agent: "Claude Code", state: "busy" },
    { address: "mac:%9", host: "mac", hostName: "Mac", space: "api", windowName: "logs", pane: "%9", agent: "Antigravity", state: "question" },
  ] }],
  "POST /api/agents/messages": [200, { id: 12, status: "pending", from: shop, to: api }],
  "POST /api/agents/messages/12/reply": [200, { id: 13, status: "accepted", from: api, to: end("dev-box", "Dev box", "shop", "checkout", null), opens: "again" }],
  "GET /api/agents/messages/12": [200, { id: 12, status: "rejected", from: shop, to: closed, opens: "new" }],
  "GET /api/agents/messages/13": [200, { id: 13, status: "accepted", from: api, to: shop }],
  // Sin extremos: un hub anterior a ellos.
  "GET /api/agents/messages/7": [200, { id: 7, status: "failed", reason: "El destino se cerró o ya no ejecuta ningún agente" }],
  "GET /api/agents/messages/20": [200, { id: 20, status: "pending", from: shop, to: closed, opens: "again" }],
  "GET /api/agents/messages/21": [200, { id: 21, status: "accepted", from: shop, to: api, opens: "new", opened: true }],
  "GET /api/agents/messages/22": [200, { id: 22, status: "delivered", from: shop, to: api, opens: "again", opened: true }],
  "GET /api/agents/messages/23": [200, { id: 23, status: "failed", reason: "El agente no arrancó", from: shop, to: api, opens: "new", opened: true }],
  // La ventana apareció antes de aceptarlo: twb no abrió ninguna.
  "GET /api/agents/messages/24": [200, { id: 24, status: "delivered", from: shop, to: api, opens: "new", opened: false }],
};
// Según lo que se pida, otra respuesta.
const variant = (req, body) => {
  const url = req.url;
  if (url === "/api/agents?from=%256") return [200, { agents: [] }];
  if (url === "/api/agents?from=%258") return [200, { agents: [], machines }];
  if (req.method !== "POST" || url !== "/api/agents/messages") return null;
  const { to } = JSON.parse(body);
  if (to === "old:%1") return [200, { id: 14, status: "pending" }];
  if (typeof to === "object" && to.window === "raro")
    return [200, { id: 15, status: "pending", from: shop, to: end("mac", "Mac\u001b[31m", "api\r", "uno\nTo: otro\u0007", null), opens: "new" }];
  if (typeof to === "object")
    return [200, { id: 16, status: to.session === "blog" ? "accepted" : "pending", from: shop, to: end("mac", "Mac", to.session, to.window, null), opens: "new" }];
  return null;
};
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    n++;
    fs.writeFileSync(`${dir}/${n}.line`, `${req.method} ${req.url} ${req.headers.authorization || "-"}`);
    fs.writeFileSync(`${dir}/${n}.body`, body);
    const path = req.url.split("?")[0];
    let [code, answer] = variant(req, body) || answers[`${req.method} ${path}`] || [404, { error: "Not Found" }];
    if (req.headers.authorization !== TOKEN) [code, answer] = [401, { error: "Token de mensajes entre agentes inválido o revocado" }];
    else if (body.includes("nadie:%1")) [code, answer] = [404, { error: "No existe la máquina nadie" }];
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(answer));
  });
}).listen(0, "127.0.0.1", function () { fs.writeFileSync(portFile, String(this.address().port)); });
' "$T/req" "$T/hub.port" >/dev/null 2>&1 &
PIDS+=("$!")
for _ in $(seq 50); do [ -s "$T/hub.port" ] && break; sleep 0.1; done
[ -s "$T/hub.port" ] || { echo "El hub falso no arrancó" >&2; exit 1; }
HUB="http://127.0.0.1:$(cat "$T/hub.port")"
write_conf() {
    printf 'HUB_URL=%s\nHOST_ID=dev-box\nNOTIFY_TOKEN=TOKEN-AVISOS\n' "$HUB" > "$CONF/notify.env"
    printf 'TOKEN-AGENTE\n' > "$CONF/agent-token"
    chmod 600 "$CONF/agent-token"
}
write_conf

FAILS=0
ok() { printf '\033[32m✓\033[0m %s\n' "$1"; }
ko() { printf '\033[31m✗\033[0m %s\n' "$1"; FAILS=$((FAILS + 1)); }
expect() {  # descripción salida patrón
    if printf '%s' "$2" | grep -qE "$3"; then ok "$1"; else ko "$1 — salió: $2"; fi
}
same() {  # descripción obtenido esperado
    if [ "$2" = "$3" ]; then ok "$1"; else ko "$1 — salió: $(printf '%q' "$2"), se esperaba $(printf '%q' "$3")"; fi
}
last() { ls "$T/req" | sed -n 's/\.line$//p' | sort -n | tail -n 1; }
# run [entrada] -- args…: deja la salida en OUT, el error en ERR y el código en CODE.
run() {
    local input="$1"; shift
    CODE=0
    OUT="$(printf '%s' "$input" | TMUX_PANE="${AS_PANE:-%5}" "$AGENT" "$@" 2>"$T/err")" || CODE=$?
    ERR="$(cat "$T/err")"
}

line() {  # descripción línea: la salida la tiene entera
    if grep -qxF -- "$2" <<< "$OUT"; then ok "$1"; else ko "$1 — salió: $OUT"; fi
}

# ------------------------------------------------------------ casos
# Lo que el agente lee de cuándo llega un mensaje aceptado.
AT_ONCE='delivered at once, even while the receiver works.*waits only while the receiver asks its owner something'
echo "list"
run '' list
same "…termina bien" "$CODE" 0
expect "…lista los agentes con su dirección" "$OUT" 'dev-box:%7'
expect "…uno que te espera (idle), como libre" "$(grep 'dev-box:%7' <<< "$OUT")" 'idle$'
expect "…y el otro, con su máquina, espacio, ventana y estado" "$(grep 'mac:%2' <<< "$OUT")" 'Mac.*api.*server.*(busy|working)'
expect "…dice qué agente es cada uno" "$(grep 'dev-box:%7' <<< "$OUT")" 'Claude Code'
expect "…también uno que no es Claude Code, con su estado" "$(grep 'mac:%9' <<< "$OUT")" 'Antigravity.*Mac.*api.*logs.*(question|asking)'
expect "…pregunta por los que ve este panel, con el token de la máquina" "$(cat "$T/req/$(last).line")" '^GET /api/agents\?from=%255 Bearer TOKEN-AGENTE$'
line "…las sesiones abiertas de cada máquina, con el id que toma send" \
    'mac  machine "Mac", open sessions: "api", "blog", "diseño «web»"'
line "…también de la propia" 'dev-box  machine "Dev box", open sessions: "shop"'
line "…y de la que no tiene ninguna" 'linux-box  machine "Linux box", no open session'
AS_PANE=%8 run '' list
line "…sin agentes a los que escribir, lo dice" "No other agent is reachable through twb right now."
line "…y sigue listando las sesiones, por si hay que abrir una ventana" 'dev-box  machine "Dev box", open sessions: "shop"'
AS_PANE=%6 run '' list
same "…un hub sin máquinas no añade nada" "$CODE|$OUT|$ERR" '0|No other agent is reachable through twb right now.|'

echo "send"
TEXT=$'Revisa «esto»: "dobles", \'simples\', $(echo no) y `tampoco`\nsegunda línea\n'
run "$TEXT" send dev-box:%7
same "…termina bien" "$CODE" 0
expect "…dice el id y que espera al dueño" "$OUT" '12.*(approv|owner)'
N="$(last)"
expect "…a la ruta de mensajes" "$(cat "$T/req/$N.line")" '^POST /api/agents/messages Bearer TOKEN-AGENTE$'
same "…con el texto tal cual, salto final incluido" "$(jq -j .text "$T/req/$N.body"; printf '|')" "$TEXT|"
same "…desde este panel, al destino dado" "$(jq -r '"\(.from) \(.to)"' "$T/req/$N.body")" "%5 dev-box:%7"
line "…nombra la máquina, la sesión, la ventana, el agente y la dirección del que envía" \
    'From: machine "Dev box", session "shop", window "checkout" (Claude Code, dev-box:%5)'
line "…y los del que recibe" 'To: machine "Mac", session "api", window "tests" (Antigravity, mac:%2)'
same "…sin hablar de abrir una ventana que ya está abierta" "$(grep -ciE 'window is not open|opens it|opened' <<< "$OUT" || true)" 0

echo "send a una ventana por su nombre"
WINDOW='tests de «pago» con ñ, "dobles", $(echo no) y 🚀'
run $'Hola\n' send mac 'api de cobro' "$WINDOW"
same "…termina bien" "$CODE" 0
N="$(last)"
same "…envía la máquina, la sesión y la ventana por separado, tal cual" "$(jq -c .to "$T/req/$N.body")" \
    "$(jq -nc --arg w "$WINDOW" '{machine: "mac", session: "api de cobro", window: $w}')"
same "…con el panel y el texto" "$(jq -j '"\(.from)|\(.text)"' "$T/req/$N.body"; printf '|')" $'%5|Hola\n|'
line "…dice que espera al dueño" "Message 16 sent: waiting for the owner's approval."
line "…un extremo sin ventana abierta no lleva dirección" "To: machine \"Mac\", session \"api de cobro\", window \"$WINDOW\""
line "…y que twb la abrirá al aceptarlo, con un agente nuevo" \
    "The window is not open: twb opens it when the message is accepted, with an agent that starts fresh."
run 'Hola' send mac 'blog' 'posts'
line "…aceptado por una regla, lo dice" "Message 16 sent: allowed by a rule of the owner."
line "…y que la abre ya" \
    "The window is not open: twb opens it now, with an agent that starts fresh."
run 'Hola' send mac 'api' 'raro'
same "…los nombres de otra máquina no meten caracteres de control en la salida" \
    "$(printf '%s' "$OUT" | tr -d '\n' | LC_ALL=C tr -cd '\000-\037\177' | wc -c | tr -d ' ')" 0
line "…y un nombre con un salto se queda en su línea" 'To: machine "Mac [31m", session "api ", window "uno To: otro "'

echo "send a un hub sin extremos"
run 'hola' send old:%1
same "…termina bien, sin errores" "$CODE|$ERR" '0|'
same "…y dice el id y el estado, nada más" "$OUT" "Message 14 sent: waiting for the owner's approval."

echo "reply"
run $'Hecho.\n' reply 12
same "…termina bien" "$CODE" 0
expect "…dice el id de la respuesta y que la deja pasar una regla" "$OUT" '13.*rule'
line "…nombra los dos extremos" 'From: machine "Mac", session "api", window "tests" (Antigravity, mac:%2)'
line "…el que ya no está abierto, sin dirección" 'To: machine "Dev box", session "shop", window "checkout"'
line "…y avisa de que el agente de la ventana reabierta no sabe lo anterior" \
    "The window closed: twb opens it again now, with an agent that does not know the earlier conversation, so include the context it needs."
N="$(last)"
expect "…a la ruta de respuesta del mensaje" "$(cat "$T/req/$N.line")" '^POST /api/agents/messages/12/reply Bearer TOKEN-AGENTE$'
same "…con el texto y el panel" "$(jq -j '"\(.from)|\(.text)"' "$T/req/$N.body"; printf '|')" $'%5|Hecho.\n|'

echo "status"
run '' status 12
same "…termina bien" "$CODE" 0
expect "…dice el estado" "$OUT" '12.*rejected'
line "…con los dos extremos" 'From: machine "Dev box", session "shop", window "checkout" (Claude Code, dev-box:%5)'
line "…también del que recibe" 'To: machine "Mac", session "api", window "tests"'
same "…y de una rechazada no promete abrir nada" "$(grep -ciE 'opens|opened' <<< "$OUT" || true)" 0
run '' status 20
line "…de una pendiente a una ventana cerrada, que la abrirá de nuevo" \
    "The window closed: twb opens it again when the message is accepted, with an agent that does not know the earlier conversation, so include the context it needs."
run '' status 21
line "…de una ventana ya abierta por twb, en pasado" "twb opened the window for this message, with an agent that started fresh."
run '' status 22
line "…de una reabierta, también" \
    "The window had closed: twb opened it again, with an agent that does not know the earlier conversation."
run '' status 23
line "…de una que falló después de abrirla, sin decir que el agente arrancó" "twb opened the window for this message."
run '' status 24
same "…y si al final no hizo falta abrirla, nada de abrir" "$(grep -ciE 'opens|opened' <<< "$OUT" || true)" 0
run '' status 13
expect "…de una aceptada y sin entregar, qué la retiene" "$OUT" "13.*accepted.*$AT_ONCE"
run '' status 7
expect "…y el motivo, si lo hay" "$OUT" '7.*El destino se cerró'
same "…de un hub sin extremos, solo esa línea" "$(wc -l <<< "$OUT" | tr -d ' ')|$ERR" '1|'

echo "errores"
run 'hola' send nadie:%1
same "…una negativa del hub sale con 1" "$CODE" 1
expect "…con su mensaje en español por stderr" "$ERR" 'No existe la máquina nadie'
same "…y nada por stdout" "$OUT" ""
printf 'OTRO\n' > "$CONF/agent-token"
run '' list
expect "…un token que el hub no conoce" "$CODE|$ERR" '^1\|.*Token de mensajes entre agentes inválido'
rm "$CONF/agent-token"
BEFORE="$(last)"
run '' list
expect "…sin agent-token dice que se actualice el kit" "$CODE|$ERR" '^1\|.*agent-token: actualiza el kit'
same "…y no llama al hub" "$(last)" "$BEFORE"
write_conf; rm "$CONF/notify.env"
run '' list
expect "…sin notify.env dice que la máquina no habla con el hub" "$CODE|$ERR" '^1\|.*notify\.env, así que esta máquina no habla'
write_conf
CODE=0; OUT="$("$AGENT" list 2>"$T/err")" || CODE=$?
expect "…fuera de tmux se niega" "$CODE|$(cat "$T/err")" '^1\|.*tmux'
run '' send
expect "…send sin destino dice cómo se usa" "$CODE|$ERR" '^1\|.*send'
BEFORE="$(last)"
for args in "mac api" "mac api tests sobra" "mac:%2 api tests" "mac:%2 sobra" "mac"; do
    # shellcheck disable=SC2086
    run 'hola' send $args
    expect "…send $args dice cómo se usa" "$CODE|$ERR" "^1\|.*send <máquina>:%<panel>.*send <máquina> '<sesión>' '<ventana>'"
done
run 'hola' send mac '' tests
expect "…un nombre de sesión vacío, también" "$CODE|$ERR" '^1\|.*uso'
run 'hola' send mac api ''
expect "…y uno de ventana vacío" "$CODE|$ERR" '^1\|.*uso'
same "…y ninguno llama al hub" "$(last)" "$BEFORE"
run '' status doce
expect "…status sin número también" "$CODE|$ERR" '^1\|.*status'
run '' borra
expect "…una orden que no existe también" "$CODE|$ERR" '^1\|.*help'
printf 'HUB_URL=http://127.0.0.1:1\nHOST_ID=dev-box\n' > "$CONF/notify.env"
run '' list
expect "…un hub que no responde" "$CODE|$ERR" '^1\|.*no responde'
write_conf

echo "help"
run '' help
same "…termina bien" "$CODE" 0
expect "…explica send con un here-document entre comillas" "$OUT" "send <machine>:%<pane> <<'TWB_MSG'"
expect "…y send por el nombre de la sesión y la ventana" "$OUT" "send <machine> '<session>' '<window>' <<'TWB_MSG'"
HELP_LINE="$(tr -s ' \n' ' ' <<< "$OUT")"
expect "…cuándo abre twb una ventana" "$HELP_LINE" 'not open.*twb opens it once the message is accepted'
expect "…y que la reabierta no sabe la conversación anterior" "$HELP_LINE" 'opened again.*does not know the earlier conversation'
expect "…y reply, list y status" "$(grep -cE 'reply <id>|list|status <id>' <<< "$OUT")" '^[3-9]'
expect "…con la ruta entera de la orden" "$OUT" "\"$AGENT\" list"
expect "…y qué texto rechaza el servidor central" "$OUT" 'no line may start with \[twb\]'
expect "…y cuándo llega un mensaje aceptado" "$(tr '\n' ' ' <<< "$OUT")" "$AT_ONCE"
CODE=0; "$AGENT" help >/dev/null 2>&1 || CODE=$?
same "…también fuera de tmux" "$CODE" 0

echo "el token"
expect "…nunca va en la línea de órdenes de curl" "[$(grep -c 'TOKEN-AGENTE' "$T/curl.args" || true)]" '^\[0\]$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
