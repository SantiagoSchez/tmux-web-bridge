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
for tool in script tmux jq; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SPACES="$REPO/host-kit/tmux-spaces.sh"

# En /tmp y no en $TMPDIR: la ruta del socket de tmux tiene un límite de ~100 caracteres.
T="$(mktemp -d /tmp/twbsp.XXXXXX)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" TMUX_TMPDIR="$T/tmux" XDG_DATA_HOME="$T/data"
unset TMUX TMUX_PANE CLAUDE_CONFIG_DIR XDG_CONFIG_HOME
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
    rm -rf /tmp/tmux-window-state-"$(id -u)"-"${SERVER_PID:-none}"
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
SERVER_PID="$(tm display-message -p '#{pid}')"
TMUX_VALUE="$(tm display-message -p '#{socket_path}'),$SERVER_PID,0"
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

# Los agentes de los paneles: resurrect-save guarda la conversación de cada panel en el fichero
# de su agente (<agente>-panes.tsv, el de Claude Code claude-panes.tsv, con las cuatro columnas
# de un kit anterior, que lo lee igual si se vuelve a él); resurrect-restore los reanuda.
echo "Un panel con la conversación s1 de Claude, guardado"
STATE_DIR="/tmp/tmux-window-state-$(id -u)-$SERVER_PID"
mkdir -p "$STATE_DIR"
api_pane="$(tm display-message -p -t api: '#{pane_id}')"
printf 'idle\tapi\ts1\n' > "$STATE_DIR/$api_pane"
printf 'claude\n' > "$STATE_DIR/$api_pane.agent"
spaces resurrect-save || true
expect "…en el fichero de su agente, con las columnas de antes" "$(tr '\t' '|' < "$T/resurrect/claude-panes.tsv")" '^api[|]0[|]0[|]s1$'

echo "Restaurados dos paneles de Claude y el fichero de un agente que el kit no conoce"
for s in api web; do tm respawn-pane -k -t "$s:" /bin/sh; done
printf 'api\t0\t0\ts1\nweb\t0\t0\ts2\n' > "$T/resurrect/claude-panes.tsv"
printf 'web\t0\t0\ts3\n' > "$T/resurrect/otro-panes.tsv"
spaces resurrect-restore
# La orden que se tecleó en el panel: la línea entera desde claude, sin los espacios del final.
typed() {
    for _ in $(seq 30); do tm capture-pane -p -t "$1:" | grep -q 'claude --' && break; sleep 0.1; done
    tm capture-pane -p -t "$1:" | grep -m 1 'claude --' | sed -e 's/^.*\(claude --\)/\1/' -e 's/[[:space:]]*$//'
}
expect "…cada uno se reanuda con claude --resume" "$(typed api)|$(typed web)" '^claude --resume s1[|]claude --resume s2$'
expect "…y el agente desconocido no teclea nada" "$(tm capture-pane -p -t web: | grep -c 's3')" '^0$'

# agy corriendo en un panel: un enlace a sleep llamado agy. El kit solo cree el estado de un agy
# si el árbol de procesos del panel lo tiene (agy no avisa al salir).
mkdir -p "$T/fake"
ln -sf "$(command -v sleep)" "$T/fake/agy"
run_agy() {  # sesión
    tm respawn-pane -k -t "$1:" "$T/fake/agy 600"
    for _ in $(seq 50); do [ "$(tm display-message -p -t "$1:" '#{pane_current_command}')" = agy ] && break; sleep 0.1; done
}

echo "Un panel con la conversación c1 de agy y otro con la s1 de Claude, guardados"
web_pane="$(tm display-message -p -t web: '#{pane_id}')"
run_agy web
printf 'idle\tweb\tc1\n' > "$STATE_DIR/$web_pane"
printf 'agy\n' > "$STATE_DIR/$web_pane.agent"
spaces resurrect-save || true
expect "…cada uno en el fichero de su agente" \
    "$(tr '\t' '|' < "$T/resurrect/claude-panes.tsv")|$(tr '\t' '|' < "$T/resurrect/agy-panes.tsv")" '^api[|]0[|]0[|]s1[|]web[|]0[|]0[|]c1$'

echo "Restaurados un panel de agy y otro de Claude"
for s in api web; do tm respawn-pane -k -t "$s:" /bin/sh; done
spaces resurrect-restore
typed_agy() {
    for _ in $(seq 30); do tm capture-pane -p -t "$1:" | grep -q 'agy -' && break; sleep 0.1; done
    tm capture-pane -p -t "$1:" | grep -m 1 'agy -' | sed -e 's/^.*\(agy -\)/\1/' -e 's/[[:space:]]*$//'
}
expect "…el de agy se reanuda con agy --conversation" "$(typed_agy web)" '^agy --conversation c1$'
expect "…y el de Claude, con claude --resume" "$(typed api)" '^claude --resume s1$'

echo "agy salió de su panel y el kit aún no limpió su estado"
tm respawn-pane -k -t web: /bin/sh
for _ in $(seq 50); do [ "$(tm display-message -p -t web: '#{pane_current_command}')" != agy ] && break; sleep 0.1; done
expect "…su estado sigue en el fichero" "$(cut -f1 "$STATE_DIR/$web_pane")" '^idle$'
spaces resurrect-save || true
expect "…el guardado no deja ninguna línea de agy" "$(ls "$T/resurrect" | grep -c '^agy-panes.tsv$' || true)" '^0$'
expect "…y conserva la de Claude" "$(tr '\t' '|' < "$T/resurrect/claude-panes.tsv")" '^api[|]0[|]0[|]s1$'

# Carpetas y nombres raros: se usan enteros y como texto, y nada de ellos se ejecuta. Las
# órdenes de estos nombres dejan un fichero «marca» si llegan a correr (cd; lo deja en $HOME).
ODD="$(mkdir -p "$T/odd" && cd "$T/odd" && pwd -P)"
HOME_REAL="$(cd "$HOME" && pwd -P)"
same() {  # descripción salida esperada
    if [ "$2" = "$3" ]; then ok "$1"; else ko "$1 — salió: $(printf '%q' "$2")"; fi
}
marks() { find "$T" -name marca | wc -l | tr -d ' '; }
wait_until() {  # hasta 8 s a que la orden $@ salga con 0
    for _ in $(seq 80); do "$@" && return 0; sleep 0.1; done
    return 1
}
# Con -u: sin él, un cliente sin locale UTF-8 recibe _ en vez de los tabuladores.
dir_of() { tm -u display-message -p -t "$1" '#{pane_current_path}'; }
in_dir() { [ "$(dir_of "$1")" = "$2" ]; }

# Un claude que dice su carpeta y sus argumentos, delante en el PATH de la shell del panel.
mkdir -p "$T/rec"
printf '#!/bin/sh\nprintf "%%s %%s" "$PWD" "$*" > %q\n' "$T/restored.log" > "$T/rec/claude"
chmod +x "$T/rec/claude"
restore() {  # id de la conversación guardada del panel web
    find "$T" -name marca -delete
    : > "$T/restored.log"
    tm respawn-pane -k -t web: -c "$HOME" "env PATH=$T/rec:\$PATH bash --norc --noprofile"
    rm -f "$T/resurrect"/*-panes.tsv
    printf 'web\t0\t0\t%s\n' "$1" > "$T/resurrect/claude-panes.tsv"
    spaces resurrect-restore
    wait_until test -s "$T/restored.log" || true
    sleep 0.3
}

echo "Restaurar una conversación con un id que no tiene la forma de un id"
restore 'abc;cd;touch marca'
same "…se reanuda como sin id" "$(cat "$T/restored.log")" "$HOME_REAL --continue"
same "…sin ejecutar nada" "$(marks)" 0

echo "Restaurar una conversación arrancada en una carpeta con un tabulador y un salto de línea"
dir="$ODD/a"$'\t'"touch marca;"$'\n'"b"
mkdir -p "$dir" "$HOME/.claude/projects/p"
jq -nc --arg cwd "$dir" '{cwd: $cwd}' > "$HOME/.claude/projects/p/s4.jsonl"
restore s4
same "…la orden tecleada entra en la carpeta entera" "$(cat "$T/restored.log")" "$dir --resume s4"
same "…sin ejecutar nada de su nombre" "$(marks)" 0

# Espacio nuevo: el primer argumento es un panel (los atajos del kit) o una carpeta (un tmux.conf
# tuyo, o el de un kit anterior aún cargado).
current() { tm list-clients -f "#{==:#{client_name},$CLIENT}" -F '#{session_id}'; }
new_space() {  # argumentos de «new» tras el cliente; deja en NEW_DIR y NEW_NAME el espacio nuevo
    local before
    find "$T" -name marca -delete
    switch_back
    before="$(current)"
    (cd "$T" && spaces new "$CLIENT" "$@") >/dev/null 2>&1 || true
    sleep 0.5
    NEW_DIR="" NEW_NAME=""
    [ "$(current)" != "$before" ] || return 0
    NEW_DIR="$(dir_of "$(current):")"
    NEW_NAME="$(tm display-message -p -t "$(current):" '#{session_name}')"
}
switch_back() { tm switch-client -c "$CLIENT" -t "=web"; }

dir="$ODD/x#(cd; touch marca)y"
mkdir -p "$dir"
tm new-window -d -t web: -n raro -c "$HOME"
tm respawn-pane -k -t web:raro /bin/sh -c 'cd "$1" && exec /bin/sh' sh "$dir/."
wait_until in_dir web:raro "$dir" || true
raro="$(tm display-message -p -t web:raro '#{pane_id}')"

echo "Un espacio nuevo desde un panel (su id)"
new_space "$raro"
same "…arranca en la carpeta del panel" "$NEW_DIR" "$dir"
same "…sin ejecutar nada de su nombre" "$(marks)" 0

echo "Un espacio nuevo de un atajo propio, que pasa la carpeta"
new_space "$dir"
same "…arranca en ella" "$NEW_DIR" "$dir"
same "…sin ejecutar nada de su nombre" "$(marks)" 0

echo "Un espacio nuevo en una carpeta acabada en ;"
mkdir -p "$ODD/semi;"
new_space "$ODD/semi;"
same "…arranca en ella" "$NEW_DIR" "$ODD/semi;"

echo "Un espacio nuevo desde un panel que ya no está"
new_space %999
same "…arranca en \$HOME" "$NEW_DIR" "$HOME_REAL"

echo "Un espacio nuevo con un nombre con formato de tmux"
new_space "$HOME" 'tema #{pane_id} #[x];'
same "…se llama así" "$NEW_NAME" 'tema #{pane_id} #[x];'
switch_back
count="$(tm list-sessions | wc -l)"
out="$(spaces new "$CLIENT" "$HOME" 'tema #{pane_id} #[x];' 2>&1; echo "salida $?")"
same "…y pedir otro igual no crea nada ni falla" "$out|$(tm list-sessions | wc -l)|$(current)" \
    "salida 0|$count|$(tm display-message -p -t web: '#{session_id}')"

echo "Un espacio «done;» cuando ya hay uno «done»"
new_space "$HOME" done
new_space "$HOME" 'done;'
same "…se crea con su nombre" "$NEW_NAME" 'done;'

# Los atajos del kit, pulsados de verdad: un tmux nuevo que carga host-kit/tmux.conf y un
# cliente al que se le teclea por un fifo.
echo "Los atajos de host-kit/tmux.conf para un espacio nuevo"
tm kill-server
rm -rf "$STATE_DIR"
SOCKET=twbspk
tm new-session -d -s base -x 80 -y 24 -c "$HOME"
SERVER_PID="$(tm display-message -p '#{pid}')"
STATE_DIR="/tmp/tmux-window-state-$(id -u)-$SERVER_PID"
tm set-option -g default-shell /bin/sh
tm source-file "$REPO/host-kit/tmux.conf"
kit_loaded() { [ -n "$(tm show-options -gqv @twb_kit_dir)" ]; }
wait_until kit_loaded || true
mkfifo "$T/keys"
exec 3<>"$T/keys"
# Desde $T: lo que una orden colada escribiera en la carpeta del cliente queda dentro.
if [ "$OS" = Darwin ]; then
    (cd "$T" && exec script -q /dev/null tmux -L "$SOCKET" -f /dev/null attach -t base) <&3 >/dev/null 2>&1 &
else
    (cd "$T" && exec script -qfc "tmux -L $SOCKET -f /dev/null attach -t base" /dev/null) <&3 >/dev/null 2>&1 &
fi
PIDS+=("$!")
attached() { [ -n "$(tm list-clients -F '#{client_name}' 2>/dev/null)" ]; }
wait_until attached || { echo "No se conectó el cliente de tmux" >&2; exit 1; }
CLIENT="$(tm list-clients -F '#{client_name}' | head -1)"
left_base() { [ "$(tm display-message -p -t "$(current):" '#{session_name}')" != base ]; }
press() {  # carpeta del panel activo, teclas…: deja en NEW_DIR y NEW_NAME el espacio nuevo
    local dir="$1" keys
    shift
    find "$T" -name marca -delete
    mkdir -p "$dir"
    tm switch-client -c "$CLIENT" -t =base
    tm respawn-pane -k -t base: /bin/sh -c 'cd "$1" && exec /bin/sh' sh "$dir/."
    wait_until in_dir base: "$dir" || true
    for keys in "$@"; do printf '%b' "$keys" >&3; sleep 0.3; done
    wait_until left_base || true
    sleep 0.5
    NEW_DIR="" NEW_NAME=""
    left_base || return 0
    local new
    new="$(current)"
    NEW_DIR="$(dir_of "$new:")"
    NEW_NAME="$(tm display-message -p -t "$new:" '#{session_name}')"
    # Antes de cerrarlo: tmux desconecta al cliente del espacio que se destruye.
    tm switch-client -c "$CLIENT" -t =base
    tm kill-session -t "$new"
}
for dir in "$ODD/it's; cd; touch marca; '" "$ODD/x#(cd; touch marca)y"; do
    echo "Con el panel activo en «${dir##*/}»"
    press "$dir" '\033[5;30010~'
    same "…Ctrl+Shift+N abre el espacio en esa carpeta" "$NEW_DIR" "$dir"
    same "…sin ejecutar nada de su nombre" "$(marks)" 0
    press "$dir" '\002N' 'tienda\r'
    same "…prefix + N con un nombre, también" "$NEW_NAME|$NEW_DIR" "tienda|$dir"
    same "…sin ejecutar nada de su nombre" "$(marks)" 0
    press "$dir" '\002N' '\r'
    same "…y prefix + N sin nombre" "$NEW_DIR" "$dir"
    same "…sin ejecutar nada de su nombre" "$(marks)" 0
done

echo "Un nombre y una carpeta acabados en ; con los atajos"
press "$ODD/semi;" '\002N' 'done;\r'
same "…prefix + N abre «done;» en la carpeta «semi;»" "$NEW_NAME|$NEW_DIR" "done;|$ODD/semi;"
tm new-session -d -s otro -c "$HOME"
tm switch-client -c "$CLIENT" -t =otro
for keys in '\002R' '\025done;\r'; do printf '%b' "$keys" >&3; sleep 0.3; done
sleep 0.5
same "…y prefix + R renombra el espacio a «done;»" "$(tm display-message -p -t "$(current):" '#{session_name}')" 'done;'

echo "El tmux del socket por defecto"
expect "…sigue con su sesión y sin número de espacio" \
    "$(tmd list-sessions -F '#{session_name}|#{@space_num}' 2>/dev/null)" '^centinela[|]$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
