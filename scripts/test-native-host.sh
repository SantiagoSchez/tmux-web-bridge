#!/usr/bin/env bash
# Prueba de host-kit/twb-native-host.sh, el ayudante de native messaging de la extensión de
# twb: le habla como Chrome (cada mensaje, 4 bytes con su longitud en el orden nativo y luego
# el JSON en UTF-8) y mira lo que contesta y lo que arranca. uname, hostname, open, xdg-open
# y setsid son falsos, los primeros del PATH: dicen el sistema que toca y apuntan con qué se
# les llamó, así que no se abre nada de verdad. HOME es falso. Corre en Linux y en macOS.
# KEEP=1 conserva la carpeta.
#
# Uso: scripts/test-native-host.sh

set -euo pipefail

for tool in jq od dd; do
    command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done

REPO="$(cd "$(dirname "$0")/.." && pwd)"
HELPER="$REPO/host-kit/twb-native-host.sh"

T="$(cd "$(mktemp -d /tmp/twbnh.XXXXXX)" && pwd -P)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home"
unset TMUX TMUX_PANE
cleanup() { chmod -R u+rwx "$T" 2>/dev/null || true; if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi; }
trap cleanup EXIT
mkdir -p "$HOME" "$T/bin" "$T/log"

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

# ------------------------------------------------------------ herramientas falsas
# FAKE_OS elige lo que dice uname; open y xdg-open apuntan sus argumentos, uno por línea.
cat > "$T/bin/uname" <<'EOF'
#!/bin/sh
echo "${FAKE_OS:-Linux}"
EOF
cat > "$T/bin/hostname" <<'EOF'
#!/bin/sh
echo caja-de-prueba
EOF
for tool in open xdg-open; do
    cat > "$T/bin/$tool" <<EOF
#!/bin/sh
printf '%s\n' "\$@" > "$T/log/$tool"
EOF
done
cat > "$T/bin/setsid" <<'EOF'
#!/bin/sh
exec "$@"
EOF
chmod +x "$T/bin/"*
export PATH="$T/bin:$PATH"

# Un PATH con solo lo que el ayudante necesita, más los falsos: sin jq, o sin xdg-open.
minimal_path() {
    local dir="$T/min-$1" tool
    mkdir -p "$dir"
    for tool in bash dd od tr cat; do ln -sf "$(command -v "$tool")" "$dir/$tool"; done
    for tool in uname hostname setsid open; do ln -sf "$T/bin/$tool" "$dir/$tool"; done
    [ "$1" = sin-jq ] || ln -sf "$(command -v jq)" "$dir/jq"
    [ "$1" = sin-xdg-open ] || ln -sf "$T/bin/xdg-open" "$dir/xdg-open"
    echo "$dir"
}

# ------------------------------------------------------------ el protocolo de Chrome
# Los 4 bytes de la longitud en el orden de la máquina (little-endian en las de twb).
frame() {
    local LC_ALL=C json=$1
    local n=${#json}
    printf "\\$(printf %03o $((n & 255)))\\$(printf %03o $((n >> 8 & 255)))\\$(printf %03o $((n >> 16 & 255)))\\$(printf %03o $((n >> 24 & 255)))"
    printf '%s' "$json"
}

# Manda un mensaje (al ayudante con HELPER_PATH como PATH, si lo hay) y deja la respuesta en ANSWER; FRAMED dice si la longitud cuadra con el JSON.
ask() {
    rm -f "$T/log/"*
    frame "$1" | PATH="${HELPER_PATH:-$PATH}" "$HELPER" > "$T/out" 2> "$T/err" || true
    local len body
    len="$(head -c 4 "$T/out" | od -An -tu4 | tr -d ' \n')"
    body="$(tail -c +5 "$T/out" | wc -c | tr -d ' ')"
    ANSWER="$(tail -c +5 "$T/out")"
    if [ -n "$len" ] && [ "$len" = "$body" ]; then FRAMED=sí; else FRAMED="no (cabecera $len, cuerpo $body)"; fi
}

# Lo que apuntó una herramienta falsa; xdg-open arranca en segundo plano, así que se espera un poco.
called() {
    local i
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
        [ -s "$T/log/$1" ] && break
        sleep 0.1
    done
    tr '\n' ' ' < "$T/log/$1" 2>/dev/null | sed 's/ $//'
}

reveal() { jq -nc --arg path "$1" --arg home "$2" '{type: "reveal", path: $path} + (if $home == "" then {} else {home: $home} end)'; }

mkdir -p "$HOME/Dropbox/notas" "$HOME/música" "$T/srv/datos"
touch "$HOME/Dropbox/notas/plan.md" "$HOME/música/canción.md" "$T/srv/datos/informe.pdf"

echo "ping"
ask '{"type":"ping"}'
expect "…contesta con el nombre de la máquina" "$ANSWER" '^\{"ok":true,"machine":"caja-de-prueba"\}$'
expect "…con la longitud de la respuesta delante" "$FRAMED" '^sí$'

echo "Un fichero bajo el home de su máquina, en Linux"
ask "$(reveal /home/ana/Dropbox/notas/plan.md /home/ana)"
expect "…contesta que se abrió aquí" "$ANSWER" '^\{"ok":true,"machine":"caja-de-prueba"\}$'
expect "…abre con xdg-open la carpeta del home local que lo tiene" "$(called xdg-open)" "^$HOME/Dropbox/notas\$"
expect "…y no usa open" "[$(cat "$T/log/open" 2>/dev/null)]" '^\[\]$'

echo "El mismo fichero, en macOS"
FAKE_OS=Darwin ask "$(reveal /home/ana/Dropbox/notas/plan.md /home/ana/)"
expect "…contesta que se abrió aquí" "$ANSWER" '"ok":true'
expect "…muestra el fichero en Finder con open -R (el home con / al final también vale)" "$(called open)" "^-R $HOME/Dropbox/notas/plan\.md\$"
expect "…y no usa xdg-open" "[$(cat "$T/log/xdg-open" 2>/dev/null)]" '^\[\]$'

echo "Un fichero con acentos"
ask "$(reveal /home/ana/música/canción.md /home/ana)"
expect "…se abre su carpeta" "$(called xdg-open)" "^$HOME/música\$"
expect "…y la respuesta lleva bien su longitud" "$FRAMED" '^sí$'

echo "Un fichero fuera del home"
ask "$(reveal "$T/srv/datos/informe.pdf" /home/ana)"
expect "…se busca en la misma ruta y se abre su carpeta" "$(called xdg-open)" "^$T/srv/datos\$"

echo "Sin el home de su máquina"
ask "$(reveal "$T/srv/datos/informe.pdf" '')"
expect "…se busca en la misma ruta" "$(called xdg-open)" "^$T/srv/datos\$"

echo "Una carpeta para abrirla por dentro (la pestaña del explorador)"
ask "$(reveal /home/ana/Dropbox/notas /home/ana | jq -c '. + {open: true}')"
expect "…contesta que se abrió aquí" "$ANSWER" '^\{"ok":true,"machine":"caja-de-prueba"\}$'
expect "…en Linux, abre con xdg-open la carpeta misma, no la de arriba" "$(called xdg-open)" "^$HOME/Dropbox/notas\$"
FAKE_OS=Darwin ask "$(reveal /home/ana/Dropbox/notas /home/ana | jq -c '. + {open: true}')"
expect "…en macOS, abre la carpeta con open, sin -R" "$(called open)" "^$HOME/Dropbox/notas\$"

echo "Un paquete de macOS (una carpeta con extensión) con open"
mkdir -p "$HOME/Dropbox/Tienda.xcodeproj" "$HOME/Dropbox/v1.2"
FAKE_OS=Darwin ask "$(reveal /home/ana/Dropbox/Tienda.xcodeproj /home/ana | jq -c '. + {open: true}')"
expect "…en macOS, lo muestra seleccionado con open -R: open arrancaría su aplicación" "$(called open)" "^-R $HOME/Dropbox/Tienda\.xcodeproj\$"
ask "$(reveal /home/ana/Dropbox/v1.2 /home/ana | jq -c '. + {open: true}')"
expect "…en Linux, una carpeta con punto se abre por dentro igual" "$(called xdg-open)" "^$HOME/Dropbox/v1\.2\$"

echo "Una carpeta oculta de macOS con open: no es un paquete"
mkdir -p "$HOME/Dropbox/.config"
FAKE_OS=Darwin ask "$(reveal /home/ana/Dropbox/.config /home/ana | jq -c '. + {open: true}')"
expect "…en macOS, la abre por dentro con open" "$(called open)" "^$HOME/Dropbox/\.config\$"

echo "Una carpeta sin abrirla por dentro (el árbol «Archivos»)"
ask "$(reveal /home/ana/Dropbox/notas /home/ana)"
expect "…en Linux, abre la carpeta de arriba" "$(called xdg-open)" "^$HOME/Dropbox\$"
FAKE_OS=Darwin ask "$(reveal /home/ana/Dropbox/notas /home/ana)"
expect "…en macOS, la muestra seleccionada con open -R" "$(called open)" "^-R $HOME/Dropbox/notas\$"

echo "Un fichero con open: se muestra en su carpeta igual"
ask "$(reveal /home/ana/Dropbox/notas/plan.md /home/ana | jq -c '. + {open: true}')"
expect "…en Linux, abre la carpeta que lo tiene" "$(called xdg-open)" "^$HOME/Dropbox/notas\$"
FAKE_OS=Darwin ask "$(reveal /home/ana/Dropbox/notas/plan.md /home/ana | jq -c '. + {open: true}')"
expect "…en macOS, open -R del fichero" "$(called open)" "^-R $HOME/Dropbox/notas/plan\.md\$"

echo "Un fichero que no está en este ordenador"
ask "$(reveal /home/ana/trabajo/registro.txt /home/ana)"
expect "…dice que no está, con la ruta local bajo ~" "$ANSWER" '^\{"ok":false,"error":"~/trabajo/registro\.txt no está en este ordenador"\}$'
expect "…con la longitud en bytes, acentos incluidos" "$FRAMED" '^sí$'
expect "…y no abre nada" "[$(cat "$T/log/xdg-open" "$T/log/open" 2>/dev/null)]" '^\[\]$'

echo "Una ruta que solo empieza como el home"
ask "$(reveal /home/ana2/notas/plan.md /home/ana)"
expect "…no se traduce: se busca tal cual" "$ANSWER" '"error":"/home/ana2/notas/plan\.md no está en este ordenador"'

echo "Un fichero que el ordenador no deja ver"
if [ "$(id -u)" = 0 ]; then
    echo "  --   no se prueba como root: los permisos de una carpeta no lo paran"
else
    # Una carpeta sin permisos falla como la protección de privacidad de macOS: no se puede
    # mirar dentro, aunque el fichero esté.
    mkdir -p "$HOME/privado"
    touch "$HOME/privado/plan.md"
    chmod 000 "$HOME/privado"
    ask "$(reveal /home/ana/privado/plan.md /home/ana)"
    expect "…en Linux, dice que falta permiso, no que no está" "$ANSWER" '^\{"ok":false,"error":"Este ordenador no deja ver ~/privado/plan\.md: falta permiso sobre su carpeta"\}$'
    expect "…y no abre nada" "[$(cat "$T/log/xdg-open" "$T/log/open" 2>/dev/null)]" '^\[\]$'
    FAKE_OS=Darwin ask "$(reveal /home/ana/privado/plan.md /home/ana)"
    expect "…en macOS, dice dónde se da el permiso al navegador" "$ANSWER" '^\{"ok":false,"error":"macOS no deja a este navegador ver ~/privado/plan\.md: dale acceso en Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas"\}$'
    expect "…y no abre nada" "[$(cat "$T/log/xdg-open" "$T/log/open" 2>/dev/null)]" '^\[\]$'
    chmod 700 "$HOME/privado"
fi

echo "Mensajes que no son una orden suya"
ask 'esto no es json'
expect "Un mensaje que no es JSON da un error" "$ANSWER" '^\{"ok":false,"error":"[^"]+"\}$'
expect "…bien enmarcado" "$FRAMED" '^sí$'
ask '{"type":"reveal","path":"notas/plan.md"}'
expect "Una ruta relativa da un error" "$ANSWER" '^\{"ok":false,"error":"[^"]+"\}$'
expect "…y no abre nada" "[$(cat "$T/log/xdg-open" 2>/dev/null)]" '^\[\]$'
ask '{"type":"borrar"}'
expect "Una orden que no conoce da un error" "$ANSWER" '^\{"ok":false,"error":"[^"]+"\}$'

echo "Sin xdg-open, en Linux"
HELPER_PATH="$(minimal_path sin-xdg-open)" ask "$(reveal /home/ana/Dropbox/notas/plan.md /home/ana)"
expect "…dice que este ordenador no tiene xdg-open" "$ANSWER" '"error":"Este ordenador no tiene xdg-open'

echo "Sin jq"
if [ -x /opt/homebrew/bin/jq ] || [ -x /usr/local/bin/jq ]; then
    echo "  --   no se prueba aquí: el ayudante encuentra el jq de /opt/homebrew/bin o /usr/local/bin"
else
    HELPER_PATH="$(minimal_path sin-jq)" ask '{"type":"ping"}'
    expect "…contesta el error fijo que dice que falta jq" "$ANSWER" '^\{"ok":false,"error":"Falta jq en este ordenador[^"]*"\}$'
    expect "…bien enmarcado" "$FRAMED" '^sí$'
fi

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
