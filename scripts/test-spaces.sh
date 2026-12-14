#!/usr/bin/env bash
# Prueba de host-kit/tmux-spaces.sh: el orden de los espacios (@space_num). Los numera en
# su orden actual y no en el de creación, para que el orden que elige el panel se quede:
# un espacio nuevo va al final, cerrar uno sube los de detrás, ir al espacio N sigue ese
# orden y tmux-resurrect los guarda en él. Ejecuta el script de verdad contra un tmux
# propio (socket y TMUX_TMPDIR de una carpeta temporal). KEEP=1 conserva la carpeta.
#
# En Linux y en macOS. Uso: scripts/test-spaces.sh

set -euo pipefail

OS="$(uname -s)"
case "$OS" in
    Linux|Darwin) ;;
    *) echo "scripts/test-spaces.sh: solo funciona en Linux y macOS, no en $OS." >&2; exit 1 ;;
esac
for tool in script tmux; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SPACES="$REPO/host-kit/tmux-spaces.sh"

# En /tmp y no en $TMPDIR: la ruta del socket de tmux tiene un límite de ~100 caracteres.
T="$(mktemp -d /tmp/twbsp.XXXXXX)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" TMUX_TMPDIR="$T/tmux" XDG_DATA_HOME="$T/data"
unset TMUX TMUX_PANE
# The default socket of the test's own TMUX_TMPDIR (where the sentinel lives): always through
# env -u TMUX -u TMUX_PANE, since a tmux with TMUX set uses that socket and ignores TMUX_TMPDIR.
tmd() { env -u TMUX -u TMUX_PANE tmux "$@"; }
SOCKET=twbsp
tm() { tmux -L "$SOCKET" -f /dev/null "$@"; }
PIDS=()
# Después del aislamiento, y solo con él: un kill-server sin él cerraría el tmux de verdad.
cleanup() {
    if [ "${TMUX_TMPDIR:-}" = "$T/tmux" ]; then
        tm kill-server 2>/dev/null || true
        tmd kill-server 2>/dev/null || true
    fi
    for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null || true; done
    pkill -P $$ -x sleep 2>/dev/null || true
    if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi
}
trap cleanup EXIT
mkdir -p "$HOME" "$TMUX_TMPDIR" "$T/resurrect"

# Un tmux en el socket por defecto (también aislado): el script no debe tocarlo.
tmd -f /dev/null new-session -d -s centinela

FAILS=0
ok() { printf '\033[32m✓\033[0m %s\n' "$1"; }
ko() { printf '\033[31m✗\033[0m %s\n' "$1"; FAILS=$((FAILS + 1)); }
expect() {  # descripción salida patrón
    if printf '%s' "$2" | grep -qE "$3"; then ok "$1"; else ko "$1 — salió: $2"; fi
}

# El script, como lo llaman los hooks del kit: dentro del tmux de la prueba.
spaces() { env TMUX="$TMUX_VALUE" "$SPACES" "$@"; }
# Los espacios como «número nombre», por número, en una línea.
listed() { tm list-sessions -F '#{@space_num} #{session_name}' | grep -v " _tw-" | sort -n | paste -sd " " -; }
# El panel (orderSpaces) numera los espacios: «num sesión num sesión …».
number() { while [ $# -gt 0 ]; do tm set-option -t "$2:" @space_num "$1"; shift 2; done; }

# Un cliente de tmux con su propio pty que se queda conectado. Uso: client <argumentos de tmux>.
client() {
    if [ "$OS" = Darwin ]; then
        sleep 3600 2>/dev/null | script -q /dev/null tmux -L "$SOCKET" -f /dev/null "$@" >/dev/null 2>&1 &
    else
        sleep 3600 2>/dev/null | script -qfc "tmux -L $SOCKET -f /dev/null $(printf '%q ' "$@")" /dev/null >/dev/null 2>&1 &
    fi
    PIDS+=("$!")
}

# ------------------------------------------------------------ escenario
for s in api web docs; do tm new-session -d -s "$s" -x 80 -y 24 -c "$HOME"; done
TMUX_VALUE="$(tm display-message -p '#{socket_path}'),$(tm display-message -p '#{pid}'),0"
# Una terminal del panel: no es un espacio.
tm new-session -d -s _tw-prueba -t api

echo "Sin orden elegido"
spaces renumber
expect "…numera por orden de creación y deja fuera las terminales del panel" "$(listed)" '^ ?1 api 2 web 3 docs$'

echo "Con el orden que elige el panel"
number 1 docs 2 api 3 web
spaces renumber
expect "…renumerar lo conserva" "$(listed)" '^ ?1 docs 2 api 3 web$'
tm new-session -d -s tests -c "$HOME"
spaces renumber
expect "…un espacio nuevo va al final" "$(listed)" '^ ?1 docs 2 api 3 web 4 tests$'
tm kill-session -t =docs
spaces renumber
expect "…cerrar uno sube los de detrás sin cambiar su orden" "$(listed)" '^ ?1 api 2 web 3 tests$'
number 1 tests 2 api 3 web
spaces renumber
expect "…un espacio movido al principio se queda ahí" "$(listed)" '^ ?1 tests 2 api 3 web$'

echo "Ir a un espacio"
client attach -t web
for _ in $(seq 50); do [ -n "$(tm list-clients -F '#{client_name}' 2>/dev/null)" ] && break; sleep 0.1; done
CLIENT="$(tm list-clients -F '#{client_name}' | head -1)"
[ -n "$CLIENT" ] || { echo "No se conectó el cliente de tmux" >&2; exit 1; }
spaces goto "$CLIENT" 1
expect "…el 1 es el primero en el orden elegido" "$(tm list-clients -F '#{session_name}')" '^tests$'
spaces next "$CLIENT"
expect "…el siguiente sigue ese orden" "$(tm list-clients -F '#{session_name}')" '^api$'
spaces prev "$CLIENT"
spaces prev "$CLIENT"
expect "…y el anterior al primero es el último" "$(tm list-clients -F '#{session_name}')" '^web$'

echo "Guardado de tmux-resurrect"
tm set-option -g @resurrect-dir "$T/resurrect"
# Como lo deja resurrect: las sesiones por nombre.
printf 'pane\tapi\t1\nwindow\tapi\t1\npane\ttests\t1\nwindow\ttests\t1\npane\tweb\t1\nwindow\tweb\t1\nstate\tapi\n' > "$T/resurrect/save.txt"
ln -s save.txt "$T/resurrect/last"
# Sale con 1 cuando ninguna ventana está fijada (su último `[ … ] &&`); resurrect no lo mira.
spaces resurrect-save || true
expect "…deja las sesiones en el orden elegido, para que se restauren así" \
    "$(grep -E '^(pane|window)' "$T/resurrect/save.txt" | cut -f2 | uniq | paste -sd ' ' -)" '^tests api web$'
expect "…sin perder ninguna línea" "$(wc -l < "$T/resurrect/save.txt" | tr -d ' ')" '^7$'

echo "Una ventana con un título generado y otra con un nombre puesto a mano, guardadas y restauradas"
tm set-option -w -t api: @name_pinned 1
tm set-option -w -t api: @name_auto 1
tm set-option -w -t web: @name_pinned 1
spaces resurrect-save || true
# El tmux nuevo de la restauración no tiene las opciones de las ventanas.
for s in api web; do tm set-option -w -t "$s:" -u @name_pinned; tm set-option -w -t "$s:" -u @name_auto; done
spaces resurrect-restore
expect "…el título generado vuelve fijado y como generado" \
    "$(tm show-options -w -t api: -qv @name_pinned)|$(tm show-options -w -t api: -qv @name_auto)" '^1[|]1$'
expect "…y el nombre puesto a mano, fijado y como tuyo" \
    "$(tm show-options -w -t web: -qv @name_pinned)|$(tm show-options -w -t web: -qv @name_auto)" '^1[|]$'

echo "El tmux del socket por defecto"
expect "…sigue con su sesión y sin número de espacio" \
    "$(tmd list-sessions -F '#{session_name}|#{@space_num}' 2>/dev/null)" '^centinela[|]$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
