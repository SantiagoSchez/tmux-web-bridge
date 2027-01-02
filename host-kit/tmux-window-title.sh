#!/bin/bash
# Título de las ventanas de tmux: nombre + icono de estado (y el icono de cada espacio).
#
# Separa dos conceptos que antes se pisaban entre sí:
#   - NOMBRE de la ventana: lo pone el usuario (prefix + r, queda "fijado") o,
#     si no está fijado, lo pone el panel activo (proyecto de Claude, host SSH)
#     o el automatic-rename de tmux.
#   - ICONO de estado (@win_icon): estado más urgente de CUALQUIER panel de la
#     ventana (🙋 pregunta > 💬 atención > ✅ terminado sin ver > 🔨 trabajando >
#     🤖 sesión > 📡 ssh). Se pinta en la statusline, nunca forma parte del
#     nombre, así que jamás pisa el nombre fijado.
# Además, cada sesión (espacio) recibe @space_icon: el más urgente de sus ventanas.
#
# Uso:
#   tmux-window-title.sh refresh [window-id]   recalcula nombre e icono
#   tmux-window-title.sh refresh-all           recalcula todas las ventanas
#   tmux-window-title.sh state <estado> [nombre]   marca el estado del panel actual
#   tmux-window-title.sh start [nombre]        inicio de Claude: estado idle + session_id (JSON por stdin);
#                                              tras compactar conserva el estado que tenía
#   tmux-window-title.sh tool <pre|post> [nombre]  Claude usa una herramienta (JSON por stdin): 🔨
#   tmux-window-title.sh prompt [nombre]       mensaje tuyo a Claude (JSON por stdin): 🔨 y, si es el
#                                              primero de una sesión nueva, le pide titular la ventana
#                                              (imprime el JSON del hook UserPromptSubmit)
#   tmux-window-title.sh context               inicio de Claude: le pide las rutas como enlaces
#                                              (imprime el JSON del hook SessionStart)
#   tmux-window-title.sh focus <pane-id>       el panel recibe foco: ✅ pasa a 🤖
#   tmux-window-title.sh title-changed <pane-id>  el panel cambió de título (hook pane-title-changed):
#                                              un Copilot CLI recién abierto, sin estado aún, pasa a 🤖,
#                                              con la sesión de su --resume si la lleva; a uno ya
#                                              marcado sin sesión se la pone
#   tmux-window-title.sh clear                 borra el estado del panel actual (JSON de SessionEnd por
#                                              stdin: tras un /clear quedan las marcas de sus compañeros;
#                                              el de un agente ya reemplazado no borra lo del nuevo)
#   tmux-window-title.sh teammate <working|idle>   un compañero de Claude Code en el panel
#                                              trabaja, o deja de trabajar (JSON por stdin);
#                                              no imprime nada
#   tmux-window-title.sh rename <window-id> [nombre]   fija el nombre (vacío = automático)
#   tmux-window-title.sh rename-typed <window-id>  como rename, con el nombre de @twb_text
#                                              (prefix + ,)
#   tmux-window-title.sh reload <pane-id>      relanza el panel: shell nueva (recarga .zshrc) y,
#                                              si tenía un agente, lo reanuda con su conversación
#   tmux-window-title.sh close <pane|window|session> <id> [cliente]
#                                              cierra; si hay un agente dentro, antes pregunta en un
#                                              popup con su conversación y copia cómo reanudarlo
#   tmux-window-title.sh wrap-kill-keys        los atajos que cierran a pelo pasan por close
#   tmux-window-title.sh status                la status line de agy (JSON por stdin, la llama agy-statusline.sh
#                                              cuando cambia algo): conversación, carpeta, permiso por
#                                              confirmar, Esc; con TWB_AGENT=agy
#   tmux-window-title.sh agy-watch             arranca el vigilante que borra el estado del panel cuando
#                                              agy sale (agy no avisa); lo llaman agy-hook.sh y agy-statusline.sh
#   tmux-window-title.sh migrate               al cargar el kit: pasa los paneles de un kit anterior
#                                              a los nombres de ahora (@agent_*, estado idle)
#
# Avisos: si existe ~/.config/tmux-web-bridge/notify.env (HUB_URL, HOST_ID,
# NOTIFY_TOKEN), cada pregunta/atención/terminado se envía al servidor central de
# tmux-web-bridge, que decide a qué dispositivos manda la notificación push. El
# kit no lanza notificaciones propias: solo le dice si ya lo estás viendo.
# Un fin de turno (state done, hook Stop) con trabajo en segundo plano que volverá a
# despertar a Claude (un subagente, un workflow, un monitor, un compañero que no se sepa
# idle, un /loop...) es una pausa: el panel sigue en 🔨 y no se avisa (background_wakeups).
# Lo que la retuvo queda en $STATE_DIR/<panel>.pause hasta la siguiente pausa o el final de
# verdad.
# También es una pausa el fin de turno de Claude Code (no el de agy ni el de Copilot CLI) con
# texto esperando en su cola, el que se escribe mientras trabaja: otro turno le sigue al
# momento y ningún hook lo dice. Lo dice su transcript (queued_texts), y el registro lleva
# cuántos esperan en queued.
# Los compañeros del panel quedan en $STATE_DIR/<panel>.teammates, una línea
# «<working|idle>\t<agent_id>\t<nombre>» por compañero, porque el JSON del Stop no dice si
# trabaja: SubagentStart lo marca working, y SubagentStop y StopFailure, idle (teammate); una
# herramienta usada por uno sin marca working se la pone (wake_teammate). Un compañero es el
# agente cuyo agent_id empieza por a<agent_type>-; los subagentes no tienen marca. En el Stop,
# los compañeros dejan de retener el aviso solo si las marcas dan cuenta de todos
# (background_wakeups). Ninguna marca se quita mientras dura la sesión: se quedan tras /clear y
# al compactar, y se van al terminarla o al empezar otra.
# La carpeta en la que trabaja Claude (el cwd del JSON de cada hook) queda en
# $STATE_DIR/<panel>.cwd y en la opción @agent_cwd del panel, que el hub toma como carpeta
# del panel: tmux da la del grupo de procesos en primer plano, que es la del shell que lanzó
# a Claude cuando ese shell no tiene control de trabajos (zsh -c 'claude …'), y no se mueve
# cuando Claude entra en un worktree. Vive y se va con @agent (el agente del panel, claude) y
# @agent_session (el id de su conversación).
# Las preguntas que un agente hace a la vez quedan en la opción @agent_questions del panel
# mientras se espera la respuesta (questions_json), para que el hub las muestre como páginas:
# cualquier otro estado, o que el agente se vaya, la quita.
# Título de la ventana: una sesión nueva de Claude (startup o /clear) deja el panel pendiente
# de título en $STATE_DIR/<panel>.title. Su primer prompt (prompt) le pide a Claude que
# renombre su ventana con un resumen, salvo que la ventana tenga un nombre fijado a mano o
# por una tarea, o que el panel web lo haya apagado (@twb_window_titles_off). La ventana queda
# fijada y marcada con @name_auto (título generado), que rename quita.
#
# agy (Antigravity CLI) usa estos mismos verbos con TWB_AGENT=agy, que write_state escribe como
# el agente del panel: host-kit/agy-hook.sh traduce sus hooks y host-kit/agy-statusline.sh su
# status line (verbo status). agy no avisa al salir: un vigilante por panel (agy-watch, su pid en
# <panel>.agywatch) borra el estado y la marca en cuanto agy sale, refresh descarta el de un agy
# que ya no corre (state_of_pane) y reanudar, cerrar y guardar para tmux-resurrect tampoco lo
# creen (agent_gone, de lib.sh). Los ficheros <panel>.agysl, .agyq, .agytitle, .agyask, .lasttool y
# .agywatch son del adaptador.
#
# Copilot CLI los usa con TWB_AGENT=copilot: host-kit/copilot-hook.sh traduce sus hooks. No tiene
# uno al arrancar, así que el panel se marca cuando pone su título (verbo title-changed), y no
# avisa si sale sin haber empezado una sesión: lo mismo que con agy, su marca se descarta cuando
# ya no corre (agent_gone), sin vigilante.
#
# Estados: question | attention | done | busy | idle | ssh (idle: un agente esperándote sin
# nada que contestar; los kits anteriores lo llamaban claude, ver migrate)
#
# Lo invocan: los hooks de ~/.tmux.conf, los hooks de Claude Code (~/.claude/settings.json), los
# adaptadores de agy y de Copilot CLI (agy-hook.sh, agy-statusline.sh, copilot-hook.sh) y el
# wrapper ssh de ~/.zshrc.

# Este script, donde esté (en el clon del kit; los kits anteriores lo enlazaban en ~/.scripts).
SELF="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
# shellcheck source=host-kit/lib.sh
. "$(dirname "$SELF")/lib.sh"

set -u

# Fuera de tmux no hay nada que hacer (hooks de Claude en una terminal suelta).
[ -n "${TMUX:-}" ] || exit 0

# Un directorio por servidor tmux, para que los ids de panel (%1, %2...) de un
# servidor anterior no se confundan con los actuales. Cada fichero contiene
# "<estado>\t<nombre>\t<session_id>", y <panel>.agent su agente (sin él, un kit anterior: claude).
# <panel>.panepid, el #{pane_pid} que tenía el panel cuando un agente dijo que empezaba en él
# (note_start), para late_end.
STATE_DIR="$(state_dir "$TMUX")"

IS_MAC=0
[ "$(uname -s)" = "Darwin" ] && IS_MAC=1

# Servidor central de tmux-web-bridge (avisos push). Sin este fichero, nada.
HUB_ENV="${XDG_CONFIG_HOME:-$HOME/.config}/tmux-web-bridge/notify.env"

icon_for() {
    case "$1" in
        question)  printf '🙋' ;;
        attention) printf '💬' ;;
        done)      printf '✅' ;;
        busy)      printf '🔨' ;;
        idle)      printf '🤖' ;;
        ssh)       printf '📡' ;;
    esac
}

prio_for() {
    case "$1" in
        question)  echo 60 ;;
        attention) echo 50 ;;
        done)      echo 40 ;;
        busy)      echo 30 ;;
        idle)      echo 20 ;;
        ssh)       echo 10 ;;
        *)         echo 0  ;;
    esac
}

# Destino de una línea de comandos ssh: primer argumento que no es una opción
# (ni el valor de una). ps(1) pierde los límites entre argumentos, así que un
# valor con espacios (-o ProxyCommand="sleep 8") descuadra el conteo: se
# descartan además los tokens que no pueden ser un destino (clave=valor,
# números sueltos).
ssh_dest_from_cmdline() {
    echo "$1" | awk '{
        for (i = 2; i <= NF; i++) {
            if ($i ~ /^-/) { if ($i ~ /^-[bcDEeFIiJLlmOopQRSWw]$/) i++; continue }
            if ($i ~ /=/ || $i ~ /^[0-9]+$/) continue
            print $i; exit
        }
    }'
}

# Host de la sesión ssh que cuelga de un pid de panel, vacío si no hay ninguna.
ssh_host_for_pid() {
    local pane_pid="$1" cmd child
    cmd="$(ps -o args= -p "$pane_pid" 2>/dev/null)"
    if [[ "$cmd" != ssh\ * && "$cmd" != ssh ]]; then
        child="$(pgrep -P "$pane_pid" -x ssh 2>/dev/null | head -1)"
        if [ -n "$child" ]; then cmd="$(ps -o args= -p "$child" 2>/dev/null)"; else cmd=""; fi
    fi
    [ -n "$cmd" ] || return 0
    ssh_dest_from_cmdline "$cmd"
}

# Borra el estado de un panel y todo lo que el kit guarda de él. Con keep-teammates en $2, menos
# las marcas de sus compañeros, que siguen abiertos (un /clear).
forget_pane() {
    rm -f "$STATE_DIR/$1"{,.since,.pause,.cwd,.title,.agent,.panepid,.agysl,.agyq,.agytitle,.agyask,.lasttool,.agywatch}
    [ "${2:-}" = keep-teammates ] || rm -f "$STATE_DIR/$1.teammates"
}

# Estado de un panel: "<estado>\t<nombre>" desde su fichero, o detección de ssh. agy no avisa
# al salir (ningún hook corre): el vigilante (cmd_agy_watch_loop) borra su estado en cuanto sale,
# y aquí, en cada refresh, se descarta el de un agy o un Copilot CLI que ya no corre en el panel
# (agent_gone).
# El de Claude Code no: puede correr bajo una shell sin control de trabajos, y su SessionEnd lo
# borra.
state_of_pane() {
    local pane="$1" pane_pid="$2" state name agent host
    if read_state "$STATE_DIR/$pane" state name _ agent; then
        if agent_gone "${agent:-}" "$pane_pid"; then
            forget_pane "$pane"
        else
            [ -n "${state:-}" ] && printf '%s\t%s' "$state" "${name:-}"
            return 0
        fi
    fi
    host="$(ssh_host_for_pid "$pane_pid")"
    [ -n "$host" ] && printf 'ssh\t%s' "$host"
}

# Icono del espacio (sesión): el estado más urgente de todas sus ventanas.
refresh_space() {
    local sess="$1" top_prio=0 top_state="" state prio
    [ -n "$sess" ] || return 0
    while read -r state; do
        [ -n "$state" ] || continue
        prio="$(prio_for "$state")"
        if [ "$prio" -gt "$top_prio" ]; then top_prio="$prio"; top_state="$state"; fi
    done < <(tmux list-windows -t "$sess" -F '#{@win_state}' 2>/dev/null)

    if [ -n "$top_state" ]; then
        tmux set-option -t "$sess" @space_icon "$(icon_for "$top_state")" 2>/dev/null
    else
        tmux set-option -t "$sess" -u @space_icon 2>/dev/null
    fi
}

# Una opción de panel con valor, o sin ella si está vacío.
set_or_unset() {
    if [ -n "$3" ]; then
        tmux_value "$3"
        tmux set-option -p -t "$1" "$2" "$TMUX_ARG" 2>/dev/null
    else
        tmux set-option -p -t "$1" -u "$2" 2>/dev/null
    fi
}

# Un panel sin agente: sus opciones se van juntas.
unset_agent() {
    tmux set-option -p -t "$1" -u @agent_questions 2>/dev/null
    tmux set-option -p -t "$1" -u @agent 2>/dev/null
    tmux set-option -p -t "$1" -u @agent_session 2>/dev/null
    tmux set-option -p -t "$1" -u @agent_cwd 2>/dev/null
}

# Recalcula nombre e icono de una ventana. Con "nospace" no toca el icono del espacio
# (refresh-all lo recalcula una sola vez por sesión al final).
cmd_refresh() {
    local win="${1:-}" nospace="${2:-}"
    [ -n "$win" ] || win="$(tmux display-message -p '#{window_id}' 2>/dev/null)"
    [ -n "$win" ] || return 0

    local top_prio=0 top_state="" active_name="" pane pane_pid active entry state name prio sid cwd agent

    while read -r pane pane_pid active; do
        entry="$(state_of_pane "$pane" "$pane_pid")"
        if [ -z "$entry" ]; then
            tmux set-option -p -t "$pane" -u @pane_icon 2>/dev/null
            unset_agent "$pane"
            continue
        fi
        IFS=$'\t' read -r state name <<< "$entry"
        tmux set-option -p -t "$pane" @pane_icon "$(icon_for "$state")" 2>/dev/null
        if [ "$state" = "ssh" ] || [ ! -f "$STATE_DIR/$pane" ]; then
            unset_agent "$pane"
        else
            # El agente, el id de su conversación (cerrar y reanudar luego) y su carpeta (ver
            # note_cwd), para el panel web.
            sid="" agent="" cwd=""
            read_state "$STATE_DIR/$pane" _ _ sid agent
            [ -f "$STATE_DIR/$pane.cwd" ] && IFS= read -r cwd < "$STATE_DIR/$pane.cwd"
            tmux set-option -p -t "$pane" @agent "${agent:-claude}" 2>/dev/null
            set_or_unset "$pane" @agent_session "$sid"
            set_or_unset "$pane" @agent_cwd "$cwd"
        fi
        prio="$(prio_for "$state")"
        if [ "$prio" -gt "$top_prio" ]; then
            top_prio="$prio"
            top_state="$state"
        fi
        # El nombre lo manda el panel activo: el título sigue tu foco.
        [ "$active" = "1" ] && active_name="$name"
    done < <(tmux list-panes -t "$win" -F '#{pane_id} #{pane_pid} #{pane_active}' 2>/dev/null)

    if [ -n "$top_state" ]; then
        tmux set-option -w -t "$win" @win_icon "$(icon_for "$top_state")" 2>/dev/null
        tmux set-option -w -t "$win" @win_state "$top_state" 2>/dev/null
    else
        tmux set-option -w -t "$win" -u @win_icon 2>/dev/null
        tmux set-option -w -t "$win" -u @win_state 2>/dev/null
    fi

    [ -n "$nospace" ] || refresh_space "$(tmux display-message -p -t "$win" '#{session_id}' 2>/dev/null)"

    # Nombre fijado por el usuario: intocable.
    [ "$(tmux show-options -w -t "$win" -qv @name_pinned 2>/dev/null)" = "1" ] && return 0

    if [ -n "$active_name" ]; then
        tmux_arg "$active_name"
        tmux rename-window -t "$win" -- "$TMUX_ARG" 2>/dev/null
    else
        tmux set-window-option -t "$win" automatic-rename on 2>/dev/null
    fi
}

cmd_refresh_all() {
    local win sess
    while read -r win; do
        cmd_refresh "$win" nospace
    done < <(tmux list-windows -a -F '#{window_id}' 2>/dev/null | sort -u)
    while read -r sess; do
        refresh_space "$sess"
    done < <(tmux list-sessions -F '#{session_id}' 2>/dev/null)
}

# Última actividad (una por línea) de cada terminal conectada a tmux que tiene
# delante el panel $1. No cuentan las terminales del panel web (sesiones _tw-*,
# las de server/src/terminal.ts): siguen conectadas con la pestaña oculta o el
# móvil bloqueado, y si las estás mirando ya lo sabe el hub.
# La sesión va al final porque su nombre puede llevar espacios.
terminals_on_pane() {
    local pane act sess
    while read -r pane act sess; do
        [[ "$sess" == _tw-* ]] && continue
        [ "$pane" = "$1" ] && [ -n "$act" ] && printf '%s\n' "$act"
    done < <(tmux list-clients -F '#{pane_id} #{client_activity} #{session_name}' 2>/dev/null)
}

# ¿Tiene delante este panel alguna terminal conectada a tmux (no la web)?
pane_is_viewed() {
    [ -n "$(terminals_on_pane "$1")" ]
}

# ¿Está Ghostty en primer plano?
# ¿Ves Ghostty? Al frente, o con el quick terminal desplegado: este no activa
# Ghostty (la app al frente sigue siendo la de debajo), así que se busca su
# ventana flotante (capa > 0) entre las que hay en pantalla.
ghostty_is_visible() {
    lsappinfo info -only bundleid "$(lsappinfo front)" 2>/dev/null | grep -q 'com.mitchellh.ghostty' && return 0
    [ "$(osascript -l JavaScript -e '
        ObjC.import("CoreGraphics");
        ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1, 0)))
            .some(w => w.kCGWindowOwnerName === "Ghostty" && w.kCGWindowLayer > 0)' 2>/dev/null)" = "true" ]
}

# ¿Estás delante de la terminal que tiene el panel? En macOS, Ghostty a la vista.
# En Linux/WSL no hay forma de saberlo: cuenta como "sí" si alguna de las
# terminales de terminals_on_pane ha tenido actividad en los últimos 2 minutos.
user_is_looking() {
    local pane="$1" now act
    if [ "$IS_MAC" = 1 ]; then
        ghostty_is_visible
        return
    fi
    now="$(date +%s)"
    while read -r act; do
        [ $((now - act)) -lt 120 ] && return 0
    done < <(terminals_on_pane "$pane")
    return 1
}

# Aviso al servidor central (en segundo plano, nunca bloquea el hook de Claude, el de agy ni el
# de Copilot CLI, que esperaría a que se cerrase su salida si el aviso la heredara).
# Uso: hub_notify <pane> <estado> <visto 0|1> <título> <mensaje>
hub_notify() {
    [ -r "$HUB_ENV" ] || return 0
    command -v curl >/dev/null 2>&1 && command -v jq >/dev/null 2>&1 || return 0
    (
        # shellcheck disable=SC1090
        . "$HUB_ENV"
        [ -n "${HUB_URL:-}" ] && [ -n "${HOST_ID:-}" ] || exit 0
        jq -n --arg host "$HOST_ID" --arg pane "$1" --arg state "$2" --arg viewed "$3" --arg title "$4" --arg message "$5" \
            '{host: $host, pane: $pane, state: $state, viewed: ($viewed == "1"), title: $title, message: $message}' |
            curl -fsS -m 5 -X POST -H "Authorization: Bearer ${NOTIFY_TOKEN:-}" -H 'Content-Type: application/json' \
                --data @- "${HUB_URL%/}/api/notify" >/dev/null 2>&1
    ) >/dev/null 2>&1 </dev/null &
}

# Texto de la notificación según el evento de Claude (JSON del hook en $1):
# la pregunta, el mensaje de permiso o el inicio de la última respuesta.
notify_preview() {
    local state="$1" payload="$2" text="" transcript
    [ -n "$payload" ] || return 0
    case "$state" in
        question)
            text="$(jq -r 'if .tool_name == "ExitPlanMode" then "Plan listo para revisar"
                           else .tool_input.message // .tool_input.questions[0].question // empty end' <<< "$payload" 2>/dev/null)" ;;
        attention)
            text="$(jq -r '.message // empty' <<< "$payload" 2>/dev/null)" ;;
        done)
            text="$(jq -r '.last_assistant_message // empty' <<< "$payload" 2>/dev/null)"
            if [ -z "$text" ]; then
                transcript="$(jq -r '.transcript_path // empty' <<< "$payload" 2>/dev/null)"
                [ -f "$transcript" ] && text="$(tail -n 200 "$transcript" | jq -rs '
                    [.[] | select(.type == "assistant") | .message.content[]? | select(.type == "text") | .text]
                    | last // empty' 2>/dev/null)"
            fi ;;
    esac
    # Una sola línea, sin marcas de Markdown, recortada.
    printf '%s' "$text" | tr '\n\t' '  ' | sed -E 's/[*`#>]+//g; s/  +/ /g; s/^ //' | cut -c1-200
}

# Aviso al servidor central de una pregunta, un permiso o un final: decide él a
# qué dispositivos manda la notificación. Si tienes el panel delante, se le dice
# que ya lo has visto para que no avise a nadie.
notify() {
    local pane="$1" state="$2" payload="$3" label title message
    if pane_is_viewed "$pane" && user_is_looking "$pane"; then
        hub_notify "$pane" "$state" 1 "" ""
        return 0
    fi
    case "$state" in
        question)  label="Pregunta" ;;
        attention) label="Necesita atención" ;;
        done)      label="Terminado" ;;
        *)         return 0 ;;
    esac
    title="$(icon_for "$state") $(tmux display-message -p -t "$pane" '#W [#S]' 2>/dev/null)"
    message="$(notify_preview "$state" "$payload")"
    [ -n "$message" ] || message="$label"
    hub_notify "$pane" "$state" 0 "$title" "$message"
}

# Un solo cambio de estado a la vez por servidor tmux: dos hooks a la vez (dos Claude en
# un espacio, herramientas en paralelo) leerían iconos a medio escribir y el último en
# escribir dejaría uno viejo en la ventana o en el espacio. mkdir es atómico en macOS y en
# Linux (flock no viene en macOS). Un candado de más de 2 s es de un proceso que murió.
# La espera siempre acaba, saliendo con 0 (un agente enseña el fallo de su hook, y un icono
# perdido no lo vale): a los 2 s si la carpeta no deja escribir, y a los 10 s por lo que no se
# ve mirándola, como un disco lleno. El límite se mide en tiempo (SECONDS, en segundos enteros)
# y no en intentos: en una máquina cargada 500 intentos pasaban de 15 s, con los que Copilot CLI
# deniega la herramienta. Antes del trap, para no soltar el candado de otro.
lock() {
    local dir="$STATE_DIR/.lock" tries=0 start=$SECONDS
    mkdir -p "$STATE_DIR" 2>/dev/null
    until mkdir "$dir" 2>/dev/null; do
        # Una limpieza de /tmp puede llevarse la carpeta mientras se espera.
        [ -d "$STATE_DIR" ] || mkdir -p "$STATE_DIR" 2>/dev/null
        tries=$((tries + 1))
        [ $((SECONDS - start)) -lt 10 ] || exit 0
        if [ $((tries % 100)) = 0 ]; then
            rm -rf "$dir" 2>/dev/null
            [ -d "$STATE_DIR" ] && [ -w "$STATE_DIR" ] || exit 0
        fi
        sleep 0.02
    done
    trap 'rmdir "$STATE_DIR/.lock" 2>/dev/null' EXIT
}

# ¿El fin de turno (JSON del hook Stop en $1) deja trabajo que volverá a despertar a Claude?
# Si lo deja, escribe en stdout ese trabajo (el registro de la pausa); si no, falla.
# Claude Code lo dice en background_tasks (lo que sigue en segundo plano) y session_crons
# (/loop, ScheduleWakeup, CronCreate). Solo cuentan los tipos de tarea que despiertan a
# Claude al acabar. Un comando shell no: un servidor de desarrollo o un tail -f no terminan
# nunca y Claude sí está esperándote. Tampoco el trabajo propio de Claude Code (dream,
# auto-mode scan) ni un tipo que el kit no conozca: dejarían el panel en 🔨 para siempre.
# Sin jq, sin JSON o sin esos campos (Claude Code antiguo), no: es un final, como siempre.
#
# Un compañero sale igual trabaje o no, y con un id que no es su agent_id: decide la cuenta de
# las marcas del panel (<panel>.teammates). Si las working y las idle llegan al número de
# compañeros, en su lugar queda uno por cada una working (ninguno si ninguna). Si no llegan, o
# alguna línea no tiene la forma que escribe set_teammate_mark, los compañeros se quedan como
# los da Claude Code: en la duda, retienen. Sin compañeros las marcas no cuentan, y agy no los
# tiene.
background_wakeups() {
    local marks=""
    [ -n "$1" ] && command -v jq >/dev/null 2>&1 || return 1
    [ -f "$STATE_DIR/$TMUX_PANE.teammates" ] && marks="$(< "$STATE_DIR/$TMUX_PANE.teammates")"
    jq -ce --arg marks "$marks" '["subagent", "workflow", "monitor", "teammate", "cloud session", "MCP task"] as $wake
            | [$marks | split("\n")[] | split("\t")] as $lines
            | ($lines | all(length == 3 and (.[0] == "working" or .[0] == "idle") and .[1] != "")) as $sound
            | [$lines[] | select(.[0] == "working")] as $working
            | ([$lines[] | select(.[0] == "idle")] | length) as $idle
            | {background_tasks: [.background_tasks[]? | select(.type as $t | $wake | any(. == $t))],
               session_crons: (.session_crons // [])}
            | ([.background_tasks[] | select(.type == "teammate")] | length) as $teammates
            | if $sound and $teammates > 0 and ($working | length) + $idle >= $teammates then
                  .background_tasks |= map(select(.type != "teammate"))
                      + [$working[] | {id: .[1], type: "teammate", status: "running", description: .[2]}]
              else . end
            | select((.background_tasks | length > 0) or (.session_crons | length > 0))' <<< "$1" 2>/dev/null
}

# Cuántos textos esperan en la cola de Claude Code al acabar un turno (JSON del hook Stop en
# $1); falla si no se sabe: sin jq, sin transcript o con una línea de la cola que no se entiende.
# En la duda, el turno es un final, como siempre: nunca un panel en 🔨 para siempre.
# Claude Code anota en el transcript cada texto que encola mientras trabaja (queue-operation,
# enqueue), lo que escribes y sus propios <task-notification>, y cada uno que sale: dequeue
# (abre un turno), remove (leído dentro del turno) y popAll (vuelve al cuadro de escritura).
# En el Stop, los que siguen dentro abrirán otro turno: el dequeue del siguiente lo escribe
# después de los hooks. Una orden (/model, !ls) no cuenta, porque puede no abrir ninguno.
# La cola se cuenta desde tu último mensaje (una línea user con texto, que no sea de las que
# Claude Code añade por su cuenta: isMeta, el resumen al compactar), así que lo que dejó sin
# leer una sesión cerrada y reanudada no retiene nada.
# Un transcript pasa de los 100 MB y una línea, de varios (imágenes): se leen solo sus últimos
# QUEUE_TAIL bytes, sin la línea cortada del principio, y a jq llegan solo las líneas que
# pueden contar. Dentro del texto de una herramienta las comillas van escapadas y no casan; una
# que case anidada en su JSON la descarta jq, que mira el type de la línea entera. Lo que se
# encoló antes de la parte leída no cuenta.
QUEUE_TAIL=4194304
queued_texts() {
    local transcript size
    [ -n "$1" ] && command -v jq >/dev/null 2>&1 || return 1
    transcript="$(jq -r '.transcript_path // empty' <<< "$1" 2>/dev/null)"
    [ -f "$transcript" ] || return 1
    size="$(wc -c < "$transcript" 2>/dev/null)" || return 1
    if [ "$size" -gt "$QUEUE_TAIL" ]; then
        tail -c "$QUEUE_TAIL" "$transcript" | tail -n +2
    else
        cat "$transcript"
    fi 2>/dev/null |
        LC_ALL=C grep -F -e '"type":"queue-operation"' -e '"role":"user","content":"' |
        jq -nR 'reduce (inputs | fromjson) as $line ([];
                if $line.type == "queue-operation" then
                    if $line.operation == "enqueue" then . + [$line.content // ""]
                    elif $line.operation == "dequeue" then .[1:]
                    elif $line.operation == "remove" or $line.operation == "popAll" then
                        (if $line.content == null then null else index([$line.content]) end) as $at
                        | if $at != null then del(.[$at])
                          elif $line.operation == "popAll" then []
                          else .[1:] end
                    else error("queue operation the kit does not know") end
                elif $line.type == "user" and ($line.message.content | type) == "string"
                    and $line.isMeta != true and $line.isCompactSummary != true and $line.isSidechain != true
                then []
                else . end)
            | [.[] | select(type == "string" and . != "" and (startswith("/") or startswith("!") | not))]
            | length' 2>/dev/null
}

# Lo que hace de un fin de turno (JSON del hook Stop en $1) una pausa, para su registro: el
# trabajo en segundo plano (background_wakeups) y, en Claude Code, los textos de su cola
# (queued_texts), en queued. Falla si es un final de verdad.
turn_pause() {
    local work="" queued=""
    work="$(background_wakeups "$1")"
    [ "${TWB_AGENT:-claude}" != claude ] || queued="$(queued_texts "$1")"
    if [ "${queued:-0}" -gt 0 ]; then
        jq -cn --argjson work "${work:-null}" --argjson queued "$queued" \
            '($work // {background_tasks: [], session_crons: []}) + {queued: $queued}'
        return
    fi
    [ -n "$work" ] && printf '%s\n' "$work"
}

# El estado de un panel y, en <panel>.agent, su agente (read_state dice por qué aparte). Los
# hooks de Claude Code no dicen cuál es: el agente, claude. agy-hook.sh, agy-statusline.sh y
# copilot-hook.sh sí, con TWB_AGENT (agy, copilot), que manda sobre el agente que ya tuviera el
# panel. title-changed no corre bajo ningún adaptador y lo dice en el quinto argumento.
write_state() {
    local pane="$1" state="$2" name="$3" sid="$4" agent="${TWB_AGENT:-${5:-claude}}"
    # El nombre suele ser el de la carpeta: un tabulador o un salto de línea correrían las
    # columnas, y tmux no admite caracteres de control en un nombre de ventana.
    name="${name//[[:cntrl:]]/}"
    [[ "$sid" != *[[:cntrl:]]* ]] || sid=""
    mkdir -p "$STATE_DIR"
    printf '%s\t%s\t%s\n' "$state" "$name" "$sid" > "$STATE_DIR/$pane"
    printf '%s\n' "$agent" > "$STATE_DIR/$pane.agent"
    # Las preguntas publicadas (cmd_tool) solo valen mientras se espera su respuesta.
    [ "$state" = question ] || tmux set-option -p -t "$pane" -u @agent_questions 2>/dev/null
}

# Un agente dice que ha empezado en el panel $1: guarda en <panel>.panepid el proceso que el panel
# tiene ($2, si ya se sabe). respawn-pane le da otro, así que un estado de antes no coincide
# (late_end). Tras write_state, que crea la carpeta.
note_start() {
    local pid="${2:-}"
    [ -n "$pid" ] || pid="$(tmux display-message -p -t "$1" '#{pane_pid}' 2>/dev/null)"
    printf '%s\n' "$pid" > "$STATE_DIR/$1.panepid"
}

# La carpeta de Claude, del cwd del JSON del hook: se guarda en <panel>.cwd y se publica en
# @agent_cwd solo si cambió (entrar en un worktree pasa a mitad de turno, entre dos
# herramientas, cuando tool ya no refresca nada). Solo una ruta absoluta sin tabuladores ni
# saltos de línea; con cualquier otra cosa se queda la que había. Los hooks de un subagente
# (llevan agent_id) no cuentan: con isolation "worktree" trabaja en otro worktree, y el panel
# es de la sesión principal.
note_cwd() {
    local cwd old=""
    [ -n "$PAYLOAD" ] || return 0
    # Con la x detrás: $(…) se comería los saltos de línea del final, y quedaría la carpeta hermana.
    cwd="$(jq -j 'if (.agent_id // "") != "" then empty else .cwd // empty end' <<< "$PAYLOAD" 2>/dev/null && printf x)" || return 0
    cwd="${cwd%x}"
    case "$cwd" in /*) ;; *) return 0 ;; esac
    [[ "$cwd" == *$'\t'* || "$cwd" == *$'\n'* ]] && return 0
    [ -f "$STATE_DIR/$TMUX_PANE.cwd" ] && IFS= read -r old < "$STATE_DIR/$TMUX_PANE.cwd"
    [ "$cwd" = "$old" ] && return 0
    mkdir -p "$STATE_DIR"
    printf '%s\n' "$cwd" > "$STATE_DIR/$TMUX_PANE.cwd"
    tmux_value "$cwd"
    tmux set-option -p -t "$TMUX_PANE" @agent_cwd "$TMUX_ARG" 2>/dev/null
    return 0
}

# Deja en TEAMMATE_MARK la marca del compañero $1 en el panel (vacía si no tiene).
read_teammate_mark() {
    local file="$STATE_DIR/$TMUX_PANE.teammates" mark id name
    TEAMMATE_MARK=""
    [ -f "$file" ] || return 0
    while IFS=$'\t' read -r mark id name; do
        [ "$id" = "$1" ] && TEAMMATE_MARK="$mark"
    done < "$file"
}

# Pone la marca $2 (working o idle), con el nombre $3, al compañero $1. Con el candado cogido. El
# fichero se cambia de una vez (mv): wake_teammate lo lee sin candado.
set_teammate_mark() {
    local file="$STATE_DIR/$TMUX_PANE.teammates" teammate="$1" new="$2" label="$3" mark id name out=""
    if [ -f "$file" ]; then
        while IFS=$'\t' read -r mark id name; do
            [ "$id" = "$teammate" ] || out="$out$mark"$'\t'"$id"$'\t'"$name"$'\n'
        done < "$file"
    fi
    printf '%s' "$out$new"$'\t'"$teammate"$'\t'"$label"$'\n' > "$file.tmp" && mv -f "$file.tmp" "$file"
}

# Hooks SubagentStart (working), SubagentStop y StopFailure (idle). Llegan de cualquier agente, y
# StopFailure también de la sesión principal; solo cambia la marca de un compañero, el que trae un
# agent_id que empieza por a<agent_type>- (el de un subagente es a<16 hex>). Ni tmux ni hub, y
# nada en stdout, que Claude Code le daría al agente.
cmd_teammate() {
    local mark="${1:-}" id="" name=""
    case "$mark" in working|idle) ;; *) return 0 ;; esac
    [ -n "${TMUX_PANE:-}" ] && [ -n "$PAYLOAD" ] || return 0
    { IFS= read -r id; IFS= read -r name; } < <(jq -r '(.agent_type // "") as $type | (.agent_id // "")
        | select($type != "" and startswith("a\($type)-")) | ., $type | gsub("[\t\n\r]"; " ")' <<< "$PAYLOAD" 2>/dev/null)
    [ -n "$id" ] || return 0
    set_teammate_mark "$id" "$mark" "$name"
}

# Un compañero que usa una herramienta sin marca working está trabajando (hook PreToolUse): otro
# hook pudo impedirle parar o quedarse sin nada que hacer (un SubagentStop o un TeammateIdle que
# sale con 2), que lo deja en idle sin que llegue ningún SubagentStart. Corre antes de la vía
# rápida de tool y sin jq: sin agent_id, una sola comparación, y el candado solo si hay algo que
# cambiar. agent_id y agent_type se buscan solo antes de "tool_input" (Claude Code los manda
# antes): los de la entrada de la herramienta no son de quien la usa.
wake_teammate() {
    local head id name
    local id_field='"agent_id"[[:space:]]*:[[:space:]]*"([^"\]+)"'
    local type_field='"agent_type"[[:space:]]*:[[:space:]]*"([^"\]+)"'
    [[ "$PAYLOAD" == *'"agent_id"'* ]] || return 0
    head="${PAYLOAD%%\"tool_input\"*}"
    [[ "$head" =~ $id_field ]] || return 0
    id="${BASH_REMATCH[1]}"
    [[ "$head" =~ $type_field ]] || return 0
    name="${BASH_REMATCH[1]}"
    [[ "$id" == "a$name-"* ]] || return 0
    read_teammate_mark "$id"
    [ "$TEAMMATE_MARK" != working ] || return 0
    # En una subshell: su candado se suelta al salir, antes de que la llamada tome el suyo.
    (
        lock
        set_teammate_mark "$id" working "$name"
    )
}

cmd_state() {
    local state="$1" name="${2:-}" old_state="" old_sid="" old_agent="" payload="" event wakeups=""
    [ -n "${TMUX_PANE:-}" ] || return 0
    note_cwd
    read_state "$STATE_DIR/$TMUX_PANE" old_state _ old_sid old_agent
    # JSON del hook de Claude (para el texto de la notificación).
    payload="$PAYLOAD"
    event="$state"

    # Claude lanza también una Notification al hacer una pregunta: no debe
    # rebajar 🙋 a 💬 (ni volver a notificar). La pregunta la limpia PostToolUse al responder.
    if [ "$state" = "attention" ] && [ "${old_state:-}" = "question" ]; then
        state="question"; event=""
    fi
    # Fin de turno con trabajo que despertará a Claude, o con texto en su cola: es una pausa,
    # no un final.
    if [ "$state" = "done" ] && wakeups="$(turn_pause "$payload")"; then
        state="busy"; event=""
    fi
    # Terminado: si lo estás viendo no hay nada pendiente de ver.
    [ "$state" = "done" ] && pane_is_viewed "$TMUX_PANE" && state="idle"

    write_state "$TMUX_PANE" "$state" "$name" "${old_sid:-}" "${old_agent:-}"
    # Lo que retuvo la pausa, para saber por qué el panel sigue en 🔨 sin aviso. Cada pausa
    # lo sustituye y un final de verdad lo borra.
    if [ -n "$wakeups" ]; then
        printf '%s\n' "$wakeups" > "$STATE_DIR/$TMUX_PANE.pause"
    elif [ "$event" = "done" ]; then
        rm -f "$STATE_DIR/$TMUX_PANE.pause"
    fi
    # Cuándo empezó a esperar el permiso (lo mira cmd_tool).
    [ "$state" = "attention" ] && [ "${old_state:-}" != "attention" ] && date +%s > "$STATE_DIR/$TMUX_PANE.since"
    cmd_refresh "$(tmux display-message -p -t "$TMUX_PANE" '#{window_id}' 2>/dev/null)"

    case "$event" in
        question|attention|done) notify "$TMUX_PANE" "$event" "$payload" ;;
    esac
}

# SessionStart de Claude: el JSON del hook llega por stdin; se guarda su
# session_id para poder reanudar la conversación exacta al restaurar tmux.
cmd_start() {
    local name="${1:-}" sid="" source="" state=""
    [ -n "${TMUX_PANE:-}" ] || return 0
    note_cwd
    if [ -n "$PAYLOAD" ]; then
        sid="$(jq -r '.session_id // empty' <<< "$PAYLOAD" 2>/dev/null)"
        source="$(jq -r '.source // empty' <<< "$PAYLOAD" 2>/dev/null)"
    fi
    # Tras compactar (a mano, o sola a mitad de una tarea) Claude sigue con lo que estaba:
    # no vuelve a 🤖 si estaba trabajando o esperándote.
    [ "$source" = "compact" ] && [ -f "$STATE_DIR/$TMUX_PANE" ] && IFS=$'\t' read -r state _ < "$STATE_DIR/$TMUX_PANE"
    # Copilot CLI, al reanudar, lanza a la vez este SessionStart y el UserPromptSubmit del primer
    # mensaje: si este ya ha dejado el panel trabajando, así sigue.
    if [ "$source" = "resume" ] && [ "${TWB_AGENT:-}" = copilot ] && [ -f "$STATE_DIR/$TMUX_PANE" ]; then
        IFS=$'\t' read -r state _ < "$STATE_DIR/$TMUX_PANE"
        [ "$state" = busy ] || state=""
    fi
    write_state "$TMUX_PANE" "${state:-idle}" "$name" "$sid"
    note_start "$TMUX_PANE"
    # Pendiente de título: una sesión nueva o tras /clear. Al reanudar no; tras compactar,
    # lo que hubiera (una sesión compactada antes de su primer prompt sigue pendiente).
    case "$source" in
        startup|clear) : > "$STATE_DIR/$TMUX_PANE.title" ;;
        resume) rm -f "$STATE_DIR/$TMUX_PANE.title" ;;
    esac
    # Las marcas de los compañeros: tras /clear y al compactar siguen abiertos; una sesión que
    # empieza o se reanuda no tiene ninguno.
    case "$source" in
        clear|compact) ;;
        *) rm -f "$STATE_DIR/$TMUX_PANE.teammates" ;;
    esac
    cmd_refresh "$(tmux display-message -p -t "$TMUX_PANE" '#{window_id}' 2>/dev/null)"
}

# Inicio de Claude en un panel (otro hook SessionStart, también al reanudar o compactar): le
# pide escribir cada ruta de sus respuestas como enlace Markdown a la ruta absoluta; no lo que
# publica (commits, PR, issues, tarjetas), que no debe llevar las rutas de la máquina. La
# terminal del panel corta las líneas largas; un enlace (OSC 8) llega entero y se abre con un
# toque. Ni candado ni tmux.
CONTEXT_PATHS='In your replies in this terminal, whenever you name a file or a folder, write its path as a Markdown link whose target is the absolute path, with a trailing / for a folder: [notes.md](/home/me/project/docs/notes.md), [frames/](/home/me/project/frames/). Never use a file:// URL as the target. This is only for your replies in the terminal: what you write into files, commit messages, pull requests, issues, comments or tracker cards keeps its own conventions. The user reads you in a terminal whose long lines get broken, and only links stay whole and open with a tap.'
# Con el token de mensajes entre agentes (lo escribe el servidor central al instalar o
# actualizar el kit), una frase más: que puede escribir a otros agentes, y con qué orden
# aprende cómo. Lo demás está en esa ayuda, no en cada sesión.
AGENT_CMD="${SELF%/*}/twb-agent.sh"
AGENT_TOKEN="${XDG_CONFIG_HOME:-$HOME/.config}/tmux-web-bridge/agent-token"
CONTEXT_AGENTS="Through twb you can message the owner's other agents (Claude Code, Antigravity or Copilot CLI) on their machines and receive their messages, which start with a [twb] header naming the sender. Run \`\"$AGENT_CMD\" help\` to learn how, before you send one. To launch another agent, use \`\"$AGENT_CMD\" launch\` instead of ssh or tmux, so that the owner can follow it."
cmd_context() {
    [ -n "${TMUX_PANE:-}" ] || return 0
    if [ -r "$AGENT_TOKEN" ] && command -v jq >/dev/null 2>&1; then
        jq -nc --arg context "$CONTEXT_PATHS $CONTEXT_AGENTS" '{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $context}}'
        return 0
    fi
    printf '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"%s"}}\n' "$CONTEXT_PATHS"
}

# Primer prompt de una sesión nueva (hook UserPromptSubmit, el único de ese evento): además
# de marcar 🔨, le pide a Claude que renombre su ventana, una sola vez por sesión. Un comando
# suelto (/model) no cuenta como primer prompt. Se pide solo si la ventana no tiene nombre
# fijado, o tiene un título generado (@name_auto), y el panel web no lo ha apagado. Antes de
# pedirlo se fija la ventana, para que refresh no la renombre por debajo de Claude, que la
# renombra con un tmux rename-window a secas, como el agente de una tarea del tablero. Si
# Claude no la renombra, se queda como estaba y no se vuelve a pedir.
TITLE_INSTRUCTION="Before anything else, rename this tmux window with a short title for what this prompt asks: run \`tmux rename-window -t \"\$TMUX_PANE\" '<title>'\`, with 2 to 6 words in the language of the prompt, at most 30 characters, cut at a whole word, without quotes, \`;\`, \`#\` or a final period. If the command fails, go on. Then do what the prompt asks, without mentioning the rename."
cmd_prompt() {
    local name="${1:-}" prompt="" win
    [ -n "${TMUX_PANE:-}" ] || return 0
    cmd_state busy "$name"
    [ -f "$STATE_DIR/$TMUX_PANE.title" ] && command -v jq >/dev/null 2>&1 || return 0
    [ -n "$PAYLOAD" ] && prompt="$(jq -r '.prompt // empty' <<< "$PAYLOAD" 2>/dev/null)"
    [[ "$prompt" =~ ^/[^[:space:]]+[[:space:]]*$ ]] && return 0
    rm -f "$STATE_DIR/$TMUX_PANE.title"
    [ "$(tmux show-options -gqv @twb_window_titles_off 2>/dev/null)" = "1" ] && return 0
    win="$(tmux display-message -p -t "$TMUX_PANE" '#{window_id}' 2>/dev/null)"
    [ -n "$win" ] || return 0
    if [ "$(tmux show-options -w -t "$win" -qv @name_pinned 2>/dev/null)" = "1" ] &&
        [ "$(tmux show-options -w -t "$win" -qv @name_auto 2>/dev/null)" != "1" ]; then
        return 0
    fi
    tmux set-option -w -t "$win" @name_pinned 1 \; set-option -w -t "$win" @name_auto 1 2>/dev/null
    jq -nc --arg context "$TITLE_INSTRUCTION" '{hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: $context}}'
}

# El renombrado que pide esa instrucción pasa sin pedir permiso (hook PreToolUse, tool pre).
# Solo la orden exacta, con un título entre comillas simples que no pueda cerrar la orden de
# tmux ni abrir otra: sin comillas simples, ;, barras inversas, # ni caracteres de control.
# Una regla de prefijo en los ajustes de Claude, Bash(tmux rename-window:*), dejaría pasar
# también «tmux rename-window … \; run-shell …». Lo demás lo deciden los permisos de Claude.
RENAME_ALLOWED='^tmux rename-window -t "\$TMUX_PANE" '\''[^'\'';\#[:cntrl:]]{1,100}'\''$'
allow_rename() {
    local cmd
    [[ "$PAYLOAD" == *rename-window* ]] && command -v jq >/dev/null 2>&1 || return 0
    cmd="$(jq -r 'select(.tool_name == "Bash") | .tool_input.command // empty' <<< "$PAYLOAD" 2>/dev/null)"
    [[ "$cmd" =~ $RENAME_ALLOWED ]] || return 0
    jq -nc '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "allow",
        permissionDecisionReason: "tmux-web-bridge: the window title the kit asked for"}}'
}

# Las órdenes de twb-agent.sh también pasan sin pedir permiso, en las formas exactas que
# enseña su ayuda: list, help, status <id>, machines (sola o con una carpeta), y launch (con sus
# opciones en su orden), send o reply con el texto en un here-document
# con el delimitador entre comillas simples (nada se expande en él), cuya última línea es el
# delimitador y ninguna anterior lo es (si no, lo que sigue se ejecutaría). Se mira línea a
# línea, no con una sola expresión regular. Lo demás lo deciden los permisos de Claude.
# send toma una dirección, un número de la lista del panel (4.3 o 4), o una máquina y los
# nombres de la sesión y la ventana; launch, una máquina (o auto) y la carpeta, o --space y el
# número del espacio, y después el título y los nombres de --worktree y --base. Un número son de
# 1 a 4 cifras; una máquina no empieza por «-», que haría de --space una. Cada nombre va
# entre comillas simples (nada se expande en ellas) y sin saltos ni caracteres de control. Su
# longitud la mira el servidor central: aquí una cota contaría bytes en una locale sin UTF-8, y
# negaría nombres que caben.
AGENT_NAME="'[^'[:cntrl:]]+'"
AGENT_SIMPLE="^(list|help|status [0-9]{1,9}|machines( $AGENT_NAME)?)\$"
AGENT_NUMBER="[0-9]{1,4}(\.[0-9]{1,4})?"
AGENT_PLACE="([A-Za-z0-9._][A-Za-z0-9._-]* $AGENT_NAME|--space [0-9]{1,4})"
AGENT_LAUNCH="launch $AGENT_PLACE $AGENT_NAME( --worktree $AGENT_NAME( --base $AGENT_NAME)?)?( --agent (claude|agy|copilot))?"
AGENT_HEREDOC="^(send [A-Za-z0-9._-]+:%[0-9]{1,9}|send $AGENT_NUMBER|send [A-Za-z0-9._-]+ $AGENT_NAME $AGENT_NAME|reply [0-9]{1,9}|$AGENT_LAUNCH) <<'[A-Za-z_][A-Za-z0-9_]{0,31}'\$"
allow_agent() {
    local cmd line rest="" delim="" n=0 ended=0
    [[ "$PAYLOAD" == *twb-agent.sh* ]] && command -v jq >/dev/null 2>&1 || return 0
    cmd="$(jq -r 'select(.tool_name == "Bash") | .tool_input.command // empty' <<< "$PAYLOAD" 2>/dev/null)"
    [ -n "$cmd" ] || return 0
    while IFS= read -r line || [ -n "$line" ]; do
        n=$((n + 1))
        if [ "$n" = 1 ]; then
            case "$line" in
                "\"$AGENT_CMD\" "*) rest="${line#\"$AGENT_CMD\" }" ;;
                "$AGENT_CMD "*) [[ "$AGENT_CMD" =~ ^[A-Za-z0-9._/-]+$ ]] && rest="${line#"$AGENT_CMD" }" ;;
            esac
            if [[ "$rest" =~ $AGENT_HEREDOC ]]; then
                # El delimitador, lo que va entre las últimas comillas de la línea.
                delim="${rest##*<<\'}"
                delim="${delim%\'}"
            elif [[ ! "$rest" =~ $AGENT_SIMPLE ]]; then
                return 0
            fi
            continue
        fi
        # Ya cerró el here-document: cualquier línea después es otra orden.
        [ "$ended" = 1 ] || [ -z "$delim" ] && return 0
        [ "$line" = "$delim" ] && ended=1
    done <<< "$cmd"
    [ -z "$delim" ] || [ "$ended" = 1 ] || return 0
    jq -nc '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "allow",
        permissionDecisionReason: "tmux-web-bridge: a twb-agent.sh command in the form its help gives"}}'
}

# Abrir otro agente por fuera de twb (tmux o ssh) se rechaza y se le dice cuál es la orden, para
# que el dueño pueda seguirlo. Es una guía, no una barrera: ante la duda no rechaza. Solo mira el
# programa que ejecuta cada orden, sin los here-documents, y lo que tmux o ssh reciben como orden;
# una palabra en el texto de cualquier otro programa no cuenta. Pasan retomar una conversación
# (--resume, --continue), lo que responde y termina (-p, --version, claude mcp…) y los tmux
# nombrados con -S o -L. Sin token de mensajes no hace nada: launch no funcionaría.
# Devuelve 0 si ha rechazado.
refuse_direct_agent() {
    local program
    [[ "$PAYLOAD" == *tmux* || "$PAYLOAD" == *ssh* ]] && [ -r "$AGENT_TOKEN" ] &&
        command -v jq >/dev/null 2>&1 || return 1
    IFS= read -r -d '' program <<'JQ'
# Los cuerpos de los here-documents y sus líneas de cierre, fuera, línea a línea.
def without_heredocs:
  reduce (split("\n")[]) as $line ({out: [], open: []};
    if (.open | length) > 0 then
      .open[0] as $h
      | if (if $h.tabs then ($line | sub("^\t+"; "")) else $line end) == $h.end then .open |= .[1:] else . end
    else
      .out += [$line]
      | .open = [$line | scan("(?<!<)<<(?!<)-?[ \t]*\\\\?[\"']?[A-Za-z_][A-Za-z0-9_-]*")
          | {tabs: startswith("<<-"), end: sub("^<<-?[ \t]*\\\\?[\"']?"; "")}]
    end)
  | .out | join("\n");
def word_end:
  if .word == null then . elif .drop then .word = null | .drop = false else .words += [.word] | .word = null end;
def command_end:
  word_end | (if (.words | length) > 0 then .cmds += [.words] else . end) | .words = [] | .drop = false;
def add($s; $q): .word = {w: ((.word.w // "") + $s), q: (.word.q == true or $q)};
# Las órdenes simples de un texto de shell, cada una una lista de palabras {w, q: entrecomillada}.
# null si unas comillas no cierran.
def commands:
  [scan("\\\\\n|[ \t\r]+|\n|(?<![^ \t\r\n;&|()<>])#[^\n]*|'[^']*'|\"(?:[^\"\\\\$]|\\\\[\\s\\S]|\\$\\((?:[^()\"']|\"(?:[^\"\\\\]|\\\\[\\s\\S])*\"|'[^']*'|\\((?:[^()])*\\))*\\)|\\$(?!\\())*\"|\\\\[\\s\\S]|[0-9]*(?:>>|>&|<&|>\\||<>|<<<|<<-?|>|<)|&>>?|&&|\\|\\||;;|\\|&|[;&|()]|[^ \t\r\n\"'\\\\;&|()<>#]+|[\\s\\S]")]
  | if any(.[]; . == "\"" or . == "'") then null else
      reduce .[] as $t ({cmds: [], words: [], word: null, drop: false};
        if $t == "\\\n" then .
        elif ($t | test("^[ \t\r]+$")) then word_end
        elif ($t | test("^(?:\n|&&|\\|\\||;;|\\|&|[;&|()])$")) then command_end
        elif .word == null and ($t | startswith("#")) then .
        elif ($t | test("^(?:[0-9]*(?:>>|>&|<&|>\\||<>|<<<|<<-?|>|<)|&>>?)$")) then word_end | .drop = true
        elif ($t | startswith("'")) then add($t[1:-1]; true)
        elif ($t | startswith("\"")) then
          add($t[1:-1] | gsub("\\\\\n"; "") | gsub("\\\\(?<c>[\"\\\\$\\x60])"; .c); true)
        elif ($t | length) == 2 and ($t | startswith("\\")) then add($t[1:]; true)
        else add($t; false) end)
      | command_end | .cmds
    end;
def base: split("/") | last // "";
# Lo que sigue a las opciones, como lo lee getopt; $valued son las letras que toman valor.
def operands($valued):
  if length == 0 then .
  elif .[0].w == "--" then .[1:]
  elif (.[0].w | test("^-.")) then
    (.[0].w[1:] | [scan(".")]) as $l
    | ([range(0; $l | length) | select($l[.] as $c | $valued | contains($c))] | first) as $i
    | (if $i != null and $i == ($l | length) - 1 then .[2:] else .[1:] end) | operands($valued)
  else . end;
def after_options($valued):
  if length == 0 then .
  elif (.[0].w as $w | $valued | index($w)) != null then .[2:] | after_options($valued)
  elif (.[0].w | startswith("-")) then .[1:] | after_options($valued)
  else . end;
# Desde el programa que ejecuta la orden: sin asignaciones, palabras de la shell ni envoltorios.
def program:
  if length == 0 then .
  else .[0].w as $w
    | if ($w | test("^(?:if|then|elif|else|while|until|do|!|\\{|time|exec|command|nohup|setsid)$|^[A-Za-z_][A-Za-z0-9_]*="))
      then .[1:] | program
      elif ($w | base) == "env" then .[1:] | after_options(["-u", "-C", "-S"]) | program
      elif ($w | base) == "nice" then .[1:] | after_options(["-n"]) | program
      elif ($w | base) == "timeout" then .[1:] | after_options(["-s", "-k"]) | .[1:] | program
      else . end
  end;
# Los argumentos de claude, agy o copilot, ¿abren una conversación nueva que se queda?
def opens($ctx):
  . as $a | [.[].w] as $w
  | if any($w[]; test("^(?:--(?:resume|continue|conversation|from-pr|print|prompt|version|help)(?:=.*)?|-[rcpvVh])$")) then false
    elif (($w[0] // "") | test("^(?:agents|attach|auth|changelog|completion|config|daemon|doctor|help|install|kill|login|logout|logs|mcp|models|plugin|plugins|respawn|rm|server|setup-token|stop|update|upgrade|usage|version)$")) then false
    # Tecleado en un panel, «claude is done» es prosa para quien esté allí.
    elif $ctx == "typed" and ($a | length) >= 2 and all($a[0:2][]; (.q | not) and (.w | startswith("-") | not)) then false
    else true end;
# ¿La orden (sus palabras) abre un agente por fuera de twb? $ctx: local (la del agente), window
# (la de una ventana de tmux), remote (la de otra máquina) o typed (tecleada en un panel).
def refused($ctx):
  def line($c): commands | . != null and any(.[]; refused($c));
  def spawn_letters:
    {"new-window": "cenFt", neww: "cenFt", "new-session": "cefFnstxy", new: "cefFnstxy",
     "split-window": "ceFlpt", splitw: "ceFlpt", "respawn-pane": "cet", respawnp: "cet",
     "respawn-window": "cet", respawnw: "cet", "display-popup": "bcdehsStTwxy", popup: "bcdehsStTwxy"};
  def tmux_command:
    if length == 0 then false else
      .[0].w as $name | .[1:] as $args
      | (spawn_letters[$name]) as $letters
      | if $letters != null then
          $args | operands($letters)
          | if length == 0 then false elif length == 1 then .[0].w | line("window") else refused("window") end
        elif $name == "send-keys" or $name == "send" then
          ($args | operands("cNt")) as $keys
          | if any($args[0:($args | length) - ($keys | length)][]; .w | test("^-[A-Za-z]*X")) then false
            else reduce $keys[] as $k ("";
                . + (if $k.w == "Space" then " "
                     elif ($k.w | test("^(?:Enter|KPEnter|Escape|C-[a-z])$")) then "\n"
                     else $k.w end))
              | line("typed") end
        else false end
    end;
  def tmux:
    . as $a | operands("cfLST") as $rest
    | if any($a[0:($a | length) - ($rest | length)][]; .w | test("^-[2CDlNuv]*[LS]")) then false
      else any(reduce $rest[] as $w ([[]]; if $w.w == ";" then . + [[]] else .[-1] += [$w] end) | .[]; tmux_command)
      end;
  def ssh:
    operands("BbcDEeFIiJLlmOoPpRSWw")
    | if length == 0 then false else .[1:] | operands("BbcDEeFIiJLlmOoPpRSWw") | [.[].w] | join(" ") | line("remote") end;
  def shell:
    . as $a
    | ([range(0; length) | select($a[.].w | test("^-[a-z]*c[a-z]*$"))] | first) as $i
    | if $i == null then false else $a[$i + 1:] | operands("") | if length == 0 then false else .[0].w | line($ctx) end end;
  program
  | if length == 0 then false else
      (.[0].w | base) as $p | .[1:]
      | if $p == "tmux" then tmux
        elif $p == "ssh" then ssh
        elif ($p | test("^(?:ba|z|da)?sh$")) then shell
        elif $ctx != "local" and ($p | test("^(?:claude|agy|copilot)$")) then opens($ctx)
        else false end
    end;
select(.tool_name == "Bash") | .tool_input.command | strings
# Con TMUX_TMPDIR es otro tmux; una orden enorme no se lee.
| select(length <= 100000 and (contains("TMUX_TMPDIR=") | not))
| without_heredocs | select(length <= 20000 and test("tmux|ssh"))
| commands | select(. != null and any(.[]; refused("local"))) | "refuse"
JQ
    [ "$(jq -r "$program" <<< "$PAYLOAD" 2>/dev/null)" = refuse ] || return 1
    jq -nc --arg kit "\"$AGENT_CMD\"" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny",
        permissionDecisionReason: ("tmux-web-bridge: do not start another agent with tmux or ssh, the owner cannot follow it. Launch it through twb with \($kit) launch instead; \($kit) help gives the form. Resuming a conversation with --resume or --continue is allowed.")}}'
}

# Las preguntas que un agente hace a la vez (JSON del hook), para @agent_questions: una línea de
# JSON en ASCII, que ninguna locale cambia. Nada con una sola pregunta, que el servidor central lee
# de la pantalla, ni sin jq, ni con más de 12 000 bytes (tmux rechaza una orden de más de 16 KB).
# message y default solo los trae Copilot CLI (copilot-hook.sh). Un $ va escapado: tmux 3.4 le
# pone una \ delante al imprimirlo, y el JSON dejaría de serlo.
questions_json() {
    local out bs='\'
    command -v jq >/dev/null 2>&1 || return 0
    out="$(jq -ac 'select(.tool_name == "AskUserQuestion" and (.tool_input.questions | length) > 1) | .tool_input
        | {at: (now | floor), message, questions: [.questions[]
            | {header, text: .question, options: [.options[]?.label], multiple: (.multiSelect == true), default}]}
        | del(.. | nulls)' <<< "$PAYLOAD" 2>/dev/null)"
    out="${out//\$/${bs}u0024}"
    [ "${#out}" -gt 12000 ] || printf '%s' "$out"
}

# Claude usa una herramienta (hooks PreToolUse y PostToolUse de todas): está trabajando.
# Cubre lo que no empieza con un mensaje tuyo (sigue solo tras una tarea en segundo plano,
# un subagente o un /loop, o tras compactar) y la vuelta al trabajo tras aprobar un permiso,
# que no tiene hook propio. AskUserQuestion y ExitPlanMode abren y cierran la pregunta 🙋, y
# AskUserQuestion, con varias preguntas a la vez, las deja en @agent_questions.
cmd_tool() {
    local phase="${1:-}" name="${2:-}" tool="" state="" since started
    [ -n "${TMUX_PANE:-}" ] || return 0
    note_cwd
    [[ "$PAYLOAD" =~ \"tool_name\"[[:space:]]*:[[:space:]]*\"([^\"]*)\" ]] && tool="${BASH_REMATCH[1]}"
    case "$tool" in
        AskUserQuestion|ExitPlanMode)
            if [ "$phase" = "pre" ]; then
                # Antes que el estado: quien vea el panel en 🙋 ya las encuentra.
                set_or_unset "$TMUX_PANE" @agent_questions "$(questions_json)"
                cmd_state question "$name"
            else cmd_state busy "$name"; fi
            return 0 ;;
    esac
    [ -f "$STATE_DIR/$TMUX_PANE" ] && IFS=$'\t' read -r state _ < "$STATE_DIR/$TMUX_PANE"
    case "$state" in
        # Ya trabajando (lo más frecuente: no se toca nada). Una pregunta solo la cierra su respuesta.
        busy|question) return 0 ;;
        attention)
            # Con herramientas en paralelo, la que termina puede haber empezado antes de pedir
            # el permiso, que sigue pendiente. Solo cuenta si empezó después del aviso, que
            # Claude da unos segundos después de mostrar el permiso.
            if [ "$phase" = "post" ] && [[ "$PAYLOAD" =~ \"duration_ms\"[[:space:]]*:[[:space:]]*([0-9]+) ]]; then
                since="$(cat "$STATE_DIR/$TMUX_PANE.since" 2>/dev/null)"
                started=$(( $(date +%s) - BASH_REMATCH[1] / 1000 ))
                [ -n "$since" ] && [ "$started" -lt "$((since - 1))" ] && return 0
            fi ;;
    esac
    cmd_state busy "$name"
}

# La status line de agy (el JSON por stdin; agy-statusline.sh llama cuando cambia la conversación,
# la carpeta, agent_state, la confirmación pendiente o el título de la conversación). Es lo que
# los hooks de agy no ven: una conversación reanudada (sin SessionStart), un permiso por
# confirmar y Esc, que no corre ningún hook y solo deja la status line en idle.
#   - Guarda la conversación y la carpeta (@agent_session, @agent_cwd, .cwd), y marca el panel
#     como de agy si aún no lo estaba.
#   - Una confirmación pendiente pone 💬 con un aviso que nombra la herramienta (.lasttool, que
#     escribe agy-hook.sh en cada PreToolUse); al quitarse, vuelve a 🔨.
#   - idle con el panel en 🔨 y sin pausa es un turno interrumpido. Pero la status line también
#     pasa a idle durante una pausa, unos 100 ms después del Stop que la marca: se espera un
#     segundo, en segundo plano, y status-idle vuelve a mirar la pausa y el estado.
#   - El título de la conversación queda en .agytitle, el de reserva de la ventana (agy-hook.sh).
cmd_status() {
    local conv astate pending title cwd state="" name="" sid="" tool="" pane="${TMUX_PANE:-}"
    [ -n "$pane" ] && [ -n "$PAYLOAD" ] || return 0
    IFS=$'\037' read -r conv astate pending title cwd < <(jq -r '[(.conversation_id // ""), (.agent_state // ""),
        ((.tool_confirmation_pending // false) | tostring), (.conversation_title // ""), (.cwd // "")]
        | map(tostring | gsub("[\n\t\u001f]"; " ")) | join("\u001f")' <<< "$PAYLOAD" 2>/dev/null) || return 0
    note_cwd
    if read_state "$STATE_DIR/$pane" state name sid _; then
        if [ -n "$conv" ] && [ "$conv" != "${sid:-}" ]; then
            write_state "$pane" "${state:-idle}" "$name" "$conv"
            note_start "$pane"
            cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
        fi
    else
        write_state "$pane" idle "${cwd##*/}" "$conv"
        note_start "$pane"
        state=idle
        cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
    fi
    [ -n "$title" ] && printf '%s\n' "$title" > "$STATE_DIR/$pane.agytitle"

    if [ "$pending" = true ] && [ "$state" != attention ]; then
        [ -f "$STATE_DIR/$pane.lasttool" ] && IFS= read -r tool < "$STATE_DIR/$pane.lasttool"
        # La carpeta, la del JSON: la de arriba lleva espacios donde llevaba saltos o tabuladores.
        PAYLOAD="$(jq -c --arg message "${tool:-a tool}" '{cwd: (.cwd // ""), message: $message}' <<< "$PAYLOAD")"
        cmd_state attention "$name"
    elif [ "$pending" != true ] && [ "$state" = attention ]; then
        cmd_state busy "$name"
    fi
    read_state "$STATE_DIR/$pane" state _ _ _
    if [ "$astate" = idle ] && [ "${state:-}" = busy ] && [ ! -e "$STATE_DIR/$pane.pause" ]; then
        ( sleep 1; exec "$SELF" status-idle ) </dev/null >/dev/null 2>&1 &
    fi
}

# Un segundo después de que la status line de agy pasara a idle con el panel en 🔨: si el panel
# sigue en 🔨, no hay pausa y la status line (su última firma, en .agysl) sigue en idle, el turno
# se interrumpió: 🤖, sin aviso. Un Stop que llegó mientras tanto dejó su pausa; un turno nuevo
# cambió la firma (working) y el estado.
cmd_status_idle() {
    local pane="${TMUX_PANE:-}" state="" name="" line="" astate=""
    [ -n "$pane" ] || return 0
    read_state "$STATE_DIR/$pane" state name _ _ || return 0
    [ "$state" = busy ] && [ ! -e "$STATE_DIR/$pane.pause" ] || return 0
    [ -f "$STATE_DIR/$pane.agysl" ] && IFS= read -r line < "$STATE_DIR/$pane.agysl"
    IFS=$'\037' read -r _ _ astate _ <<< "$line"
    [ "$astate" = idle ] || return 0
    PAYLOAD=""
    cmd_state idle "$name"
}

# El vigilante de agy: agy no avisa al salir, y el kit solo se entera con un evento de tmux (el
# foco, el cierre del panel), que puede tardar horas. Lo arrancan el SessionStart de agy y su
# status line cuando ningún vigilante tiene el panel (agy-hook.sh, agy-statusline.sh).
#   agy-watch        arranca el vigilante del panel actual, separado de quien lo llama (sin
#                    entrada ni salida, en una sesión propia donde hay setsid) para no retener ni
#                    bloquear el hook que lo arranca. Con el candado, dos arranques a la vez dejan
#                    uno solo. El pid queda en <panel>.agywatch.
#   agy-watch-loop   el vigilante: cada TWB_AGY_WATCH_INTERVAL segundos (2) mira si el árbol de
#                    procesos del panel tiene un agy (tree_runs). Cuando no, con el candado del
#                    panel (y mirando otra vez, por si agy volvió a arrancar), borra todo lo que
#                    el kit guarda de él (forget_pane) y refresca la ventana, que quita @agent,
#                    @agent_session, @agent_cwd, el icono del panel, el de la ventana y el del
#                    espacio, como el SessionEnd de Claude Code. Termina también cuando el panel
#                    o el servidor de tmux ya no están, o cuando <panel>.agywatch ya no tiene su
#                    pid (forget_pane lo borra: el panel se recargó o su estado se descartó).
cmd_agy_watch() {
    local pane="${TMUX_PANE:-}"
    [ -n "$pane" ] || return 0
    agy_watch_alive "$STATE_DIR" "$pane" && return 0
    mkdir -p "$STATE_DIR"
    (
        exec </dev/null >/dev/null 2>&1
        if command -v setsid >/dev/null 2>&1; then exec setsid "$SELF" agy-watch-loop "$pane"; fi
        exec "$SELF" agy-watch-loop "$pane"
    ) &
    printf '%s\n' "$!" > "$STATE_DIR/$pane.agywatch"
}

cmd_agy_watch_loop() {
    local pane="${1:-}" file mine="" server info="" server_pid="" pane_pid=""
    [ -n "$pane" ] || return 0
    file="$STATE_DIR/$pane.agywatch"
    server="${TMUX#*,}"
    server="${server%%,*}"
    while :; do
        sleep "${TWB_AGY_WATCH_INTERVAL:-2}"
        mine=""
        [ -f "$file" ] && IFS= read -r mine < "$file"
        [ "$mine" = "$$" ] || exit 0
        # Sin el servidor de tmux o sin el panel (o con otro servidor en el mismo socket), no
        # hay nada que limpiar.
        info="$(tmux display-message -p -t "$pane" '#{pid} #{pane_pid}' 2>/dev/null)" || info=""
        read -r server_pid pane_pid <<< "$info"
        if [ "$server_pid" != "$server" ] || [ -z "$pane_pid" ]; then rm -f "$file"; exit 0; fi
        tree_runs "$pane_pid" agy && continue
        (
            lock
            # Con el candado, una vez más: agy pudo volver a arrancar mientras esperaba.
            tree_runs "$pane_pid" agy && exit 1
            forget_pane "$pane"
            cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
            exit 10
        )
        # 10: limpiado. Si lock se rinde sale con 0, y se vuelve a intentar: con agy ya fuera,
        # no llega otro hook que lo haga.
        [ $? != 10 ] || exit 0
    done
}

# La sesión con la que se reanudó un Copilot CLI: el id de --resume=<id> (o --resume <id>) de un
# proceso llamado copilot del árbol de $1 (el pid de un panel). No se lee de la línea de la shell
# que lo lanzó, ni del prompt (lo que sigue a -i o --prompt), y solo vale con la forma de un id
# (un UUID). Falla si no la hay.
copilot_session() {
    local program options
    local re=' --resume[= ]([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}) '
    while read -r program options; do
        [ "${program##*/}" = copilot ] || continue
        options="$program $options "
        options="${options%% -i *}"
        options="${options%% --prompt*} "
        [[ "$options" =~ $re ]] && { printf '%s' "${BASH_REMATCH[1]}"; return 0; }
    done < <(process_tree "$1")
    return 1
}

# copilot_title <orden> <título>: en el panel corre Copilot CLI y tiene su título. Las dos cosas: al
# salir, Copilot quita su título un instante antes de terminar.
copilot_title() {
    [ "$(agent_of_command "$1" "$2")" = copilot ] && [ "$(agent_of_command node "$2")" = copilot ]
}

# Copilot CLI no tiene un hook al arrancar: su SessionStart llega con el primer mensaje. Pero pone
# el título de su panel nada más abrirse («GitHub Copilot»), y tmux avisa de ese cambio. Un panel
# sin estado en el que corre Copilot pasa a 🤖 (idle), con su carpeta como nombre y, si se abrió
# con --resume, su sesión (copilot_session): sin ella, recargarlo antes de escribirle reanudaría
# la última de la carpeta, que puede ser otra conversación. Al salir sin haber
# empezado una sesión no avisa, pero el título vuelve a cambiar: si ya no corre (agent_gone),
# su estado se borra. A uno marcado sin sesión, que cmd_clear pudo marcar cuando solo corría su
# lanzador, su título le pone la de --resume y deja lo demás. Cualquier otro cambio de título (una
# shell que lo pone en cada prompt) no toca nada y sale antes del candado. cmd_clear lo llama tras
# borrar por un final llegado de fuera.
cmd_title_changed() {
    local pane="${1:-}" cmd="" title="" agent="" pane_pid="" state="" name="" sid=""
    [ -n "$pane" ] || return 0
    if [ -f "$STATE_DIR/$pane" ]; then
        [ -f "$STATE_DIR/$pane.agent" ] && IFS= read -r agent < "$STATE_DIR/$pane.agent"
        [ "$agent" = copilot ] || return 0
        IFS=$'\t' read -r pane_pid title < <(tmux display-message -p -t "$pane" '#{pane_pid}	#{pane_title}' 2>/dev/null)
        if agent_gone copilot "$pane_pid"; then
            forget_pane "$pane"
        else
            read_state "$STATE_DIR/$pane" state name sid _
            [ -z "$sid" ] && [ "$(agent_of_command node "$title")" = copilot ] &&
                sid="$(copilot_session "$pane_pid")" || return 0
            write_state "$pane" "$state" "$name" "$sid" copilot
        fi
        cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
        return 0
    fi
    IFS=$'\t' read -r pane_pid cmd title < <(tmux display-message -p -t "$pane" '#{pane_pid}	#{pane_current_command}	#{pane_title}' 2>/dev/null)
    copilot_title "$cmd" "$title" || return 0
    pane_path "$pane"
    write_state "$pane" idle "$(basename "${PANE_PATH:-/}")" "$(copilot_session "$pane_pid")" copilot
    note_start "$pane" "$pane_pid"
    cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
}

cmd_focus() {
    local pane="${1:-}" state name sid agent
    [ -n "$pane" ] || return 0
    if read_state "$STATE_DIR/$pane" state name sid agent; then
        [ "${state:-}" = "done" ] && write_state "$pane" idle "${name:-}" "${sid:-}" "${agent:-}"
    fi
    cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
}

# ¿Desciende este proceso de $1 (el pid de un panel)? Sin respuesta de ps, no.
runs_under() {
    local pid=$$
    while [ "${pid:-0}" -gt 1 ]; do
        [ "$pid" = "$1" ] && return 0
        pid="$(ps -o ppid= -p "$pid" 2>/dev/null)"
        pid="${pid//[!0-9]/}"
    done
    return 1
}

# El final que llega de fuera del árbol del panel $1, cuyo proceso es $2, ¿es de un agente
# reemplazado? El que matan «Recargar agente» o respawn-pane -k puede acabar después de que haya
# empezado el nuevo. Lo es si el estado lo empezó un agente de ese proceso (<panel>.panepid) y el
# agente con el que está marcado (no el que acaba, que puede ser de otra clase) corre en él: la
# shell que lanzó a uno que ha muerto lo sobrevive.
late_end() {
    local started="" agent=""
    [ -f "$STATE_DIR/$1.panepid" ] && IFS= read -r started < "$STATE_DIR/$1.panepid"
    [ -n "$started" ] && [ "$started" = "$2" ] || return 1
    read_state "$STATE_DIR/$1" _ _ _ agent || return 1
    tree_runs "$2" "${agent:-claude}"
}

# SessionEnd de Claude Code o de Copilot CLI, o a mano sin entrada, que borra sin comprobar nada.
# El de un agente reemplazado no borra nada si el nuevo ya ha empezado (late_end). Si llega de
# fuera y borra, y en el panel corre un Copilot CLI que ya puso su título, se marca aquí: su
# título pudo llegar cuando aún había estado. Puede ser el del anterior, que respawn-pane deja
# puesto: sin un copilot en el árbol del panel no se marca nada (tmux llama node a cualquier
# programa de node). Tras un /clear (reason clear) los compañeros siguen abiertos, así que sus
# marcas se quedan.
cmd_clear() {
    local reason="" keep="" pane_pid="" outside=""
    [ -n "${TMUX_PANE:-}" ] || return 0
    if [ -n "$PAYLOAD" ]; then
        pane_pid="$(tmux display-message -p -t "$TMUX_PANE" '#{pane_pid}' 2>/dev/null)"
        if ! runs_under "$pane_pid"; then
            late_end "$TMUX_PANE" "$pane_pid" && return 0
            outside=1
        fi
        reason="$(jq -r '.reason // empty' <<< "$PAYLOAD" 2>/dev/null)"
    fi
    [ "$reason" = clear ] && keep=keep-teammates
    forget_pane "$TMUX_PANE" "$keep"
    [ -z "$outside" ] || agent_gone copilot "$pane_pid" || cmd_title_changed "$TMUX_PANE"
    cmd_refresh "$(tmux display-message -p -t "$TMUX_PANE" '#{window_id}' 2>/dev/null)"
}

# Un nombre puesto a mano deja de ser un título generado (@name_auto), con nombre o sin él.
cmd_rename() {
    local win="$1" name="${2:-}"
    tmux set-option -w -t "$win" -u @name_auto 2>/dev/null
    if [ -z "$name" ]; then
        tmux set-option -w -t "$win" -u @name_pinned 2>/dev/null
        tmux set-window-option -t "$win" automatic-rename on 2>/dev/null
        tmux display-message "Nombre: automático"
        cmd_refresh "$win"
    else
        tmux_arg "$name"
        tmux rename-window -t "$win" -- "$TMUX_ARG" 2>/dev/null
        tmux set-option -w -t "$win" @name_pinned 1 2>/dev/null
        cmd_refresh "$win"
    fi
}

# Copilot CLI deja su sesión bloqueada si se mata de golpe (respawn-pane -k) y al reanudarla
# pregunta «Session in use». Ctrl+C repetido lo cierra ordenadamente y libera el bloqueo; si no
# sale a tiempo, respawn-pane -k lo mata igual que antes. Se espera a que deje de correr en el árbol
# de procesos del panel (agent_gone) y no a lo que diga tmux: bajo una shell sin control de trabajos
# («copilot; exec bash») tmux ve la shell. En un panel ya muerto (remain-on-exit) tampoco corre.
copilot_quit() {
    local pane="$1" pane_pid="$2" i
    for i in 1 2 3 4 5 6; do
        tmux send-keys -t "$pane" C-c 2>/dev/null || return 0
        sleep 0.25
        agent_gone copilot "$pane_pid" && return 0
    done
}

# Relanza un panel («Recargar agente» o «Recargar terminal» del panel web): mata lo que corre en él y
# arranca la shell por defecto en el mismo directorio, que vuelve a leer .zshrc. Si el
# panel tenía un agente (Claude Code, agy o Copilot CLI), la shell nueva lo reanuda con su
# conversación (claude --resume, agy --conversation, copilot --resume/--continue, como la
# restauración de tmux-resurrect) y, al salir de él, deja otra shell limpia.
# El modo, elegido en el diálogo: «auto» o «skip» (--dangerously-skip-permissions); sin él, el
# agente arranca con su modo por defecto. «auto» es --permission-mode auto en Claude Code y
# --mode auto en agy; las opciones van delante de --resume/--conversation/-c. Copilot CLI no
# tiene modo automático: «auto» lo deja en el suyo (pide permiso) y «skip» es --yolo, además de
# COPILOT_ALLOW_ALL=true para que confíe en la carpeta sin preguntar.
cmd_reload() {
    local pane="${1:-}" mode="${2:-}" state="" name="" sid="" agent="" cmd title dir shell claude agy copilot exe resume="" line="" pane_pid
    [ -n "$pane" ] || return 0
    cmd="$(tmux display-message -p -t "$pane" '#{pane_current_command}' 2>/dev/null)" || return 0
    title="$(tmux display-message -p -t "$pane" '#{pane_title}' 2>/dev/null)"
    pane_pid="$(tmux display-message -p -t "$pane" '#{pane_pid}' 2>/dev/null)"
    pane_path "$pane"
    dir="$PANE_PATH"
    shell="$(tmux show-options -gqv default-shell 2>/dev/null)"
    [ -n "$shell" ] || shell="${SHELL:-/bin/sh}"
    claude="${TMUX_WEB_CLAUDE_CMD:-claude}"
    agy=agy
    copilot="NODE_OPTIONS=--title=copilot copilot"
    case "$mode" in
        auto) claude="$claude --permission-mode auto"; agy="agy --mode auto" ;;
        skip) claude="$claude --dangerously-skip-permissions"; agy="agy --dangerously-skip-permissions"; copilot="COPILOT_ALLOW_ALL=true $copilot --yolo" ;;
    esac
    read_state "$STATE_DIR/$pane" state name sid agent
    # La conversación de un agy o un Copilot CLI que ya salió (su marca sigue) no se reanuda.
    agent_gone "${agent:-}" "$pane_pid" && state="" sid="" agent=""

    # Desde la carpeta en que arrancó la conversación (agent_resume). Un agente sin session_id
    # guardado: la conversación más reciente de ese directorio.
    if [ -n "${sid:-}" ] && [ "${state:-}" != "ssh" ]; then
        agent="${agent:-claude}"
        exe="$claude"; [ "$agent" = agy ] && exe="$agy"; [ "$agent" = copilot ] && exe="$copilot"
        line="$(agent_resume "$agent" "$sid" "$dir" "$exe")"
    elif [ -n "$(agent_of_command "$cmd" "$title")" ]; then
        agent="$(agent_of_command "$cmd" "$title")"
        exe="$claude"; [ "$agent" = agy ] && exe="$agy"; [ "$agent" = copilot ] && exe="$copilot"
        line="$(agent_resume "$agent" - "$dir" "$exe")"
    fi
    if [ -n "$line" ]; then
        dir="${line%$'\t'*}"
        resume="${line##*$'\t'}"
    fi
    # Si Copilot es la propia orden del panel, sin una shell debajo, el panel se cerraría con él y no
    # quedaría dónde relanzarlo: mientras tanto se conserva muerto.
    if [ "${agent:-}" = copilot ]; then
        tmux set-option -p -t "$pane" remain-on-exit on 2>/dev/null
        copilot_quit "$pane" "$pane_pid"
    fi

    # El agente nuevo vuelve a escribir su estado al arrancar: Claude Code con su SessionStart, agy
    # con su status line (al reanudar no lanza SessionStart) y Copilot CLI con su título.
    forget_pane "$pane"
    tmux_arg "$dir"
    if [ -n "$resume" ]; then
        tmux respawn-pane -k -t "$pane" -c "$TMUX_ARG" "$shell" -ic "$resume; exec $(printf '%q' "$shell")"
    else
        tmux respawn-pane -k -t "$pane" -c "$TMUX_ARG"
    fi
    [ "${agent:-}" = copilot ] && tmux set-option -pu -t "$pane" remain-on-exit 2>/dev/null
    cmd_refresh "$(tmux display-message -p -t "$pane" '#{window_id}' 2>/dev/null)"
}

# ------------------------------------------------------------ cerrar con Claude abierto
# tmux no tiene un hook que pueda cancelar un cierre: los atajos que cierran paneles,
# ventanas y espacios pasan por `close`, que cierra sin más si no hay ningún Claude y,
# si lo hay, lo cuenta en un popup con el comando para reanudar cada conversación.


# ~ en vez de $HOME y el resto escapado, para pegarlo en una shell.
shell_path() {
    local p="$1"
    if [ "$p" = "$HOME" ]; then printf '~'
    elif [[ "$p" == "$HOME"/* ]]; then printf '~/%q' "${p#"$HOME"/}"
    else printf '%q' "$p"
    fi
}

# Los Claude de lo que se va a cerrar, uno por línea:
# "<pane_id>\t<estado>\t<nombre>\t<session_id>\t<agente>\t<ventana>\t<panel>".
# Un Claude sin un id de sesión guardado (o con uno que no tiene la forma de un id) va con el id "-"
# (se reanuda con --continue). La carpeta no va en la línea, que puede llevar tabuladores y
# saltos de línea: la pregunta a tmux quien la necesita (pane_path). El nombre va sin caracteres
# de control, y «?» si sin ellos queda vacío.
claude_panes() {
    local kind="$1" target="$2" pane cmd pane_pid win_idx pane_idx title state name sid agent scope=()
    case "$kind" in
        pane)    scope=(-t "$target" -f "#{==:#{pane_id},$target}") ;;
        window)  scope=(-t "$target") ;;
        session) scope=(-s -t "$target") ;;
        *)       return 0 ;;
    esac
    while IFS=$'\t' read -r pane cmd pane_pid win_idx pane_idx title; do
        state="" name="" sid="" agent=""
        read_state "$STATE_DIR/$pane" state name sid agent
        # Un agy o un Copilot CLI que ya salió (su marca sigue) no cuenta como abierto.
        agent_gone "${agent:-}" "$pane_pid" && state="" sid="" agent=""
        if [ -n "$state" ] && [ "$state" != "ssh" ]; then
            agent="${agent:-claude}"
        elif [ -n "$(agent_of_command "$cmd" "$title")" ]; then
            state="idle" name="" sid="" agent="$(agent_of_command "$cmd" "$title")"
        else
            continue
        fi
        if [ -z "$name" ]; then pane_path "$pane"; name="$(basename "$PANE_PATH")"; fi
        name="${name//[[:cntrl:]]/}"
        # "-" por id vacío: dos tabuladores seguidos se leen como uno.
        session_id_ok "$sid" || sid="-"
        printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$pane" "$state" "${name:-?}" "$sid" "$agent" "$win_idx" "$pane_idx"
    done < <(tmux list-panes "${scope[@]}" -F '#{pane_id}	#{pane_current_command}	#{pane_pid}	#{window_index}	#{pane_index}	#{pane_title}' 2>/dev/null)
}

# Cómo reanudar la conversación de un panel, para pegarlo en una shell: resume_cmd <session_id|-> <ruta> <agente>.
resume_cmd() {
    local line
    line="$(agent_resume "$3" "$1" "$2")" || return 0
    printf 'cd %s && %s' "$(shell_path "${line%$'\t'*}")" "${line##*$'\t'}"
}

state_label() {
    case "$1" in
        question)  printf 'te está preguntando' ;;
        attention) printf 'espera tu permiso' ;;
        done)      printf 'ha terminado (sin ver)' ;;
        busy)      printf 'está trabajando' ;;
        *)         printf 'abierto' ;;
    esac
}

# Va en la misma orden de tmux que cierra algo que has cerrado tú: con ello el kit olvida el último
# guardado de tmux-resurrect si no queda ningún espacio (tmux-spaces.sh closed). No va en una orden
# aparte: quien cierra puede no llegar a darla (un close tecleado en el panel que cierra muere con él).
CLOSED_NOTICE='#{q:@twb_kit_dir}/host-kit/tmux-spaces.sh closed >/dev/null 2>&1 || true'

kill_target() {
    local cmd
    case "$1" in
        pane)    cmd=kill-pane ;;
        window)  cmd=kill-window ;;
        session) cmd=kill-session ;;
        *)       return 0 ;;
    esac
    tmux "$cmd" -t "$2" \; run-shell -b "$CLOSED_NOTICE"
}

# tmux 3.2 no pone título a un popup (-T llega en la 3.3): se le preguntan sus opciones, sin
# tener que comparar versiones.
popup_titles() { [[ "$(tmux list-commands display-popup 2>/dev/null)" == *-T* ]]; }

# Lo que se va a cerrar: el título del popup y, donde no lo hay, la pregunta. El nombre, sin
# caracteres de control, que llegarían a la terminal.
close_title() {  # tipo id
    case "$1" in
        pane)    printf 'Cerrar el panel' ;;
        window)  tmux_text window_name -t "$2"; printf 'Cerrar el agente «%s»' "${TMUX_TEXT//[[:cntrl:]]/}" ;;
        session) tmux_text session_name -t "$2"; printf 'Cerrar el espacio «%s»' "${TMUX_TEXT//[[:cntrl:]]/}" ;;
    esac
}

# Atajo de cerrar: popup si hay un Claude; si no, cierra (el espacio pregunta igualmente).
cmd_close() {
    local kind="$1" target="$2" client="${3:-}" list lines l width height cw ch title popup_title="" what
    [ -n "$target" ] || return 0
    list="$(claude_panes "$kind" "$target")"
    if [ -z "$list" ]; then
        if [ "$kind" = "session" ]; then
            what="$(tmux display-message -p -t "$target" '#S' 2>/dev/null)"
            tmux confirm-before ${client:+-t "$client"} -p "¿Cerrar el espacio ${what//#/##}? (y/n)" "kill-session -t '$target' ; run-shell -b '$CLOSED_NOTICE'"
        else
            kill_target "$kind" "$target"
        fi
        return 0
    fi

    title="$(close_title "$kind" "$target")"
    popup_titles && popup_title=" ${title//#/##} "
    # Tamaño a la medida del texto, sin pasarse del cliente.
    # ${#l} cuenta caracteres (no bytes); el margen cubre los emojis, que ocupan dos.
    lines="$(cmd_close_text "$kind" "$target" "$list")"
    width=0 height=2
    while IFS= read -r l; do
        [ "${#l}" -gt "$width" ] && width="${#l}"
        height=$((height + 1))
    done <<< "$lines"
    [ "${#title}" -gt "$width" ] && width="${#title}"
    width=$((width + 6))
    # Tecleado a mano, close puede no decir el cliente. Se pregunta por el actual antes de medir:
    # así el tamaño, el popup, la copia y el aviso son del mismo, no del primero de list-clients.
    [ -n "$client" ] || client="$(tmux display-message -p '#{client_name}' 2>/dev/null)"
    # De list-clients: tmux 3.2 no admite el nombre del cliente tras display-message -c.
    IFS=' ' read -r cw ch < <(tmux list-clients -F '#{client_name} #{client_width} #{client_height}' 2>/dev/null |
        awk -v c="$client" '$1 == c { print $2, $3; exit }')
    [ -n "${cw:-}" ] && [ "$width" -gt "$cw" ] && width="$cw"
    [ -n "${ch:-}" ] && [ "$height" -gt "$ch" ] && height="$ch"
    # El popup solo pregunta (sale con 10) y se cierra desde aquí, con él ya terminado: en tmux
    # 3.2a, cerrar un espacio desde su propio popup termina el servidor entero.
    tmux display-popup ${client:+-c "$client"} -E -w "$width" -h "$height" ${popup_title:+-T "$popup_title"} \
        "$(printf '%q close-popup %q %q' "$SELF" "$kind" "$target")"
    [ "$?" = 10 ] || return 0
    close_accepted "$kind" "$target" "$client"
}

# Aceptado el popup: copia cómo reanudar cada conversación, cierra y lo dice. Termina siempre en
# 0: run-shell enseña en el panel el estado de una orden que falla.
close_accepted() {  # tipo id cliente
    local kind="$1" target="$2" client="$3" list cmds="" n msg pane sid agent
    list="$(claude_panes "$kind" "$target")"
    if [ -n "$list" ]; then
        # Las carpetas se preguntan antes de cerrar los paneles.
        cmds="$(while IFS=$'\t' read -r pane _ _ sid agent _; do pane_path "$pane"; resume_cmd "$sid" "$PANE_PATH" "$agent"; echo; done <<< "$list")"
        cmds="${cmds%$'\n'}"
        # -w: también al portapapeles del terminal (OSC 52, set-clipboard on). Fuera del popup no
        # hay cliente actual, así que se le dice cuál.
        tmux set-buffer -w ${client:+-t "$client"} -- "$cmds" 2>/dev/null
    fi
    kill_target "$kind" "$target" 2>/dev/null
    [ -n "$list" ] || return 0
    n="$(printf '%s\n' "$cmds" | wc -l)"
    if [ "$n" -gt 1 ]; then msg="Copiados $n comandos para reanudar (prefix + ] para pegarlos)"
    else msg="Copiado: ${cmds//#/##}"
    fi
    # tmux 3.2 no admite el nombre del cliente tras -c, y el cliente pudo irse con su espacio.
    tmux display-message ${client:+-c "$client"} -d 6000 "$msg" 2>/dev/null ||
        tmux display-message -d 6000 "$msg" 2>/dev/null
    return 0
}

# Cuántos agentes de cada clase hay en la lista de claude_panes, con su nombre: «un Claude»,
# «2 Claude y un Antigravity». Los de agentes que el kit no conoce no se cuentan.
agents_count() {
    local list="$1" agent name n out="" parts=() i
    for agent in claude agy copilot; do
        n="$(printf '%s\n' "$list" | awk -F'\t' -v a="$agent" '$5 == a' | wc -l | tr -d ' ')"
        [ "$n" -gt 0 ] || continue
        case "$agent" in claude) name="Claude" ;; agy) name="Antigravity" ;; copilot) name="Copilot" ;; esac
        [ "$n" = 1 ] && n="un"
        parts+=("$n $name")
    done
    for i in "${!parts[@]}"; do
        if [ "$i" = 0 ]; then out="${parts[$i]}"
        elif [ "$i" = $((${#parts[@]} - 1)) ]; then out="$out y ${parts[$i]}"
        else out="$out, ${parts[$i]}"
        fi
    done
    printf '%s' "$out"
}

# Texto del popup (también da su tamaño).
cmd_close_text() {
    local kind="$1" target="$2" list="$3" n pane state name sid agent win_idx pane_idx multi=0
    n="$(printf '%s\n' "$list" | wc -l)"
    [ "$kind" = "window" ] && [ "$(tmux list-panes -t "$target" 2>/dev/null | wc -l)" -gt 1 ] && multi=1
    echo
    echo " Hay $(agents_count "$list") abierto$([ "$n" -gt 1 ] && printf 's'):"
    while IFS=$'\t' read -r pane state name sid agent win_idx pane_idx; do
        echo
        case "$kind" in
            session) printf '  %s %s · agente %s, panel %s · %s\n' "$(icon_for "$state")" "$name" "$win_idx" "$pane_idx" "$(state_label "$state")" ;;
            window)  printf '  %s %s%s · %s\n' "$(icon_for "$state")" "$name" "$([ "$multi" = 1 ] && printf ' · panel %s' "$pane_idx")" "$(state_label "$state")" ;;
            *)       printf '  %s %s · %s\n' "$(icon_for "$state")" "$name" "$(state_label "$state")" ;;
        esac
        if [ "$sid" != "-" ]; then printf '    sesión %s\n' "$sid"; else printf '    sin id de sesión guardado\n'; fi
        pane_path "$pane"
        printf '    %s\n' "$(resume_cmd "$sid" "$PANE_PATH" "$agent")"
    done <<< "$list"
    echo
    if [ "$n" -gt 1 ]; then echo " Al cerrar, los comandos se copian al portapapeles."; else echo " Al cerrar, el comando se copia al portapapeles."; fi
    echo
    # Sin título en el popup, la pregunta dice qué se cierra: a la vista aunque no quepa lo de arriba.
    if popup_titles; then printf ' ¿Cerrar? (y/n) '
    else printf ' ¿%s? (y/n) ' "$(close_title "$kind" "$target")"
    fi
}

# Dentro del popup: muestra el aviso y espera y/n. Solo pregunta: sale con 10 si se acepta (o si
# ya no queda ningún agente), y cierra quien lo abrió (close_accepted). Ni tmux ni bash dan un 10
# por su cuenta.
cmd_close_popup() {
    local kind="$1" target="$2" list key
    list="$(claude_panes "$kind" "$target")"
    [ -n "$list" ] || return 10
    cmd_close_text "$kind" "$target" "$list"
    IFS= read -rsn1 key || return 0
    case "$key" in y|Y|s|S) return 10 ;; esac
    return 0
}

# Los atajos que cierran un panel o una ventana a pelo (el Ctrl+W de tu ~/.tmux.conf, los
# «Kill» de los menús del clic derecho) pasan a cerrar con `close`. Los que ya confirman
# (confirm-before) y los que llevan otros argumentos se quedan como están.
cmd_wrap_kill_keys() {
    local tmp
    tmp="$(mktemp)" || return 0
    # También los que reescribió un kit anterior, que lo llamaba en ~/.scripts: pasan a este.
    { tmux list-keys -T root; tmux list-keys -T prefix; } 2>/dev/null |
        grep -E 'kill-(pane|window)|/\.scripts/tmux-window-title\.sh close ' | grep -v 'confirm-before' |
        sed -E \
            -e "s#[^\"' ]*/\.scripts/tmux-window-title\.sh close #$SELF close #g" \
            -e "s#kill-pane( -t =)?( [}]|$)#run-shell \"$SELF close pane '\#{pane_id}' '\#{client_name}'\"\\2#g" \
            -e "s#kill-window( -t =)?( [}]|$)#run-shell \"$SELF close window '\#{window_id}' '\#{client_name}'\"\\2#g" |
        grep -vE 'kill-(pane|window)' > "$tmp"
    [ -s "$tmp" ] && tmux source-file "$tmp"
    rm -f "$tmp"
}

# Los kits anteriores publicaban los datos del agente con nombres de Claude (@claude_session,
# @claude_cwd y @claude_account de cada panel; @claude_rate_limits y @claude_limits_in_status,
# globales) y llamaban claude al estado de un agente que te espera (ahora idle). Al cargar el
# kit (tmux.conf), migrate pasa cada panel y cada opción a los nombres de ahora y vuelve a
# pintar las ventanas; una segunda vez no encuentra nada que cambiar. El hub solo lee los
# nombres nuevos, y vuelve a poner él @agent_limits_in_status.
cmd_migrate() {
    local pane sid cwd account file state name agent limits
    # Con un = delante de cada dato: dos tabuladores seguidos (una opción vacía) se leerían como
    # uno. No \037: tmux 3.4 y 3.5 lo imprimen como texto. La carpeta, aparte y entera (tmux_text).
    while IFS=$'\t' read -r pane sid cwd account; do
        sid="${sid#=}" cwd="${cwd#=}" account="${account#=}"
        [ -n "$sid$cwd$account" ] || continue
        if [ -n "$cwd" ]; then tmux_text @claude_cwd -t "$pane"; cwd="$TMUX_TEXT"; fi
        if [ -n "$sid$cwd" ]; then
            [ -n "$sid" ] && tmux set-option -p -t "$pane" @agent_session "$sid" 2>/dev/null
            [ -n "$cwd" ] && tmux set-option -p -t "$pane" @agent_cwd "$cwd" 2>/dev/null
            tmux set-option -p -t "$pane" @agent claude 2>/dev/null
        fi
        [ -n "$account" ] && tmux set-option -p -t "$pane" @agent_account "$account" 2>/dev/null
        tmux set-option -p -t "$pane" -u @claude_session 2>/dev/null
        tmux set-option -p -t "$pane" -u @claude_cwd 2>/dev/null
        tmux set-option -p -t "$pane" -u @claude_account 2>/dev/null
    done < <(tmux list-panes -a -F '#{pane_id}	=#{@claude_session}	=#{?@claude_cwd,1,}	=#{@claude_account}' 2>/dev/null)
    # Los límites, cuenta a cuenta (la sexta palabra de cada entrada): mientras se actualizaba
    # el kit, la statusline nueva pudo escribir ya @agent_rate_limits con solo la suya, y las
    # demás cuentas siguen en @claude_rate_limits.
    limits="$(tmux show-options -gqv @claude_rate_limits 2>/dev/null)"
    if [ -n "$limits" ]; then
        limits="$(awk -v cur="$(tmux show-options -gqv @agent_rate_limits 2>/dev/null)" -v old="$limits" 'BEGIN {
            out = ""
            n = split(cur ";" old, e, ";")
            for (i = 1; i <= n; i++) {
                if (split(e[i], f, " ") < 6 || (f[6] in seen)) continue
                seen[f[6]] = 1
                out = out (out == "" ? "" : ";") e[i]
            }
            print out
        }')"
        [ -n "$limits" ] && tmux set-option -gq @agent_rate_limits "$limits" 2>/dev/null
        tmux set-option -gu @claude_rate_limits 2>/dev/null
    fi
    [ -n "$(tmux show-options -gqv @claude_limits_in_status 2>/dev/null)" ] && tmux set-option -gu @claude_limits_in_status 2>/dev/null
    for file in "$STATE_DIR"/%*; do
        case "${file##*/}" in *.*) continue ;; esac
        read_state "$file" state name sid agent || continue
        [ "$state" = "claude" ] && write_state "${file##*/}" idle "$name" "$sid" "${agent:-claude}"
    done
    cmd_refresh_all
}

action="${1:-refresh}"
[ $# -gt 0 ] && shift

# El JSON de los hooks de Claude llega por stdin.
PAYLOAD=""
case "$action" in
    state|start|tool|prompt|status|teammate|clear) [ -t 0 ] || PAYLOAD="$(cat)" ;;
esac

# Lo que cambia estados e iconos va de uno en uno (ver lock). Antes, la vía rápida de
# tool: si ya estaba trabajando y Claude sigue en la misma carpeta, ni candado, ni tmux, ni
# jq. La carpeta se compara con una expresión regular: si lee mal el JSON (un "cwd" anidado
# antes, un carácter escapado), la llamada solo va por la vía lenta, donde decide note_cwd.
# Un hook de subagente (agent_id) sale sin comparar: su carpeta no es la del panel. Si el
# "agent_id" estaba dentro de la entrada de una herramienta de la sesión principal, esa
# llamada no apunta un cambio de carpeta y lo apunta el hook siguiente.
[ "$action" = "tool" ] && [ "${1:-}" = "pre" ] && [ -n "${TMUX_PANE:-}" ] &&
    { refuse_direct_agent || { allow_rename; allow_agent; }; wake_teammate; }
if [ "$action" = "tool" ] && [ -n "${TMUX_PANE:-}" ] && [ -f "$STATE_DIR/$TMUX_PANE" ] &&
    [[ ! "$PAYLOAD" =~ \"tool_name\"[[:space:]]*:[[:space:]]*\"(AskUserQuestion|ExitPlanMode)\" ]]; then
    IFS=$'\t' read -r fast_state _ < "$STATE_DIR/$TMUX_PANE"
    fast_cwd="" fast_old=""
    [[ "$PAYLOAD" =~ \"cwd\"[[:space:]]*:[[:space:]]*\"([^\"]*)\" ]] && fast_cwd="${BASH_REMATCH[1]}"
    [ -f "$STATE_DIR/$TMUX_PANE.cwd" ] && IFS= read -r fast_old < "$STATE_DIR/$TMUX_PANE.cwd"
    [[ "$PAYLOAD" =~ \"agent_id\"[[:space:]]*:[[:space:]]*\"[^\"] ]] && fast_old="$fast_cwd"
    [ "${fast_state:-}" = "busy" ] && [ "$fast_cwd" = "$fast_old" ] && exit 0
fi
# Un cambio de título casi nunca es nada, y muchas shells lo cambian en cada prompt: sale sin
# candado. Sin estado, solo cuenta el de un Copilot CLI que se acaba de abrir (copilot_title); con
# estado de otro agente, ninguno. En uno de Copilot CLI, el suyo solo si el estado no tiene sesión y
# ya se sabe cuál es (copilot_session); y uno que ya no es el suyo: Copilot lo cambia al salir, un
# instante antes de terminar, así que se espera (sin candado, hasta 3 s) a que deje de correr.
if [ "$action" = title-changed ]; then
    if [ -f "$STATE_DIR/${1:-}" ]; then
        fast_agent=""
        [ -f "$STATE_DIR/${1:-}.agent" ] && IFS= read -r fast_agent < "$STATE_DIR/${1:-}.agent"
        [ "$fast_agent" = copilot ] || exit 0
        IFS=$'\t' read -r fast_cmd fast_title fast_pid < <(tmux display-message -p -t "$1" '#{pane_current_command}	#{pane_title}	#{pane_pid}' 2>/dev/null)
        if [ -n "$(agent_of_command "node" "$fast_title")" ]; then
            fast_sid=""
            read_state "$STATE_DIR/$1" _ _ fast_sid _
            [ -z "$fast_sid" ] && copilot_session "$fast_pid" >/dev/null || exit 0
        else
            for _ in 1 2 3 4 5 6; do
                agent_gone copilot "$fast_pid" && break
                sleep 0.5
            done
            agent_gone copilot "$fast_pid" || exit 0
        fi
    else
        fast_cmd="" fast_title=""
        IFS=$'\t' read -r fast_cmd fast_title < <(tmux display-message -p -t "${1:-}" '#{pane_current_command}	#{pane_title}' 2>/dev/null)
        copilot_title "$fast_cmd" "$fast_title" || exit 0
    fi
fi
case "$action" in
    refresh|refresh-all|state|start|tool|prompt|status|status-idle|agy-watch|focus|title-changed|clear|teammate|migrate) lock ;;
esac

case "$action" in
    refresh)     cmd_refresh "${1:-}" ;;
    # Los hooks de tmux que saltan al cerrar salen con 0: run-shell enseña en el panel el estado de
    # lo que falla, y la ventana o el espacio pueden irse mientras se pintan.
    refresh-all) cmd_refresh_all; exit 0 ;;
    state)       cmd_state "${1:-}" "${2:-}" ;;
    start)       cmd_start "${1:-}" ;;
    tool)        cmd_tool "${1:-}" "${2:-}" ;;
    prompt)      cmd_prompt "${1:-}" ;;
    status)      cmd_status ;;
    status-idle) cmd_status_idle ;;
    agy-watch)   cmd_agy_watch ;;
    agy-watch-loop) cmd_agy_watch_loop "${1:-}" ;;
    context)     cmd_context ;;
    focus)       cmd_focus "${1:-}"; exit 0 ;;
    title-changed) cmd_title_changed "${1:-}" ;;
    clear)       cmd_clear ;;
    teammate)    cmd_teammate "${1:-}" ;;
    rename)      cmd_rename "${1:-}" "${2:-}" ;;
    rename-typed) take_typed; cmd_rename "${1:-}" "$TYPED" ;;
    reload)      cmd_reload "${1:-}" "${2:-}" ;;
    close)       cmd_close "${1:-}" "${2:-}" "${3:-}" ;;
    close-popup) cmd_close_popup "${1:-}" "${2:-}" ;;
    wrap-kill-keys) cmd_wrap_kill_keys ;;
    migrate)     cmd_migrate ;;
    *)           echo "uso: $(basename "$0") {refresh [window-id]|refresh-all|state <estado> [nombre]|start [nombre]|tool <pre|post> [nombre]|prompt [nombre]|context|status|agy-watch|focus <pane-id>|clear|teammate <working|idle>|rename <window-id> [nombre]|rename-typed <window-id>|reload <pane-id>|close <pane|window|session> <id> [cliente]|wrap-kill-keys|migrate}" >&2; exit 2 ;;
esac
