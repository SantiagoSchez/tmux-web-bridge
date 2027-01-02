#!/usr/bin/env bash
# Mensajes entre agentes (Claude Code, Antigravity o Copilot CLI) a través del servidor central de twb: un agente lista
# los demás (de esta máquina y de las otras), les envía un mensaje, responde al que le llegó,
# pregunta en qué quedó el suyo y abre otros agentes en las carpetas del dueño. El servidor central sabe qué máquina habla por su token
# (~/.config/tmux-web-bridge/agent-token, que escribe al instalar o actualizar el kit), y el
# dueño acepta o rechaza cada mensaje en el panel antes de que llegue. El texto va por la
# entrada estándar, nunca en la línea de órdenes, y el token tampoco: curl lo lee de un
# descriptor.
#
#   twb-agent.sh list                     los agentes a los que puede escribir este panel
#   twb-agent.sh send <máquina>:%<panel>  envía la entrada estándar a ese agente
#   twb-agent.sh send <máquina> '<espacio>' '<agente>'
#                                         la envía a ese agente; si no está abierto, twb lo
#                                         abre cuando se acepta el mensaje
#   twb-agent.sh send <número>            la envía al agente con ese número de la lista del panel
#                                         (4.3, o 4 en un espacio con un solo agente o terminal)
#   twb-agent.sh reply <id>               responde al mensaje <id>, que le llegó a este panel
#   twb-agent.sh machines ['<carpeta>']   en qué máquinas puede abrir un agente
#   twb-agent.sh launch <máquina>|auto '<carpeta>' '<título>' [--worktree '<nombre>'
#       [--base '<rama>']] [--agent <agente>]
#                                         abre un agente con la entrada estándar como encargo;
#                                         con auto, la máquina la elige el servidor central
#   twb-agent.sh launch --space <número> '<título>' [las mismas opciones]
#                                         lo abre en el espacio con ese número de la lista
#   twb-agent.sh status <id>              en qué quedó el mensaje o el lanzamiento <id>
#   twb-agent.sh help                     la guía, para el agente
#
# Lo que lee el agente (la guía, los resultados) va en inglés; los errores, en español por
# stderr y con código 1.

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
twb-agent.sh: message the other agents (Claude Code, Antigravity or GitHub Copilot CLI) on the owner's machines through twb, and launch new ones.

The owner approves every message in the twb panel before it is delivered, unless they
allowed the two spaces to talk always. An accepted message is delivered at once, even while
the receiver works, as a prompt that starts with a [twb] header naming the sender and the
command that replies to it; whatever the receiver's input box held is cleared. It waits only
while the receiver asks its owner something. Messages nobody accepts expire after 24 hours.

Commands (run them exactly in these forms):

  "$SELF" list
      The agents you can message: address, program (Claude Code, Antigravity or Copilot CLI),
      machine, space, agent and state, and then the open spaces of each machine. Those you
      launched say "opened by you". Each line starts with its number in the panel's side list
      (space.agent), and each space has its own; a line first says which number is yours.

  "$SELF" send <machine>:%<pane> <<'TWB_MSG'
  your text, as many lines as you need
  TWB_MSG
      Sends the text to the agent at that address (as \`list\` prints it). Prints the
      message id, both ends and whether it waits for the owner.

  "$SELF" send <machine> '<space>' '<agent>' <<'TWB_MSG'
  your text
  TWB_MSG
      Sends the text to the agent of that name in that space of the machine (the machine and
      its spaces as \`list\` prints them). Write both names in single quotes; a name with an
      apostrophe does not fit that form, so send to its address.
      When that agent is not open, twb opens it once the message is accepted, in the open
      space of that name or else from the machine's added folder of that name. With neither,
      the send is refused, naming the spaces and folders.
      An agent that had closed is opened again for your message (also for a reply), and it
      does not know the earlier conversation: include the context it needs. It starts in the
      worktree where the closed one worked when that is still there, otherwise in the space's
      folder.

  "$SELF" send <space>.<agent> <<'TWB_MSG'
  your text
  TWB_MSG
      The same, to the agent with that number in the side list: 4.3, or 4 alone for a space
      that holds a single agent or terminal.

  "$SELF" reply <id> <<'TWB_MSG'
  your text
  TWB_MSG
      Replies to message <id>, which twb delivered to you; the reply goes to its sender.

  "$SELF" machines
  "$SELF" machines '<folder>'
      Where you can launch an agent: each machine, the best one first, with its folders and
      their repositories, its agents, its tasks running and waiting of its limit, its CPU
      and memory use, and why it cannot take a launch right now, if so. With a folder, only
      the machines that have it.

  "$SELF" launch <machine>|auto '<folder>' '<title>' [--worktree '<name>' [--base '<branch>']] [--agent <agent>] <<'TWB_MSG'
  the prompt of the new agent, with all the context it needs
  TWB_MSG
      Launches a new agent on that machine, in that folder (by the name \`machines\` prints);
      with auto, twb chooses the machine and says which and why. --worktree starts it in a
      new worktree, from the branch of --base; --agent is claude, agy or copilot, and
      without it the machine's default agent runs. Write the names in this order and in
      single quotes (none may hold an apostrophe). The title is the new agent's name in the
      panel, which shows up to 30 characters: sum up its task. The owner approves each
      launch unless they allowed your team to launch. It prints the launch's id and whether
      it waits for the owner, waits in the queue or was launched; the new agent can answer
      you with \`reply <id>\`.

  "$SELF" launch --space <number> '<title>' [--worktree '<name>' [--base '<branch>']] [--agent <agent>] <<'TWB_MSG'
  the prompt of the new agent
  TWB_MSG
      The same, as a new agent of the space with that number in the side list, in that
      space's folder. It prints the machine, the space and the folder.

  "$SELF" status <id>
      Where a message you sent, or a launch of yours, stands. A message is pending, accepted,
      delivered, rejected, expired or failed; a launch says why it waits and, once it is
      launched, the new agent's address. When a launch is rejected, expires, fails or is
      removed, twb tells you with a [twb] notice.

Always pass the text in a here-document with a quoted delimiter, as above, and never use
the delimiter as a line of the text. The text may hold up to 8000 characters, with line
breaks and tabs but no other control characters, and no line may start with [twb], which
marks what twb itself writes. Say who you are and what you need in the text itself:
the receiver works on its own task and its owner reads every message. When a message is
rejected, expires or cannot be delivered, twb tells you with a [twb] notice.
EOF
    # Después, el texto de la skill twb-orchestrate, para un agente sin skills: sin su frontmatter
    # ni la línea que la marca como del kit.
    local skill="${SELF%/*}/skills/twb-orchestrate/SKILL.md"
    [ -r "$skill" ] || return 0
    echo
    awk 'NR == 1 && /^---$/ { front = 1; next } front { if (/^---$/) front = 0; next } !/^<!--.*-->$/' "$skill"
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

# Los segundos que se espera la respuesta del hub.
WAIT=10

# call MÉTODO RUTA [curl…]: deja la respuesta en BODY; una negativa sale con su mensaje.
call() {
    local method="$1" route="$2" out code
    shift 2
    out="$(curl -sS -m "$WAIT" -X "$method" -w '\n%{http_code}' \
        -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") \
        "$@" "${HUB_URL%/}$route" 2>/dev/null)" || fail "el servidor central de twb no responde ($HUB_URL)"
    code="${out##*$'\n'}"
    BODY="${out%$'\n'*}"
    if [ "$code" != 200 ]; then
        # Un hub anterior a una orden no tiene su ruta: responde el 404 de Fastify, que trae
        # statusCode; las negativas del hub solo traen su mensaje.
        if [ "$code" = 404 ] && jq -e '.statusCode == 404' <<< "$BODY" >/dev/null 2>&1; then
            fail "el servidor central de twb todavía no tiene esta orden: le falta actualizarse"
        fi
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

# Los extremos del mensaje de BODY, lo que pasa con el agente que recibe y en qué carpeta, una
# línea por dato. De un hub que no los manda, nada.
describe_ends() {
    jq -r "$JQ_CLEAN"'
        def side:
            "machine \"\(.hostName | clean)\", space \"\(.space | clean)\", agent \"\(.windowName | clean)\""
            + ([.agent, .address] | map(select(. != null) | clean) | if length > 0 then " (\(join(", ")))" else "" end);
        def fresh:
            if .opens == "again"
            then "without the earlier conversation, so include the context it needs."
            else "and it starts fresh." end;
        def opens_in:
            if .worktree then "It opens in its worktree \(.worktree | clean), if that is still there." else empty end;
        def started_in:
            if .folder then "It started in \(.folder | clean)." else empty end;
        (if .from and .to then "From: \(.from | side)", "To: \(.to | side)" else empty end),
        (if .opens == null then empty
         elif .opened then
             if .status == "failed" then "twb opened this agent for the message."
             elif .opens == "again" then "The agent had closed: twb opened it again, without the earlier conversation."
             else "twb opened this agent for the message, and it started fresh." end,
             started_in
         elif .waiting != null then
             (if .opens == "again" then "The agent closed" else "The agent is not open" end)
             + " and waits: \(.waiting | clean). twb opens it by itself, \(fresh)",
             opens_in
         elif .status == "pending" or .status == "accepted" then
             (if .opens == "again" then "The agent closed: twb opens it again" else "The agent is not open: twb opens it" end)
             + (if .status == "accepted" then " now" else " when the message is accepted" end)
             + ", \(fresh)",
             opens_in
         else empty end)' <<< "$BODY"
}

# Cómo se dice que un mensaje lo aceptó el permiso de equipo, sin regla del dueño.
BY_TEAM="accepted under the owner's permission for your team"

sent() {  # qué es (Message, Reply)
    local id status opens allowed="allowed by a rule of the owner"
    [ "$(jq -r '.by // empty' <<< "$BODY")" != team ] || allowed="$BY_TEAM"
    id="$(jq -r .id <<< "$BODY")"
    status="$(jq -r .status <<< "$BODY")"
    opens="$(jq -r '.opens // empty' <<< "$BODY")"
    case "$status" in
        accepted)
            # Con una ventana por abrir, cuándo llega lo dice la línea de la ventana.
            if [ -n "$opens" ]; then
                echo "$1 $id sent: $allowed."
            else
                echo "$1 $id sent: $allowed, it is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something."
            fi ;;
        *) echo "$1 $id sent: $(describe_status "$status")." ;;
    esac
    describe_ends
}

# Las máquinas de BODY (`machines`), en el orden en que las manda el hub.
describe_machines() {
    jq -r "$JQ_CLEAN"'
        def folder: "\"\(.name | clean)\"" + (if .repo then " (\(.repo | clean))" else "" end);
        .machines[]
        | "\(.host | clean)  machine \"\(.hostName | clean)\": \(.running)/\(.limit) tasks running, \(.waiting) waiting"
            + (if .cpu != null then ", CPU \(.cpu | round) %" else "" end)
            + (if .mem != null then ", memory \(.mem | round) %" else "" end),
          "  folders: " + (.folders | if length == 0 then "none" else map(folder) | join(", ") end),
          "  agents: " + (.agents | if length == 0 then "none" else map(clean) | join(", ") end),
          (if .why then "  right now: \(.why | clean)" else empty end)' <<< "$BODY"
}

# El lanzamiento de BODY: en qué quedó, dónde y, con `auto`, por qué en esa máquina.
describe_launch() {
    jq -r "$JQ_CLEAN"'
        "Launch \(.id): \(.state | clean).",
        "Machine \"\(.hostName | clean)\" (\(.host | clean)), \(if .space then "space \"\(.space | clean)\", " else "" end)folder \"\(.folder | clean)\".",
        (if .why then "Why this machine: \(.why | clean)" else empty end)' <<< "$BODY"
}

action="${1:-help}"
[ $# -gt 0 ] && shift
case "$action" in
    help|-h|--help)
        cmd_help
        exit 0
        ;;
    list|machines|launch|send|reply|status) ;;
    *) fail "no existe la orden «${action}»: $(basename "$SELF") help dice cuáles hay" ;;
esac

LAUNCH_OPTIONS="'<título>' [--worktree '<nombre>' [--base '<rama>']] [--agent <agente>]"
LAUNCH_FORM="$(basename "$SELF") launch <máquina>|auto '<carpeta>' $LAUNCH_OPTIONS"
SPACE_FORM="$(basename "$SELF") launch --space <número> $LAUNCH_OPTIONS"
LAUNCH_USAGE="uso: $LAUNCH_FORM, o $SPACE_FORM"
# Un número de la lista lateral del panel: el de un espacio, o el de una de sus ventanas.
NUMBER='^[0-9]{1,4}(\.[0-9]{1,4})?$'
# launch_stdin FORMA: el encargo que falta, con la forma que se estaba usando.
launch_stdin() {
    fail "el encargo va por la entrada estándar, en un here-document: $1 <<'TWB_MSG'"
}

case "$action" in
    machines)
        [ $# = 0 ] || { [ $# = 1 ] && [ -n "$1" ]; } || fail "uso: $(basename "$SELF") machines ['<carpeta>']"
        ;;
    launch)
        # Las opciones van en ese orden: es la forma que la guía da y la que se permite sin preguntar.
        # Dónde: una máquina y una carpeta, o un espacio por su número.
        if [ "${1:-}" = --space ]; then
            [[ "${2:-}" =~ ^[0-9]{1,4}$ ]] && [[ -n "${3:-}" && "$3" != --* ]] || fail "$LAUNCH_USAGE"
            PLACE=(--arg space "$2") TITLE="$3" FORM="$SPACE_FORM"
        else
            [ $# -ge 3 ] && [[ "$1" =~ ^[A-Za-z0-9._-]+$ ]] && [[ -n "$2" && "$2" != --* && -n "$3" && "$3" != --* ]] ||
                fail "$LAUNCH_USAGE"
            PLACE=(--arg machine "$1" --arg folder "$2") TITLE="$3" FORM="$LAUNCH_FORM"
        fi
        shift 3
        OPTIONS=()
        if [ "${1:-}" = --worktree ] && [ -n "${2:-}" ]; then
            OPTIONS+=(--arg worktree "$2")
            shift 2
            if [ "${1:-}" = --base ] && [ -n "${2:-}" ]; then
                OPTIONS+=(--arg base "$2")
                shift 2
            fi
        fi
        if [ "${1:-}" = --agent ] && [[ "${2:-}" =~ ^[a-z]+$ ]]; then
            OPTIONS+=(--arg agent "$2")
            shift 2
        fi
        [ $# = 0 ] || fail "$LAUNCH_USAGE"
        [ -t 0 ] && launch_stdin "$FORM"
        ;;
    send)
        if [ $# = 1 ]; then
            [[ "$1" =~ ^[A-Za-z0-9._-]+:%[0-9]+$ || "$1" =~ $NUMBER ]]
        else
            [ $# = 3 ] && [[ "$1" =~ ^[A-Za-z0-9._-]+$ ]] && [ -n "$2" ] && [ -n "$3" ]
        fi || fail "uso: $(basename "$SELF") send <máquina>:%<panel>, o $(basename "$SELF") send <número> (el de la lista del panel: 4.3 o 4), o $(basename "$SELF") send <máquina> '<espacio>' '<agente>', con el texto por la entrada estándar"
        ;;
    reply) [[ "${1:-}" =~ ^[0-9]+$ ]] || fail "uso: $(basename "$SELF") reply <id>, con el texto por la entrada estándar" ;;
    status) [[ "${1:-}" =~ ^[0-9]+$ ]] || fail "uso: $(basename "$SELF") status <id>" ;;
esac

setup
WORK="$(mktemp -d "${TMPDIR:-/tmp}/twb-agent.XXXXXX")" || fail "no se pudo crear una carpeta temporal"
trap 'rm -rf "$WORK"' EXIT

# El hub lee las carpetas de las máquinas antes de contestar a machines y a launch, y abre la
# ventana antes de contestar a launch: hasta unos 15 s. Con menos, el agente no sabría el número
# de su lanzamiento y podría lanzar otro.
case "$action" in
    machines|launch) WAIT=30 ;;
esac

case "$action" in
    machines)
        if [ $# = 0 ]; then
            call GET /api/agents/machines
        else
            call GET /api/agents/machines --get --data-urlencode "folder=$1"
        fi
        if [ "$(jq '.machines | length' <<< "$BODY")" != 0 ]; then
            describe_machines
        elif [ $# = 0 ]; then
            echo "twb knows no machine to launch on."
        else
            echo "No machine has the folder \"$1\"."
        fi
        ;;
    launch)
        cat > "$WORK/prompt"
        grep -q '[^[:space:]]' "$WORK/prompt" || launch_stdin "$FORM"
        # ${OPTIONS[@]+…}: el bash de macOS da por sin definir una lista vacía.
        jq -n --rawfile prompt "$WORK/prompt" --arg from "$PANE" "${PLACE[@]}" \
            --arg title "$TITLE" ${OPTIONS[@]+"${OPTIONS[@]}"} \
            '$ARGS.named + {prompt: $prompt}' > "$WORK/body" || fail "no se pudo leer el encargo"
        call POST /api/agents/launches -H 'Content-Type: application/json' --data-binary @"$WORK/body"
        describe_launch
        ;;
    list)
        call GET /api/agents --get --data-urlencode "from=$PANE"
        # Los números de la lista lateral: un hub anterior a ellos no manda ninguno.
        jq -r "$JQ_CLEAN"'if .you then "You are \(.you | clean)." else empty end' <<< "$BODY"
        if [ "$(jq '.agents | length' <<< "$BODY")" = 0 ]; then
            echo "No other agent is reachable through twb right now."
        else
            jq -r "$JQ_CLEAN"'.agents[] | map_values(clean) | "\(if .num then "\(.num)  " else "" end)\(.address)  \(if .agent then "\(.agent), " else "" end)machine \"\(.hostName)\", space \"\(.space)\", agent \"\(.windowName)\", \(
                if .unreachable then "unreachable: its machine does not answer"
                else {idle: "idle", done: "idle (finished its turn)", busy: "working", question: "asking its owner a question", attention: "waiting for its owner"}[.state // ""] // "state unknown" end)\(
                if .openedByYou then ", opened by you" else "" end)"' <<< "$BODY"
        fi
        # Las sesiones abiertas de cada máquina, también las que no tienen agente: a una ventana
        # suya se puede escribir por su nombre. Un hub que no las manda no añade nada.
        jq -r "$JQ_CLEAN"'.machines // [] | if length == 0 then empty else
            "Open spaces of each machine, to send to an agent by its name:",
            (.[] | (.spaceNums // []) as $nums | "\(.host | clean)  machine \"\(.hostName | clean)\", \(.spaces
                | if length == 0 then "no open space" else "open spaces: " + (to_entries
                    | map("\(if $nums[.key] then "\($nums[.key]) " else "" end)\"\(.value | clean)\"") | join(", ")) end)")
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
        # El mismo número puede ser de un lanzamiento.
        if [ "$(jq -r '.kind // empty' <<< "$BODY")" = launch ]; then
            describe_launch
            exit 0
        fi
        STATE="$(describe_status "$(jq -r .status <<< "$BODY")")"
        # Con una ventana por abrir, qué la retiene lo dice la línea de la ventana.
        [ -z "$(jq -r 'select(.status == "accepted") | .opens // empty' <<< "$BODY")" ] ||
            STATE="accepted; not delivered yet"
        AFTER=""
        if [ "$(jq -r '.by // empty' <<< "$BODY")" = team ]; then
            case "$STATE" in
                accepted*) STATE="$BY_TEAM${STATE#accepted}" ;;
                *) AFTER=" It was $BY_TEAM." ;;
            esac
        fi
        echo "Message $1: $STATE$(jq -r 'if .reason then " (\(.reason))" else "" end' <<< "$BODY").$AFTER"
        describe_ends
        ;;
esac
