#!/usr/bin/env bash
# Mensajes entre agentes (Claude Code, Antigravity o Copilot CLI) a través del servidor central de twb: un agente lista
# los demás (de esta máquina y de las otras), les envía un mensaje, responde al que le llegó y
# pregunta en qué quedó el suyo. El servidor central sabe qué máquina habla por su token
# (~/.config/tmux-web-bridge/agent-token, que escribe al instalar o actualizar el kit), y el
# dueño acepta o rechaza cada mensaje en el panel antes de que llegue. El texto va por la
# entrada estándar, nunca en la línea de órdenes, y el token tampoco: curl lo lee de un
# descriptor.
#
#   twb-agent.sh list                     los agentes a los que puede escribir este panel
#   twb-agent.sh send <máquina>:%<panel>  envía la entrada estándar a ese agente
#   twb-agent.sh send <máquina> '<sesión>' '<ventana>'
#                                         la envía al agente de esa ventana; si no está abierta,
#                                         twb la abre cuando se acepta el mensaje
#   twb-agent.sh reply <id>               responde al mensaje <id>, que le llegó a este panel
#   twb-agent.sh status <id>              en qué quedó el mensaje <id> que envió esta máquina
#   twb-agent.sh help                     la guía, para el agente
#
# Lo que lee el agente (la guía, los resultados) va en inglés; los errores, en español por
# stderr y con código 1, como task-done de tmux-window-title.sh.

set -u

SELF="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}/tmux-web-bridge"
HUB_ENV="$CONF/notify.env"
TOKEN_FILE="$CONF/agent-token"

fail() {
    echo "twb-agent.sh: $*" >&2
    exit 1
}

cmd_help() {
    cat <<EOF
twb-agent.sh: message the other agents (Claude Code, Antigravity or GitHub Copilot CLI) on the owner's machines through twb.

The owner approves every message in the twb panel before it is delivered, unless they
allowed the two sessions to talk always. An accepted message is delivered at once, even while
the receiver works, as a prompt that starts with a [twb] header naming the sender and the
command that replies to it; whatever the receiver's input box held is cleared. It waits only
while the receiver asks its owner something. Messages nobody accepts expire after 24 hours.

Commands (run them exactly in these forms):

  "$SELF" list
      The agents you can message: address, which agent it is, machine, session, window and
      state, and then the open sessions of each machine.

  "$SELF" send <machine>:%<pane> <<'TWB_MSG'
  your text, as many lines as you need
  TWB_MSG
      Sends the text to the agent at that address (as \`list\` prints it). Prints the
      message id, both ends and whether it waits for the owner.

  "$SELF" send <machine> '<session>' '<window>' <<'TWB_MSG'
  your text
  TWB_MSG
      Sends the text to the agent of the window of that name in that tmux session of the
      machine (the machine and its sessions as \`list\` prints them). Write both names in single
      quotes; a name with an apostrophe does not fit that form, so send to its address.
      When that window is not open, twb opens it once the message is accepted, in the open
      session of that name or else from the machine's added folder of that name, and starts
      an agent there. With neither, the send is refused, naming the sessions and folders.
      A window that closed is opened again for your message (also for a reply), and its new
      agent does not know the earlier conversation: include the context it needs.

  "$SELF" reply <id> <<'TWB_MSG'
  your text
  TWB_MSG
      Replies to message <id>, which twb delivered to you; the reply goes to its sender.

  "$SELF" status <id>
      Where a message you sent stands: pending, accepted, delivered, rejected, expired
      or failed.

Always pass the text in a here-document with a quoted delimiter, as above, and never use
the delimiter as a line of the text. The text may hold up to 8000 characters, with line
breaks and tabs but no other control characters, and no line may start with [twb], which
marks what twb itself writes. Say who you are and what you need in the text itself:
the receiver works on its own task and its owner reads every message. When a message is
rejected, expires or cannot be delivered, twb tells you with a [twb] notice.
EOF
}

# Lo que hace falta para hablar con el servidor central: el panel, la URL y el token.
setup() {
    PANE="${TMUX_PANE:-}"
    [ -n "$PANE" ] || fail "no estás dentro de tmux, así que twb no sabe qué agente eres"
    [ -r "$HUB_ENV" ] || fail "falta $HUB_ENV, así que esta máquina no habla con el servidor central de twb"
    [ -r "$TOKEN_FILE" ] || fail "falta $TOKEN_FILE: actualiza el kit de esta máquina desde el panel de twb para poder enviar mensajes"
    command -v curl >/dev/null 2>&1 && command -v jq >/dev/null 2>&1 || fail "hacen falta curl y jq"
    HUB_URL="$(
        # shellcheck disable=SC1090
        . "$HUB_ENV"
        printf '%s' "${HUB_URL:-}"
    )"
    [ -n "$HUB_URL" ] || fail "$HUB_ENV no dice la URL del servidor central (HUB_URL)"
    IFS= read -r TOKEN < "$TOKEN_FILE" || [ -n "${TOKEN:-}" ] || fail "$TOKEN_FILE está vacío"
}

# call MÉTODO RUTA [curl…]: deja la respuesta en BODY; una negativa sale con su mensaje.
call() {
    local method="$1" route="$2" out code
    shift 2
    out="$(curl -sS -m 10 -X "$method" -w '\n%{http_code}' \
        -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") \
        "$@" "${HUB_URL%/}$route" 2>/dev/null)" || fail "el servidor central de twb no responde ($HUB_URL)"
    code="${out##*$'\n'}"
    BODY="${out%$'\n'*}"
    if [ "$code" != 200 ]; then
        local why
        why="$(jq -r '.error // empty' <<< "$BODY" 2>/dev/null)"
        fail "${why:-el servidor central de twb respondió HTTP $code}"
    fi
}

# El texto, de la entrada estándar y tal cual (con su salto final), en JSON con los campos dados.
post_text() {
    local route="$1"
    shift
    [ -t 0 ] && fail "el texto va por la entrada estándar: $(basename "$SELF") help dice cómo"
    jq -n --rawfile text /dev/stdin "$@" '$ARGS.named + {text: $text}' > "$WORK/body" || fail "no se pudo leer el texto"
    call POST "$route" -H 'Content-Type: application/json' --data-binary @"$WORK/body"
}

describe_status() {
    case "$1" in
        pending) echo "waiting for the owner's approval" ;;
        accepted) echo "accepted; not delivered yet: it is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something" ;;
        delivering|delivered) echo "delivered" ;;
        rejected) echo "rejected by the owner" ;;
        expired) echo "expired without delivery" ;;
        failed) echo "not delivered" ;;
        *) echo "$1" ;;
    esac
}

# Los nombres vienen de otras máquinas: sin caracteres de control, que partirían la línea o
# mandarían secuencias a la terminal.
JQ_CLEAN='def clean: if type == "string" then gsub("[[:cntrl:]]"; " ") else . end;'

# Los extremos del mensaje de BODY y lo que pasa con la ventana del que recibe, una línea por
# dato. De un hub que no los manda, nada.
describe_ends() {
    jq -r "$JQ_CLEAN"'
        def side:
            "machine \"\(.hostName | clean)\", session \"\(.space | clean)\", window \"\(.windowName | clean)\""
            + ([.agent, .address] | map(select(. != null) | clean) | if length > 0 then " (\(join(", ")))" else "" end);
        def fresh:
            if .opens == "again"
            then "an agent that does not know the earlier conversation, so include the context it needs."
            else "an agent that starts fresh." end;
        (if .from and .to then "From: \(.from | side)", "To: \(.to | side)" else empty end),
        (if .opens == null then empty
         elif .opened then
             if .status == "failed" then "twb opened the window for this message."
             elif .opens == "again" then "The window had closed: twb opened it again, with an agent that does not know the earlier conversation."
             else "twb opened the window for this message, with an agent that started fresh." end
         elif .status == "pending" or .status == "accepted" then
             (if .opens == "again" then "The window closed: twb opens it again" else "The window is not open: twb opens it" end)
             + (if .status == "accepted" then " now" else " when the message is accepted" end)
             + ", with \(fresh)"
         else empty end)' <<< "$BODY"
}

sent() {  # qué es (Message, Reply)
    local id status opens
    id="$(jq -r .id <<< "$BODY")"
    status="$(jq -r .status <<< "$BODY")"
    opens="$(jq -r '.opens // empty' <<< "$BODY")"
    case "$status" in
        accepted)
            # Con una ventana por abrir, cuándo llega lo dice la línea de la ventana.
            if [ -n "$opens" ]; then
                echo "$1 $id sent: allowed by a rule of the owner."
            else
                echo "$1 $id sent: allowed by a rule of the owner, it is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something."
            fi ;;
        *) echo "$1 $id sent: $(describe_status "$status")." ;;
    esac
    describe_ends
}

action="${1:-help}"
[ $# -gt 0 ] && shift
case "$action" in
    help|-h|--help)
        cmd_help
        exit 0
        ;;
    list|send|reply|status) ;;
    *) fail "no existe la orden «${action}»: $(basename "$SELF") help dice cuáles hay" ;;
esac

case "$action" in
    send)
        if [ $# = 1 ]; then
            [[ "$1" =~ ^[A-Za-z0-9._-]+:%[0-9]+$ ]]
        else
            [ $# = 3 ] && [[ "$1" =~ ^[A-Za-z0-9._-]+$ ]] && [ -n "$2" ] && [ -n "$3" ]
        fi || fail "uso: $(basename "$SELF") send <máquina>:%<panel>, o $(basename "$SELF") send <máquina> '<sesión>' '<ventana>', con el texto por la entrada estándar"
        ;;
    reply) [[ "${1:-}" =~ ^[0-9]+$ ]] || fail "uso: $(basename "$SELF") reply <id>, con el texto por la entrada estándar" ;;
    status) [[ "${1:-}" =~ ^[0-9]+$ ]] || fail "uso: $(basename "$SELF") status <id>" ;;
esac

setup
WORK="$(mktemp -d "${TMPDIR:-/tmp}/twb-agent.XXXXXX")" || fail "no se pudo crear una carpeta temporal"
trap 'rm -rf "$WORK"' EXIT

case "$action" in
    list)
        call GET /api/agents --get --data-urlencode "from=$PANE"
        if [ "$(jq '.agents | length' <<< "$BODY")" = 0 ]; then
            echo "No other agent is reachable through twb right now."
        else
            jq -r "$JQ_CLEAN"'.agents[] | map_values(clean) | "\(.address)  \(if .agent then "\(.agent), " else "" end)machine \"\(.hostName)\", session \"\(.space)\", window \"\(.windowName)\", \(
                {idle: "idle", done: "idle (finished its turn)", busy: "working", question: "asking its owner a question", attention: "waiting for its owner"}[.state // ""] // "state unknown")"' <<< "$BODY"
        fi
        # Las sesiones abiertas de cada máquina, también las que no tienen agente: a una ventana
        # suya se puede escribir por su nombre. Un hub que no las manda no añade nada.
        jq -r "$JQ_CLEAN"'.machines // [] | if length == 0 then empty else
            "Open sessions of each machine, to send to a window by its name:",
            (.[] | "\(.host | clean)  machine \"\(.hostName | clean)\", \(.spaces
                | if length == 0 then "no open session" else "open sessions: " + (map("\"\(clean)\"") | join(", ")) end)")
            end' <<< "$BODY"
        ;;
    send)
        if [ $# = 1 ]; then
            post_text /api/agents/messages --arg from "$PANE" --arg to "$1"
        else
            TO="$(jq -nc --arg machine "$1" --arg session "$2" --arg window "$3" '$ARGS.named')"
            post_text /api/agents/messages --arg from "$PANE" --argjson to "$TO"
        fi
        sent Message
        ;;
    reply)
        post_text "/api/agents/messages/$1/reply" --arg from "$PANE"
        sent Reply
        ;;
    status)
        call GET "/api/agents/messages/$1"
        STATE="$(describe_status "$(jq -r .status <<< "$BODY")")"
        # Con una ventana por abrir, qué la retiene lo dice la línea de la ventana.
        [ -z "$(jq -r 'select(.status == "accepted") | .opens // empty' <<< "$BODY")" ] ||
            STATE="accepted; not delivered yet"
        echo "Message $1: $STATE$(jq -r 'if .reason then " (\(.reason))" else "" end' <<< "$BODY")."
        describe_ends
        ;;
esac
