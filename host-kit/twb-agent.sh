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
allowed the two spaces to talk always. An accepted message is delivered at once, even while
the receiver works, as a prompt that starts with a [twb] header naming the sender and the
command that replies to it; whatever the receiver's input box held is cleared. It waits only
while the receiver asks its owner something. Messages nobody accepts expire after 24 hours.

Commands (run them exactly in these forms):

  "$SELF" list
      The agents you can message: address, which agent it is, machine, space, window and state.

  "$SELF" send <machine>:%<pane> <<'TWB_MSG'
  your text, as many lines as you need
  TWB_MSG
      Sends the text to the agent at that address (as \`list\` prints it). Prints the
      message id and whether it waits for the owner.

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

sent() {  # qué es (Message, Reply)
    local id status
    id="$(jq -r .id <<< "$BODY")"
    status="$(jq -r .status <<< "$BODY")"
    case "$status" in
        accepted) echo "$1 $id sent: allowed by a rule of the owner, it is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something." ;;
        *) echo "$1 $id sent: $(describe_status "$status")." ;;
    esac
}

action="${1:-help}"
[ $# -gt 0 ] && shift
case "$action" in
    help|-h|--help)
        cmd_help
        exit 0
        ;;
    list|send|reply|status) ;;
    *) fail "no existe la orden «$action»: $(basename "$SELF") help dice cuáles hay" ;;
esac

case "$action" in
    send) [[ "${1:-}" =~ ^[A-Za-z0-9._-]+:%[0-9]+$ ]] || fail "uso: $(basename "$SELF") send <máquina>:%<panel>, con el texto por la entrada estándar" ;;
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
            jq -r '.agents[] | "\(.address)  \(if .agent then "\(.agent), " else "" end)machine \"\(.hostName)\", space \"\(.space)\", window \"\(.windowName)\", \(
                {idle: "idle", done: "idle (finished its turn)", busy: "working", question: "asking its owner a question", attention: "waiting for its owner"}[.state // ""] // "state unknown")"' <<< "$BODY"
        fi
        ;;
    send)
        post_text /api/agents/messages --arg from "$PANE" --arg to "$1"
        sent Message
        ;;
    reply)
        post_text "/api/agents/messages/$1/reply" --arg from "$PANE"
        sent Reply
        ;;
    status)
        call GET "/api/agents/messages/$1"
        echo "Message $1: $(describe_status "$(jq -r .status <<< "$BODY")")$(jq -r 'if .reason then " (\(.reason))" else "" end' <<< "$BODY")."
        ;;
esac
