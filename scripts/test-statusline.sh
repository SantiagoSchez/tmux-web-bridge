#!/usr/bin/env bash
# Prueba de host-kit/statusline.sh: los tokens de contexto que muestra la barra son los que
# la conversación usa de verdad (la suma de current_usage), no el porcentaje multiplicado
# por el tamaño de la ventana. Ejecuta el script con la entrada JSON que le pasa Claude Code
# y mira el texto de la barra sin los colores. No arranca tmux: se ejecuta fuera de él, sin
# TMUX ni TMUX_PANE, con un HOME falso y en una carpeta que no es un repositorio. KEEP=1
# conserva la carpeta.
#
# Uso: scripts/test-statusline.sh

set -euo pipefail

for tool in jq; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
KIT_SCRIPT="$REPO/host-kit/statusline.sh"

T="$(cd "$(mktemp -d /tmp/twbsl.XXXXXX)" && pwd -P)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home"
unset TMUX TMUX_PANE CLAUDE_CONFIG_DIR
# Las variables de git que apuntan a un repositorio concreto: el script mira el de su carpeta.
unset $(git rev-parse --local-env-vars 2>/dev/null) 2>/dev/null || true
cleanup() { if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi; }
trap cleanup EXIT
mkdir -p "$HOME" "$T/work"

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

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
