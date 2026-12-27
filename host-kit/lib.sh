# shellcheck shell=bash
# Lo que comparten los scripts del kit, que lo cargan: los ficheros de estado de los paneles,
# cómo se pasa a tmux una carpeta o un nombre y los agentes que el kit conoce (Claude Code, agy y
# Copilot CLI), con cómo se reanuda la conversación de cada uno y si sigue corriendo. No se
# ejecuta solo.

# state_dir <valor de $TMUX>: la carpeta con los ficheros de estado de los paneles de un
# servidor tmux, una por servidor para que los ids de panel (%1, %2...) de uno anterior no se
# confundan con los de ahora. La usan tmux-window-title.sh, agy-hook.sh y agy-statusline.sh,
# estos dos sin llamar a tmux.
state_dir() {
    local rest="${1#*,}"
    printf '/tmp/tmux-window-state-%s-%s' "${UID:-$(id -u)}" "${rest%%,*}"
}

# read_state <fichero> <variables...>: las columnas de un fichero de estado
# ("<estado>\t<nombre>\t<session_id>") y el agente del panel, que está aparte, en
# <fichero>.agent (vacío si no está: un kit anterior, cuyos paneles son de claude), en las
# variables nombradas (_ para saltar una). El agente no va en una cuarta columna porque un kit
# anterior, al que se puede volver, la leería como parte del session_id. Con IFS=$'\t', dos
# tabuladores seguidos (una columna vacía) se leerían como uno. Falla si el fichero no está.
read_state() {
    local _rs_file="$1" _rs_line="" _rs_agent=""
    local -a _rs_cols=()
    shift
    [ -f "$_rs_file" ] || return 1
    IFS= read -r _rs_line < "$_rs_file" || [ -n "$_rs_line" ] || return 1
    [ -f "$_rs_file.agent" ] && IFS= read -r _rs_agent < "$_rs_file.agent"
    IFS=$'\037' read -r -a _rs_cols <<< "${_rs_line//$'\t'/$'\037'}"
    IFS=$'\037' read -r "$@" <<< "${_rs_cols[0]:-}"$'\037'"${_rs_cols[1]:-}"$'\037'"${_rs_cols[2]:-}"$'\037'"$_rs_agent"
}

# Un argumento de tmux que acaba en ; es para él un separador de órdenes: se lo quita y toma lo
# que sigue como otra orden; escrito \; se queda. tmux_value deja así $1 en TMUX_ARG (una
# variable y no la salida: sin un subshell en cada hook), para lo que tmux no expande (el valor
# de set-option, un destino «=nombre»).
tmux_value() {
    TMUX_ARG="$1"
    [[ "$TMUX_ARG" != *';' ]] || TMUX_ARG="${TMUX_ARG%;}\\;"
}

# Para una carpeta o un nombre que tmux expande como formato (-c, -s, rename-window): además,
# cada # doblado, o «#{…}» y «#(orden)» no serían texto. Menos una tira de # seguida de [, que
# tmux deja tal cual (un estilo) y doblada saldría doble. También en TMUX_ARG.
tmux_arg() {
    local rest="$1" out="" run
    while [[ "$rest" == *'#'* ]]; do
        out="$out${rest%%#*}"
        rest="#${rest#*#}"
        run="${rest%%[!#]*}"
        rest="${rest:${#run}}"
        [[ "$rest" == '['* ]] || run="$run$run"
        out="$out$run"
    done
    tmux_value "$out$rest"
}

# Lo que tmux tiene en la variable de formato $1 (pane_current_path, @twb_text...; el resto de
# argumentos, opciones de display-message), entero, en TMUX_TEXT. $(…) quita los saltos de línea
# del final, y con ellos una carpeta sería otra: se pide con un «.» detrás.
#
# tmux 3.4 y 3.5 no lo imprimen tal cual: escriben los caracteres de control (menos el tabulador
# y el salto de línea) como \033 o \r, sin doblar las \ que ya hubiera, y 3.4 pone además una \
# delante de un «$» seguido de letra, _ o {. Por eso se pide siempre con #{q:…}, que dobla las \
# (y pone otra delante de cada signo de la shell), y se deshacen las dos cosas. La \ del «$» la
# delata un «$x» puesto delante: vuelve «\$x».
tmux_text() {
    local name="$1" out rest c esc='\$' bs='\'
    shift
    out="$(tmux display-message -p "$@" "\$x#{q:$name}." 2>/dev/null)"
    out="${out%.}"
    if [[ "$out" == "$esc"x* ]]; then
        # La \ de delante de un «$», que es la última que se puso.
        rest="${out#??x}"
        out=""
        while [[ "$rest" == *"$esc"* ]]; do
            out="$out${rest%%"$esc"*}"
            rest="${rest#*"$esc"}"
            case "$rest" in
                [abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_{]*) out="$out\$" ;;
                *) out="$out$esc" ;;
            esac
        done
        rest="$out$rest"
    else
        rest="${out#\$x}"
    fi
    # Las de #{q:…} y los caracteres de control: \ooo, \r..., y ante cualquier otro, él mismo.
    out=""
    while [[ "$rest" == *"$bs"* ]]; do
        out="$out${rest%%"$bs"*}"
        rest="${rest#*"$bs"}"
        case "$rest" in
            [0-7][0-7][0-7]*) printf -v c '%b' "\\0${rest:0:3}"; rest="${rest:3}" ;;
            [abfrv]*) printf -v c '%b' "\\${rest:0:1}"; rest="${rest:1}" ;;
            *) c="${rest:0:1}"; rest="${rest:1}" ;;
        esac
        out="$out$c"
    done
    TMUX_TEXT="$out$rest"
}

# El nombre que un atajo del kit deja en @twb_text (host-kit/tmux.conf): lo tecleado en un prompt
# no puede ir en la orden de run-shell, donde tmux lo expandiría como formato y sus comillas la
# cortarían. Lo deja entero en TYPED y quita la opción.
take_typed() {
    tmux_text @twb_text
    TYPED="$TMUX_TEXT"
    tmux set-option -gu @twb_text 2>/dev/null
}

# La carpeta del panel $1, entera (tmux_text), en PANE_PATH (vacía si el panel no está).
pane_path() {
    tmux_text pane_current_path -t "$1"
    PANE_PATH="$TMUX_TEXT"
}

# The command lines of the process tree of $1 (a pane's pid), one per line, each parent before its
# children, from one ps of every process. Not pgrep -P: the one of macOS leaves out its own
# ancestors, and the agent itself starts the kit (its status line or a hook), so it would not be
# listed. Each column has its own -o (an empty header in a comma list is not read the same by every
# ps), and -ww keeps the lines whole. LC_ALL=C: the awk of macOS stops at a line, of any process,
# that is not valid UTF-8.
process_tree() {
    ps -A -ww -o pid= -o ppid= -o args= 2>/dev/null | LC_ALL=C awk -v root="$1" '
        {
            pid = $1
            children[$2] = children[$2] " " pid
            sub(/^ *[0-9]+ +[0-9]+ */, "")
            line[pid] = $0
        }
        END {
            if (!(root in line)) exit
            queue[last = 1] = root
            for (i = 1; i <= last; i++) {
                print line[queue[i]]
                n = split(children[queue[i]], kids, " ")
                for (j = 1; j <= n; j++) if (kids[j] != root) queue[++last] = kids[j]
            }
        }'
}

# ¿Corre en el árbol de procesos de $1 (el pid de un panel) un programa llamado $2? Se mira su
# nombre en las dos primeras palabras de su línea de órdenes, porque un agente escrito en node
# aparece como «node /ruta/agy».
tree_runs() {
    local name="$2" w1 w2
    while read -r w1 w2 _; do
        [ "${w1##*/}" = "$name" ] || [ "${w2##*/}" = "$name" ] && return 0
    done < <(process_tree "$1")
    return 1
}

# agent_gone <agente> <pid del panel>: el agente con el que el kit marca un panel ya no corre en
# él. Se sabe de agy, que no avisa al salir (ningún hook corre), y de Copilot CLI, que no avisa si
# sale sin haber empezado una sesión (su SessionEnd solo llega tras un primer mensaje): su marca
# puede sobrevivirles, y quien vaya a obrar según lo que el kit guarda de un panel (reanudar, contar,
# guardar para tmux-resurrect, pintar) lo comprueba aquí antes. El árbol de procesos y no el
# proceso que dice tmux: agy puede correr bajo una shell sin control de trabajos. El de Claude
# Code no: su SessionEnd borra la marca, y sin ese árbol (la shell que lo lanzó) no se distingue
# de uno que corre.
agent_gone() {
    case "$1" in
        agy) ! tree_runs "$2" agy ;;
        # Su binario, hijo del node que lo lanza, se llama copilot, se arranque como se arranque.
        copilot) ! tree_runs "$2" copilot ;;
        *) return 1 ;;
    esac
}

# agy_watch_alive <carpeta de estado> <panel>: ¿tiene el panel un vigilante de agy vivo? Su pid
# está en <panel>.agywatch (lo escribe agy-watch de tmux-window-title.sh). Sin tmux ni procesos
# nuevos: lo usan los hooks y la status line de agy, que corren a cada cambio.
agy_watch_alive() {
    local pid=""
    [ -f "$1/$2.agywatch" ] && IFS= read -r pid < "$1/$2.agywatch"
    [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

# Carpeta en la que arrancó una conversación de Claude, la única desde la que `--resume` la
# encuentra (la guarda en ~/.claude/projects/<ruta>/<id>.jsonl): si luego entró en un
# worktree, el panel está en el worktree y desde ahí no la encuentra. Reanudada desde la
# original, Claude vuelve él solo al worktree. Entera en SESSION_DIR (vacía si no se encuentra):
# en la salida, $(…) le quitaría los saltos de línea del final de su nombre.
claude_session_dir() {
    local sid="$1" file dir=""
    SESSION_DIR=""
    for file in "${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/projects/*/"$sid".jsonl; do
        [ -f "$file" ] || continue
        dir="$(grep -m 1 '"cwd":"' "$file" | jq -j '.cwd // empty' 2>/dev/null; printf x)"
        dir="${dir%x}"
        break
    done
    [ -n "$dir" ] && [ -d "$dir" ] && SESSION_DIR="$dir"
    return 0
}

# ¿Tiene $1 la forma de un id de conversación? Los ids los escriben los hooks, y cualquier
# programa de la máquina puede escribir los ficheros y las opciones de donde salen: el que no la
# tiene no llega a una orden.
session_id_ok() {
    local re='^[A-Za-z0-9_.][A-Za-z0-9_.-]*$'
    [[ "$1" =~ $re ]] && [ "$1" != "-" ]
}

# agent_resume <agente> <session_id|-> <carpeta> [orden]: cómo reanudar la conversación de un
# agente, como "<carpeta>\t<orden>". La carpeta es aquella en la que arrancó la conversación,
# o la dada si no se encuentra (vacía: ninguna). La carpeta puede llevar tabuladores; la orden
# no: se parte por el último. Sin id ("-", vacío o sin la forma de un id), la orden reanuda la
# conversación más reciente de la carpeta. [orden] sustituye al ejecutable del agente (con
# sus opciones). Falla con un agente que el kit no conoce.
agent_resume() {
    local agent="$1" sid="$2" dir="$3" cmd="${4:-}"
    session_id_ok "$sid" || sid=""
    case "$agent" in
        claude)
            cmd="${cmd:-claude}"
            if [ -n "$sid" ]; then
                claude_session_dir "$sid"
                printf '%s\t%s --resume %s' "${SESSION_DIR:-$dir}" "$cmd" "$sid"
            else
                printf '%s\t%s --continue' "$dir" "$cmd"
            fi ;;
        agy)
            # agy guarda sus conversaciones por id, no por carpeta: no hay carpeta que buscar.
            cmd="${cmd:-agy}"
            if [ -n "$sid" ]; then
                printf '%s\t%s --conversation %s' "$dir" "$cmd" "$sid"
            else
                printf '%s\t%s -c' "$dir" "$cmd"
            fi ;;
        copilot)
            # Copilot CLI guarda sus sesiones por id (~/.copilot/session-state/<id>): sin id, la
            # más reciente del repositorio.
            cmd="${cmd:-copilot}"
            if [ -n "$sid" ]; then
                printf '%s\t%s --resume=%s' "$dir" "$cmd" "$sid"
            else
                printf '%s\t%s --continue' "$dir" "$cmd"
            fi ;;
        *) return 1 ;;
    esac
}

# Si el proceso de un panel (pane_current_command) es un agente, cuál: Claude Code se llama
# claude o, como lo ve tmux en algunas máquinas, por su versión (2.1.301); Antigravity, agy;
# Copilot CLI, copilot cuando lo arranca el kit (NODE_OPTIONS=--title=copilot) o node con el
# título de panel que pone él («GitHub Copilot», «<sesión> - GitHub Copilot»), en $2.
agent_of_command() {
    if [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+ || "$1" == claude ]]; then printf 'claude'
    elif [ "$1" = agy ]; then printf 'agy'
    elif [ "$1" = copilot ] || { [ "$1" = node ] && [[ "${2:-}" =~ (^|' - ')'GitHub Copilot'$ ]]; }; then printf 'copilot'
    fi
}
