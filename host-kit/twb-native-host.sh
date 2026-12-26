#!/bin/bash
# El ayudante de native messaging de la extensión de twb: «Abrir carpeta» en el ordenador
# donde se usa el panel. Chrome (o Chromium, Brave, Edge) lo arranca para cada mensaje de la
# extensión, con el manifiesto que install.sh pone en NativeMessagingHosts cuando la extensión
# está activada en la máquina (Ajustes › Extensión). Lee un mensaje, contesta uno y termina.
#
# Cada mensaje son 4 bytes con la longitud (en el orden de la máquina) y luego el JSON en UTF-8.
#   {"type":"ping"}                                   → {"ok":true,"machine":"<nombre>"}
#   {"type":"reveal","path":"/home/ana/x/f.md","home":"/home/ana"}
#       → abre la carpeta que tiene el fichero (o la carpeta): bajo "home" (el de su máquina) se
#         busca en el home de aquí; fuera de él, en la misma ruta. En macOS, Finder con el
#         fichero seleccionado (open -R); en Linux, la carpeta con xdg-open, nunca el fichero
#         (lo abriría con su aplicación).
#   {"type":"reveal","path":"/home/ana/x","home":"/home/ana","open":true}
#       → una carpeta se abre ella misma, con su contenido (open, o xdg-open de la carpeta),
#         no seleccionada en la de arriba. Con un fichero, "open" no cambia nada.
#       → {"ok":true,"machine":"<nombre>"} o {"ok":false,"error":"<por qué, en español>"}
#
# Chrome abierto desde el Dock de macOS da un PATH mínimo, sin Homebrew: se añaden sus rutas.

set -u
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
# Bytes, no caracteres: la longitud de un mensaje es la de sus bytes.
export LC_ALL=C

# Escribe un mensaje: su longitud en 4 bytes (little-endian, el orden de las máquinas de twb) y el JSON.
send() {
    local json=$1
    local n=${#json}
    printf "\\$(printf %03o $((n & 255)))\\$(printf %03o $((n >> 8 & 255)))\\$(printf %03o $((n >> 16 & 255)))\\$(printf %03o $((n >> 24 & 255)))"
    printf '%s' "$json"
}

fail() { send "$(jq -nc --arg e "$1" '{ok: false, error: $e}')"; exit 0; }

machine() { hostname -s 2>/dev/null || uname -n; }

# Sin jq no se puede leer el mensaje ni escribir otra respuesta: esta va escrita a mano.
command -v jq >/dev/null 2>&1 || { send '{"ok":false,"error":"Falta jq en este ordenador: instálalo para abrir aquí las carpetas"}'; exit 0; }

# Lee el mensaje byte a byte (dd bs=1): de una tubería, dd con bloques más grandes puede leer de menos.
len="$(dd bs=1 count=4 2>/dev/null | od -An -tu4 | tr -d ' \n')"
case "$len" in '' | *[!0-9]*) fail "El ayudante de la extensión de twb no recibió ningún mensaje" ;; esac
[ "$len" -le 65536 ] || fail "El mensaje para el ayudante de la extensión de twb es demasiado largo"
msg="$(dd bs=1 count="$len" 2>/dev/null)"

type="$(printf '%s' "$msg" | jq -r 'if type == "object" then .type // "" else "" end' 2>/dev/null)" ||
    fail "El ayudante de la extensión de twb recibió un mensaje que no entiende"

case "$type" in
    ping)
        send "$(jq -nc --arg m "$(machine)" '{ok: true, machine: $m}')"
        exit 0
        ;;
    reveal) ;;
    *) fail "El ayudante de la extensión de twb no sabe hacer «${type}»" ;;
esac

# La ruta, entera y sin saltos de línea (la quitarían las sustituciones de abajo); el home, si viene.
printf '%s' "$msg" | jq -e '(.path | type == "string" and startswith("/") and (test("\n") | not)) and ((.home // "") | type == "string" and (test("\n") | not))' >/dev/null 2>&1 ||
    fail "El ayudante de la extensión de twb necesita la ruta entera del fichero"
path="$(printf '%s' "$msg" | jq -r .path)"
open="$(printf '%s' "$msg" | jq -r '.open == true')"
home="$(printf '%s' "$msg" | jq -r '.home // ""')"
home="${home%/}"

# Bajo el home de su máquina, se busca en el de aquí; fuera de él, tal cual.
if [ -n "$home" ] && { [ "$path" = "$home" ] || [ "${path#"$home"/}" != "$path" ]; }; then
    here="$HOME${path#"$home"}"
else
    here="$path"
fi

shown="$here"
case "$here" in
    "$HOME") shown="~" ;;
    "$HOME"/*) shown="~/${here#"$HOME"/}" ;;
esac
if [ ! -e "$here" ]; then
    # [ -e ] también falla si no se puede mirar en su carpeta: la privacidad de macOS
    # (Operation not permitted, contada al navegador que arrancó el ayudante) o sus permisos.
    case "$(ls -d -- "$here" 2>&1)" in
        *"Operation not permitted"* | *"Permission denied"*)
            if [ "$(uname)" = Darwin ]; then
                fail "macOS no deja a este navegador ver $shown: dale acceso en Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas"
            fi
            fail "Este ordenador no deja ver $shown: falta permiso sobre su carpeta" ;;
    esac
    fail "$shown no está en este ordenador"
fi

# Con "open", una carpeta se abre ella misma; si no (o es un fichero), se enseña en la de arriba.
inside=no
[ "$open" = true ] && [ -d "$here" ] && inside=yes
if [ "$(uname)" = Darwin ]; then
    # En macOS, una carpeta con extensión es un paquete (Foo.app, Tienda.xcodeproj): open
    # arrancaría su aplicación, así que se enseña seleccionada en la de arriba.
    case "${here##*/}" in .*) ;; *.*) inside=no ;; esac
    if [ "$inside" = yes ]; then
        out="$(open "$here" 2>&1)" || fail "${out:-open no pudo abrir $shown}"
    else
        out="$(open -R "$here" 2>&1)" || fail "${out:-open no pudo mostrar $shown}"
    fi
else
    command -v xdg-open >/dev/null 2>&1 || fail "Este ordenador no tiene xdg-open para abrir $shown"
    if [ "$inside" = yes ]; then
        dir="$here"
    else
        dir="${here%/*}"
        [ -n "$dir" ] || dir=/
    fi
    # Aparte y sin la salida del ayudante, que es la tubería de Chrome: algunos gestores de
    # ficheros siguen pegados a quien los arrancó, y Chrome cierra el ayudante al contestar.
    if command -v setsid >/dev/null 2>&1; then
        setsid xdg-open "$dir" </dev/null >/dev/null 2>&1 &
    else
        nohup xdg-open "$dir" </dev/null >/dev/null 2>&1 &
    fi
fi
send "$(jq -nc --arg m "$(machine)" '{ok: true, machine: $m}')"
