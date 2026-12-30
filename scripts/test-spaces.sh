#!/usr/bin/env bash
# Prueba de host-kit/tmux-spaces.sh: el orden de los espacios (@space_num). Los numera en
# su orden actual y no en el de creación, para que el orden que elige el panel se quede:
# un espacio nuevo va al final, cerrar uno sube los de detrás, ir al espacio N sigue ese
# orden y tmux-resurrect los guarda en él. Y de host-kit/tmux.conf: el servidor sigue sin
# espacios y default-terminal nunca queda vacío. Y del último guardado de tmux-resurrect: lo
# olvida lo que cierras tú (closed, desde el kit) y no lo que se cierra solo. Ejecuta el script de
# verdad contra un tmux propio (socket y TMUX_TMPDIR de una carpeta temporal). KEEP=1 conserva la
# carpeta.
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
KIT_PIDS=()  # los de otros servidores de la prueba que cargan el kit
# Después del aislamiento, y solo con él: un kill-server sin él cerraría el tmux de verdad.
cleanup() {
    if [ "${TMUX_TMPDIR:-}" = "$T/tmux" ]; then
        tm kill-server 2>/dev/null || true
        for s in twbspe twbspt twbspc twbspn twbspx twbspv; do tmux -L "$s" -f /dev/null kill-server 2>/dev/null || true; done
        tmd kill-server 2>/dev/null || true
    fi
    # Con +: el Bash 3.2 de macOS da por sin definir un array vacío.
    for pid in ${PIDS[@]+"${PIDS[@]}"}; do kill "$pid" 2>/dev/null || true; done
    pkill -P $$ -x sleep 2>/dev/null || true
    # Los hooks del kit que sigan en marcha acaban solos, pero uno que espera el candado de una
    # carpeta de estado ya borrada no acabaría nunca.
    for _ in $(seq 50); do pgrep -f "$REPO/host-kit/tmux-(window-title|spaces)\.sh" >/dev/null || break; sleep 0.2; done
    for pid in "${SERVER_PID:-none}" ${KIT_PIDS[@]+"${KIT_PIDS[@]}"}; do rm -rf /tmp/tmux-window-state-"$(id -u)"-"$pid"; done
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
# tmux 3.4 imprime «\$» por un «$» seguido de letra, _ o {: lo que la prueba lee de él, sin esa \.
# Ninguna carpeta ni nombre de la prueba lleva un «\$».
TMUX_34=""
case "$(tmux -V)" in 'tmux 3.4'*) TMUX_34=1 ;; esac
printed() {  # formato y destino: lo que tmux tiene, en PRINTED (entero, con sus saltos de línea)
    local d='$'
    PRINTED="$(tm -u display-message -p -t "$2" "$1"; printf x)"
    PRINTED="${PRINTED%x}"; PRINTED="${PRINTED%$'\n'}"
    [ -z "$TMUX_34" ] || PRINTED="${PRINTED//\\$d/$d}"
}
# Los espacios como «número nombre», por número, en una línea.
listed() { tm list-sessions -F '#{@space_num} #{session_name}' | grep -v " _tw-" | sort -n | paste -sd " " -; }
# Numera los espacios a mano: «num sesión num sesión …».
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
spaces goto "$CLIENT" 2
spaces next "$CLIENT"
expect "…desde uno de en medio, el siguiente es el de detrás" "$(tm list-clients -F '#{session_name}')" '^web$'
spaces goto "$CLIENT" 2
spaces prev "$CLIENT"
expect "…y el anterior, el de delante" "$(tm list-clients -F '#{session_name}')" '^tests$'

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

# agy corriendo en un panel: una copia de bash llamada agy. El kit solo cree el estado de un agy
# si el árbol de procesos del panel lo tiene (agy no avisa al salir). Una copia y no un enlace, y
# de un bash instalado aparte: como en test-window-title.sh.
mkdir -p "$T/fake"
cp "$(command -v bash)" "$T/fake/agy"
"$T/fake/agy" -c : || {
    echo "Una copia de $(command -v bash) no arranca: pon delante en el PATH un bash instalado aparte, como el de Homebrew." >&2
    exit 1
}
run_agy() {  # sesión
    tm respawn-pane -k -t "$1:" "$T/fake/agy -c 'read -r -t 600 _; :'"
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
# Con -u (printed): sin él, un cliente sin locale UTF-8 recibe _ en vez de los tabuladores.
# La carpeta queda entera en DIR: $(…) le quitaría los saltos de línea del final de su nombre.
dir_of() {  # panel o ventana
    printed '#{pane_current_path}' "$1"
    DIR="$PRINTED"
}
in_dir() { dir_of "$1"; [ "$DIR" = "$2" ]; }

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
current() {  # el espacio en el que está el cliente; filtrado aquí: list-clients no tiene -f antes de tmux 3.4
    local sid name
    while read -r sid name; do
        [ "$name" != "$CLIENT" ] || printf '%s\n' "$sid"
    done < <(tm list-clients -F '#{session_id} #{client_name}')
}
new_space() {  # argumentos de «new» tras el cliente; deja en NEW_DIR y NEW_NAME el espacio nuevo
    local before
    find "$T" -name marca -delete
    switch_back
    before="$(current)"
    (cd "$T" && spaces new "$CLIENT" "$@") >/dev/null 2>&1 || true
    sleep 0.5
    NEW_DIR="" NEW_NAME=""
    [ "$(current)" != "$before" ] || return 0
    dir_of "$(current):"; NEW_DIR="$DIR"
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

# Una carpeta cuyo nombre acaba en salto de línea, con la hermana sin él: quien la leyera sin
# el salto entraría en la otra.
END_DIR="$ODD/end"$'\n'
mkdir -p "$ODD/end" "$END_DIR"
tm new-window -d -t web: -n fin -c "$HOME"
tm respawn-pane -k -t web:fin /bin/sh -c 'cd "$1" && exec /bin/sh' sh "$END_DIR/."
wait_until in_dir web:fin "$END_DIR" || true

echo "Un espacio nuevo desde un panel en una carpeta acabada en un salto de línea"
new_space "$(tm display-message -p -t web:fin '#{pane_id}')"
same "…arranca en ella y no en su hermana" "$NEW_DIR" "$END_DIR"

echo "Un espacio nuevo de un atajo propio, que pasa esa carpeta"
new_space "$END_DIR"
same "…arranca en ella" "$NEW_DIR" "$END_DIR"

echo "Restaurar una conversación arrancada en una carpeta acabada en un salto de línea"
jq -nc --arg cwd "$END_DIR" '{cwd: $cwd}' > "$HOME/.claude/projects/p/s5.jsonl"
restore s5
same "…la orden tecleada entra en ella y no en su hermana" "$(cat "$T/restored.log")" "$END_DIR --resume s5"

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
# tmux 3.2a toma por pegado, sin mirar los atajos, lo que llega justo detrás de un switch-client:
# las teclas que la prueba manda así irían al panel.
tm set-option -g assume-paste-time 0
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
    dir_of "$new:"; NEW_DIR="$DIR"
    printed '#{session_name}' "$new:"; NEW_NAME="$PRINTED"
    # Antes de cerrarlo: tmux desconecta al cliente del espacio que se destruye.
    tm switch-client -c "$CLIENT" -t =base
    tm kill-session -t "$new"
}
for dir in "$ODD/it's; cd; touch marca; '" "$ODD/x#(cd; touch marca)y" "$END_DIR" "$ODD/a\$b \${c} \$_d \\"; do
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

# Renombrar con los atajos (prefix + R, el espacio; prefix + «,», la ventana): el nombre que
# ofrece el prompt y el que se teclea quedan tal cual, lleven lo que lleven, y nada se ejecuta.
key() {  # teclas…, tecleadas al cliente
    local k
    for k in "$@"; do printf '%b' "$k" >&3; sleep 0.3; done
    sleep 0.5
}
session_name() { printed '#{session_name}' "$1"; printf '%s' "$PRINTED"; }
window_name() { printed '#{window_name}' "$1"; printf '%s' "$PRINTED"; }
window_option() { tm show-options -w -t "$win" -qv "$1"; }
text_options() { tm show-options -g | grep -c '^@twb_text' || true; }

echo "Lo que pregunta prefix + ,"
expect "…nombra el agente o el terminal" "$(tm -u list-keys -T prefix ,)" 'Nombre del agente o terminal [(]vacío = automático[)]:'

echo "Un espacio y una ventana que ya tienen un nombre con una orden de tmux"
ODD_NAME='x#(cd; touch marca)y'
sp="$(tm new-session -d -P -F '#{session_id}' -s 'x##(cd; touch marca)y' -c "$HOME")"
win="$(tm new-window -P -F '#{window_id}' -t "$sp:" -n 'x##(cd; touch marca)y' -c "$HOME")"
# Fijado, como lo deja el nombre que pones tú: sin eso el kit la devuelve al nombre automático.
tm set-option -w -t "$win" @name_pinned 1
tm switch-client -c "$CLIENT" -t "$sp"
same "…se llaman así" "$(session_name "$sp:")|$(window_name "$win")" "$ODD_NAME|$ODD_NAME"
find "$T" -name marca -delete
key '\002R' '\r'
same "…prefix + R y Enter sin tocar el nombre lo deja" "$(session_name "$sp:")" "$ODD_NAME"
same "…sin ejecutar nada de él" "$(marks)" 0
find "$T" -name marca -delete
key '\002,' '\r'
same "…y prefix + , igual con el de la ventana" "$(window_name "$win")" "$ODD_NAME"
same "…sin ejecutar nada de él" "$(marks)" 0

# Una \ de un nombre, tmux la guarda escapada en el suyo, se le ponga como se le ponga: lo que
# hace con una se lee de él.
ref="$(tm new-window -d -P -F '#{window_id}' -t "$sp:" -c "$HOME")"
tm rename-window -t "$ref" -- 'a\b'
STORED_BS="$(window_name "$ref")"; STORED_BS="${STORED_BS#a}"; STORED_BS="${STORED_BS%b}"
# Lo mismo con un «$» seguido de letra: antes de tmux 3.5, en el nombre queda «\$».
tm rename-window -t "$ref" -- 'a$b'
STORED_DOLLAR="$(window_name "$ref")"; STORED_DOLLAR="${STORED_DOLLAR#a}"; STORED_DOLLAR="${STORED_DOLLAR%b}"
tm kill-window -t "$ref"

# El último cerraría la orden del prompt y colaría otra si tmux sustituyera sus «%%» (3.3).
for name in "it's #{42} \"x\"; \$HOME" '`id` $(cd; touch marca) #[x] {%%} ~ \ ' \
    '%%"; run-shell "cd; touch marca"; set -g @x "'; do
    echo "El nombre tecleado «${name}»"
    typed="${name//\\/\\\\}"  # para printf %b
    # Con sed: bash 3.2 dejaría en el resultado las comillas de un reemplazo entrecomillado.
    stored="$name"
    [ "$STORED_BS" = '\' ] || stored="$(printf '%s' "$name" | sed 's/\\/\\\\/g')"
    d='$'
    stored="${stored//${d}HOME/${STORED_DOLLAR}HOME}"
    press "$ODD/nombres" '\002N' "$typed\r"
    same "…prefix + N abre un espacio con él" "$NEW_NAME" "$stored"
    same "…sin ejecutar nada" "$(marks)" 0
    tm switch-client -c "$CLIENT" -t "$sp"
    find "$T" -name marca -delete
    key '\002R' "\025$typed\r"
    same "…prefix + R se lo pone al espacio" "$(session_name "$sp:")" "$stored"
    key '\002,' "\025$typed\r"
    same "…y prefix + , a la ventana" "$(window_name "$win")" "$stored"
    same "…sin ejecutar nada" "$(marks)" 0
    same "…y el texto no queda guardado en tmux" "$(text_options)" 0
done

echo "Una respuesta vacía"
tm rename-session -t "$sp" intacto
# Lo que dejara una vez anterior no es la respuesta de esta.
tm set-option -g @twb_text viejo
key '\002R' '\025\r'
same "…prefix + R deja el espacio como estaba" "$(session_name "$sp:")" intacto
same "…sin dejar texto guardado" "$(text_options)" 0
tm set-option -w -t "$win" @name_pinned 1
tm set-option -g @twb_text viejo
key '\002,' '\025\r'
same "…prefix + , devuelve la ventana al nombre automático" "$(window_option @name_pinned)|$(window_option automatic-rename)" '|on'
expect "…y lo dice en tu cliente" "$(tm -u show-messages | grep -cF "$CLIENT message: Nombre: automático" || true)" '^[1-9]'

echo "Renombrar una ventana con un título generado"
tm set-option -w -t "$win" @name_pinned 1
tm set-option -w -t "$win" @name_auto 1
key '\002,' '\025deploy\r'
same "…queda como nombre tuyo: fijado y ya no generado" \
    "$(window_name "$win")|$(window_option @name_pinned)|$(window_option @name_auto)" 'deploy|1|'

for name in 'done;' '-a' 'a,b'; do
    echo "El nombre tecleado «${name}»"
    key '\002,' "\025$name\r"
    same "…es el de la ventana" "$(window_name "$win")" "$name"
    key '\002R' "\025$name-espacio\r"
    same "…y, con un sufijo, el del espacio" "$(session_name "$sp:")" "$name-espacio"
done

echo "Un espacio con el nombre de otro que ya existe"
tm new-session -d -s repetido -c "$HOME"
key '\002R' '\025repetido\r'
same "…no se renombra" "$(session_name "$sp:")" 'a,b-espacio'
expect "…y se dice en tu cliente" "$(tm show-messages | grep -ciF "$CLIENT message: duplicate session: repetido" || true)" '^[1-9]'

# Cerrar el último espacio no cierra el servidor (exit-empty off): el siguiente se abre en él, sin
# volver a cargar la configuración, que es cuando un plugin como tmux-continuum restaura el último
# guardado. Aquí hace de él uno de mentira: cuenta sus cargas y, si hay un guardado («last»), crea
# su espacio en segundo plano, como continuum.
echo "El último espacio cerrado, y otro abierto, con un plugin que restaura al arrancar"
mkdir -p "$T/continuum"
cat > "$T/continuum/plugin.sh" <<EOF
#!/bin/sh
echo carga >> "$T/continuum/cargas"
sleep 0.3
[ ! -f "$T/continuum/last" ] || tmux new-session -d -s "\$(cat "$T/continuum/last")"
echo fin >> "$T/continuum/fin"
EOF
printf 'source-file "%s"\nrun-shell -b "sh %s"\n' "$REPO/host-kit/tmux.conf" "$T/continuum/plugin.sh" > "$T/continuum/tmux.conf"
tme() { tmux -L twbspe -f "$T/continuum/tmux.conf" "$@"; }
tme new-session -d -s shop -x 80 -y 24 -c "$HOME"
EMPTY_PID="$(tme display-message -p '#{pid}')"
KIT_PIDS+=("$EMPTY_PID")
wait_until test -s "$T/continuum/fin" || true
echo shop > "$T/continuum/last"
tme kill-session -t =shop
# Lo que tarda en irse un servidor que se cierra, y en restaurar el plugin de uno nuevo.
sleep 0.5
tme new-session -d -s my-app -x 80 -y 24 -c "$HOME"
KIT_PIDS+=("$(tme display-message -p '#{pid}')")
sleep 1
same "…se abre en el mismo servidor" "$(tme display-message -p '#{pid}')" "$EMPTY_PID"
same "…sin volver a cargar la configuración" "$(wc -l < "$T/continuum/cargas" | tr -d ' ')" 1
same "…y el espacio cerrado no vuelve" "$(tme list-sessions -F '#{session_name}' | paste -sd ' ' -)" my-app
tme kill-server

# El panel arranca el servidor por SSH, sin TERM: con un tmux.conf tuyo que ponga default-terminal
# a partir de él, quedaría vacío, y los paneles sin TERM. El infocmp es de mentira: dice qué
# terminales conoce la máquina.
echo "El terminal por defecto de un servidor arrancado sin TERM"
mkdir -p "$T/term/conoce" "$T/term/no-conoce"
printf '#!/bin/sh\n[ "$1" = tmux-256color ]\n' > "$T/term/conoce/infocmp"
printf '#!/bin/sh\nexit 1\n' > "$T/term/no-conoce/infocmp"
chmod +x "$T/term/conoce/infocmp" "$T/term/no-conoce/infocmp"
pane_term() {  # carpeta del infocmp y tu línea, antes del kit: deja en PANE_TERM el del primer panel
    rm -f "$T/term/pane"
    printf '%s\nsource-file "%s"\n' "$2" "$REPO/host-kit/tmux.conf" > "$T/term/tmux.conf"
    env -u TERM SHELL=/bin/sh PATH="$T/term/$1:$PATH" tmux -L twbspt -f "$T/term/tmux.conf" \
        new-session -d -s shop -x 80 -y 24 -c "$HOME" "echo \"TERM=\$TERM\" > '$T/term/pane'; exec sleep 30"
    KIT_PIDS+=("$(tmux -L twbspt display-message -p '#{pid}')")
    wait_until test -s "$T/term/pane" || true
    PANE_TERM="$(cat "$T/term/pane" 2>/dev/null || true)"
    tmux -L twbspt kill-server
    sleep 0.3
}
pane_term conoce 'set -g default-terminal "${TERM}"'
same "…el primer panel arranca con tmux-256color" "$PANE_TERM" TERM=tmux-256color
pane_term no-conoce 'set -g default-terminal "${TERM}"'
same "…o con screen-256color si la máquina no conoce ese" "$PANE_TERM" TERM=screen-256color
pane_term conoce 'set -g default-terminal xterm-256color'
same "…y el valor que pongas tú se queda" "$PANE_TERM" TERM=xterm-256color

# tmux-spaces.sh closed: con ello avisa quien cierra un espacio, una ventana o un panel a
# propósito. Sin ningún espacio y con tmux-continuum restaurando al arrancar, se quita «last», el
# enlace de tmux-resurrect a su último guardado: lo cerrado no vuelve al reiniciar. El guardado se
# queda.
SAVES="$T/closed"
mkdir -p "$SAVES"
save_again() {  # carpeta de resurrect (por defecto, la de la prueba): un guardado y «last»
    local dir="${1:-$SAVES}"
    mkdir -p "$dir"
    rm -f "$dir/last"
    echo guardado > "$dir/save.txt"
    ln -s save.txt "$dir/last"
}
saved() {  # carpeta: lo que «last» enlaza, o sin-last
    local dir="${1:-$SAVES}"
    if [ -L "$dir/last" ]; then cat "$dir/last"; else echo sin-last; fi
}

echo "Avisado de un cierre (closed)"
tmc() { tmux -L twbspc -f /dev/null "$@"; }
tmc new-session -d -s shop -x 80 -y 24 -c "$HOME"
C_PID="$(tmc display-message -p '#{pid}')"
KIT_PIDS+=("$C_PID")
C_VALUE="$(tmc display-message -p '#{socket_path}'),$C_PID,0"
tmc set-option -s exit-empty off
tmc set-option -g @resurrect-dir "$SAVES"
tmc set-option -g @continuum-restore on
closed() { env TMUX="$C_VALUE" "$SPACES" closed 2>/dev/null || true; }
tmc new-session -d -s my-app -c "$HOME"
tmc kill-session -t =my-app
save_again
closed
same "…con un espacio abierto no toca «last»" "$(saved)" guardado
tmc new-session -d -s _tw-prueba -t shop
tmc kill-session -t =shop
closed
same "…con solo una terminal del panel, lo quita" "$(saved)" sin-last
same "…sin borrar el guardado" "$(cat "$SAVES/save.txt")" guardado
tmc kill-session -t =_tw-prueba
save_again
closed
same "…y sin ninguna sesión, también" "$(saved)" sin-last
tmc set-option -gu @continuum-restore
save_again
closed
same "…si no se restaura al arrancar, no" "$(saved)" guardado
tmc set-option -g @continuum-restore on
rm -f "$SAVES/last"
echo a-mano > "$SAVES/last"
closed
same "…un «last» que no es un enlace se queda" "$(cat "$SAVES/last" 2>/dev/null || true)" a-mano
# Un tmux que no contesta a list-sessions: sin saber qué hay abierto no se olvida nada.
mkdir -p "$T/sin-lista"
printf '#!/bin/sh\n[ "$1" != list-sessions ] || exit 1\nexec %q "$@"\n' "$(command -v tmux)" > "$T/sin-lista/tmux"
chmod +x "$T/sin-lista/tmux"
save_again
PATH="$T/sin-lista:$PATH" closed
same "…si falla la consulta de los espacios, no" "$(saved)" guardado
# Una carpeta para cada máquina, como la lee tmux-resurrect. tmux 3.4 le da la opción con una \
# delante de cada «$», y esa \ se queda en la carpeta que usa; con «$HOME» le saldría una ruta
# relativa, así que ahí la carpeta personal va con «~».
if [ -z "$TMUX_34" ]; then
    tmc set-option -g @resurrect-dir '$HOME/saves/$HOSTNAME'
    SAVES_HOST="$HOME/saves/$(hostname)"
else
    tmc set-option -g @resurrect-dir '~/saves/$HOSTNAME'
    SAVES_HOST="$HOME/saves/\\$(hostname)"
fi
save_again "$SAVES_HOST"
closed
same "…con \$HOSTNAME en @resurrect-dir, quita el de la carpeta de esta máquina" "$(saved "$SAVES_HOST")" sin-last
tmc set-option -g @resurrect-dir "$SAVES"
tmc kill-server
save_again "$XDG_DATA_HOME/tmux/resurrect"
closed
same "…y sin servidor de tmux, tampoco" "$(saved "$XDG_DATA_HOME/tmux/resurrect")" guardado

# Lo que nadie ha cerrado, con el kit cargado y sus hooks: un apagado (los shells que mueren antes
# que tmux), kill-server o una señal. El guardado se queda como estaba.
tmn() { tmux -L twbspn -f /dev/null "$@"; }
kit_server() {  # orden de tmux (tmn, tmx): arranca su servidor con el kit, «shop» y un guardado
    env SHELL=/bin/sh tmux -L "$2" -f /dev/null new-session -d -s shop -x 80 -y 24 -c "$HOME"
    K_PID="$("$1" display-message -p '#{pid}')"
    KIT_PIDS+=("$K_PID")
    "$1" set-option -g default-shell /bin/sh
    "$1" source-file "$REPO/host-kit/tmux.conf"
    wait_until kit_in "$1" || true
    "$1" set-option -g @resurrect-dir "$SAVES"
    "$1" set-option -g @continuum-restore on
    save_again
}
kit_in() { [ -n "$("$1" show-options -gqv @twb_kit_dir)" ]; }
no_spaces() { [ -z "$("$1" list-sessions -F '#{session_name}' 2>/dev/null)" ]; }
dead() { ! kill -0 "$1" 2>/dev/null; }
alive() { if kill -0 "$1" 2>/dev/null; then echo en-marcha; else echo parado; fi; }

echo "Los shells terminan uno a uno, con el servidor en marcha"
kit_server tmn twbspn
tmn new-session -d -s my-app -c "$HOME"
# Solo los de los paneles de este servidor de la prueba.
for pid in $(tmn list-panes -a -F '#{pane_pid}'); do kill -9 "$pid"; sleep 0.5; done
wait_until no_spaces tmn || true
sleep 1
same "…no queda ningún espacio y el servidor sigue" "$(tmn list-sessions -F '#{session_name}' 2>/dev/null)|$(alive "$K_PID")" '|en-marcha'
same "…y «last» se queda" "$(saved)" guardado
tmn kill-server
wait_until dead "$K_PID" || true

echo "tmux kill-server"
kit_server tmn twbspn
tmn kill-server
wait_until dead "$K_PID" || true
sleep 1
same "…«last» se queda" "$(saved)" guardado

echo "SIGTERM al servidor"
kit_server tmn twbspn
kill -TERM "$K_PID"
wait_until dead "$K_PID" || true
sleep 1
same "…«last» se queda" "$(saved)" guardado

# Cerrar con el kit lo último que queda, tecleado a un cliente del espacio que se cierra.
tmx() { tmux -L twbspx -f /dev/null "$@"; }
X_PID=""
open_shop() {  # «shop» solo, con el kit, un cliente (se le teclea por el fd 4) y un guardado
    if [ -z "$X_PID" ]; then
        kit_server tmx twbspx
        X_PID="$K_PID"
        # tmux 3.2a toma por pegado, sin mirar los atajos, lo que llega seguido.
        tmx set-option -g assume-paste-time 0
    else
        tmx new-session -d -s shop -x 80 -y 24 -c "$HOME"
        save_again
    fi
    rm -f "$T/close-keys"
    mkfifo "$T/close-keys"
    exec 4<>"$T/close-keys"
    if [ "$OS" = Darwin ]; then
        script -q /dev/null tmux -L twbspx -f /dev/null attach -t shop <&4 >/dev/null 2>&1 &
    else
        script -qfc "tmux -L twbspx -f /dev/null attach -t shop" /dev/null <&4 >/dev/null 2>&1 &
    fi
    PIDS+=("$!")
    wait_until x_client || { echo "No se conectó el cliente de tmux" >&2; exit 1; }
    X_CLIENT="$(tmx list-clients -F '#{client_name}' | head -1)"
    sleep 0.3
}
x_client() { [ -n "$(tmx list-clients -F '#{client_name}' 2>/dev/null)" ]; }
last_gone() { [ ! -L "$SAVES/last" ]; }
forgotten() {  # qué se ha cerrado
    wait_until last_gone || true
    same "…$1: no queda nada y «last» se quita" "$(tmx list-sessions -F '#{session_name}' 2>/dev/null)|$(saved)" '|sin-last'
    same "…sin borrar el guardado" "$(cat "$SAVES/save.txt")" guardado
}

echo "Cerrar lo último que queda con el kit"
open_shop
printf '\002x' >&4
forgotten "el único panel (prefix + x)"

open_shop
env TMUX="$(tmx display-message -p -t shop: '#{socket_path}'),$X_PID,0" \
    "$REPO/host-kit/tmux-window-title.sh" close window "$(tmx display-message -p -t shop: '#{window_id}')" "$X_CLIENT"
forgotten "la única ventana"

open_shop
printf '\002X' >&4
sleep 0.5
printf 'y' >&4
forgotten "el único espacio (prefix + X, confirmando)"

# Cerrar con un Claude dentro pregunta en un popup. La terminal del dueño es aquí un panel de
# otro tmux de la prueba, con un cliente de «shop» dentro: de él se lee la pantalla (el popup y
# el aviso), se le teclea y le llega el portapapeles (OSC 52). Queda «other» abierto.
WT="$REPO/host-kit/tmux-window-title.sh"
X_STATE="/tmp/tmux-window-state-$(id -u)-$X_PID"
mkdir -p "$X_STATE"
X_VALUE="$(tmx display-message -p '#{socket_path}'),$X_PID,0"
TITLES=""
tmx list-commands display-popup | grep -q -- '-T' && TITLES=1
tmv() { tmux -u -L twbspv -f /dev/null "$@"; }
tmv new-session -d -s holder \; set-option -g status off \; set-option -gw remain-on-exit on \; \
    set-option -s set-clipboard on
screen() { tmv capture-pane -p -t v: 2>/dev/null || true; }
sees() { screen | grep -qF -- "$1"; }
gone() { ! sees "$1"; }
press() { tmv send-keys -t v: "$@"; }
x_alone() { ! x_client; }
x_sessions() { tmx list-sessions -F '#{session_name}' 2>/dev/null | sort | paste -sd " " -; }
x_windows() { tmx list-windows -t =shop -F '#{window_id}' | paste -sd " " -; }
no_shop() { ! tmx has-session -t =shop 2>/dev/null; }
panes_of() { tmx list-panes -t "$1" -F '#{pane_id}' | paste -sd " " -; }
# Lo copiado: el buffer del tmux que se cierra y el portapapeles de la terminal del dueño.
buffer() { tmx show-buffer 2>/dev/null || true; }
clipboard() { tmv show-buffer 2>/dev/null || true; }
has_clipboard() { [ -n "$(clipboard)" ]; }
pane_of() { tmx display-message -p -t "$1" '#{pane_id}'; }
claude_in() {  # panel e id de su conversación
    printf 'idle\tapi\t%s\n' "$2" > "$X_STATE/$1"
    printf 'claude\n' > "$X_STATE/$1.agent"
}
new_shop() {  # «shop», con su ventana «web», y «other»
    tmv kill-session -t =v 2>/dev/null || true
    wait_until x_alone || true
    tmx kill-session -t =shop 2>/dev/null || true
    tmx has-session -t =other 2>/dev/null || tmx new-session -d -s other -c "$HOME"
    tmx new-session -d -s shop -n web -x 80 -y 24 -c "$HOME"
    while tmv delete-buffer 2>/dev/null; do :; done
    while tmx delete-buffer 2>/dev/null; do :; done
}
owner() {  # [columnas filas]: la terminal del dueño, delante de «shop»
    tmv new-session -d -s v -x "${1:-80}" -y "${2:-24}" \
        "env -u TMUX -u TMUX_PANE TERM=xterm-256color tmux -u -L twbspx -f /dev/null attach -t shop"
    wait_until shop_client || { echo "No se conectó el cliente de tmux" >&2; exit 1; }
    X_CLIENT="$(tmx list-clients -t =shop -F '#{client_name}')"
    sleep 0.3
}
shop_client() { [ -n "$(tmx list-clients -t =shop -F '#{client_name}' 2>/dev/null)" ]; }
asked() {  # espera a la pregunta del popup y a que lea la tecla
    wait_until sees '(y/n)' || true
    sleep 0.3
}
named() {  # lo que se cierra: en el título del popup, o en la pregunta donde tmux no lo pone
    local pop
    pop="$(screen)"
    if [ -n "$TITLES" ]; then
        same "…el popup lleva el título «$1», y la pregunta de siempre" \
            "$(grep -cF -- "$1" <<< "$pop" || true)|$(grep -cF -- "¿$1?" <<< "$pop" || true)|$(grep -cF -- '¿Cerrar? (y/n)' <<< "$pop" || true)" '1|0|1'
    else
        same "…la pregunta dice «¿$1?»" "$(grep -cF -- "¿$1? (y/n)" <<< "$pop" || true)" 1
    fi
}

echo "Cerrar un espacio con un Claude dentro (prefix + X)"
new_shop
claude_in "$(pane_of shop:)" pop1
owner
press C-b X
asked
named "Cerrar el espacio «shop»"
expect "…dice en qué agente y panel está el Claude" "$(screen)" 'api · agente 0, panel 0'
press y
wait_until no_shop || true
wait_until has_clipboard || true
same "…se cierra «shop» y «other» sigue abierto" "$(x_sessions)" other
same "…en el mismo servidor" "$(tmx display-message -p '#{pid}' 2>/dev/null || true)" "$X_PID"
same "…el comando para reanudar queda en el buffer" "$(buffer)" 'cd ~ && claude --resume pop1'
same "…y en el portapapeles de la terminal" "$(clipboard)" 'cd ~ && claude --resume pop1'

# Sin «other» no queda ningún espacio: el popup cierra también por kill_target, que lo avisa.
echo "Cerrar lo último que queda, un espacio con un Claude dentro (su popup)"
new_shop
tmx kill-session -t =other
save_again
claude_in "$(pane_of shop:)" pop9
owner
press C-b X
asked
press y
wait_until has_clipboard || true
forgotten "un espacio con un Claude dentro (su popup)"
same "…el comando para reanudar queda en el buffer" "$(buffer)" 'cd ~ && claude --resume pop9'
same "…y en el portapapeles de la terminal" "$(clipboard)" 'cd ~ && claude --resume pop9'

echo "Cerrar una ventana con dos Claude dentro"
new_shop
left="$(x_windows)"
win="$(tmx new-window -d -P -F '#{window_id}' -t shop: -n api -c "$HOME")"
tmx set-option -w -t "$win" @name_pinned 1
claude_in "$(pane_of "$win")" pop2
claude_in "$(tmx split-window -d -P -F '#{pane_id}' -t "$win" -c "$HOME")" pop3
tmx select-window -t "$win"
# Como los «Kill» de los menús que reescribe wrap-kill-keys: un run-shell, que enseña en el
# panel el estado de salida de lo que falla.
tmx bind-key K run-shell "$(printf '%q' "$WT") close window '#{window_id}' '#{client_name}'"
owner
press C-b K
asked
named "Cerrar el agente «api»"
press y
wait_until sees 'Copiados 2 comandos' || true
expect "…tmux enseña el aviso de los dos comandos copiados" "$(screen)" 'Copiados +2 comandos para reanudar'
same "…se cierra solo esa ventana" "$(x_sessions)|$(x_windows)" "other shop|$left"
same "…los dos comandos quedan en el buffer" "$(buffer)" $'cd ~ && claude --resume pop2\ncd ~ && claude --resume pop3'
same "…y el panel no enseña ningún error" "$(tmx display-message -p -t shop: '#{pane_in_mode}')" 0

echo "Cerrar un panel con un Claude dentro (prefix + x)"
new_shop
left="$(pane_of shop:)"
pane="$(tmx split-window -P -F '#{pane_id}' -t shop: -c "$HOME")"
claude_in "$pane" pop4
owner
press C-b x
asked
named "Cerrar el panel"
press y
wait_until sees 'Copiado:' || true
expect "…tmux enseña el aviso del comando copiado" "$(screen)" 'Copiado: cd ~ && claude --resume pop4'
same "…se cierra solo ese panel" "$(x_sessions)|$(panes_of shop:)" "other shop|$left"
same "…su comando queda en el buffer" "$(buffer)" 'cd ~ && claude --resume pop4'
wait_until has_clipboard || true
same "…y en el portapapeles de la terminal" "$(clipboard)" 'cd ~ && claude --resume pop4'
same "…y el panel que queda no enseña ningún error" "$(tmx display-message -p -t shop: '#{pane_in_mode}')" 0

for answer in n Escape; do
    echo "No aceptar el cierre de un espacio ($answer)"
    new_shop
    claude_in "$(pane_of shop:)" pop5
    owner
    press C-b X
    asked
    expect "…se pregunta" "$(screen)" '[(]y/n[)]'
    press "$answer"
    wait_until gone '(y/n)' || true
    sleep 0.5
    same "…no se cierra nada" "$(x_sessions)" 'other shop'
    same "…ni se copia nada" "$(buffer)|$(clipboard)" '|'
done

echo "Un cliente de 40x12, con otro más grande conectado antes"
new_shop
claude_in "$(pane_of shop:)" pop6
claude_in "$(tmx split-window -d -P -F '#{pane_id}' -t shop: -c "$HOME")" pop7
tmv new-session -d -s big -x 100 -y 30 \
    "env -u TMUX -u TMUX_PANE TERM=xterm-256color tmux -u -L twbspx -f /dev/null attach -t other"
wait_until x_client || { echo "No se conectó el cliente de tmux" >&2; exit 1; }
owner 40 12
same "…que mide eso" "$(tmx list-clients -t =shop -F '#{client_width}x#{client_height}')" 40x12
press C-b X
asked
expect "…la confirmación se abre, con la pregunta a la vista" "$(screen)" 'Cerrar.*[(]y/n[)]'
same "…del tamaño del cliente: el principio del texto queda arriba, fuera" "$(screen | grep -c 'Hay 2 Claude' || true)" 0
press n
wait_until gone '(y/n)' || true
tmv kill-session -t =big

# Sin decir el cliente, el tamaño es el del actual, donde se abre el popup, no el del primero.
echo "close sin cliente, tecleado en el de 40x12, con otro más grande conectado antes"
new_shop
tmx respawn-pane -k -t shop: -c "$HOME" /bin/sh
claude_in "$(pane_of shop:)" pop10
tmv new-session -d -s big -x 100 -y 30 \
    "env -u TMUX -u TMUX_PANE TERM=xterm-256color tmux -u -L twbspx -f /dev/null attach -t other"
wait_until x_client || { echo "No se conectó el cliente de tmux" >&2; exit 1; }
owner 40 12
press -l "$(printf '%q' "$WT") close session '$(tmx display-message -p -t shop: '#{session_id}')'"
press Enter
asked
expect "…la confirmación se abre en él, con la pregunta a la vista" "$(screen)" 'Cerrar.*[(]y/n[)]'
press y
wait_until no_shop || true
wait_until has_clipboard || true
same "…se cierra «shop» y «other» sigue abierto" "$(x_sessions)" other
same "…el comando para reanudar queda en el buffer" "$(buffer)" 'cd ~ && claude --resume pop10'
same "…y en el portapapeles de la terminal" "$(clipboard)" 'cd ~ && claude --resume pop10'
tmv kill-session -t =big

echo "El agente ya no está cuando se abre el popup"
new_shop
left="$(pane_of shop:)"
pane="$(tmx split-window -P -F '#{pane_id}' -t shop: -c "$HOME")"
claude_in "$pane" pop8
owner
# Un tmux delante en el PATH de close, que borra la marca justo antes de abrir el popup.
mkdir -p "$T/gone"
printf '#!/bin/sh\n[ "$1" != display-popup ] || rm -f %q %q\nexec %q "$@"\n' \
    "$X_STATE/$pane" "$X_STATE/$pane.agent" "$(command -v tmux)" > "$T/gone/tmux"
chmod +x "$T/gone/tmux"
code=0
env TMUX="$X_VALUE" PATH="$T/gone:$PATH" "$WT" close pane "$pane" "$X_CLIENT" || code=$?
sleep 0.5
same "…se cierra el panel, con salida 0" "$code|$(panes_of shop:)" "0|$left"
same "…sin copiar nada" "$(buffer)|$(clipboard)" '|'
same "…ni avisar" "$(screen | grep -c 'Copiado' || true)" 0
tmv kill-server
tmx kill-server

echo "El tmux del socket por defecto"
expect "…sigue con su sesión y sin número de espacio" \
    "$(tmd list-sessions -F '#{session_name}|#{@space_num}' 2>/dev/null)" '^centinela[|]$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
