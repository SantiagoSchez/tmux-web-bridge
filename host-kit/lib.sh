# shellcheck shell=bash
# Lo que comparten tmux-window-title.sh y tmux-spaces.sh, que lo cargan: los ficheros de
# estado de los paneles y los agentes que el kit conoce (solo Claude Code, de momento), con
# cómo se reanuda la conversación de cada uno. No se ejecuta solo.

# read_state <fichero> <variables...>: las columnas de un fichero de estado
# ("<estado>\t<nombre>\t<session_id>\t<agente>") en las variables nombradas (_ para saltar
# una). Con IFS=$'\t', dos tabuladores seguidos (una columna vacía) se leerían como uno.
# Falla si el fichero no está.
read_state() {
    local file="$1" line=""
    shift
    [ -f "$file" ] || return 1
    IFS= read -r line < "$file" || [ -n "$line" ] || return 1
    IFS=$'\037' read -r "$@" <<< "${line//$'\t'/$'\037'}"
}

# Carpeta en la que arrancó una conversación de Claude, la única desde la que `--resume` la
# encuentra (la guarda en ~/.claude/projects/<ruta>/<id>.jsonl): si luego entró en un
# worktree, el panel está en el worktree y desde ahí no la encuentra. Reanudada desde la
# original, Claude vuelve él solo al worktree. Vacía si no se encuentra.
claude_session_dir() {
    local sid="$1" file dir=""
    for file in "${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/projects/*/"$sid".jsonl; do
        [ -f "$file" ] || continue
        dir="$(grep -m 1 '"cwd":"' "$file" | jq -r '.cwd // empty' 2>/dev/null)"
        break
    done
    [ -n "$dir" ] && [ -d "$dir" ] && printf '%s' "$dir"
    return 0
}

# agent_resume <agente> <session_id|-> <carpeta> [orden]: cómo reanudar la conversación de un
# agente, como "<carpeta>\t<orden>". La carpeta es aquella en la que arrancó la conversación,
# o la dada si no se encuentra (vacía: ninguna). Sin id ("-" o vacío), la orden reanuda la
# conversación más reciente de la carpeta. [orden] sustituye al ejecutable del agente (con
# sus opciones). Falla con un agente que el kit no conoce.
agent_resume() {
    local agent="$1" sid="$2" dir="$3" cmd="${4:-}" start=""
    case "$agent" in
        claude)
            cmd="${cmd:-claude}"
            if [ -n "$sid" ] && [ "$sid" != "-" ]; then
                start="$(claude_session_dir "$sid")"
                printf '%s\t%s --resume %s' "${start:-$dir}" "$cmd" "$sid"
            else
                printf '%s\t%s --continue' "$dir" "$cmd"
            fi ;;
        *) return 1 ;;
    esac
}

# Si el proceso de un panel (pane_current_command) es un agente, cuál: Claude Code se llama
# claude o, como lo ve tmux en algunas máquinas, por su versión (2.1.301).
agent_of_command() {
    if [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+ || "$1" == claude ]]; then printf 'claude'; fi
}
