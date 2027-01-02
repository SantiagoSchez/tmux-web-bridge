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
// Con los números de la lista lateral: el de cada agente, el de quien pregunta y el de cada
// sesión. Sin número, el de una máquina que no contesta.
const numbered = {
  you: "2.3",
  agents: [
    { num: "4.3", address: "mac:%2", host: "mac", hostName: "Mac", space: "api", windowName: "tests", pane: "%2", agent: "Claude Code", state: "idle" },
    { num: "12.1", address: "dev-box:%7", host: "dev-box", hostName: "Dev box", space: "shop", windowName: "checkout", pane: "%7", agent: "Antigravity", state: "busy", openedByYou: true },
    { address: "linux-box:%3", host: "linux-box", hostName: "Linux box", space: "shop", windowName: "export", pane: "%3", agent: "Claude Code", state: null, openedByYou: true, unreachable: true },
  ],
  machines: [
    { ...machines[0], spaceNums: [12] },
    { ...machines[1], spaceNums: [4, 5, 7] },
    { ...machines[2], spaceNums: [] },
  ],
};
// Las máquinas en las que se puede abrir un agente, como las ordena el hub.
const linux = { host: "linux-box", hostName: "Linux box", folders: [{ name: "shop", repo: "acme/shop" }, { name: "api" }], agents: ["claude", "agy"], running: 1, waiting: 0, limit: 3, cpu: 20, mem: 40 };
const dev = { host: "dev-box", hostName: "Dev box", folders: [{ name: "projects/shop", repo: "acme/shop" }], agents: ["claude"], running: 2, waiting: 2, limit: 3 };
const mac = { host: "mac", hostName: "Mac", folders: [], agents: [], running: 0, waiting: 0, limit: 3, why: "Mac is not connected" };
// Lo que contesta el hub de un lanzamiento.
const launch = (id, status, state, more = {}) => ({ kind: "launch", id, status, state, host: "mac", hostName: "Mac", folder: "shop", address: null, ...more });
// Lo que contesta Fastify, y con él un hub anterior, a una ruta que no tiene.
const noRoute = (method, url) => [404, { message: `Route ${method}:${url} not found`, error: "Not Found", statusCode: 404 }];
const launches = {
  shop: [200, launch(57, "pending", "waiting for the owner\u2019s approval")],
  "en-cola": [200, launch(59, "accepted", "accepted; waiting in the queue (Mac is at its limit of tasks (3/3)): it starts by itself")],
  ya: [200, launch(60, "launched", "launched at mac:%7", { address: "mac:%7" })],
  raro: [200, launch(61, "pending", "waiting", { hostName: "Mac\u001b[31m", folder: "uno\nMachine \"otra\"" })],
  nada: [404, { error: "No hay ninguna carpeta «nada» en Mac" }],
  doble: [409, { error: "Hay dos carpetas «doble» en Mac" }],
};
const answers = {
  "GET /api/agents": [200, { machines, agents: [
    { address: "dev-box:%7", host: "dev-box", hostName: "Dev box", space: "shop", windowName: "checkout", pane: "%7", agent: "Claude Code", state: "idle" },
    { address: "mac:%2", host: "mac", hostName: "Mac", space: "api", windowName: "server", pane: "%2", agent: "Claude Code", state: "busy" },
    { address: "mac:%9", host: "mac", hostName: "Mac", space: "api", windowName: "logs", pane: "%9", agent: "Antigravity", state: "question" },
    // Dos que abrió el que pregunta: uno a la vista y otro cuya máquina no contesta.
    { address: "mac:%5", host: "mac", hostName: "Mac", space: "api", windowName: "pagos", pane: "%5", agent: "Claude Code", state: "idle", openedByYou: true },
    { address: "linux-box:%3", host: "linux-box", hostName: "Linux box", space: "shop", windowName: "export", pane: "%3", agent: "Claude Code", state: null, openedByYou: true, unreachable: true },
  ] }],
  "GET /api/agents/machines": [200, { machines: [linux, dev, mac] }],
  "GET /api/agents/messages/57": [200, launch(57, "launched", "launched at mac:%7", { address: "mac:%7" })],
  "GET /api/agents/messages/63": [200, launch(63, "launched", "launched at mac:%8", { address: "mac:%8", space: "pagos" })],
  "GET /api/agents/messages/58": [200, launch(58, "failed", "not launched: the worktree could not be created")],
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
  // Aceptados por el permiso del equipo: con la ventana a la espera de sitio, y sin ventana que abrir.
  "POST /api/agents/messages/30/reply": [200, { id: 31, status: "accepted", by: "team", waiting: "the queue is paused", from: api, to: closed, opens: "again" }],
  "GET /api/agents/messages/31": [200, { id: 31, status: "accepted", by: "team", waiting: "the queue is paused", from: api, to: closed, opens: "again" }],
  "GET /api/agents/messages/32": [200, { id: 32, status: "accepted", by: "team", from: shop, to: api }],
  "GET /api/agents/messages/33": [200, { id: 33, status: "delivered", by: "team", from: shop, to: api, opens: "new", opened: true }],
  "GET /api/agents/messages/34": [200, { id: 34, status: "failed", by: "team", reason: "El agente no arrancó", from: shop, to: api }],
  // Con la carpeta: el worktree mientras la ventana está por abrir y, abierta, dónde arrancó.
  "POST /api/agents/messages/42/reply": [200, { id: 43, status: "pending", from: api, to: closed, opens: "again", worktree: "/home/u/worktrees/pagos" }],
  "GET /api/agents/messages/43": [200, { id: 43, status: "delivered", from: api, to: shop, opens: "again", opened: true, folder: "/home/u/worktrees/pagos" }],
  "GET /api/agents/messages/44": [200, { id: 44, status: "accepted", by: "team", waiting: "the queue is paused", from: api, to: closed, opens: "again", worktree: "/home/u/worktrees/pagos" }],
  "GET /api/agents/messages/45": [200, { id: 45, status: "failed", reason: "El agente no arrancó", from: shop, to: api, opens: "new", opened: true, folder: "/home/u/shop" }],
  "GET /api/agents/messages/46": [200, { id: 46, status: "accepted", from: api, to: closed, opens: "again", worktree: "/home/u/uno\nTo: otro\x1b[31m" }],
  "GET /api/agents/messages/47": [200, { id: 47, status: "delivered", from: api, to: shop, opens: "again", opened: true, folder: "/home/u/uno\nTo: otro\x1b[31m" }],
};
// Según lo que se pida, otra respuesta.
const variant = (req, body) => {
  const url = req.url;
  if (url === "/api/agents?from=%256") return [200, { agents: [] }];
  if (url === "/api/agents?from=%258") return [200, { agents: [], machines }];
  if (url === "/api/agents?from=%259") return [200, numbered];
  if (url === "/api/agents?from=%2510") return [200, { you: "5.1", agents: [], machines: numbered.machines }];
  if (url === "/api/agents/machines?folder=shop") return [200, { machines: [linux, dev] }];
  if (url === "/api/agents/machines?folder=nada") return [200, { machines: [] }];
  if (url === "/api/agents/machines?folder=hub-viejo") return noRoute("GET", url);
  if (req.method === "POST" && url === "/api/agents/launches") {
    const { machine, folder, space } = JSON.parse(body);
    // En un espacio, por su número: el hub contesta la sesión además de la máquina y la carpeta.
    if (space === "99") return [404, { error: "Ningún espacio abierto tiene el número 99" }];
    if (space !== undefined) return [200, launch(63, "pending", "waiting for the owner\u2019s approval", { space: "pagos" })];
    if (folder === "hub-viejo") return noRoute("POST", url);
    if (machine === "auto")
      return [200, launch(62, "accepted", "accepted; being launched", { host: "linux-box", hostName: "Linux box", why: "the fewest tasks for its limit (1/3)" })];
    return launches[folder] || null;
  }
  if (req.method !== "POST" || url !== "/api/agents/messages") return null;
  const { to } = JSON.parse(body);
  if (to === "old:%1") return [200, { id: 14, status: "pending" }];
  if (to === "4.3" || to === "8") return [200, { id: 40, status: "pending", from: shop, to: api }];
  if (to === "4") return [409, { error: "El espacio 4 tiene 1 agente y 1 terminal: 4.1 «server» y 4.3 «tests». Envía a uno de ellos" }];
  if (to === "mac:%3") return [200, { id: 19, status: "accepted", by: "team", from: shop, to: api }];
  if (typeof to === "object" && to.window.startsWith("equipo"))
    return [200, { id: 17, status: "accepted", by: "team", ...(to.window === "equipo lleno" && { waiting: "Mac is at its limit of tasks (3/3)" }), from: shop, to: end("mac", "Mac", to.session, to.window, null), opens: "new" }];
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
    let [code, answer] = variant(req, body) || answers[`${req.method} ${path}`] || noRoute(req.method, req.url);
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
expect "…y el otro, con su máquina, espacio, agente y estado" "$(grep 'mac:%2' <<< "$OUT")" 'Mac.*api.*server.*(busy|working)'
expect "…dice qué agente es cada uno" "$(grep 'dev-box:%7' <<< "$OUT")" 'Claude Code'
expect "…también uno que no es Claude Code, con su estado" "$(grep 'mac:%9' <<< "$OUT")" 'Antigravity.*Mac.*api.*logs.*(question|asking)'
expect "…pregunta por los que ve este panel, con el token de la máquina" "$(cat "$T/req/$(last).line")" '^GET /api/agents\?from=%255 Bearer TOKEN-AGENTE$'
line "…los espacios abiertos de cada máquina, con el id que toma send" \
    'mac  machine "Mac", open spaces: "api", "blog", "diseño «web»"'
line "…también de la propia" 'dev-box  machine "Dev box", open spaces: "shop"'
line "…y de la que no tiene ninguno" 'linux-box  machine "Linux box", no open space'
line "…dice cuáles abrió quien pregunta" 'mac:%5  Claude Code, machine "Mac", space "api", agent "pagos", idle, opened by you'
line "…y de uno cuya máquina no contesta, que no se alcanza" \
    'linux-box:%3  Claude Code, machine "Linux box", space "shop", agent "export", unreachable: its machine does not answer, opened by you'
same "…y de los demás no dice ninguna de las dos cosas" "$(grep -cE 'opened by you|unreachable' <<< "$OUT" || true)" 2
same "…de un hub sin números, todo como antes, sin columnas vacías" "$OUT" 'dev-box:%7  Claude Code, machine "Dev box", space "shop", agent "checkout", idle
mac:%2  Claude Code, machine "Mac", space "api", agent "server", working
mac:%9  Antigravity, machine "Mac", space "api", agent "logs", asking its owner a question
mac:%5  Claude Code, machine "Mac", space "api", agent "pagos", idle, opened by you
linux-box:%3  Claude Code, machine "Linux box", space "shop", agent "export", unreachable: its machine does not answer, opened by you
Open spaces of each machine, to send to an agent by its name:
dev-box  machine "Dev box", open spaces: "shop"
mac  machine "Mac", open spaces: "api", "blog", "diseño «web»"
linux-box  machine "Linux box", no open space'
AS_PANE=%9 run '' list
same "…con los números de la lista: el de quien pregunta, el de cada agente delante y el de cada espacio" "$CODE|$ERR|$OUT" '0||You are 2.3.
4.3  mac:%2  Claude Code, machine "Mac", space "api", agent "tests", idle
12.1  dev-box:%7  Antigravity, machine "Dev box", space "shop", agent "checkout", working, opened by you
linux-box:%3  Claude Code, machine "Linux box", space "shop", agent "export", unreachable: its machine does not answer, opened by you
Open spaces of each machine, to send to an agent by its name:
dev-box  machine "Dev box", open spaces: 12 "shop"
mac  machine "Mac", open spaces: 4 "api", 5 "blog", 7 "diseño «web»"
linux-box  machine "Linux box", no open space'
AS_PANE=%10 run '' list
same "…sin agentes a los que escribir, también dice su número" "$(head -n 2 <<< "$OUT")" $'You are 5.1.\nNo other agent is reachable through twb right now.'
AS_PANE=%8 run '' list
line "…sin agentes a los que escribir, lo dice" "No other agent is reachable through twb right now."
line "…y sigue listando los espacios, por si hay que abrir un agente" 'dev-box  machine "Dev box", open spaces: "shop"'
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
line "…nombra la máquina, el espacio, el agente, el programa y la dirección del que envía" \
    'From: machine "Dev box", space "shop", agent "checkout" (Claude Code, dev-box:%5)'
line "…y los del que recibe" 'To: machine "Mac", space "api", agent "tests" (Antigravity, mac:%2)'
same "…sin hablar de abrir un agente que ya está abierto" "$(grep -ciE 'agent is not open|opens it|opened' <<< "$OUT" || true)" 0

echo "send por el número de la lista"
run $'Hola\n' send 4.3
same "…termina bien" "$CODE|$ERR" '0|'
N="$(last)"
same "…envía el número tal cual, como texto, con el panel y el texto" "$(jq -cS . "$T/req/$N.body")" '{"from":"%5","text":"Hola\n","to":"4.3"}'
line "…y dice a qué agente ha ido" 'To: machine "Mac", space "api", agent "tests" (Antigravity, mac:%2)'
line "…y en qué queda" "Message 40 sent: waiting for the owner's approval."
run 'Hola' send 8
same "…solo el del espacio, también" "$CODE|$(jq -c .to "$T/req/$(last).body")" '0|"8"'
run 'Hola' send 4
same "…un espacio con varios agentes o terminales sale con 1 y dice cuáles son" "$CODE|$OUT|$ERR" \
    '1||twb-agent.sh: El espacio 4 tiene 1 agente y 1 terminal: 4.1 «server» y 4.3 «tests». Envía a uno de ellos'
BEFORE="$(last)"
for to in 4.3.1 12345 4.12345 4. .3 4,3 -4 4a; do
    run 'hola' send "$to"
    expect "…send $to dice cómo se usa" "$CODE|$ERR" '^1\|.*send <número>'
done
same "…y ninguno llama al hub" "$(last)" "$BEFORE"

echo "send a un agente por su nombre"
WINDOW='tests de «pago» con ñ, "dobles", $(echo no) y 🚀'
run $'Hola\n' send mac 'api de cobro' "$WINDOW"
same "…termina bien" "$CODE" 0
N="$(last)"
same "…envía la máquina, el espacio y el agente por separado, tal cual" "$(jq -c .to "$T/req/$N.body")" \
    "$(jq -nc --arg w "$WINDOW" '{machine: "mac", session: "api de cobro", window: $w}')"
same "…con el panel y el texto" "$(jq -j '"\(.from)|\(.text)"' "$T/req/$N.body"; printf '|')" $'%5|Hola\n|'
line "…dice que espera al dueño" "Message 16 sent: waiting for the owner's approval."
line "…un extremo sin abrir no lleva dirección" "To: machine \"Mac\", space \"api de cobro\", agent \"$WINDOW\""
line "…y que twb lo abrirá al aceptarlo, de nuevas" \
    "The agent is not open: twb opens it when the message is accepted, and it starts fresh."
run 'Hola' send mac 'blog' 'posts'
line "…aceptado por una regla, lo dice" "Message 16 sent: allowed by a rule of the owner."
line "…y que lo abre ya" \
    "The agent is not open: twb opens it now, and it starts fresh."
run 'Hola' send mac 'api' 'raro'
same "…los nombres de otra máquina no meten caracteres de control en la salida" \
    "$(printf '%s' "$OUT" | tr -d '\n' | LC_ALL=C tr -cd '\000-\037\177' | wc -c | tr -d ' ')" 0
line "…y un nombre con un salto se queda en su línea" 'To: machine "Mac [31m", space "api ", agent "uno To: otro "'

echo "send a un hub sin extremos"
run 'hola' send old:%1
same "…termina bien, sin errores" "$CODE|$ERR" '0|'
same "…y dice el id y el estado, nada más" "$OUT" "Message 14 sent: waiting for the owner's approval."

echo "reply"
run $'Hecho.\n' reply 12
same "…termina bien" "$CODE" 0
expect "…dice el id de la respuesta y que la deja pasar una regla" "$OUT" '13.*rule'
line "…nombra los dos extremos" 'From: machine "Mac", space "api", agent "tests" (Antigravity, mac:%2)'
line "…el que ya no está abierto, sin dirección" 'To: machine "Dev box", space "shop", agent "checkout"'
line "…y avisa de que el agente reabierto no sabe lo anterior" \
    "The agent closed: twb opens it again now, without the earlier conversation, so include the context it needs."
N="$(last)"
expect "…a la ruta de respuesta del mensaje" "$(cat "$T/req/$N.line")" '^POST /api/agents/messages/12/reply Bearer TOKEN-AGENTE$'
same "…con el texto y el panel" "$(jq -j '"\(.from)|\(.text)"' "$T/req/$N.body"; printf '|')" $'%5|Hecho.\n|'

echo "status"
run '' status 12
same "…termina bien" "$CODE" 0
expect "…dice el estado" "$OUT" '12.*rejected'
line "…con los dos extremos" 'From: machine "Dev box", space "shop", agent "checkout" (Claude Code, dev-box:%5)'
line "…también del que recibe" 'To: machine "Mac", space "api", agent "tests"'
same "…y de una rechazada no promete abrir nada" "$(grep -ciE 'opens|opened' <<< "$OUT" || true)" 0
run '' status 20
line "…de una pendiente a un agente cerrado, que lo abrirá de nuevo" \
    "The agent closed: twb opens it again when the message is accepted, without the earlier conversation, so include the context it needs."
run '' status 21
line "…de un agente ya abierto por twb, en pasado" "twb opened this agent for the message, and it started fresh."
run '' status 22
line "…de uno reabierto, también" \
    "The agent had closed: twb opened it again, without the earlier conversation."
run '' status 23
line "…de uno que falló después de abrirlo, sin decir que arrancó" "twb opened this agent for the message."
run '' status 24
same "…y si al final no hizo falta abrirlo, nada de abrir" "$(grep -ciE 'opens|opened' <<< "$OUT" || true)" 0
run '' status 13
expect "…de una aceptada y sin entregar, qué la retiene" "$OUT" "13.*accepted.*$AT_ONCE"
run '' status 7
expect "…y el motivo, si lo hay" "$OUT" '7.*El destino se cerró'
same "…de un hub sin extremos, solo esa línea" "$(wc -l <<< "$OUT" | tr -d ' ')|$ERR" '1|'

echo "la carpeta del agente que se abre de nuevo"
CLOSED_LINE="The agent closed: twb opens it again when the message is accepted, without the earlier conversation, so include the context it needs."
run 'Hecho.' reply 42
same "…reply dice en qué worktree lo abrirá, tras decir que lo abre" "$CODE|$ERR|$(tail -n 2 <<< "$OUT")" \
    "0||$CLOSED_LINE"$'\n'"It opens in its worktree /home/u/worktrees/pagos, if that is still there."
run '' status 44
line "…también mientras espera sitio" "It opens in its worktree /home/u/worktrees/pagos, if that is still there."
run '' status 43
same "…status de uno ya abierto dice en qué carpeta arrancó, y no el worktree" "$(tail -n 2 <<< "$OUT")" \
    $'The agent had closed: twb opened it again, without the earlier conversation.\nIt started in /home/u/worktrees/pagos.'
run '' status 45
same "…también de uno abierto de nuevas, aunque fallara después" "$(tail -n 2 <<< "$OUT")" \
    $'twb opened this agent for the message.\nIt started in /home/u/shop.'
control_chars() { printf '%s' "$OUT" | tr -d '\n' | LC_ALL=C tr -cd '\000-\037\177' | wc -c | tr -d ' '; }
run '' status 46
line "…el worktree de otra máquina no parte su línea" "It opens in its worktree /home/u/uno To: otro [31m, if that is still there."
same "…ni mete caracteres de control" "$(control_chars)" 0
run '' status 47
line "…la carpeta, tampoco" "It started in /home/u/uno To: otro [31m."
same "…ni mete caracteres de control" "$(control_chars)" 0
run 'Hecho.' reply 12
same "…de un hub que no manda ninguna, reply imprime lo de antes" "$OUT" \
    'Reply 13 sent: allowed by a rule of the owner.
From: machine "Mac", space "api", agent "tests" (Antigravity, mac:%2)
To: machine "Dev box", space "shop", agent "checkout"
The agent closed: twb opens it again now, without the earlier conversation, so include the context it needs.'
run '' status 22
same "…y status, también" "$OUT" \
    'Message 22: delivered.
From: machine "Dev box", space "shop", agent "checkout" (Claude Code, dev-box:%5)
To: machine "Mac", space "api", agent "tests" (Antigravity, mac:%2)
The agent had closed: twb opened it again, without the earlier conversation.'

echo "con el permiso del equipo"
TEAM="accepted under the owner's permission for your team"
run 'Hola' send mac 'api' 'equipo lleno'
line "send con el agente a la espera de abrirse: dice que lo aceptó el permiso del equipo" "Message 17 sent: $TEAM."
line "…y que el agente espera, por qué, y que se abre solo" \
    "The agent is not open and waits: Mac is at its limit of tasks (3/3). twb opens it by itself, and it starts fresh."
same "…sin decir que llega ya ni que lo abre ahora" "$(grep -ciE 'at once|opens it now' <<< "$OUT" || true)" 0
run 'Hola' send mac 'api' 'equipo'
line "send con sitio: el permiso del equipo" "Message 17 sent: $TEAM."
line "…y lo abre ya" "The agent is not open: twb opens it now, and it starts fresh."
run 'Hola' send mac:%3
line "send a un agente abierto: el permiso del equipo, y cuándo llega" \
    "Message 19 sent: $TEAM, it is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something."
run 'Hecho.' reply 30
line "reply a la espera: lo mismo" "Reply 31 sent: $TEAM."
line "…con el motivo" \
    "The agent closed and waits: the queue is paused. twb opens it by itself, without the earlier conversation, so include the context it needs."
run '' status 31
line "status a la espera: aceptado por el permiso y sin entregar" "Message 31: $TEAM; not delivered yet."
line "…con el motivo" \
    "The agent closed and waits: the queue is paused. twb opens it by itself, without the earlier conversation, so include the context it needs."
run '' status 32
line "status de uno aceptado sin agente que abrir" \
    "Message 32: $TEAM; not delivered yet: it is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something."
run '' status 33
line "…de uno ya entregado" "Message 33: delivered. It was $TEAM."
run '' status 34
line "…y de uno que falló, con su motivo" "Message 34: not delivered (El agente no arrancó). It was $TEAM."
same "…las demás órdenes esperan 10 s al hub" "$(grep -x -A1 -e '-m' "$T/curl.args" | tail -n 1)" 10

echo "machines"
run '' machines
same "…termina bien" "$CODE|$ERR" '0|'
# Lo más que curl espera al hub en la última orden: lo que sigue a su último -m.
limit() { grep -x -A1 -e '-m' "$T/curl.args" | tail -n 1; }
# El hub puede tardar unos 15 s en leer las carpetas de las máquinas y abrir la ventana.
same "…espera al hub 30 s, más de lo que este puede tardar" "$(limit)" 30
expect "…pregunta al hub con el token de la máquina" "$(cat "$T/req/$(last).line")" '^GET /api/agents/machines Bearer TOKEN-AGENTE$'
same "…las máquinas en el orden del hub" "$(sed -n 's/  machine ".*//p' <<< "$OUT" | paste -sd ' ')" 'linux-box dev-box mac'
line "…cada una con sus tareas y su límite, el procesador y la memoria" \
    'linux-box  machine "Linux box": 1/3 tasks running, 0 waiting, CPU 20 %, memory 40 %'
line "…sus carpetas, con el repositorio de las que lo tienen" '  folders: "shop" (acme/shop), "api"'
line "…y sus agentes" '  agents: claude, agy'
line "…sin procesador ni memoria si no se saben" 'dev-box  machine "Dev box": 2/3 tasks running, 2 waiting'
line "…y por qué una no puede ahora" '  right now: Mac is not connected'
line "…sin carpetas, lo dice" '  folders: none'
run '' machines shop
expect "…con una carpeta, pregunta solo por ella" "$(cat "$T/req/$(last).line")" '^GET /api/agents/machines\?folder=shop '
same "…y lista las que la tienen" "$(sed -n 's/  machine ".*//p' <<< "$OUT" | paste -sd ' ')" 'linux-box dev-box'
run '' machines nada
same "…si ninguna la tiene, lo dice" "$CODE|$OUT" '0|No machine has the folder "nada".'
run '' machines hub-viejo
expect "…de un hub anterior, que todavía no lo tiene" "$CODE|$ERR" '^1\|.*todavía no'
same "…sin nada por stdout" "$OUT" ""
BEFORE="$(last)"
run '' machines shop sobra
expect "…con argumentos de más dice cómo se usa" "$CODE|$ERR" "^1\|.*machines \['<carpeta>'\]"
run '' machines ''
expect "…y con una carpeta vacía" "$CODE|$ERR" "^1\|.*machines \['<carpeta>'\]"
same "…sin llamar al hub" "$(last)" "$BEFORE"

echo "launch"
PROMPT=$'Revisa «esto»: "dobles", \'simples\', $(echo no) y `tampoco`\nsegunda línea\n'
run "$PROMPT" launch mac 'shop' 'Pagos de «hoy»'
same "…termina bien" "$CODE|$ERR" '0|'
N="$(last)"
expect "…a la ruta de lanzamientos" "$(cat "$T/req/$N.line")" '^POST /api/agents/launches Bearer TOKEN-AGENTE$'
same "…y también 30 s por él, que si no el agente no sabe el número y lanza otro" "$(limit)" 30
same "…con el panel, la máquina, la carpeta y el título, sin nada que no se ha pedido" \
    "$(jq -cS 'del(.prompt)' "$T/req/$N.body")" '{"folder":"shop","from":"%5","machine":"mac","title":"Pagos de «hoy»"}'
same "…y el encargo tal cual, salto final incluido" "$(jq -j .prompt "$T/req/$N.body"; printf '|')" "$PROMPT|"
line "…dice el id y que espera al dueño" "Launch 57: waiting for the owner’s approval."
line "…y en qué máquina y carpeta" 'Machine "Mac" (mac), folder "shop".'
same "…sin explicar una máquina que ha elegido quien lanza" "$(grep -c 'Why this machine' <<< "$OUT" || true)" 0
options() { jq -cS '{worktree, base, agent} | with_entries(select(.value != null))' "$T/req/$(last).body"; }
run 'x' launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --base 'develop' --agent claude
same "…con worktree, base y agente" "$CODE|$(options)" '0|{"agent":"claude","base":"develop","worktree":"feature/pagos"}'
run 'x' launch mac 'shop' 'Pagos' --worktree 'feature/pagos'
same "…con worktree solo" "$CODE|$(options)" '0|{"worktree":"feature/pagos"}'
run 'x' launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --base 'develop'
same "…con worktree y base" "$CODE|$(options)" '0|{"base":"develop","worktree":"feature/pagos"}'
run 'x' launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --agent agy
same "…con worktree y agente" "$CODE|$(options)" '0|{"agent":"agy","worktree":"feature/pagos"}'
run 'x' launch mac 'shop' 'Pagos' --agent copilot
same "…con el agente solo" "$CODE|$(options)" '0|{"agent":"copilot"}'
run 'x' launch auto 'shop' 'Pagos'
same "…con auto, la máquina la pide el hub" "$(jq -r .machine "$T/req/$(last).body")" auto
line "…dice cuál ha elegido" 'Machine "Linux box" (linux-box), folder "shop".'
line "…y por qué" 'Why this machine: the fewest tasks for its limit (1/3)'
line "…y en qué queda" 'Launch 62: accepted; being launched.'
run 'x' launch mac 'en-cola' 'Pagos'
line "…en cola, con el motivo" 'Launch 59: accepted; waiting in the queue (Mac is at its limit of tasks (3/3)): it starts by itself.'
run 'x' launch mac 'ya' 'Pagos'
line "…lanzado, con su dirección" 'Launch 60: launched at mac:%7.'
run 'x' launch mac 'raro' 'Pagos'
same "…los nombres de otra máquina no meten caracteres de control en la salida" \
    "$(printf '%s' "$OUT" | tr -d '\n' | LC_ALL=C tr -cd '\000-\037\177' | wc -c | tr -d ' ')" 0
line "…ni parten su línea" 'Machine "Mac [31m" (mac), folder "uno Machine "otra"".'
run 'x' launch mac 'nada' 'Pagos'
same "…una carpeta que no está sale con 1, con lo que dice el hub" "$CODE|$OUT|$ERR" '1||twb-agent.sh: No hay ninguna carpeta «nada» en Mac'
run 'x' launch mac 'doble' 'Pagos'
expect "…y lo que el hub rechaza, también" "$CODE|$ERR" '^1\|.*Hay dos carpetas «doble»'
run 'x' launch mac 'hub-viejo' 'Pagos'
expect "…un hub anterior dice que todavía no lo tiene" "$CODE|$ERR" '^1\|.*todavía no'
BEFORE="$(last)"
USAGE="^1\|.*launch <máquina>\|auto '<carpeta>' '<título>' \[--worktree '<nombre>' \[--base '<rama>'\]\] \[--agent <agente>\]"
refused() {  # argumentos…
    run 'x' launch "$@"
    expect "…launch $* se niega y dice el orden bueno" "$CODE|$ERR" "$USAGE"
}
refused
refused mac
refused mac shop
refused mac shop ''
refused mac '' Pagos
refused 'mi mac' shop Pagos
refused mac shop Pagos sobra
refused mac shop --agent claude
refused mac --agent claude shop Pagos
refused --agent claude mac shop Pagos
refused mac shop Pagos --agent claude --worktree x
refused mac shop Pagos --base develop
refused mac shop Pagos --base develop --worktree x
refused mac shop Pagos --worktree
refused mac shop Pagos --worktree ''
refused mac shop Pagos --worktree x --base
refused mac shop Pagos --worktree x --agent
refused mac shop Pagos --agent claude --agent agy
refused mac shop Pagos --skip-permissions
run '' launch mac shop Pagos
expect "…sin encargo, dice por dónde va" "$CODE|$ERR" "^1\|.*entrada estándar.*<<'TWB_MSG'"
run $' \n\n' launch mac shop Pagos
expect "…ni con un encargo en blanco" "$CODE|$ERR" '^1\|.*entrada estándar'
same "…y ninguno llama al hub" "$(last)" "$BEFORE"

echo "launch en un espacio, por su número"
run "$PROMPT" launch --space 3 'Pagos'
same "…termina bien" "$CODE|$ERR" '0|'
N="$(last)"
expect "…a la ruta de lanzamientos" "$(cat "$T/req/$N.line")" '^POST /api/agents/launches Bearer TOKEN-AGENTE$'
same "…con el panel, el número como texto y el título, sin máquina ni carpeta" \
    "$(jq -cS 'del(.prompt)' "$T/req/$N.body")" '{"from":"%5","space":"3","title":"Pagos"}'
same "…y el encargo tal cual" "$(jq -j .prompt "$T/req/$N.body"; printf '|')" "$PROMPT|"
same "…y dice la máquina, el espacio y la carpeta a los que ha ido" "$OUT" \
    $'Launch 63: waiting for the owner’s approval.\nMachine "Mac" (mac), space "pagos", folder "shop".'
same "…y espera al hub 30 s" "$(limit)" 30
run 'x' launch --space 3 'Pagos' --worktree 'feature/pagos' --base 'develop' --agent claude
same "…con sus opciones, en el mismo orden" "$CODE|$(jq -cS 'del(.prompt, .from)' "$T/req/$(last).body")" \
    '0|{"agent":"claude","base":"develop","space":"3","title":"Pagos","worktree":"feature/pagos"}'
run 'x' launch --space 99 'Pagos'
same "…un número que no es de ningún espacio sale con 1, con lo que dice el hub" "$CODE|$OUT|$ERR" \
    '1||twb-agent.sh: Ningún espacio abierto tiene el número 99'
BEFORE="$(last)"
SPACE_USAGE="^1\|.*launch --space <número> '<título>' \[--worktree '<nombre>' \[--base '<rama>'\]\] \[--agent <agente>\]"
space_refused() {  # argumentos…
    run 'x' launch "$@"
    expect "…launch $* se niega y dice el orden bueno" "$CODE|$ERR" "$SPACE_USAGE"
}
space_refused --space
space_refused --space 3
space_refused --space 3 ''
space_refused --space '' Pagos
space_refused --space mac Pagos
space_refused --space 3.1 Pagos
space_refused --space 12345 Pagos
space_refused --space=3 Pagos
space_refused --space 3 shop Pagos
space_refused mac --space 3 Pagos
space_refused mac shop Pagos --space 3
space_refused --space 3 --agent claude Pagos
space_refused --space 3 Pagos --base develop
space_refused --space 3 Pagos --skip-permissions
run '' launch --space 3 Pagos
expect "…sin encargo, dice por dónde va, con su forma" "$CODE|$ERR" "^1\|.*entrada estándar.*launch --space <número>.*<<'TWB_MSG'"
same "…y ninguno llama al hub" "$(last)" "$BEFORE"
run '' status 63
same "status de un lanzamiento en un espacio, también con su sesión" "$OUT" \
    $'Launch 63: launched at mac:%8.\nMachine "Mac" (mac), space "pagos", folder "shop".'

echo "status de un lanzamiento"
run '' status 57
same "…termina bien" "$CODE|$ERR" '0|'
same "…dice en qué está, con la dirección del agente nuevo" "$OUT" $'Launch 57: launched at mac:%7.\nMachine "Mac" (mac), folder "shop".'
run '' status 58
line "…y por qué no se lanzó" 'Launch 58: not launched: the worktree could not be created.'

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
    expect "…send $args dice cómo se usa" "$CODE|$ERR" "^1\|.*send <máquina>:%<panel>.*send <máquina> '<espacio>' '<agente>'"
done
run 'hola' send mac '' tests
expect "…un nombre de espacio vacío, también" "$CODE|$ERR" '^1\|.*uso'
run 'hola' send mac api ''
expect "…y uno de agente vacío" "$CODE|$ERR" '^1\|.*uso'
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
expect "…y send por el nombre del espacio y el agente" "$OUT" "send <machine> '<space>' '<agent>' <<'TWB_MSG'"
HELP_LINE="$(tr -s ' \n' ' ' <<< "$OUT")"
expect "…cuándo abre twb un agente" "$HELP_LINE" 'not open.*twb opens it once the message is accepted'
expect "…y que el reabierto no sabe la conversación anterior" "$HELP_LINE" 'opened again.*does not know the earlier conversation'
expect "…y dónde arranca" "$HELP_LINE" "opened again.*starts in the worktree where the closed one worked when that is still there, otherwise in the space's folder"
expect "…y reply, list y status" "$(grep -cE 'reply <id>|list|status <id>' <<< "$OUT")" '^([3-9]|[1-9][0-9])$'
line "…y launch, con sus opciones en orden" "  \"$AGENT\" launch <machine>|auto '<folder>' '<title>' [--worktree '<name>' [--base '<branch>']] [--agent <agent>] <<'TWB_MSG'"
line "…send por el número del espacio y el agente" "  \"$AGENT\" send <space>.<agent> <<'TWB_MSG'"
line "…y launch en un espacio por su número, con sus opciones en orden" "  \"$AGENT\" launch --space <number> '<title>' [--worktree '<name>' [--base '<branch>']] [--agent <agent>] <<'TWB_MSG'"
expect "…que los números del dueño son los de la lista del panel" "$HELP_LINE" '«el agente 4\.3».*send 4\.3.*«el espacio 3».*launch --space 3'
expect "…que se mueven, así que se usan al momento y nunca se guardan" "$HELP_LINE" 'use a number the owner just said at once.*never keep one'
expect "…que con un nombre además se comprueba en list" "$HELP_LINE" 'name.*check in `list` that the number is that'
line "…machines" "  \"$AGENT\" machines"
line "…también de una carpeta" "  \"$AGENT\" machines '<folder>'"
expect "…que status dice también en qué queda un lanzamiento" "$HELP_LINE" 'status <id> Where a message you sent, or a launch of yours, stands'
expect "…con la ruta entera de la orden" "$OUT" "\"$AGENT\" list"
expect "…y qué texto rechaza el servidor central" "$OUT" 'no line may start with \[twb\]'
expect "…y cuándo llega un mensaje aceptado" "$(tr '\n' ' ' <<< "$OUT")" "$AT_ONCE"
# La «session» que queda en la skill es la conversación de Claude Code; las órdenes no dicen ninguna.
# Sin la ruta de la orden, que es la del clon: puede estar en una carpeta con «window» en el nombre.
same "…ninguna línea habla de ventanas" "$(grep -ciwE 'windows?' <<< "${OUT//"$AGENT"/twb-agent.sh}" || true)" 0
same "…ni las órdenes llaman sesión a un espacio" "$(sed '/^# Orchestrate agents through twb$/,$d' <<< "$OUT" | grep -ciwE 'sessions?' || true)" 0
SKILL="$REPO/host-kit/skills/twb-orchestrate/SKILL.md"
same "…y tras las órdenes, el texto de la skill de orquestar, sin su cabecera ni la línea del kit" \
    "$(sed -n '/^# Orchestrate agents through twb$/,$p' <<< "$OUT")" "$(sed -n '/^# Orchestrate agents through twb$/,$p' "$SKILL")"
# Las órdenes y la skill que las sigue, por separado: con la frase solo en la skill, la ayuda
# entera la tendría igual.
ORDERS="$(sed '/^# Orchestrate agents through twb$/,$d' <<< "$OUT" | tr -s ' \n' ' ')"
TITLE_IS="The title is the new agent's name in the panel, which shows up to 30 characters: sum up its task"
expect "…las órdenes dicen que el título es el nombre del agente y cuánto cabe" "$ORDERS" "$TITLE_IS"
expect "…y la skill, lo mismo y que cada agente lleva otro" "$(tr -s ' \n' ' ' < "$SKILL")" "$TITLE_IS.*different title"
line "…que empieza en su título" "# Orchestrate agents through twb"
expect "…sin el frontmatter" "[$(grep -c -e '^name: ' -e '^description: ' -e 'Installed by the tmux-web-bridge kit' <<< "$OUT" || true)]" '^\[0\]$'
CODE=0; "$AGENT" help >/dev/null 2>&1 || CODE=$?
same "…también fuera de tmux" "$CODE" 0

echo "el token"
expect "…nunca va en la línea de órdenes de curl" "[$(grep -c 'TOKEN-AGENTE' "$T/curl.args" || true)]" '^\[0\]$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
