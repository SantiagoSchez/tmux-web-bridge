#!/bin/bash
# Espacios sobre tmux: cada sesión es un espacio, numerado en el orden que elijas en el
# panel (arrastrándolos); uno nuevo va al final.
#
# Uso:
#   tmux-spaces.sh renumber                    recalcula @space_num (1..n) de cada sesión, en su orden
#   tmux-spaces.sh goto <client> <n>           va al espacio n
#   tmux-spaces.sh next|prev <client>          espacio siguiente / anterior (cíclico)
#   tmux-spaces.sh new <client> <panel|carpeta> [nombre]  crea un espacio y cambia a él, en la
#                                              carpeta dada o en la del panel %N
#   tmux-spaces.sh new-typed <client> <pane>   como new, con el nombre de @twb_text (prefix + N)
#   tmux-spaces.sh rename-typed <client> <session>  renombra el espacio a @twb_text (prefix + R);
#                                              vacío, lo deja como estaba
#   tmux-spaces.sh pending <client> <pane-id>  salta al agente más urgente (🙋 > 💬 > ✅);
#                                              repetido, recorre el resto
#   tmux-spaces.sh closed                      has cerrado algo: sin ningún espacio, olvida el
#                                              último guardado de tmux-resurrect
#   tmux-spaces.sh cheatsheet [toggle]         aplica (o alterna) la línea de atajos
#   tmux-spaces.sh resurrect-save              hook post-save de tmux-resurrect
#   tmux-spaces.sh resurrect-restore           hook post-restore de tmux-resurrect
#
# Lo invocan los atajos y hooks del tmux.conf del kit (host-kit/tmux.conf, que
# lo llama en el clon por #{@twb_kit_dir}); cheatsheet y resurrect-*, los de tu
# propio ~/.tmux.conf si usas esa barra de estado o tmux-resurrect, con la ruta
# del clon (~/tmux-web-bridge/host-kit/tmux-spaces.sh). No se enlaza fuera del
# clon: al actualizar el kit a una release, se pone al día solo. closed lo llaman quienes cierran
# a propósito (tmux-window-title.sh close y el panel web), nunca un hook.

set -u

[ -n "${TMUX:-}" ] || exit 0

# shellcheck source=host-kit/lib.sh
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"

STATE_DIR="/tmp/tmux-window-state-$(id -u)-$(printf '%s' "$TMUX" | cut -d, -f2)"
CHEATSHEET_FLAG="$HOME/.cache/tmux/cheatsheet-hidden"
# Las sesiones _tw-* son las terminales del panel web (tmux-web-bridge), agrupadas
# con un espacio real: no cuentan como espacios ni duplican sus paneles.
NOT_WEB='#{?#{m:_tw-*,#{session_name}},0,1}'

# Sesiones en su orden: "<session_id>\t<nombre>". Por @space_num, el número que les
# puso el último renumber; las que aún no tienen (recién creadas), detrás, por orden de
# creación (el id $N crece al crear). Así cada una conserva su sitio y una nueva va al final.
# El panel tiene un orden propio, con los espacios de todas las máquinas, y no toca este.
sessions_in_order() {
    tmux list-sessions -f "$NOT_WEB" -F '#{?@space_num,#{@space_num},999999}	#{session_id}	#{session_name}' 2>/dev/null |
        awk -F'\t' -v OFS='\t' '{ sub(/^\$/, "", $2); print }' |
        sort -t $'\t' -k1,1n -k2,2n | cut -f2- | sed 's/^/$/'
}

cmd_renumber() {
    local n=0 sid _name
    while IFS=$'\t' read -r sid _name; do
        n=$((n + 1))
        tmux set-option -t "$sid" @space_num "$n" 2>/dev/null
    done < <(sessions_in_order)
}

switch_to() {
    local client="$1" target="$2"
    if [ -n "$client" ]; then
        tmux switch-client -c "$client" -t "$target"
    else
        tmux switch-client -t "$target"
    fi
}

# Un mensaje en la barra del cliente $1. tmux 3.2a no admite su nombre tras -c (lo toma por el
# mensaje y no dice nada): allí sale en el cliente que tmux elija, el último que se ha usado.
tell() {
    tmux display-message -c "$1" "$2" 2>/dev/null || tmux display-message "$2"
}

cmd_goto() {
    local client="$1" n="$2" sid
    sid="$(sessions_in_order | sed -n "${n}p" | cut -f1)"
    if [ -n "$sid" ]; then
        switch_to "$client" "$sid"
    else
        tell "$client" "No existe el espacio $n"
    fi
}

cmd_step() {
    local client="$1" dir="$2" current="" ids count i idx=0 id name
    # El cliente se busca aquí: list-clients no tiene -f antes de tmux 3.4.
    while read -r id name; do
        [ "$name" != "$client" ] || current="$id"
    done < <(tmux list-clients -F '#{session_id} #{client_name}' 2>/dev/null)
    ids=()
    while IFS=$'\t' read -r sid _; do ids+=("$sid"); done < <(sessions_in_order)
    count=${#ids[@]}
    [ "$count" -gt 1 ] || return 0
    for ((i = 0; i < count; i++)); do [ "${ids[$i]}" = "$current" ] && idx=$i; done
    if [ "$dir" = "next" ]; then idx=$(( (idx + 1) % count )); else idx=$(( (idx - 1 + count) % count )); fi
    switch_to "$client" "${ids[$idx]}"
}

# El segundo argumento es un panel (los atajos del kit: el espacio arranca en su carpeta) o la
# carpeta misma (un atajo tuyo, o el de un kit anterior aún cargado).
cmd_new() {
    local client="$1" cwd="${2:-}" name="${3:-}" sid
    if [[ "$cwd" =~ ^%[0-9]+$ ]]; then
        pane_path "$cwd"
        cwd="$PANE_PATH"
    fi
    cwd="${cwd:-$HOME}"
    if [ -n "$name" ]; then
        # tmux no admite '.' ni ':' en nombres de sesión.
        name="${name//[.:]/-}"
        tmux_value "=$name"
        if tmux has-session -t "$TMUX_ARG" 2>/dev/null; then
            tell "$client" "Ya existe un espacio llamado '${name//#/##}'"
            return 0
        fi
        tmux_arg "$name"
        name="$TMUX_ARG"
        tmux_arg "$cwd"
        sid="$(tmux new-session -d -P -F '#{session_id}' -s "$name" -c "$TMUX_ARG")"
    else
        tmux_arg "$cwd"
        sid="$(tmux new-session -d -P -F '#{session_id}' -c "$TMUX_ARG")"
    fi
    [ -n "$sid" ] && switch_to "$client" "$sid"
}

# El nombre tecleado en prefix + R. Vacío, el espacio se queda como estaba.
cmd_rename() {
    local client="$1" sid="$2" name="$3" err
    [ -n "$name" ] || return 0
    tmux_arg "$name"
    # Lo que tmux no admita (el nombre de otro espacio) se dice, como al teclear la orden.
    err="$(tmux rename-session -t "$sid" -- "$TMUX_ARG" 2>&1)" ||
        tell "$client" "${err//#/##}"
}

prio_for() {
    case "$1" in
        question)  echo 3 ;;
        attention) echo 2 ;;
        done)      echo 1 ;;
        *)         echo 0 ;;
    esac
}

cmd_pending() {
    local client="$1" current="$2" pane sess num win_idx pane_idx state prio
    local list=() i count target=""

    # "<prio>\t<space>\t<ventana>\t<panel>\t<pane_id>", más urgente primero.
    while read -r pane sess num win_idx pane_idx; do
        [ -f "$STATE_DIR/$pane" ] || continue
        IFS=$'\t' read -r state _ < "$STATE_DIR/$pane"
        prio="$(prio_for "${state:-}")"
        [ "$prio" -gt 0 ] && list+=("$(printf '%s\t%s\t%s\t%s\t%s' "$prio" "${num:-99}" "$win_idx" "$pane_idx" "$pane")")
    done < <(tmux list-panes -a -f "$NOT_WEB" -F '#{pane_id} #{session_id} #{@space_num} #{window_index} #{pane_index}' 2>/dev/null)

    count=${#list[@]}
    if [ "$count" -eq 0 ]; then
        tell "$client" "No hay agentes pendientes"
        return 0
    fi

    local sorted=()
    while IFS= read -r line; do sorted+=("${line##*$'\t'}"); done < <(printf '%s\n' "${list[@]}" | sort -t $'\t' -k1,1nr -k2,2n -k3,3n -k4,4n)

    # Si ya estás en uno de la lista, el siguiente; si no, el más urgente.
    target="${sorted[0]}"
    for ((i = 0; i < count; i++)); do
        if [ "${sorted[$i]}" = "$current" ]; then target="${sorted[$(( (i + 1) % count ))]}"; break; fi
    done

    switch_to "$client" "$target"
    tmux select-window -t "$target" \; select-pane -t "$target"
}

# Línea de atajos: 4 líneas de barra si está visible, 3 si está oculta (la raya
# separadora sube a la línea 3).
# El estado se guarda en un fichero para sobrevivir a reinicios de tmux.
cmd_cheatsheet() {
    if [ "${1:-}" = "toggle" ]; then
        mkdir -p "$(dirname "$CHEATSHEET_FLAG")"
        if [ -f "$CHEATSHEET_FLAG" ]; then rm -f "$CHEATSHEET_FLAG"; else : > "$CHEATSHEET_FLAG"; fi
    fi
    if [ -f "$CHEATSHEET_FLAG" ]; then
        tmux set-option -g @cheatsheet_hidden 1 \; set-option -g status 3
    else
        tmux set-option -g @cheatsheet_hidden 0 \; set-option -g status 4
    fi
}

resurrect_dir() {
    local dir
    dir="$(tmux show-option -gqv @resurrect-dir)"
    if [ -n "$dir" ]; then
        # Lo mismo que expande tmux-resurrect.
        dir="${dir/#\~/$HOME}"
        dir="${dir//\$HOME/$HOME}"
        dir="${dir//\$HOSTNAME/$(hostname)}"
    elif [ -d "$HOME/.tmux/resurrect" ]; then
        dir="$HOME/.tmux/resurrect"
    else
        dir="${XDG_DATA_HOME:-$HOME/.local/share}/tmux/resurrect"
    fi
    printf '%s' "$dir"
}

# Has cerrado un espacio, una ventana o un panel: lo avisa quien lo cierra, en la misma orden de
# tmux. Sin ningún espacio y con tmux-continuum restaurando al arrancar, se quita «last», el
# enlace de tmux-resurrect a su último guardado, para que lo cerrado no vuelva al reiniciar. Los
# ficheros guardados se quedan (ln -sfn <fichero> last lo deshace). No lo llama el hook
# session-closed: los shells que mueren en un apagado lo disparan igual que un cierre tuyo. Una
# consulta que falle no cambia nada.
cmd_closed() {
    local spaces dir
    spaces="$(tmux list-sessions -f "$NOT_WEB" -F '#{session_id}' 2>/dev/null)" || return 0
    [ -z "$spaces" ] || return 0
    [ "$(tmux show-options -gqv @continuum-restore 2>/dev/null)" = on ] || return 0
    dir="$(resurrect_dir)"
    [ ! -L "$dir/last" ] || rm -f "$dir/last"
}

# Tras guardar: 1) reordena el fichero de resurrect para que los espacios se
# restauren en su orden (resurrect crea las sesiones en el orden del fichero);
# 2) guarda la conversación y el agente de cada panel y los nombres de ventana fijados.
cmd_resurrect_save() {
    local dir last file order tmp pane pane_pid state sid agent sess win_idx pane_idx pinned
    dir="$(resurrect_dir)"
    last="$dir/last"
    [ -e "$last" ] || return 0
    file="$(readlink -f "$last")"

    # Solo se sustituye el guardado si el reordenado conserva todas las líneas.
    order="$(mktemp)"; tmp="$(mktemp)"
    sessions_in_order | awk -F'\t' '{print $2 "\t" NR}' > "$order"
    if awk -F'\t' '
        NR == FNR { pos[$1] = $2; next }
        { key = ($1 == "pane" || $1 == "window") && ($2 in pos) ? pos[$2] : 0; printf "%d\t%d\t%s\n", key, FNR, $0 }
    ' "$order" "$file" | sort -t $'\t' -k1,1n -k2,2n | cut -f3- > "$tmp" \
        && [ -s "$tmp" ] && [ "$(wc -l < "$tmp")" -eq "$(wc -l < "$file")" ]; then
        cat "$tmp" > "$file"
    fi
    rm -f "$order" "$tmp"

    # Los paneles de cada agente, en <agente>-panes.tsv ("<sesión>\t<ventana>\t<panel>\t<session_id>"):
    # el agente va en el nombre y no en una quinta columna, que un kit anterior, al que se puede
    # volver, leería como parte del session_id. Los de Claude Code, en claude-panes.tsv, como antes.
    rm -f "$dir"/*-panes.tsv
    while read -r pane pane_pid sess win_idx pane_idx; do
        state="" sid="" agent=""
        read_state "$STATE_DIR/$pane" state _ sid agent || continue
        # Un agy o un Copilot CLI que ya salió (su marca sigue) no se guarda para reanudarlo.
        agent_gone "${agent:-}" "$pane_pid" && continue
        [ -n "${sid:-}" ] && [ "${state:-}" != "ssh" ] &&
            printf '%s\t%s\t%s\t%s\n' "$sess" "$win_idx" "$pane_idx" "$sid" >> "$dir/${agent:-claude}-panes.tsv"
    done < <(tmux list-panes -a -f "$NOT_WEB" -F '#{pane_id} #{pane_pid} #{session_name} #{window_index} #{pane_index}' 2>/dev/null)

    # Las ventanas con nombre fijado y, en la tercera columna, si es un título que el kit le pidió
    # a Claude (@name_auto): tras restaurar sigue siendo generado, no un nombre puesto a mano.
    : > "$dir/pinned-windows.tsv"
    while IFS=$'\t' read -r sess win_idx pinned auto; do
        [ "$pinned" = "1" ] && printf '%s\t%s\t%s\n' "$sess" "$win_idx" "${auto:-}" >> "$dir/pinned-windows.tsv"
    done < <(tmux list-windows -a -f "$NOT_WEB" -F '#{session_name}	#{window_index}	#{@name_pinned}	#{@name_auto}' 2>/dev/null)
}

# Tras restaurar: relanza cada agente con su conversación, desde la carpeta en que arrancó
# si se encuentra (agent_resume), y vuelve a fijar nombres. El fichero de un agente que el kit
# no conoce se salta.
cmd_resurrect_restore() {
    local dir file agent sess win_idx pane_idx sid target cmd line start
    dir="$(resurrect_dir)"

    for file in "$dir"/*-panes.tsv; do
        [ -f "$file" ] || continue
        agent="${file##*/}" && agent="${agent%-panes.tsv}"
        while IFS=$'\t' read -r sess win_idx pane_idx sid; do
            target="=$sess:$win_idx.$pane_idx"
            cmd="$(tmux display-message -p -t "$target" '#{pane_current_command}' 2>/dev/null)" || continue
            case "$cmd" in
                zsh|bash|sh|-zsh|-bash)
                    line="$(agent_resume "$agent" "$sid" "")" || continue
                    start="${line%$'\t'*}"
                    tmux send-keys -t "$target" "${start:+cd $(printf '%q' "$start") && }${line##*$'\t'}" Enter ;;
            esac
        done < "$file"
    done

    if [ -f "$dir/pinned-windows.tsv" ]; then
        while IFS=$'\t' read -r sess win_idx auto; do
            tmux set-option -w -t "=$sess:$win_idx" @name_pinned 1 2>/dev/null
            [ "${auto:-}" = "1" ] && tmux set-option -w -t "=$sess:$win_idx" @name_auto 1 2>/dev/null
            tmux set-window-option -t "=$sess:$win_idx" automatic-rename off 2>/dev/null
        done < "$dir/pinned-windows.tsv"
    fi

    cmd_renumber
}

action="${1:-}"
[ $# -gt 0 ] && shift

case "$action" in
    renumber)          cmd_renumber ;;
    goto)              cmd_goto "${1:-}" "${2:-1}" ;;
    next|prev)         cmd_step "${1:-}" "$action" ;;
    new)               cmd_new "${1:-}" "${2:-}" "${3:-}" ;;
    new-typed)         take_typed; cmd_new "${1:-}" "${2:-}" "$TYPED" ;;
    rename-typed)      take_typed; cmd_rename "${1:-}" "${2:-}" "$TYPED" ;;
    pending)           cmd_pending "${1:-}" "${2:-}" ;;
    closed)            cmd_closed ;;
    cheatsheet)        cmd_cheatsheet "${1:-}" ;;
    resurrect-save)    cmd_resurrect_save ;;
    resurrect-restore) cmd_resurrect_restore ;;
    *) echo "uso: $(basename "$0") {renumber|goto <client> <n>|next|prev <client>|new <client> <panel|carpeta> [nombre]|new-typed <client> <pane>|rename-typed <client> <session>|pending <client> <pane-id>|closed|cheatsheet [toggle]|resurrect-save|resurrect-restore}" >&2; exit 2 ;;
esac
