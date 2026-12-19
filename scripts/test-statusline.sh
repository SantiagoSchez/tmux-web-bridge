#!/usr/bin/env bash
# Prueba de host-kit/statusline.sh: los tokens de contexto que muestra la barra son los que
# la conversación usa de verdad (la suma de current_usage), no el porcentaje multiplicado
# por el tamaño de la ventana. Ejecuta el script con la entrada JSON que le pasa Claude Code
# y mira el texto de la barra sin los colores. Se ejecuta fuera de tmux, sin TMUX ni
# TMUX_PANE, con un HOME falso y en una carpeta que no es un repositorio; para las opciones
# que publica en tmux (los límites de la cuenta), dentro de un tmux propio (socket y
# TMUX_TMPDIR de la carpeta temporal). KEEP=1 conserva la carpeta.
#
# Uso: scripts/test-statusline.sh

set -euo pipefail

for tool in jq tmux; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
KIT_SCRIPT="$REPO/host-kit/statusline.sh"

# En /tmp y no en $TMPDIR: la ruta del socket de tmux tiene un límite de ~100 caracteres.
T="$(cd "$(mktemp -d /tmp/twbsl.XXXXXX)" && pwd -P)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" TMUX_TMPDIR="$T/tmux"
unset TMUX TMUX_PANE CLAUDE_CONFIG_DIR
SOCKET=twbsl
tm() { tmux -L "$SOCKET" -f /dev/null "$@"; }
# Las variables de git que apuntan a un repositorio concreto: el script mira el de su carpeta.
unset $(git rev-parse --local-env-vars 2>/dev/null) 2>/dev/null || true
# Después del aislamiento, y solo con él: un kill-server sin él cerraría el tmux de verdad.
cleanup() {
    [ "${TMUX_TMPDIR:-}" = "$T/tmux" ] && { tm kill-server 2>/dev/null || true; }
    if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi
}
trap cleanup EXIT
mkdir -p "$HOME" "$T/work" "$TMUX_TMPDIR"

FAILS=0
expect() {
    local what=$1 got=$2 pattern=$3
    if printf '%s' "$got" | grep -Eq -- "$pattern"; then
        echo "  ok   $what"
    else
        echo "  MAL  $what"
        echo "       esperaba /$pattern/, salió: $got"
        FAILS=$((FAILS + 1))
    fi
}

# La salida del script sin los códigos de color, en una sola línea.
statusline() {
    printf '%s' "$1" | "$KIT_SCRIPT" 2>/dev/null | sed $'s/\033\\[[0-9;]*m//g' | tr '\n' ' '
}

echo "Una conversación con una ventana de 1M tokens y la autocompactación antes"
OUT="$(statusline "$(jq -n --arg dir "$T/work" '{
    model: { display_name: "Opus" },
    workspace: { current_dir: $dir },
    context_window: {
        used_percentage: 24,
        context_window_size: 1000000,
        current_usage: { input_tokens: 2000, cache_creation_input_tokens: 4000, cache_read_input_tokens: 90000 }
    }
}')")"
expect "…muestra el porcentaje y los tokens que suma current_usage" "$OUT" '24% \(96k\)'

echo "Una conversación sin current_usage (aún no ha respondido)"
OUT="$(statusline "$(jq -n --arg dir "$T/work" '{ workspace: { current_dir: $dir } }')")"
expect "…muestra cero tokens" "$OUT" '0% \(0k\)'

# Dentro de tmux: los límites de la cuenta en @agent_rate_limits (global, una entrada por
# cuenta), la cuenta en @agent_account del panel, y fuera de la barra si la de tmux ya los
# muestra (@agent_limits_in_status=1, que pone el hub).
tm new-session -d -s main -x 120 -y 24 -c "$T/work"
PANE="$(tm display-message -p -t main: '#{pane_id}')"
TMUX_VALUE="$(tm display-message -p '#{socket_path}'),$(tm display-message -p '#{pid}'),0"
printf '{"oauthAccount":{"emailAddress":"s1@example.com"}}' > "$HOME/.claude.json"
LIMITS="$(jq -n --arg dir "$T/work" '{
    workspace: { current_dir: $dir },
    rate_limits: { five_hour: { used_percentage: 40, resets_at: 2000000000 }, seven_day: { used_percentage: 20, resets_at: 2000500000 } }
}')"
in_tmux() { printf '%s' "$1" | env TMUX="$TMUX_VALUE" TMUX_PANE="$PANE" "$KIT_SCRIPT" 2>/dev/null | sed $'s/\033\\[[0-9;]*m//g' | tr '\n' ' '; }

echo "Una conversación con los límites de la cuenta, dentro de tmux"
OUT="$(in_tmux "$LIMITS")"
expect "…publica los límites en @agent_rate_limits" "$(tm show-options -gqv @agent_rate_limits)" '^40 2000000000 20 2000500000 [0-9]+ s1@example\.com$'
expect "…y la cuenta del panel en @agent_account" "$(tm show-options -p -t "$PANE" -qv @agent_account)" '^s1@example\.com$'
expect "…y los muestra en la barra" "$OUT" '5h'

echo "La barra de tmux ya muestra los límites (@agent_limits_in_status 1)"
tm set-option -g @agent_limits_in_status 1
OUT="$(in_tmux "$LIMITS")"
expect "…la del agente los deja fuera" "$(printf '%s' "$OUT" | grep -c '5h' || true)" '^0$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
