#!/usr/bin/env bash
# Prepara una máquina (macOS, Linux o WSL) para tmux-web-bridge desde un clon del repo.
# Se ejecuta una vez; después se actualiza desde el panel (menú de la máquina, o el aviso de
# versión nueva), o a mano con `git fetch --tags && git checkout vX.Y.Z` en el clon.
#
#   git clone https://github.com/SantiagoSchez/tmux-web-bridge.git ~/tmux-web-bridge
#   ~/tmux-web-bridge/host-kit/install.sh --hub https://servidor --host wsl --token SECRETO
#
# Los scripts se quedan en el clon (así actualizar el clon los pone al día) y se llaman allí:
# fuera de él no se enlaza nada. Lo que toca fuera:
#   ~/.tmux.conf                        un bloque marcado con el source-file -q del tmux.conf del
#                                       kit (hooks, atajos, ratón); el panel lo quita al desinstalar
#   ~/.claude/settings.json             hooks y status line de Claude Code, que apuntan al clon
#                                       (se fusionan, con copia)
#   ~/.gemini/config/hooks.json         solo si agy (Antigravity CLI) está instalado: la entrada
#                                       «tmux-web-bridge» con sus hooks, que apuntan al clon (las
#                                       demás entradas se dejan; con copia)
#   ~/.gemini/antigravity-cli/settings.json  solo con agy: su statusLine apunta al clon (los
#                                       demás ajustes se dejan; con copia)
#   ~/.copilot/hooks/tmux-web-bridge.json  solo si Copilot CLI está instalado: un fichero propio
#                                       con sus hooks, que apuntan al clon (Copilot carga todos
#                                       los de esa carpeta; nada más de ~/.copilot se toca). En
#                                       vez de ~/.copilot, la carpeta de $COPILOT_HOME si está, que
#                                       se recuerda en ~/.config/tmux-web-bridge/copilot-dir; al
#                                       cambiar de carpeta, el fichero se quita de la de antes
#   <skills>/twb-orchestrate/SKILL.md   una copia de la skill del kit para repartir trabajo entre
#                                       agentes: en <config de Claude Code>/skills y, solo si
#                                       están, en ~/.gemini/config/skills (agy) y ~/.copilot/skills
#                                       (o las de $COPILOT_HOME). Una con ese nombre que no sea del
#                                       kit se deja
#   ~/.config/tmux-web-bridge/notify.env  URL, id y token de esta máquina (no va al repo)
#   hooks de git post-merge, post-rewrite y post-checkout del clon: tras cada pull o checkout
#   vuelven a ejecutar este script (recarga el tmux.conf y pone al día los hooks de Claude Code,
#   de agy y de Copilot CLI si han cambiado)
#
# El source-file usa ~ y -q: si ~/.tmux.conf vive en unos dotfiles compartidos entre máquinas
# (Dropbox), vale en todas las que tengan el clon en el mismo sitio de su $HOME, y no da error
# en las que no lo tengan.
#
# Los kits anteriores enlazaban los scripts en ~/.scripts y ~/.claude/scripts: esos enlaces se
# quitan (y vuelve lo que hubiera antes, si quedó su copia .bak), salvo en una carpeta
# compartida (enlazada a otro sitio), donde otra máquina con el kit viejo aún los usa.
#
# Opciones:
#   --hub URL --host ID --token TOKEN   escribe notify.env (van juntas; sin ellas se conserva)
#   --claude-dir DIR  configuración de Claude Code (por defecto $CLAUDE_CONFIG_DIR o ~/.claude);
#                   se recuerda en ~/.config/tmux-web-bridge/claude-dir para los hooks de git
#   --skip-tmux     no toca ~/.tmux.conf
#   --skip-claude   no toca ~/.claude, ~/.gemini ni los hooks ni la skill de Copilot CLI (hooks,
#                   status line y skills de los agentes)
#   --browser-extension     descarga la extensión de twb de la release del kit en
#                   ~/.local/share/tmux-web-bridge/browser-extension (para «Cargar descomprimida» en
#                   Chrome) y la pone al día en cada actualización; se recuerda en
#                   ~/.config/tmux-web-bridge/browser-extension. Lo activa el panel (Ajustes › Extensión)
#                   Con ella, también registra en cada navegador Chromium con perfil (Chrome,
#                   Chromium, Brave, Edge) el ayudante de «Abrir carpeta» en este ordenador:
#                   <navegador>/NativeMessagingHosts/tmux_web_bridge.host.json, que llama a
#                   host-kit/twb-native-host.sh del clon
#   --no-browser-extension  deja de ponerla al día (la carpeta se queda) y quita el ayudante
#   --check         solo comprueba la conexión con el servidor central
#   --quiet         solo cuenta lo que cambia (lo usan los hooks de git)
#
# Con TWB_NO_TMUX_RELOAD=1 no recarga el tmux en marcha: el panel, al actualizar el kit, lo
# recarga él por el socket de tmux de la máquina (aquí sería siempre el de por defecto).

set -euo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONF_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/tmux-web-bridge"
ENV_FILE="$CONF_DIR/notify.env"
CLAUDE_DIR_FILE="$CONF_DIR/claude-dir"
COPILOT_DIR_FILE="$CONF_DIR/copilot-dir"
EXT_FILE="$CONF_DIR/browser-extension"
# El de la extensión antes de llamarse extensión de twb: se migra una vez (ver más abajo).
OLD_EXT_FILE="$CONF_DIR/trello-extension"
HUB="" HOST_ID="" TOKEN="" CLAUDE_DIR="" SKIP_TMUX=0 SKIP_CLAUDE=0 CHECK_ONLY=0 QUIET=0 EXT=""
STAMP="$(date +%Y%m%d-%H%M%S)"

say() { printf '\033[1;35m›\033[0m %s\n' "$*"; }
same() { [ "$QUIET" = 1 ] || say "$@"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31m✗\033[0m %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
    case "$1" in
        --hub) HUB="${2:-}"; shift 2 ;;
        --host) HOST_ID="${2:-}"; shift 2 ;;
        --token) TOKEN="${2:-}"; shift 2 ;;
        --claude-dir) CLAUDE_DIR="${2:-}"; shift 2 ;;
        --skip-tmux) SKIP_TMUX=1; shift ;;
        --skip-claude) SKIP_CLAUDE=1; shift ;;
        --browser-extension) EXT=on; shift ;;
        --no-browser-extension) EXT=off; shift ;;
        --check) CHECK_ONLY=1; shift ;;
        --quiet) QUIET=1; shift ;;
        -h|--help) sed -n '2,/^$/p' "$0"; exit 0 ;;
        *) die "Opción desconocida: $1" ;;
    esac
done
[ -z "$HUB$HOST_ID$TOKEN" ] || { [ -n "$HUB" ] && [ -n "$HOST_ID" ] && [ -n "$TOKEN" ]; } || die "--hub, --host y --token van juntos"

check_hub() {
    # shellcheck disable=SC1090
    . "$ENV_FILE"
    [ -n "${HUB_URL:-}" ] || die "Falta HUB_URL en $ENV_FILE"
    local code
    # Un cuerpo vacío con el token bueno da 400 (autenticado); con uno malo, 401.
    code="$(curl -s -o /dev/null -w '%{http_code}' -m 8 -X POST -H "Authorization: Bearer ${NOTIFY_TOKEN:-}" \
        -H 'Content-Type: application/json' --data '{}' "${HUB_URL%/}/api/notify" || true)"
    case "$code" in
        400) say "Servidor central accesible y token correcto ($HUB_URL)" ;;
        401) die "El servidor central rechaza el token (revisa NOTIFY_TOKEN)" ;;
        000) die "No se puede conectar con $HUB_URL (¿Tailscale activo?)" ;;
        *) warn "Respuesta inesperada del servidor central: HTTP $code" ;;
    esac
}

if [ "$CHECK_ONLY" = 1 ]; then
    [ -f "$ENV_FILE" ] || die "Falta $ENV_FILE: ejecuta antes install.sh --hub ... --host ... --token ..."
    check_hub
    exit 0
fi

# ------------------------------------------------------------ requisitos
command -v tmux >/dev/null || die "tmux no está instalado"
command -v jq >/dev/null || die "Falta jq (brew install jq / sudo apt install jq)"
command -v curl >/dev/null || die "Falta curl"
TMUX_VER="$(tmux -V | grep -oE '[0-9]+\.[0-9]+' | head -1)"
awk -v v="$TMUX_VER" 'BEGIN { exit !(v + 0 >= 3.2) }' || die "Hace falta tmux 3.2 o posterior (tienes $TMUX_VER)"

# Ruta de $2 relativa a la carpeta $1 (las dos absolutas y sin enlaces).
relpath() {
    local from="$1" to="$2" up=""
    while [ "$from" != / ] && [ "${to#"$from"/}" = "$to" ]; do
        from="$(dirname "$from")"
        up="../$up"
    done
    if [ "$from" = / ]; then printf '%s%s\n' "$up" "${to#/}"; else printf '%s%s\n' "$up" "${to#"$from"/}"; fi
}

# ~/algo en vez de /home/usuario/algo, para lo que se escribe en ficheros compartidos.
tilde() { case "$1" in "$HOME"/*) printf '~/%s\n' "${1#"$HOME"/}" ;; *) printf '%s\n' "$1" ;; esac; }

# Si una ruta pasa por una carpeta enlazada a otro sitio (unos dotfiles compartidos).
shared_dir() { [ "$(cd -P "$(dirname "$1")" 2>/dev/null && pwd)" != "$(cd "$(dirname "$1")" 2>/dev/null && pwd -L)" ]; }

# Quita un enlace de un kit anterior (uno que apunte a un tmux-web-bridge/host-kit/<nombre>) y
# devuelve a su sitio la copia .bak más reciente de lo que había antes. En una carpeta compartida
# no lo toca: otra máquina con el kit viejo lo usa.
unlink_old() {
    local dst="$1" bak
    [ -L "$dst" ] || return 0
    case "$(readlink "$dst")" in *tmux-web-bridge/host-kit/*) ;; *) return 0 ;; esac
    if shared_dir "$dst"; then
        same "Enlace de un kit anterior en una carpeta compartida, se deja: $dst"
        return 0
    fi
    rm -f "$dst"
    bak="$(ls -1d "$dst".bak.* 2>/dev/null | sort | tail -n 1 || true)"
    if [ -n "$bak" ]; then
        mv "$bak" "$dst"
        say "Quitado el enlace del kit anterior, y vuelve lo que había: $dst"
    else
        say "Quitado el enlace del kit anterior: $dst"
    fi
}

# Las rutas a los scripts del kit, para lo que se escribe en ficheros que lee una shell (hooks y
# status line de Claude Code): "$HOME/…" bajo el HOME, para que valga en unos dotfiles compartidos.
case "$KIT" in *[\"\$\`\\]*) die "La ruta del kit tiene caracteres que no admite: $KIT" ;; esac
case "$KIT" in "$HOME"/*) KIT_REF="\$HOME/${KIT#"$HOME"/}" ;; *) KIT_REF="$KIT" ;; esac

# ------------------------------------------------------------ scripts
chmod +x "$KIT/tmux-window-title.sh" "$KIT/tmux-spaces.sh" "$KIT/statusline.sh" "$KIT/twb-native-host.sh" "$KIT/twb-agent.sh" "$KIT/agy-hook.sh" "$KIT/agy-statusline.sh" "$KIT/copilot-hook.sh"
unlink_old "$HOME/.scripts/tmux-window-title.sh"
unlink_old "$HOME/.scripts/tmux-spaces.sh"

# ------------------------------------------------------------ notify.env
mkdir -p "$CONF_DIR"
if [ -n "$HUB" ]; then
    [ -f "$ENV_FILE" ] && cp "$ENV_FILE" "$ENV_FILE.bak.$STAMP"
    (
        umask 077
        cat > "$ENV_FILE" <<EOF
# Generado por tmux-web-bridge/host-kit/install.sh ($STAMP)
HUB_URL=$HUB
HOST_ID=$HOST_ID
NOTIFY_TOKEN=$TOKEN
EOF
    )
    say "Configuración escrita: $ENV_FILE"
elif [ ! -f "$ENV_FILE" ]; then
    (umask 077; cp "$KIT/notify.env.example" "$ENV_FILE")
    warn "Edita $ENV_FILE (HUB_URL, HOST_ID, NOTIFY_TOKEN) para activar las notificaciones"
fi
chmod 600 "$ENV_FILE"

# ------------------------------------------------------------ tmux
if [ "$SKIP_TMUX" = 0 ]; then
    TMUX_CONF="$HOME/.tmux.conf"
    [ -f "$TMUX_CONF" ] || [ ! -f "$HOME/.config/tmux/tmux.conf" ] || TMUX_CONF="$HOME/.config/tmux/tmux.conf"
    # Un bloque marcado, para que el panel lo encuentre y lo quite al desinstalar. Va donde ya
    # estuviera (el bloque, o la línea suelta de instalaciones anteriores, que se cambia por él):
    # si lo has movido (antes de tpm, por ejemplo), ahí se queda. Si no hay ninguno, al final.
    BEGIN_MARK="# >>> tmux-web-bridge: lo pone y lo quita el kit (host-kit/install.sh)"
    END_MARK="# <<< tmux-web-bridge"
    LINE="source-file -q $(tilde "$KIT")/tmux.conf"
    tmp="$(mktemp)"
    if [ -f "$TMUX_CONF" ]; then
        awk -v b="$BEGIN_MARK" -v e="$END_MARK" -v l="$LINE" '
            function put() { if (!done) { print b; print l; print e; done = 1 } }
            $0 == b { put(); skip = 1; next }
            skip { if ($0 == e) skip = 0; next }
            /^# tmux-web-bridge: estados de Claude/ { next }
            /^source-file (-q )?.*tmux-web-bridge.*tmux\.conf$/ { put(); next }
            { print }
        ' "$TMUX_CONF" > "$tmp"
    fi
    if ! grep -qxF "$BEGIN_MARK" "$tmp"; then
        # Sin líneas vacías al final, y el bloque después de una.
        while [ -s "$tmp" ] && [ -z "$(tail -n 1 "$tmp")" ]; do sed -i.x '$d' "$tmp" && rm -f "$tmp.x"; done
        { [ -s "$tmp" ] && echo; printf '%s\n%s\n%s\n' "$BEGIN_MARK" "$LINE" "$END_MARK"; } >> "$tmp"
    fi
    if [ -f "$TMUX_CONF" ] && cmp -s "$tmp" "$TMUX_CONF"; then
        same "$TMUX_CONF ya carga el kit"
    else
        copy=""
        if [ -f "$TMUX_CONF" ]; then
            cp "$TMUX_CONF" "$TMUX_CONF.bak.$STAMP"
            copy=" (copia: $TMUX_CONF.bak.$STAMP)"
        fi
        # cat y no mv: si es un enlace (dotfiles), sigue siéndolo.
        cat "$tmp" > "$TMUX_CONF"
        say "$TMUX_CONF carga el kit: $LINE$copy"
    fi
    rm -f "$tmp"
    # list-sessions y no info: sin nadie conectado, info falla en tmux 3.2a a 3.5a.
    if [ "${TWB_NO_TMUX_RELOAD:-0}" != 1 ] && tmux list-sessions >/dev/null 2>&1; then
        tmux source-file "$KIT/tmux.conf" && same "Cargado en el tmux en marcha"
    fi
fi

# ------------------------------------------------------------ Claude Code
if [ "$SKIP_CLAUDE" = 0 ]; then
    # Se recuerda el directorio: una actualización sin CLAUDE_CONFIG_DIR (el hook de git, el panel)
    # no debe acabar escribiendo en el ~/.claude de otro Claude de la misma cuenta.
    [ -n "$CLAUDE_DIR" ] || [ ! -f "$CLAUDE_DIR_FILE" ] || CLAUDE_DIR="$(cat "$CLAUDE_DIR_FILE")"
    [ -n "$CLAUDE_DIR" ] || CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
    CLAUDE_DIR="${CLAUDE_DIR%/}"
    case "$CLAUDE_DIR" in "~/"*) CLAUDE_DIR="$HOME/${CLAUDE_DIR#"~/"}" ;; esac
    if [ "$CLAUDE_DIR" = "$HOME/.claude" ]; then
        rm -f "$CLAUDE_DIR_FILE"
    elif [ "$(cat "$CLAUDE_DIR_FILE" 2>/dev/null)" != "$CLAUDE_DIR" ]; then
        printf '%s\n' "$CLAUDE_DIR" > "$CLAUDE_DIR_FILE"
        say "Configuración de Claude Code en $CLAUDE_DIR (recordado en $CLAUDE_DIR_FILE)"
    fi
    unlink_old "$CLAUDE_DIR/scripts/statusline.sh"
    SETTINGS="$CLAUDE_DIR/settings.json"
    STATUSLINE="\"$KIT_REF/statusline.sh\""
    mkdir -p "$CLAUDE_DIR"
    [ -f "$SETTINGS" ] || echo '{}' > "$SETTINGS"
    # Quita los hooks anteriores de tmux-window-title.sh y añade los del kit (idempotente),
    # con la ruta del clon, y apunta la status line al script del kit.
    tmp="$(mktemp)"
    jq --slurpfile kit "$KIT/claude-hooks.json" --arg statusline "$STATUSLINE" --arg kitref "$KIT_REF" '
        .hooks = (.hooks // {})
        | reduce ($kit[0].hooks | walk(if type == "string" then gsub("@KIT@"; $kitref) else . end) | to_entries[]) as $e (.;
            .hooks[$e.key] = (
                ((.hooks[$e.key] // [])
                  | map(select(((.hooks // []) | map(.command // "") | any(test("tmux-window-title\\.sh"))) | not)))
                + $e.value))
        | .statusLine = { type: "command", command: $statusline, padding: 0 }
    ' "$SETTINGS" > "$tmp"
    # Se compara el contenido, no el formato: si ya estaban (aunque en otro orden), no se reescribe.
    if [ "$(jq -S . "$tmp")" = "$(jq -S . "$SETTINGS")" ]; then
        rm -f "$tmp"
        same "Hooks y status line de Claude Code ya al día"
    else
        cp "$SETTINGS" "$SETTINGS.bak.$STAMP"
        # cat y no mv: si settings.json es un enlace (dotfiles), sigue siéndolo.
        cat "$tmp" > "$SETTINGS"
        rm -f "$tmp"
        say "Hooks y status line de Claude Code en $SETTINGS (copia: $SETTINGS.bak.$STAMP)"
    fi
fi

# ------------------------------------------------------------ agy (Antigravity CLI)
# Solo donde agy está: en el PATH o con su carpeta ~/.gemini/antigravity-cli (el PATH de un hook
# de git o del panel puede no tenerlo). ~/.gemini es de agy y de las demás herramientas del dueño:
# sin agy no se crea nada, y con él solo se toca la entrada «tmux-web-bridge» de
# config/hooks.json y la statusLine de antigravity-cli/settings.json, con copia antes de cambiar
# un fichero que ya existía y sin reescribirlo si no hay nada nuevo.
GEMINI_DIR="$HOME/.gemini"
AGY_HOOKS="$GEMINI_DIR/config/hooks.json"
AGY_SETTINGS="$GEMINI_DIR/antigravity-cli/settings.json"
AGY_ENTRY="tmux-web-bridge"

# agy_put <fichero> <nuevo> <qué>: deja <nuevo> en <fichero> si su contenido (no su formato) es otro.
agy_put() {
    local file="$1" new="$2" what="$3" copy=""
    if [ -f "$file" ] && [ "$(jq -S . "$new")" = "$(jq -S . "$file" 2>/dev/null)" ]; then
        rm -f "$new"
        same "$what de agy ya al día"
        return 0
    fi
    if [ -f "$file" ]; then
        cp "$file" "$file.bak.$STAMP"
        copy=" (copia: $file.bak.$STAMP)"
    fi
    mkdir -p "$(dirname "$file")"
    # cat y no mv: si es un enlace (dotfiles), sigue siéndolo.
    cat "$new" > "$file"
    rm -f "$new"
    say "$what de agy en $file$copy"
}

# agy_edit <fichero> <qué> <opciones de jq...>: el fichero (o {} si no existe o está vacío) pasado
# por el filtro de jq. Un fichero que no es JSON se deja: se avisa por la salida normal.
agy_edit() {
    local file="$1" what="$2" new src
    shift 2
    new="$(mktemp)"
    src="$file"
    [ -s "$file" ] || { src="$(mktemp)"; echo '{}' > "$src"; }
    if jq "$@" "$src" > "$new" 2>/dev/null && [ -s "$new" ]; then
        agy_put "$file" "$new" "$what"
    else
        rm -f "$new"
        say "Aviso: $file no se pudo leer como JSON (o no es lo que agy espera): no se toca"
    fi
    [ "$src" = "$file" ] || rm -f "$src"
}

if [ "$SKIP_CLAUDE" = 0 ] && { command -v agy >/dev/null 2>&1 || [ -d "$GEMINI_DIR/antigravity-cli" ]; }; then
    # La entrada se sustituye entera (los hooks de otra versión del kit se van con ella).
    agy_edit "$AGY_HOOKS" "Hooks" --slurpfile kit "$KIT/agy-hooks.json" --arg kitref "$KIT_REF" --arg name "$AGY_ENTRY" '
        .[$name] = ($kit[0] | walk(if type == "string" then gsub("@KIT@"; $kitref) else . end))'
    agy_edit "$AGY_SETTINGS" "Status line" --arg statusline "\"$KIT_REF/agy-statusline.sh\"" '
        .statusLine = { type: "command", command: $statusline }'
fi

# ------------------------------------------------------------ Copilot CLI
# Solo donde Copilot CLI está: en el PATH (también en ~/.local/bin, que el PATH de un hook de git
# o del panel puede no tener) o con su carpeta. Copilot carga todos los *.json de la carpeta hooks
# de la suya, así que el kit tiene el suyo, tmux-web-bridge.json, y de Copilot no toca nada más que
# su skill, más abajo: se sustituye entero y se borra al desinstalar.
#
# Su carpeta es la de COPILOT_HOME, si no la recordada en copilot-dir, si no ~/.copilot. El panel
# pasa el COPILOT_HOME del tmux de la máquina; aquí no se pregunta a tmux (sería el del socket por
# defecto). Se recuerda para las actualizaciones que no la tienen (el hook de git).

# copilot_path <ruta>: sin la / final y con ~/ expandido; nada si no es absoluta (cada panel
# resolvería una relativa desde su carpeta).
copilot_path() {
    local dir="${1%/}"
    case "$dir" in "~/"*) dir="$HOME/${dir#"~/"}" ;; esac
    case "$dir" in /*) printf '%s\n' "$dir" ;; esac
}
COPILOT_WAS="$(cat "$COPILOT_DIR_FILE" 2>/dev/null || true)"
[ -n "$COPILOT_WAS" ] || COPILOT_WAS="$HOME/.copilot"
COPILOT_DIR="$(copilot_path "${COPILOT_HOME:-}")"
[ -n "$COPILOT_DIR" ] || COPILOT_DIR="$COPILOT_WAS"
COPILOT_HOOKS="$COPILOT_DIR/hooks/tmux-web-bridge.json"
if [ "$SKIP_CLAUDE" = 0 ] && { command -v copilot >/dev/null 2>&1 || [ -x "$HOME/.local/bin/copilot" ] || [ -d "$COPILOT_DIR" ]; }; then
    # Al cambiar de carpeta, el fichero del kit (solo suyo) se va de la de antes, salvo que sea de
    # unos dotfiles compartidos: otra máquina lo usa.
    old="$COPILOT_WAS/hooks/tmux-web-bridge.json"
    if [ "$COPILOT_DIR" != "$COPILOT_WAS" ] && { [ -f "$old" ] || [ -L "$old" ]; }; then
        if [ -L "$old" ] || shared_dir "$old"; then
            same "Hooks de Copilot CLI de antes en una carpeta compartida, se dejan: $old"
        else
            rm -f "$old"
            say "Quitados los hooks de Copilot CLI de $old"
        fi
    fi
    if [ "$COPILOT_DIR" = "$HOME/.copilot" ]; then
        rm -f "$COPILOT_DIR_FILE"
    elif [ "$(cat "$COPILOT_DIR_FILE" 2>/dev/null || true)" != "$COPILOT_DIR" ]; then
        printf '%s\n' "$COPILOT_DIR" > "$COPILOT_DIR_FILE"
        say "Carpeta de Copilot CLI en $COPILOT_DIR (recordada en $COPILOT_DIR_FILE)"
    fi
    new="$(mktemp)"
    jq --arg kitref "$KIT_REF" 'walk(if type == "string" then gsub("@KIT@"; $kitref) else . end)' "$KIT/copilot-hooks.json" > "$new"
    if [ -f "$COPILOT_HOOKS" ] && [ "$(jq -S . "$new")" = "$(jq -S . "$COPILOT_HOOKS" 2>/dev/null)" ]; then
        rm -f "$new"
        same "Hooks de Copilot CLI ya al día"
    else
        mkdir -p "$(dirname "$COPILOT_HOOKS")"
        cat "$new" > "$COPILOT_HOOKS"
        rm -f "$new"
        say "Hooks de Copilot CLI en $COPILOT_HOOKS"
    fi
fi

# ------------------------------------------------------------ skill twb-orchestrate
# Cómo repartir trabajo entre agentes, en la carpeta de skills de cada agente que está. Una copia
# y no un enlace: unos dotfiles pueden llevar esas carpetas a máquinas con el clon en otra ruta.
# La línea «Installed by the tmux-web-bridge kit» la marca como del kit: una con el mismo nombre
# sin ella es del dueño y se deja.
SKILL_SRC="$KIT/skills/twb-orchestrate/SKILL.md"
SKILL_MARK='Installed by the tmux-web-bridge kit'

# write_skill <destino>: la skill queda entera o lo que había no se toca. Se escribe al lado y se
# mueve; si el destino es un enlace, se mueve sobre su final y el enlace se queda.
write_skill() {
    local file="$1" link new
    while [ -L "$file" ]; do
        link="$(readlink "$file")"
        case "$link" in /*) file="$link" ;; *) file="$(dirname "$file")/$link" ;; esac
    done
    new="$file.new.$$"
    mkdir -p "$(dirname "$file")" 2>/dev/null && cat "$SKILL_SRC" 2>/dev/null > "$new" && mv -f "$new" "$file" 2>/dev/null && return 0
    rm -f "$new" 2>/dev/null || true
    return 1
}

# put_skill <carpeta de skills de un agente>. Una que no se puede escribir (un enlace a una carpeta
# que ya no está, de solo lectura, un fichero en su sitio) se avisa y la instalación sigue.
put_skill() {
    local dst="$1/twb-orchestrate/SKILL.md"
    if [ -e "$dst" ] || [ -L "$dst" ]; then
        if ! grep -qF "$SKILL_MARK" "$dst" 2>/dev/null; then
            say "Skill twb-orchestrate tuya en $(tilde "$dst"), se deja"
            return 0
        fi
        if cmp -s "$SKILL_SRC" "$dst"; then
            same "Skill twb-orchestrate ya al día en $(tilde "$dst")"
            return 0
        fi
    fi
    if write_skill "$dst"; then
        say "Skill twb-orchestrate en $(tilde "$dst")"
    else
        say "Aviso: no se pudo escribir la skill twb-orchestrate en $(tilde "$dst"): revisa esa carpeta"
    fi
}

# drop_skill <carpeta de skills>: quita la del kit, salvo de una carpeta compartida.
drop_skill() {
    local dst="$1/twb-orchestrate/SKILL.md"
    [ -f "$dst" ] && [ ! -L "$dst" ] && grep -qF "$SKILL_MARK" "$dst" && ! shared_dir "$dst" || return 0
    if ! rm -f "$dst" 2>/dev/null; then
        say "Aviso: no se pudo quitar la skill twb-orchestrate de $(tilde "$dst"): bórrala a mano"
        return 0
    fi
    rmdir "$(dirname "$dst")" 2>/dev/null || true
    say "Quitada la skill twb-orchestrate de $(tilde "$dst")"
}

if [ "$SKIP_CLAUDE" = 0 ]; then
    put_skill "$CLAUDE_DIR/skills"
    if command -v agy >/dev/null 2>&1 || [ -d "$GEMINI_DIR/antigravity-cli" ]; then
        put_skill "$GEMINI_DIR/config/skills"
    fi
    if command -v copilot >/dev/null 2>&1 || [ -x "$HOME/.local/bin/copilot" ] || [ -d "$COPILOT_DIR" ]; then
        put_skill "$COPILOT_DIR/skills"
        # Al cambiar de carpeta, la del kit se va de la de antes, como sus hooks.
        if [ "$COPILOT_DIR" != "$COPILOT_WAS" ]; then drop_skill "$COPILOT_WAS/skills"; fi
    fi
fi

# ------------------------------------------------------------ extensión de twb
# La de la release del kit (su VERSION), del .zip que el workflow de la release adjunta a
# cada una. Se sustituye la carpeta entera, en el mismo sitio: Chrome la carga por su ruta.
# Un fallo (sin red, release sin el .zip todavía) no para el resto: se reintenta la próxima vez.
EXT_DEFAULT_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/tmux-web-bridge/browser-extension"
# Antes era la extensión de Trello, en otra carpeta: una máquina que la tenía activada pasa a
# esta, en su carpeta nueva, y se avisa una vez (el fichero de antes se borra). La carpeta de
# antes se queda: Chrome la sigue cargando hasta que la quites.
if [ -f "$OLD_EXT_FILE" ]; then
    OLD_EXT_DIR="$(cat "$OLD_EXT_FILE")"
    rm -f "$OLD_EXT_FILE"
    if [ ! -f "$EXT_FILE" ] && [ "$EXT" != off ]; then
        printf '%s\n' "$EXT_DEFAULT_DIR" > "$EXT_FILE"
        say "La extensión de Trello ahora es la extensión de twb, en $EXT_DEFAULT_DIR. En chrome://extensions quita la de antes, carga esa carpeta con «Cargar descomprimida» y vuelve a poner sus opciones (la dirección del panel y el token). La carpeta de antes ($OLD_EXT_DIR) se queda: bórrala cuando quieras."
    fi
fi
if [ "$EXT" = on ]; then
    printf '%s\n' "$EXT_DEFAULT_DIR" > "$EXT_FILE"
elif [ "$EXT" = off ] && [ -f "$EXT_FILE" ]; then
    rm -f "$EXT_FILE"
    say "La extensión de twb ya no se pone al día aquí (su carpeta se queda)"
fi
if [ -f "$EXT_FILE" ]; then
    EXT_DIR="$(cat "$EXT_FILE")"
    EXT_VERSION="$(cat "$KIT/../VERSION" 2>/dev/null || true)"
    EXT_HAVE="$(jq -r '.version // empty' "$EXT_DIR/manifest.json" 2>/dev/null || true)"
    # Solo una carpeta suya: lo que hay dentro se borra al poner la nueva.
    case "$EXT_DIR" in /*/browser-extension) EXT_OK=1 ;; *) EXT_OK=0 ;; esac
    if [ "$EXT_OK" = 0 ]; then
        warn "Carpeta de la extensión de twb inesperada en $EXT_FILE ($EXT_DIR): no se toca"
    elif [ -z "$EXT_VERSION" ]; then
        warn "Sin VERSION en el clon: no se sabe qué extensión de twb descargar"
    elif [ "$EXT_HAVE" = "$EXT_VERSION" ]; then
        same "Extensión de twb al día ($EXT_VERSION) en $EXT_DIR"
    elif ! command -v unzip >/dev/null; then
        warn "Falta unzip: no se puede poner al día la extensión de twb (sudo apt install unzip)"
    else
        # La release de la que viene el clon (un fork tiene las suyas); TWB_RELEASES_URL, para las pruebas.
        REPO_SLUG="$(git -C "$KIT" remote get-url origin 2>/dev/null | sed -nE 's#^.*github\.com[:/]([^/]+/[^/]+)$#\1#p' | sed 's/\.git$//')"
        RELEASES="${TWB_RELEASES_URL:-https://github.com/${REPO_SLUG:-SantiagoSchez/tmux-web-bridge}/releases/download}"
        ZIP_URL="$RELEASES/v$EXT_VERSION/twb-browser-extension-v$EXT_VERSION.zip"
        tmp="$(mktemp -d)"
        if curl -fsSL -m 60 -o "$tmp/ext.zip" "$ZIP_URL" && unzip -q "$tmp/ext.zip" -d "$tmp/ext" && [ -f "$tmp/ext/manifest.json" ]; then
            mkdir -p "$(dirname "$EXT_DIR")"
            rm -rf "$EXT_DIR.new"
            mv "$tmp/ext" "$EXT_DIR.new"
            rm -rf "$EXT_DIR"
            mv "$EXT_DIR.new" "$EXT_DIR"
            if [ -n "$EXT_HAVE" ]; then
                say "Extensión de twb $EXT_HAVE → $EXT_VERSION en $EXT_DIR (se recarga desde chrome://extensions o al reiniciar Chrome)"
            else
                say "Extensión de twb $EXT_VERSION en $EXT_DIR: cárgala una vez en chrome://extensions › Cargar descomprimida"
            fi
        else
            # Por la salida normal: el panel enseña lo que dice install.sh, no sus errores.
            say "Aviso: no se pudo descargar la extensión de twb $EXT_VERSION ($ZIP_URL); se reintenta en la próxima actualización"
        fi
        rm -rf "$tmp"
    fi
fi

# ------------------------------------------------------------ ayudante de la extensión de twb
# «Abrir carpeta» en el ordenador donde se usa el panel: con la extensión activada, el
# manifiesto de native messaging de twb-native-host.sh (en el clon) va a cada navegador
# Chromium con perfil en esta máquina, solo para la extensión de twb (su id sale de la clave
# de su manifest.json). Con ella desactivada, se quita. El navegador pide una ruta absoluta.
HELPER_NAME="tmux_web_bridge.host"
EXT_ID="ocdijganloemmhainajlhcphepggaihd"
if [ "$(uname -s)" = Darwin ]; then
    BROWSERS_BASE="$HOME/Library/Application Support"
    BROWSER_DIRS=("$BROWSERS_BASE/Google/Chrome" "$BROWSERS_BASE/Chromium" "$BROWSERS_BASE/BraveSoftware/Brave-Browser" "$BROWSERS_BASE/Microsoft Edge")
else
    BROWSERS_BASE="${XDG_CONFIG_HOME:-$HOME/.config}"
    BROWSER_DIRS=("$BROWSERS_BASE/google-chrome" "$BROWSERS_BASE/chromium" "$BROWSERS_BASE/BraveSoftware/Brave-Browser" "$BROWSERS_BASE/microsoft-edge")
fi
for browser in "${BROWSER_DIRS[@]}"; do
    host_json="$browser/NativeMessagingHosts/$HELPER_NAME.json"
    if [ -f "$EXT_FILE" ] && [ -d "$browser" ]; then
        tmp="$(mktemp)"
        jq -n --arg name "$HELPER_NAME" --arg path "$KIT/twb-native-host.sh" --arg origin "chrome-extension://$EXT_ID/" \
            '{name: $name, description: "twb: abre en este ordenador las carpetas de «Abrir carpeta»", path: $path, type: "stdio", allowed_origins: [$origin]}' > "$tmp"
        if [ -f "$host_json" ] && [ "$(jq -S . "$tmp")" = "$(jq -S . "$host_json" 2>/dev/null)" ]; then
            same "Ayudante de la extensión de twb al día en $browser"
        else
            mkdir -p "$(dirname "$host_json")"
            cat "$tmp" > "$host_json"
            say "Ayudante de la extensión de twb registrado en $browser"
        fi
        rm -f "$tmp"
    elif [ -f "$host_json" ]; then
        rm -f "$host_json"
        say "Ayudante de la extensión de twb quitado de $browser"
    fi
done

# ------------------------------------------------------------ hooks de git
# Tras un pull (merge, o rebase con pull.rebase) o un checkout de la release, este script
# vuelve a ejecutarse. El panel hace su checkout sin hooks y lo ejecuta él.
# Los hooks van al .git/hooks del clon y core.hooksPath se fija en el propio repo: si unos
# dotfiles definen un core.hooksPath global, git los buscaría allí y se ejecutarían tras
# cualquier pull, rebase o amend de cualquier repo (y en otra máquina esa ruta ni existe).
if git -C "$KIT" rev-parse --git-dir >/dev/null 2>&1; then
    HOOKS="$(git -C "$KIT" rev-parse --path-format=absolute --git-common-dir)/hooks"
    if [ "$(git -C "$KIT" config --local --get core.hooksPath || true)" != "$HOOKS" ]; then
        git -C "$KIT" config --local core.hooksPath "$HOOKS"
        say "Hooks de git del clon en $HOOKS (core.hooksPath del repo, no el global)"
    fi
    GLOBAL_HOOKS="$(git config --global --type=path --get core.hooksPath || true)"
    for hook in post-merge post-rewrite post-checkout; do
        path="$HOOKS/$hook"
        if [ "$hook" = post-checkout ]; then
            # Solo al cambiar de rama o commit ($3 = 1), no al sacar ficheros con git checkout -- f.
            want="#!/bin/sh
# tmux-web-bridge: aplica el kit tras cada git checkout de la release (lo instala host-kit/install.sh).
[ \"\$3\" = 1 ] || exit 0
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
exec \"$KIT/install.sh\" --quiet"
        else
            want="#!/bin/sh
# tmux-web-bridge: aplica el kit tras cada git pull (lo instala host-kit/install.sh).
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
exec \"$KIT/install.sh\" --quiet"
        fi
        # Lo que dejaron versiones anteriores en el core.hooksPath global se quita.
        if [ -n "$GLOBAL_HOOKS" ] && [ -f "$GLOBAL_HOOKS/$hook" ] && [ "$(cat "$GLOBAL_HOOKS/$hook")" = "$want" ]; then
            rm -f "$GLOBAL_HOOKS/$hook"
            say "Quitado el hook global $GLOBAL_HOOKS/$hook (se ejecutaba en todos los repos)"
        fi
        if [ -f "$path" ] && [ "$(cat "$path")" = "$want" ]; then
            same "Hook de git al día: $hook"
        else
            [ -f "$path" ] && cp "$path" "$path.bak.$STAMP"
            mkdir -p "$(dirname "$path")"
            printf '%s\n' "$want" > "$path"
            chmod +x "$path"
            say "Hook de git: $hook (tras cada pull o checkout se vuelve a aplicar el kit)"
        fi
    done
else
    warn "$KIT no está en un clon de git: instálalo desde un clon para poder actualizarlo desde el panel"
fi

# ------------------------------------------------------------ comprobación
if [ "$QUIET" = 0 ] && grep -q '^HUB_URL=https\?://' "$ENV_FILE" && ! grep -q 'example.com' "$ENV_FILE"; then
    (check_hub) || warn "Las notificaciones no funcionarán hasta que el servidor central sea accesible"
fi
same "Listo. Para actualizar: desde el panel, o git -C $(dirname "$KIT") fetch --tags && git -C $(dirname "$KIT") checkout vX.Y.Z"
