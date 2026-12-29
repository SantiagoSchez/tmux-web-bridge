#!/usr/bin/env bash
# Prueba de punta a punta de «Actualizar el kit» (server/src/kit.ts) sin tocar nada de la
# máquina: HOME, configuración de git, tmux (TMUX_TMPDIR, socket incluido) y el origen del
# clon son de una carpeta temporal que se borra al acabar (KEEP=1 la conserva).
#
# Monta un origen falso con el árbol de trabajo como release nueva (la última versión +1
# de parche), un clon del kit en la última release instalado en el HOME falso y su tmux,
# y llama a updateKit como el panel. Comprueba los errores (origen ajeno, cambios locales,
# tag inexistente) y la actualización buena, y que el tmux por defecto no se ha tocado.
#
# Uso: scripts/test-kit-update.sh   (necesita pnpm install hecho: usa el tsx de server/)

set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
TSX="$REPO/server/node_modules/.bin/tsx"
[ -x "$TSX" ] || { echo "Falta $TSX: ejecuta pnpm install" >&2; exit 1; }

# En /tmp y no en $TMPDIR: la ruta del socket de tmux tiene un límite de ~100 caracteres.
# Con su ruta física: en macOS /tmp es un enlace a /private/tmp, y el kit no toca en la
# desinstalación lo que está bajo una carpeta enlazada (la toma por compartida).
T="$(cd "$(mktemp -d /tmp/twb-kit-test.XXXXXX)" && pwd -P)"

# ------------------------------------------------------------ aislamiento
export HOME="$T/home" TMUX_TMPDIR="$T/tmux" GIT_CONFIG_GLOBAL="$T/gitconfig" GIT_CONFIG_NOSYSTEM=1
unset TMUX TMUX_PANE XDG_CONFIG_HOME CLAUDE_CONFIG_DIR COPILOT_HOME
# The default socket of the test's own TMUX_TMPDIR (where the sentinel lives): always through
# env -u TMUX -u TMUX_PANE, since a tmux with TMUX set uses that socket and ignores TMUX_TMPDIR.
tmd() { env -u TMUX -u TMUX_PANE tmux "$@"; }
# Después del aislamiento, y solo con él: un kill-server sin él cerraría el tmux de verdad.
cleanup() {
    if [ "${TMUX_TMPDIR:-}" = "$T/tmux" ]; then
        tmux -L twbkit kill-server 2>/dev/null || true
        tmd kill-server 2>/dev/null || true
        # Solo si la carpeta existe: con un TMUX_TMPDIR que no existe, tmux se va al de /tmp.
        [ ! -d "$T/reload" ] || env -u TMUX -u TMUX_PANE TMUX_TMPDIR="$T/reload" tmux kill-server 2>/dev/null || true
    fi
    if [ "${KEEP:-0}" = 1 ]; then echo "Conservado: $T"; else rm -rf "$T"; fi
}
trap cleanup EXIT
mkdir -p "$HOME" "$TMUX_TMPDIR" "$T/data"
# El PATH sin ningún agy: la máquina de quien prueba puede tenerlo (en una carpeta con más
# herramientas), y el kit solo toca ~/.gemini donde agy está. De esa carpeta se deja un
# directorio de enlaces a todo lo demás.
path_without() {  # herramienta
    local d out="" n=0 f farm IFS=:
    for d in $PATH; do
        if [ -x "$d/$1" ]; then
            n=$((n + 1)); farm="$T/pathfarm/$n"; mkdir -p "$farm"
            for f in "$d"/*; do [ "${f##*/}" = "$1" ] || ln -sf "$f" "$farm/"; done
            d="$farm"
        fi
        out="${out:+$out:}$d"
    done
    printf '%s' "$out"
}
PATH="$(path_without agy)"; export PATH
# Y sin Copilot CLI, por lo mismo: el kit solo toca ~/.copilot donde Copilot está.
PATH="$(path_without copilot)"; export PATH
git config --global user.name twb-test
git config --global user.email twb-test@example.invalid
git config --global advice.detachedHead false

# ------------------------------------------------------------ origen con una release nueva
OLD="$(git -C "$REPO" describe --tags --abbrev=0)"
IFS=. read -r MA MI PA <<<"${OLD#v}"
NEW="$MA.$MI.$((PA + 1))"
ORIGIN="$T/github/SantiagoSchez/tmux-web-bridge.git"
# --no-local: los objetos pasan por git y no se copian los ficheros del repositorio, que
# está en una carpeta de Dropbox (el clon local fallaba a veces con objetos que no existían).
git clone -q --no-local --bare "$REPO" "$ORIGIN"
git clone -q "$ORIGIN" "$T/work"
# Los cambiados, los nuevos sin seguimiento y los nuevos ya añadidos al índice.
(cd "$REPO" && { git ls-files -m -o --exclude-standard; git diff --cached --name-only --diff-filter=d; } | sort -u) | while read -r f; do
    [ -f "$REPO/$f" ] || continue
    mkdir -p "$T/work/$(dirname "$f")"
    cp "$REPO/$f" "$T/work/$f"
done
echo "$NEW" > "$T/work/VERSION"
git -C "$T/work" add -A
git -C "$T/work" commit -qm "Release $NEW (prueba)"
git -C "$T/work" tag "v$NEW"
# Con +: el master del origen falso es el del repo, que puede ir por delante de esta rama.
git -C "$T/work" push -q origin +HEAD:refs/heads/master "v$NEW"

# ------------------------------------------------------------ máquina: kit en la release anterior
KIT="$HOME/tmux-web-bridge"
git clone -q "$ORIGIN" "$KIT"
git -C "$KIT" checkout -q "$OLD"
"$KIT/host-kit/install.sh" > "$T/install-inicial.log" 2>&1
# Una regla de permisos tuya en los ajustes de Claude, que el kit no debe tocar.
jq '.permissions.allow = ["Bash(ls:*)"]' "$HOME/.claude/settings.json" > "$T/settings.tmp" && cat "$T/settings.tmp" > "$HOME/.claude/settings.json"
# Una línea tuya detrás del bloque del kit (como la de tpm, que pide ser la última).
printf '\n# Keep this line at the end of the config\nset -g @twb_test_last 1\n' >> "$HOME/.tmux.conf"
tmux -L twbkit -f "$KIT/host-kit/tmux.conf" new-session -d -s demo -c "$HOME"
# Un tmux en el socket por defecto: la actualización no debe recargar el kit en él.
tmd -f /dev/null new-session -d -s centinela
sleep 1

cat > "$T/config.yaml" <<EOF
dataDir: $T/data
auth:
  allowWithoutTailscale: true
EOF
# La clave del hub en el authorized_keys de la máquina: la desinstalación la quita.
KEY_BLOB=AAAAC3NzaC1lZDI1NTE5AAAAIPruebaDelHub
mkdir -p "$HOME/.ssh"
printf 'ssh-ed25519 AAAAotra yo\nfrom="10.0.0.1" ssh-ed25519 %s tmux-web-bridge\n' "$KEY_BLOB" > "$HOME/.ssh/authorized_keys"
# git clone de la URL de GitHub (la de installKit) va al origen falso.
git config --global "url.$ORIGIN.insteadOf" https://github.com/SantiagoSchez/tmux-web-bridge.git
cat > "$T/driver.mts" <<EOF
import { loadConfig } from '$REPO/server/src/config.ts';
import { HostMonitor } from '$REPO/server/src/host.ts';
import { installKit, setBrowserExtension, uninstallKit, updateKit, writeAgentToken } from '$REPO/server/src/kit.ts';
import { hostConfig } from '$REPO/server/src/machines.ts';
const config = loadConfig();
const host = new HostMonitor(hostConfig({ id: 'maquina', name: 'maquina', local: true, socketName: 'twbkit' }), config);
const [what, arg] = process.argv.slice(2);
try {
  if (what === 'token') {
    await writeAgentToken(host, arg);
    console.log('OK');
  } else if (what === 'extension') {
    const r = await setBrowserExtension(host, arg === 'on');
    if (r.changes) console.log(r.changes);
    console.log('OK ' + (r.dir ?? '-'));
  } else if (what === 'uninstall' || what === 'install') {
    const r = what === 'install' ? await installKit(host, arg, 'https://twb.example.invalid', 'TOKEN-PRUEBA') : await uninstallKit(host, 'ssh-ed25519 $KEY_BLOB');
    if (r.log) console.log(r.log);
    for (const l of r.left) console.log('LEFT ' + l);
    console.log(r.ok ? 'OK' : 'ERR ' + r.log);
  } else {
    const r = await updateKit(host, arg, what === 'update-ext');
    if (r.changes) console.log(r.changes);
    console.log('OK ' + r.version + (r.extensionDir ? ' ' + r.extensionDir : ''));
  }
} catch (err) {
  console.log('ERR ' + (err as Error).message);
}
EOF
run() { TMUX_WEB_CONFIG="$T/config.yaml" "$TSX" "$T/driver.mts" "$@" 2>&1 | tee -a "$T/driver.log" | tail -n 1; }
update() { run update "$1"; }

# Las releases de GitHub, con el .zip de la extensión de twb de la versión nueva (install.sh las
# busca en TWB_RELEASES_URL; el hub, que corre aquí, le pasa su entorno).
mkdir -p "$T/releases/v$NEW" "$T/ext"
printf '{ "manifest_version": 3, "name": "twb", "version": "%s" }\n' "$NEW" > "$T/ext/manifest.json"
(cd "$T/ext" && zip -qr "$T/releases/v$NEW/twb-browser-extension-v$NEW.zip" .)
export TWB_RELEASES_URL="file://$T/releases"
EXT="$HOME/.local/share/tmux-web-bridge/browser-extension"
EXT_CONF="$HOME/.config/tmux-web-bridge/browser-extension"
# Los navegadores de la máquina: Chrome y Brave tienen perfil; Chromium y Edge, no.
if [ "$(uname -s)" = Darwin ]; then
    BROWSERS="$HOME/Library/Application Support"
    CHROME="$BROWSERS/Google/Chrome" BRAVE="$BROWSERS/BraveSoftware/Brave-Browser" CHROMIUM="$BROWSERS/Chromium" EDGE="$BROWSERS/Microsoft Edge"
else
    CHROME="$HOME/.config/google-chrome" BRAVE="$HOME/.config/BraveSoftware/Brave-Browser" CHROMIUM="$HOME/.config/chromium" EDGE="$HOME/.config/microsoft-edge"
fi
HOST_JSON="NativeMessagingHosts/tmux_web_bridge.host.json"
# Dónde está registrado el ayudante, de los cuatro navegadores.
helper_in() {
    local b out=""
    for b in "$CHROME:chrome" "$BRAVE:brave" "$CHROMIUM:chromium" "$EDGE:edge"; do
        [ -f "${b%:*}/$HOST_JSON" ] && out="$out ${b##*:}"
    done
    echo "[${out# }]"
}
# La carpeta y el fichero de la extensión cuando se llamaba extensión de Trello.
OLD_EXT="$HOME/.local/share/tmux-web-bridge/trello-extension"
OLD_EXT_CONF="$HOME/.config/tmux-web-bridge/trello-extension"

FAILS=0
ok() { printf '\033[32m✓\033[0m %s\n' "$1"; }
ko() { printf '\033[31m✗\033[0m %s\n' "$1"; FAILS=$((FAILS + 1)); }
expect() {  # descripción salida patrón
    if printf '%s' "$2" | grep -qE "$3"; then ok "$1"; else ko "$1 — salió: $2"; fi
}

echo "Kit $OLD → v$NEW en $KIT"

# ------------------------------------------------------------ errores
git -C "$KIT" remote set-url origin "$T/github/otro/repo.git"
expect "Un clon de otro repo no se toca" "$(update "$NEW")" "^ERR maquina: El clon del kit en $KIT no es de twb"
git -C "$KIT" remote set-url origin "$ORIGIN"

echo "# cambio local" >> "$KIT/README.md"
expect "Con cambios locales no se toca" "$(update "$NEW")" "^ERR maquina: Cambios locales en el clon del kit \($KIT\)"
git -C "$KIT" -c core.hooksPath=/dev/null checkout -q -- README.md

expect "Un tag que no existe dice qué clon" "$(update 99.0.0)" "^ERR maquina: No existe el tag v99.0.0 en el clon del kit \($KIT"
expect "Los errores dejan el clon donde estaba" "$(git -C "$KIT" describe --tags)" "^$OLD\$"

# Solo con un kit anterior a la extensión de twb: con uno posterior, esto la activaría.
if ! git -C "$KIT" show "$OLD:host-kit/install.sh" | grep -q -- '--browser-extension)'; then
  expect "Un kit sin --browser-extension lo dice" "$(run extension on)" "^ERR maquina: El kit de esta máquina es anterior a la extensión de twb"
fi

# ------------------------------------------------------------ actualización
expect "Actualiza a la release" "$(update "$NEW")" "^OK $NEW\$"
expect "El clon queda en el tag" "$(git -C "$KIT" describe --tags)" "^v$NEW\$"
AGENT_TOKEN_FILE="$HOME/.config/tmux-web-bridge/agent-token"
expect "El hub le escribe a la máquina su token de mensajes entre agentes" "$(run token TOKEN-AGENTE-UNO)" "^OK\$"
expect "…en la configuración del kit" "$(cat "$AGENT_TOKEN_FILE")" "^TOKEN-AGENTE-UNO\$"
expect "…legible solo por su usuario" "$(ls -l "$AGENT_TOKEN_FILE" | cut -c1-10)" '^-rw-------$'
expect "El tmux de la máquina publica la versión nueva" "$(tmux -L twbkit show -gqv @twb_kit_version)" "^$NEW\$"
expect "…y la ruta del clon" "$(tmux -L twbkit show -gqv @twb_kit_dir)" "^$KIT\$"
expect "El tmux por defecto no se ha tocado" "[$(tmd show -gqv @twb_kit_version)]" '^\[\]$'
expect "Hook post-checkout instalado" "$(ls "$KIT/.git/hooks")" "post-checkout"
expect "Hooks de Claude en el settings.json del HOME falso" "$(grep -c tmux-window-title "$HOME/.claude/settings.json")" "^[1-9]"

# ------------------------------------------------------------ del kit con enlaces al de ahora
expect "Ya no hay enlaces del kit en ~/.scripts" "[$(find "$HOME/.scripts" -type l 2>/dev/null)]" '^\[\]$'
expect "…ni el de la status line en ~/.claude/scripts" "[$(find "$HOME/.claude/scripts" -type l 2>/dev/null)]" '^\[\]$'
expect "~/.tmux.conf carga el kit en un bloque marcado, con -q" "$(grep -A1 '^# >>> tmux-web-bridge' "$HOME/.tmux.conf")" "source-file -q ~/tmux-web-bridge/host-kit/tmux.conf"
expect "El bloque se queda donde estaba, antes de tus líneas" "$(tail -n 1 "$HOME/.tmux.conf")" "^set -g @twb_test_last 1\$"
expect "…y sin la línea suelta de antes" "$(grep -c '^source-file' "$HOME/.tmux.conf")" "^1\$"
expect "Los hooks de Claude llaman al script del clon" "$(jq -r '.hooks.Stop[0].hooks[0].command' "$HOME/.claude/settings.json")" '^"\$HOME/tmux-web-bridge/host-kit/tmux-window-title\.sh" state done'
expect "…sin duplicarse" "$(jq '[.hooks.Stop[].hooks[].command | select(test("tmux-window-title"))] | length' "$HOME/.claude/settings.json")" "^1\$"
expect "La status line, la del clon" "$(jq -r .statusLine.command "$HOME/.claude/settings.json")" '^"\$HOME/tmux-web-bridge/host-kit/statusline\.sh"$'
expect "tmux llama a los scripts en el clon" "$(tmux -L twbkit display -p '#{q:@twb_kit_dir}/host-kit/tmux-window-title.sh')" "^$KIT/host-kit/tmux-window-title.sh\$"
expect "…y funcionan" "$(tmux -L twbkit run-shell '#{q:@twb_kit_dir}/host-kit/tmux-spaces.sh renumber' && echo bien)" "^bien\$"
expect "prefix x pasa por el script del clon" "$(tmux -L twbkit list-keys -T prefix x)" "run-shell \"#\{q:@twb_kit_dir\}/host-kit/tmux-window-title.sh close pane"
expect "…y los atajos que el kit anterior reescribió, también" "$(tmux -L twbkit list-keys | grep -c '\.scripts/' || true)" "^0\$"
# El renombrado de la ventana lo permite el hook PreToolUse: ninguna regla en los ajustes.
allow_rules() { jq -c '.permissions.allow // []' "$HOME/.claude/settings.json"; }
# Las órdenes del kit en los tres hooks que siguen a los compañeros de un panel.
teammate_hooks() {
    jq -c '.hooks | [.SubagentStart, .SubagentStop, .StopFailure]
        | map([.[]?.hooks[].command | select(test("tmux-window-title\\.sh\" teammate ")) | capture("\" (?<verb>teammate [a-z]+)").verb])' \
        "$HOME/.claude/settings.json"
}
TEAMMATE_HOOKS='^\[\["teammate working"\],\["teammate idle"\],\["teammate idle"\]\]$'
teammate_idle_hooks() { jq '[.hooks.TeammateIdle[]?.hooks[].command | select(test("tmux-window-title"))] | length' "$HOME/.claude/settings.json"; }
expect "Los hooks de los compañeros, cada uno una sola vez" "$(teammate_hooks)" "$TEAMMATE_HOOKS"
expect "…y ninguno del kit en TeammateIdle" "$(teammate_idle_hooks)" "^0\$"
expect "El kit no escribe ninguna regla de permisos, y las tuyas se quedan" "$(allow_rules)" '^\["Bash\(ls:\*\)"\]$'
before="$(cat "$HOME/.tmux.conf")"
settings_before="$(cat "$HOME/.claude/settings.json")"
baks_before="$(ls "$HOME/.claude" | grep -c 'settings.json.bak' || true)"
TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" >/dev/null 2>&1
expect "Reinstalar no reescribe settings.json" \
    "$([ "$settings_before" = "$(cat "$HOME/.claude/settings.json")" ] && echo igual) $(ls "$HOME/.claude" | grep -c 'settings.json.bak' || true)" "^igual $baks_before\$"
expect "Reinstalar no cambia ~/.tmux.conf" "$([ "$before" = "$(cat "$HOME/.tmux.conf")" ] && echo igual)" "^igual\$"
expect "El hook SessionStart que pide las rutas como enlaces está una sola vez" "$(jq '[.hooks.SessionStart[].hooks[].command | select(test("tmux-window-title\\.sh\" context$"))] | length' "$HOME/.claude/settings.json")" "^1\$"
expect "…tampoco al reinstalar" "$(allow_rules)" '^\["Bash\(ls:\*\)"\]$'
expect "…y los de los compañeros siguen una sola vez" "$(teammate_hooks)" "$TEAMMATE_HOOKS"
expect "…sin ninguno del kit en TeammateIdle" "$(teammate_idle_hooks)" "^0\$"

# ------------------------------------------------------------ install.sh recarga el kit
# Sin TWB_NO_TMUX_RELOAD, install.sh carga él el kit en el tmux del socket por defecto, haya o
# no alguien conectado. En un TMUX_TMPDIR aparte: el del centinela no se toca.
mkdir -p "$T/reload"
tmr() { env -u TMUX -u TMUX_PANE TMUX_TMPDIR="$T/reload" tmux "$@"; }
tmr -f /dev/null new-session -d -s suelta -c "$HOME"
env TMUX_TMPDIR="$T/reload" "$KIT/host-kit/install.sh" --skip-claude >"$T/install-recarga.log" 2>&1
expect "install.sh carga el kit en el tmux en marcha sin nadie conectado" "$(tmr show -gqv @twb_kit_dir)" "^$KIT\$"
expect "…y lo dice" "$(grep -c 'Cargado en el tmux en marcha' "$T/install-recarga.log" || true)" "^1\$"
tmr kill-server
expect "…sin tocar el centinela" "[$(tmd show -gqv @twb_kit_dir)]" '^\[\]$'

# ------------------------------------------------------------ agy (Antigravity CLI)
# El kit solo toca los ficheros de agy donde agy está (en el PATH o con su carpeta
# ~/.gemini/antigravity-cli), y deja lo que es del dueño: otras entradas de hooks.json y
# otros ajustes de settings.json.
GEMINI="$HOME/.gemini"
AGY_HOOKS="$GEMINI/config/hooks.json"
AGY_SETTINGS="$GEMINI/antigravity-cli/settings.json"
install_kit() { TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" "$@" >/dev/null 2>&1; }
baks() { ls "$(dirname "$1")" | grep -c "^$(basename "$1").bak" || true; }
expect "Sin agy en la máquina, el kit no crea nada de ~/.gemini" "[$(ls -d "$GEMINI" 2>/dev/null)]" '^\[\]$'
mkdir -p "$T/agybin"
printf '#!/bin/sh\nexit 0\n' > "$T/agybin/agy"
chmod +x "$T/agybin/agy"
mkdir -p "$GEMINI/otra"
install_kit
expect "…tampoco con un ~/.gemini suyo pero sin la carpeta de agy" "$(ls "$GEMINI")" '^otra$'
rm -rf "$GEMINI"
install_kit_agy() { env PATH="$T/agybin:$PATH" TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" "$@" >/dev/null 2>&1; }
install_kit_agy
expect "Con agy en el PATH, hooks.json tiene la entrada tmux-web-bridge, con la ruta del clon" \
    "$(jq -r '.["tmux-web-bridge"].Stop[0].command' "$AGY_HOOKS" 2>/dev/null)" '^"\$HOME/tmux-web-bridge/host-kit/agy-hook\.sh" Stop$'
expect "…con los cinco eventos, los de herramienta con matcher" \
    "$(jq -c '.["tmux-web-bridge"] | [keys, .PreToolUse[0].matcher, .PostToolUse[0].hooks[0].command]' "$AGY_HOOKS" 2>/dev/null)" \
    '^\[\["PostToolUse","PreInvocation","PreToolUse","SessionStart","Stop"\],"\*","\\"\$HOME/tmux-web-bridge/host-kit/agy-hook\.sh\\" PostToolUse"\]$'
expect "…y settings.json, la status line del clon" \
    "$(jq -c .statusLine "$AGY_SETTINGS" 2>/dev/null)" '^\{"type":"command","command":"\\"\$HOME/tmux-web-bridge/host-kit/agy-statusline\.sh\\""\}$'
expect "…sin copia de lo que no existía" "$(baks "$AGY_HOOKS") $(baks "$AGY_SETTINGS")" '^0 0$'
# Lo del dueño, y una entrada del kit de otra versión (se sustituye entera).
jq '.other = {Stop: [{type: "command", command: "/opt/otro/hook.sh"}]} | .["tmux-web-bridge"] = {Stop: []}' "$AGY_HOOKS" > "$T/h.tmp" && cat "$T/h.tmp" > "$AGY_HOOKS"
jq '.altScreenMode = "always" | .trustedWorkspaces = ["/home/dev/shop"] | .statusLine = {type: "command", command: "/opt/otra/linea.sh"}' "$AGY_SETTINGS" > "$T/s.tmp" && cat "$T/s.tmp" > "$AGY_SETTINGS"
install_kit_agy
expect "Una entrada del kit de antes se sustituye entera, y la del dueño se queda" \
    "$(jq -c '[keys, (.["tmux-web-bridge"] | keys), .other.Stop[0].command]' "$AGY_HOOKS")" \
    '^\[\["other","tmux-web-bridge"\],\["PostToolUse","PreInvocation","PreToolUse","SessionStart","Stop"\],"/opt/otro/hook\.sh"\]$'
expect "…los ajustes del dueño se quedan y la status line es la del kit" \
    "$(jq -c '[.altScreenMode, .trustedWorkspaces, (.statusLine.command | test("agy-statusline"))]' "$AGY_SETTINGS")" '^\["always",\["/home/dev/shop"\],true\]$'
expect "…con una copia de cada fichero antes de cambiarlo" "$(baks "$AGY_HOOKS") $(baks "$AGY_SETTINGS")" '^1 1$'
expect "…con lo que había" "$(jq -c '(.["tmux-web-bridge"] | keys)' "$AGY_HOOKS".bak.*) $(jq -r .statusLine.command "$AGY_SETTINGS".bak.*)" '^\["Stop"\] /opt/otra/linea\.sh$'
agy_before="$(cat "$AGY_HOOKS" "$AGY_SETTINGS")"
install_kit_agy
expect "Reinstalar no reescribe ni hooks.json ni settings.json, y no hace copias" \
    "$([ "$agy_before" = "$(cat "$AGY_HOOKS" "$AGY_SETTINGS")" ] && echo igual) $(baks "$AGY_HOOKS") $(baks "$AGY_SETTINGS")" '^igual 1 1$'
# Un settings.json que es un enlace (dotfiles) sigue siéndolo.
mkdir -p "$T/dotfiles"
mv "$AGY_SETTINGS" "$T/dotfiles/agy-settings.json"
ln -s "$T/dotfiles/agy-settings.json" "$AGY_SETTINGS"
jq 'del(.statusLine)' "$T/dotfiles/agy-settings.json" > "$T/s.tmp" && cat "$T/s.tmp" > "$T/dotfiles/agy-settings.json"
install_kit
expect "Con un settings.json enlazado, sigue siendo un enlace y el enlace lleva la status line" \
    "$([ -L "$AGY_SETTINGS" ] && echo enlace) $(jq -r '.statusLine.command | test("agy-statusline")' "$T/dotfiles/agy-settings.json")" '^enlace true$'
rm -f "$AGY_SETTINGS"
mv "$T/dotfiles/agy-settings.json" "$AGY_SETTINGS"
# Sin agy en el PATH pero con su carpeta, lo mantiene igual (el hook de git del clon corre sin su PATH).
jq 'del(.["tmux-web-bridge"])' "$AGY_HOOKS" > "$T/h.tmp" && cat "$T/h.tmp" > "$AGY_HOOKS"
install_kit
expect "Con la carpeta de agy y sin agy en el PATH, también lo pone" \
    "$(jq -c 'keys' "$AGY_HOOKS")" '^\["other","tmux-web-bridge"\]$'

# ------------------------------------------------------------ Copilot CLI
# Copilot CLI carga todos los *.json de ~/.copilot/hooks (o $COPILOT_HOME/hooks), así que el
# kit tiene el suyo, tmux-web-bridge.json, y no toca los demás. Solo se pone donde Copilot CLI
# está (en el PATH o con su carpeta ~/.copilot).
COPILOT="$HOME/.copilot"
COPILOT_HOOKS="$COPILOT/hooks/tmux-web-bridge.json"
expect "Sin Copilot CLI en la máquina, el kit no crea nada de ~/.copilot" "[$(ls -d "$COPILOT" 2>/dev/null)]" '^\[\]$'
mkdir -p "$T/copilotbin"
printf '#!/bin/sh\nexit 0\n' > "$T/copilotbin/copilot"
chmod +x "$T/copilotbin/copilot"
mkdir -p "$COPILOT/hooks"
printf '{"version":1,"hooks":{}}\n' > "$COPILOT/hooks/other.json"
install_kit_copilot() { env PATH="$T/copilotbin:$PATH" TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" "$@" >/dev/null 2>&1; }
install_kit_copilot
expect "Con Copilot CLI en el PATH, hooks/tmux-web-bridge.json llama al script del clon" \
    "$(jq -r '.hooks.SessionStart[0].bash' "$COPILOT_HOOKS" 2>/dev/null)" '^f="\$HOME/tmux-web-bridge/host-kit/copilot-hook\.sh"; .*exec "\$f" SessionStart;'
expect "…con sus siete eventos y sin dejar @KIT@" \
    "$(jq -c '[.hooks | keys, ([.. | strings | select(test("@KIT@"))] | length)]' "$COPILOT_HOOKS" 2>/dev/null)" \
    '^\[\["Notification","PostToolUse","PreToolUse","SessionEnd","SessionStart","Stop","UserPromptSubmit"\],0\]$'
expect "…sin tocar ni la carpeta ni el fichero de hooks del dueño" \
    "$(jq -c . "$COPILOT/hooks/other.json")" '^\{"version":1,"hooks":\{\}\}$'
copilot_before="$(cat "$COPILOT_HOOKS")"
install_kit_copilot
expect "Reinstalar con Copilot no reescribe su fichero de hooks" "$([ "$copilot_before" = "$(cat "$COPILOT_HOOKS")" ] && echo igual)" '^igual$'
rm "$COPILOT_HOOKS"
install_kit
expect "Con la carpeta de Copilot y sin copilot en el PATH, también lo pone" \
    "$(jq -r '.hooks.Stop[0].bash' "$COPILOT_HOOKS" 2>/dev/null)" '^f="\$HOME/tmux-web-bridge/host-kit/copilot-hook\.sh"; .*exec "\$f" Stop;'

# Copilot CLI deniega la herramienta si su hook PreToolUse falla, y este fichero sobrevive al clon:
# borrado, o en una release sin copilot-hook.sh, cada orden responde {} y termina bien.
# run_copilot_hooks <entrada>: cada orden del fichero instalado, como la corre Copilot CLI (bash -c,
# el JSON por stdin): «evento salida código;» de cada una.
run_copilot_hooks() {
    local ev cmd out code
    while IFS=$'\t' read -r ev cmd; do
        code=0
        out="$(printf '%s' "$1" | bash -c "$cmd" 2>&1)" || code=$?
        printf '%s %s %s;' "$ev" "$out" "$code"
    done < <(jq -r '.hooks | to_entries[] | "\(.key)\t\(.value[0].bash)"' "$COPILOT_HOOKS")
}
# Una entrada mayor que el búfer de una tubería: quien la escribe no debe encontrarla cerrada.
BIG_PAYLOAD="$(printf '{"tool_input":"%0200000d"}' 0)"
mv "$KIT/host-kit/copilot-hook.sh" "$T/copilot-hook.sh"
expect "Sin el script del clon, cada hook de Copilot responde {} y termina bien, también con una entrada grande" \
    "$(run_copilot_hooks "$BIG_PAYLOAD")" '^([A-Za-z]+ \{\} 0;){7}$'
cp "$T/copilot-hook.sh" "$KIT/host-kit/copilot-hook.sh"
chmod -x "$KIT/host-kit/copilot-hook.sh"
expect "…y con el script sin permiso de ejecución, también" "$(run_copilot_hooks '{}')" '^([A-Za-z]+ \{\} 0;){7}$'
printf '#!/bin/sh\nprintf "corre %%s " "$1"\ncat\n' > "$KIT/host-kit/copilot-hook.sh"
chmod +x "$KIT/host-kit/copilot-hook.sh"
ran=""
for ev in SessionStart UserPromptSubmit PreToolUse PostToolUse Notification Stop SessionEnd; do
    ran="$ran$ev corre $ev {\"a\":1} 0;"
done
expect "Con el script, cada hook lo corre con su evento y su entrada" "$([ "$(run_copilot_hooks '{"a":1}')" = "$ran" ] && echo igual || run_copilot_hooks '{"a":1}')" '^igual$'
mv "$T/copilot-hook.sh" "$KIT/host-kit/copilot-hook.sh"

# Con otra carpeta (COPILOT_HOME, que el panel toma del tmux de la máquina) los hooks van a ella, se
# recuerda en copilot-dir para las actualizaciones sin la variable (el hook de git) y el fichero del
# kit, que es solo suyo, se va de la de antes.
COPILOT_DIR_FILE="$HOME/.config/tmux-web-bridge/copilot-dir"
COPILOT_WORK="$HOME/work/copilot"
COPILOT_WORK2="$HOME/work/copilot2"
copilot_memory() { cat "$COPILOT_DIR_FILE" 2>/dev/null || true; }
copilot_hooks_in() {  # cuáles de las carpetas de Copilot de la prueba tienen el fichero del kit
    local d out=""
    for d in "$COPILOT" "$COPILOT_WORK" "$COPILOT_WORK2"; do
        [ -f "$d/hooks/tmux-web-bridge.json" ] && out="$out ${d#"$HOME"/}"
    done
    echo "[${out# }]"
}
# Desde $T/data: una ruta que no se expanda (~/ o relativa) acabaría ahí y no en el repositorio.
install_copilot_home() {  # COPILOT_HOME [opciones de install.sh]
    (cd "$T/data" && env COPILOT_HOME="$1" PATH="$T/copilotbin:$PATH" TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" "${@:2}" >/dev/null 2>&1)
}
expect "Con la carpeta por defecto de Copilot no se recuerda ninguna" "[$(copilot_memory)]" '^\[\]$'
install_copilot_home "$COPILOT_WORK" --skip-claude
expect "Con --skip-claude, la carpeta de COPILOT_HOME ni se crea ni se recuerda" \
    "[$(copilot_memory)] [$(ls -d "$COPILOT_WORK" 2>/dev/null)] $(copilot_hooks_in)" '^\[\] \[\] \[\.copilot\]$'
(cd "$T/data" && env COPILOT_HOME="$COPILOT_WORK" TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" >/dev/null 2>&1)
expect "…tampoco sin Copilot CLI (ni en el PATH ni esa carpeta)" \
    "[$(copilot_memory)] [$(ls -d "$COPILOT_WORK" 2>/dev/null)] $(copilot_hooks_in)" '^\[\] \[\] \[\.copilot\]$'
install_copilot_home '~/work/copilot/'
expect "Con COPILOT_HOME, los hooks van a esa carpeta y se van de ~/.copilot" "$(copilot_hooks_in)" '^\[work/copilot\]$'
expect "…que se recuerda, en una línea y con su ruta absoluta" "$(copilot_memory)|$(wc -l < "$COPILOT_DIR_FILE" | tr -d ' ')" "^$COPILOT_WORK\|1\$"
expect "…y el fichero del dueño en ~/.copilot se queda" "$(jq -c . "$COPILOT/hooks/other.json")" '^\{"version":1,"hooks":\{\}\}$'
rm -f "$COPILOT_WORK/hooks/tmux-web-bridge.json"
install_kit
expect "Sin la variable (el hook de git), sigue en la carpeta recordada y no vuelve a ~/.copilot" \
    "$(copilot_hooks_in) $(copilot_memory)" "^\[work/copilot\] $COPILOT_WORK\$"
install_copilot_home "$COPILOT_WORK2"
expect "Al cambiar de carpeta, el fichero del kit se va de la recordada" \
    "$(copilot_hooks_in) $(copilot_memory)" "^\[work/copilot2\] $COPILOT_WORK2\$"
# La de antes, compartida por unos dotfiles (un enlace): otra máquina la usa.
mv "$COPILOT_WORK2/hooks" "$T/dotfiles/copilot-hooks"
ln -s "$T/dotfiles/copilot-hooks" "$COPILOT_WORK2/hooks"
install_copilot_home "$COPILOT_WORK"
expect "…salvo de una carpeta compartida, que se deja" "$(copilot_hooks_in)" '^\[work/copilot work/copilot2\]$'
rm -rf "$COPILOT_WORK2" "$T/dotfiles/copilot-hooks"
install_copilot_home relativa
expect "Un COPILOT_HOME relativo no se usa: sigue la recordada" \
    "$(copilot_hooks_in) $(copilot_memory) [$(ls -d "$T/data/relativa" 2>/dev/null)]" "^\[work/copilot\] $COPILOT_WORK \[\]\$"
install_copilot_home "$HOME/.copilot/"
expect "Al volver a ~/.copilot se olvida la carpeta y el fichero vuelve a ella" "$(copilot_hooks_in) [$(copilot_memory)]" '^\[\.copilot\] \[\]$'

# ------------------------------------------------------------ skill twb-orchestrate
# Copiada en la carpeta de skills de cada agente que está; la línea del kit la distingue de una
# del dueño con el mismo nombre, que no se toca.
SKILL_SRC="$KIT/host-kit/skills/twb-orchestrate/SKILL.md"
CLAUDE_SKILL="$HOME/.claude/skills/twb-orchestrate/SKILL.md"
AGY_SKILL="$GEMINI/config/skills/twb-orchestrate/SKILL.md"
COPILOT_SKILL="$COPILOT/skills/twb-orchestrate/SKILL.md"
kit_skills() {  # cuáles de los tres agentes tienen la copia al día de la skill
    local pair out=""
    for pair in "claude:$CLAUDE_SKILL" "agy:$AGY_SKILL" "copilot:$COPILOT_SKILL"; do
        [ -f "${pair#*:}" ] && [ ! -L "${pair#*:}" ] && cmp -s "$SKILL_SRC" "${pair#*:}" && out="$out${pair%%:*} "
    done
    printf '%s' "$out"
}
expect "Tras actualizar, la skill está, copiada, en Claude Code, agy y Copilot CLI" "$(kit_skills)" '^claude agy copilot $'
expect "…con la línea que la marca como del kit" "$(grep -c 'Installed by the tmux-web-bridge kit' "$CLAUDE_SKILL" 2>/dev/null || true)" '^1$'
expect "…sin la ruta de twb-agent.sh, que cambia de una máquina a otra" "[$(grep -c 'host-kit' "$SKILL_SRC" 2>/dev/null || true)]" '^\[0\]$'
mkdir -p "$HOME/.claude/skills/mia"
printf 'mi skill\n' > "$HOME/.claude/skills/mia/SKILL.md"
for f in "$CLAUDE_SKILL" "$AGY_SKILL" "$COPILOT_SKILL"; do printf 'Installed by the tmux-web-bridge kit\nde otra versión\n' > "$f"; done
install_kit
expect "Una versión anterior del kit se pone al día" "$(kit_skills)" '^claude agy copilot $'
expect "…y las otras skills del dueño se quedan" "$(cat "$HOME/.claude/skills/mia/SKILL.md")" '^mi skill$'
TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" > "$T/install-skill.log" 2>&1
expect "Reinstalar no dice que la haya escrito" "[$(grep -c 'Skill twb-orchestrate en ' "$T/install-skill.log" || true)]" '^\[0\]$'
printf 'mi orquestador\n' > "$CLAUDE_SKILL"
TWB_NO_TMUX_RELOAD=1 "$KIT/host-kit/install.sh" > "$T/install-skill.log" 2>&1
expect "Una skill del dueño con el mismo nombre se queda como estaba" "$(cat "$CLAUDE_SKILL")" '^mi orquestador$'
expect "…y el instalador lo dice" "$(grep 'Skill twb-orchestrate tuya' "$T/install-skill.log" || true)" '\.claude/skills/twb-orchestrate/SKILL\.md'
rm -rf "$HOME/.claude/skills/twb-orchestrate" "$GEMINI/config/skills" "$COPILOT/skills"
install_kit --skip-claude
expect "Con --skip-claude no se escribe ninguna" "[$(ls -d "$HOME/.claude/skills/twb-orchestrate" "$GEMINI/config/skills" "$COPILOT/skills" 2>/dev/null)]" '^\[\]$'
install_kit
install_copilot_home "$COPILOT_WORK"
expect "Con otra carpeta de Copilot, la skill va a ella y se va de la de antes" \
    "$(cmp -s "$SKILL_SRC" "$COPILOT_WORK/skills/twb-orchestrate/SKILL.md" && echo está) [$(ls -d "$COPILOT/skills/twb-orchestrate" 2>/dev/null)]" '^está \[\]$'
install_copilot_home "$HOME/.copilot/"
expect "…y vuelve con ella" "$(kit_skills)[$(ls -d "$COPILOT_WORK/skills/twb-orchestrate" 2>/dev/null)]" '^claude agy copilot \[\]$'

# Una carpeta de skills que no se puede escribir: se avisa, se hace lo que va detrás (los hooks de
# git) y no queda una skill a medias ni vacía.
skill_install() {  # [VARIABLE=valor…]: código de salida de install.sh y si llegó a los hooks de git
    local rc=0
    rm -f "$KIT/.git/hooks/post-merge"
    env TWB_NO_TMUX_RELOAD=1 "$@" "$KIT/host-kit/install.sh" > "$T/install-skill.log" 2>&1 || rc=$?
    printf '%s %s' "$rc" "$([ -x "$KIT/.git/hooks/post-merge" ] && echo hooks)"
}
skill_warning() { grep -c 'no se pudo escribir la skill twb-orchestrate en ~/\.claude/skills/twb-orchestrate/SKILL\.md' "$T/install-skill.log" || true; }
mv "$HOME/.claude/skills" "$T/skills-aparte"
ln -s "$T/no-esta/skills" "$HOME/.claude/skills"
rm -rf "$GEMINI/config/skills" "$COPILOT/skills"
expect "Con la carpeta de skills enlazada a una que ya no está, la instalación acaba, con lo que va detrás" "$(skill_install)" '^0 hooks$'
expect "…avisa de la que no pudo escribir" "$(skill_warning)" '^1$'
expect "…escribe las de los otros agentes" "$(kit_skills)" '^agy copilot $'
expect "…y deja el enlace como estaba" "$([ -L "$HOME/.claude/skills" ] && [ ! -e "$T/no-esta" ] && echo igual)" '^igual$'
rm -f "$HOME/.claude/skills"
printf 'no soy una carpeta\n' > "$HOME/.claude/skills"
expect "Con un fichero en el sitio de la carpeta de skills, también" "$(skill_install) $(skill_warning)" '^0 hooks 1$'
expect "…y el fichero se queda" "$(cat "$HOME/.claude/skills")" '^no soy una carpeta$'
rm -f "$HOME/.claude/skills"
# Como root, una carpeta de solo lectura se escribe igual: no hay nada que comprobar.
if [ "$(id -u)" != 0 ]; then
    mkdir "$HOME/.claude/skills"
    chmod 555 "$HOME/.claude/skills"
    expect "Con la carpeta de skills de solo lectura, también" "$(skill_install) $(skill_warning)" '^0 hooks 1$'
    expect "…y sigue vacía" "[$(ls -A "$HOME/.claude/skills")]" '^\[\]$'
    chmod 755 "$HOME/.claude/skills"
    rmdir "$HOME/.claude/skills"
fi
mv "$T/skills-aparte" "$HOME/.claude/skills"

# Una escritura que falla a medias (el disco lleno): un cat que deja 20 bytes de la skill y falla.
mkdir -p "$T/catbin"
cat > "$T/catbin/cat" <<'EOF'
#!/bin/sh
case "$1" in */skills/twb-orchestrate/SKILL.md) head -c 20 "$1"; exit 1 ;; esac
exec /bin/cat "$@"
EOF
chmod +x "$T/catbin/cat"
old_skill() { printf 'Installed by the tmux-web-bridge kit\nde otra versión\n'; }
OLD_SKILL='^Installed by the tmux-web-bridge kit[|]de otra versión[|]$'
old_skill > "$CLAUDE_SKILL"
expect "Con una escritura que falla a medias, la instalación acaba" "$(skill_install PATH="$T/catbin:$PATH") $(skill_warning)" '^0 hooks 1$'
expect "…deja entera la copia que había" "$(tr '\n' '|' < "$CLAUDE_SKILL")" "$OLD_SKILL"
expect "…y nada más en su carpeta" "$(ls -A "$(dirname "$CLAUDE_SKILL")" | tr '\n' ' ')" '^SKILL\.md $'
rm -f "$CLAUDE_SKILL"
skill_install PATH="$T/catbin:$PATH" > /dev/null
expect "…y donde no la había no deja una a medias ni vacía" "[$(ls -A "$(dirname "$CLAUDE_SKILL")" 2>/dev/null)]" '^\[\]$'
# La copia del kit como enlace (unos dotfiles): sigue siendo un enlace, y su destino, entero.
mkdir -p "$T/skill-enlazada" "$(dirname "$CLAUDE_SKILL")"
old_skill > "$T/skill-enlazada/SKILL.md"
rm -f "$CLAUDE_SKILL"
ln -s ../../../../skill-enlazada/SKILL.md "$CLAUDE_SKILL"
skill_install PATH="$T/catbin:$PATH" > /dev/null
expect "Con la skill enlazada y una escritura a medias, el enlace y su destino se quedan" \
    "$([ -L "$CLAUDE_SKILL" ] && echo enlace) $(tr '\n' '|' < "$T/skill-enlazada/SKILL.md")" "^enlace ${OLD_SKILL#^}"
expect "Con la skill enlazada, la actualización la escribe en su destino" \
    "$(skill_install) $([ -L "$CLAUDE_SKILL" ] && echo enlace) $(cmp -s "$SKILL_SRC" "$T/skill-enlazada/SKILL.md" && echo al-día)" '^0 hooks enlace al-día$'
expect "…sin dejar nada al lado" "$(ls -A "$T/skill-enlazada" | tr '\n' ' ')" '^SKILL\.md $'
rm -rf "$CLAUDE_SKILL" "$T/skill-enlazada"
install_kit
# La de la carpeta de Copilot de antes, que no se puede quitar: tampoco para nada.
if [ "$(id -u)" != 0 ]; then
    chmod 555 "$COPILOT/skills/twb-orchestrate"
    expect "Una skill de la carpeta de Copilot de antes que no se puede quitar no para la instalación" \
        "$(skill_install COPILOT_HOME="$COPILOT_WORK" PATH="$T/copilotbin:$PATH")" '^0 hooks$'
    expect "…y lo dice" "$(grep -c 'no se pudo quitar la skill twb-orchestrate de ~/\.copilot/skills' "$T/install-skill.log" || true)" '^1$'
    chmod 755 "$COPILOT/skills/twb-orchestrate"
    install_copilot_home "$HOME/.copilot/"
fi

# ------------------------------------------------------------ extensión de twb
expect "Sin activarla, no se descarga" "[$(ls "$EXT" 2>/dev/null)]" '^\[\]$'
mkdir -p "$CHROME/Default" "$BRAVE/Default"
expect "Sin activarla, el ayudante no se registra" "$(helper_in)" '^\[\]$'
expect "Activarla devuelve su carpeta" "$(run extension on)" "^OK $EXT\$"
expect "…con la extensión de la release del kit" "$(jq -r .version "$EXT/manifest.json")" "^$NEW\$"
expect "…y se recuerda" "$(cat "$EXT_CONF")" "^$EXT\$"
expect "…y registra el ayudante en los navegadores con perfil, y solo en ellos" "$(helper_in)" '^\[chrome brave\]$'
expect "…sin crear las carpetas de los otros" "[$(ls -d "$CHROMIUM" "$EDGE" 2>/dev/null)]" '^\[\]$'
expect "…con su nombre y el script del clon" "$(jq -r '"\(.name) \(.type) \(.path)"' "$CHROME/$HOST_JSON")" "^tmux_web_bridge\.host stdio $KIT/host-kit/twb-native-host\.sh\$"
expect "…y solo para la extensión de twb" "$(jq -c .allowed_origins "$BRAVE/$HOST_JSON")" '^\["chrome-extension://ocdijganloemmhainajlhcphepggaihd/"\]$'
expect "…y lo dice una vez por navegador" "$(grep -c 'Ayudante de la extensión de twb registrado' "$T/driver.log")" "^2\$"
helper_before="$(cat "$CHROME/$HOST_JSON" "$BRAVE/$HOST_JSON")"
rm -rf "$EXT"
expect "Una actualización con ella activada la vuelve a poner, y dice dónde" "$(run update-ext "$NEW")" "^OK $NEW $EXT\$"
expect "…en su carpeta" "$(jq -r .version "$EXT/manifest.json" 2>/dev/null)" "^$NEW\$"
expect "…y deja el ayudante como estaba" "$([ "$helper_before" = "$(cat "$CHROME/$HOST_JSON" "$BRAVE/$HOST_JSON")" ] && echo igual)" "^igual\$"
expect "…sin decir nada de él" "$(grep -c 'Ayudante de la extensión de twb registrado' "$T/driver.log")" "^2\$"
expect "Tras la actualización, el token de mensajes nuevo sustituye al anterior" "$(run token TOKEN-AGENTE-DOS >/dev/null; cat "$AGENT_TOKEN_FILE")" "^TOKEN-AGENTE-DOS\$"
rm -rf "$EXT"
git -C "$KIT" -c core.hooksPath=/dev/null checkout -q "$OLD" && git -C "$KIT" checkout -q "v$NEW"
expect "El hook de git (git checkout a mano) también, porque se recuerda" "$(jq -r .version "$EXT/manifest.json" 2>/dev/null)" "^$NEW\$"
mv "$T/releases/v$NEW" "$T/releases/aparte"
rm -rf "$EXT"
expect "Sin el .zip en la release, el kit se aplica igual" "$(run update-ext "$NEW")" "^OK $NEW "
expect "…y avisa de que no pudo descargarla" "$(grep -c 'Aviso: no se pudo descargar la extensión de twb' "$T/driver.log")" "^[1-9]"
mv "$T/releases/aparte" "$T/releases/v$NEW"
expect "Desactivarla" "$(run extension off)" "^OK -\$"
expect "…deja de recordarse" "[$(cat "$EXT_CONF" 2>/dev/null)]" '^\[\]$'
expect "…y quita el ayudante de los navegadores" "$(helper_in)" '^\[\]$'

# ------------------------------------------------------------ de la extensión de Trello a la de twb
# Lo que deja un kit de antes con la extensión de Trello activada: su fichero y su carpeta.
mkdir -p "$OLD_EXT"
printf '{ "manifest_version": 3, "name": "Trello → twb", "version": "0.0.1" }\n' > "$OLD_EXT/manifest.json"
printf '%s\n' "$OLD_EXT" > "$OLD_EXT_CONF"
rm -rf "$EXT"
expect "Una máquina con la de Trello activada la tiene activada tras actualizar, en la carpeta nueva" "$(run update-ext "$NEW")" "^OK $NEW $EXT\$"
expect "…con la extensión de la release del kit" "$(jq -r .version "$EXT/manifest.json" 2>/dev/null)" "^$NEW\$"
expect "…se recuerda con el nombre nuevo" "$(cat "$EXT_CONF" 2>/dev/null)" "^$EXT\$"
expect "…y no con el de antes" "[$(cat "$OLD_EXT_CONF" 2>/dev/null)]" '^\[\]$'
expect "…y con el ayudante registrado" "$(helper_in)" '^\[chrome brave\]$'
expect "…deja la carpeta de antes" "$(jq -r .version "$OLD_EXT/manifest.json" 2>/dev/null)" "^0\.0\.1\$"
expect "…y dice que se cargue la nueva en Chrome y se vuelvan a poner sus opciones" "$(grep -c "ahora es la extensión de twb, en $EXT\..*vuelve a poner sus opciones" "$T/driver.log")" "^1\$"
run update-ext "$NEW" >/dev/null
expect "El aviso sale una sola vez" "$(grep -c 'ahora es la extensión de twb' "$T/driver.log")" "^1\$"

# ------------------------------------------------------------ quitar la máquina del panel
# Un nombre que un atajo del kit dejó a medias: la desinstalación no lo deja en tu tmux.
tmux -L twbkit set -g @twb_text sobra
expect "Con el kit, el servidor sigue aunque no le queden espacios" "$(tmux -L twbkit show -sv exit-empty)" '^off$'
# Una skill del dueño con el nombre de la del kit, en la carpeta de agy.
printf 'la de agy es mía\n' > "$AGY_SKILL"
# tmux info falla sin nadie conectado en tmux 3.2a a 3.5a: la desinstalación no puede fiarse de él.
expect "Nadie está conectado a su tmux" "[$(tmux -L twbkit list-clients -F '#{client_name}')]" '^\[\]$'
expect "Desinstalar" "$(run uninstall)" "^OK\$"
expect "…sin dejar nada" "$(grep -c '^LEFT' "$T/driver.log" || true)" "^0\$"
expect "…ni el clon" "[$(ls -d "$KIT" 2>/dev/null)]" '^\[\]$'
expect "…ni el bloque de ~/.tmux.conf" "$(grep -c 'tmux-web-bridge' "$HOME/.tmux.conf" || true)" "^0\$"
expect "…ni los hooks de Claude" "$(grep -c 'tmux-web-bridge' "$HOME/.claude/settings.json" || true)" "^0\$"
expect "…ni ninguno de los tres eventos de los compañeros" "$(jq -c '[.hooks.SubagentStart, .hooks.SubagentStop, .hooks.StopFailure]' "$HOME/.claude/settings.json")" '^\[null,null,null\]$'
expect "…y tus reglas de permisos se quedan como estaban" "$(jq -c '.permissions' "$HOME/.claude/settings.json")" '^\{"allow":\["Bash\(ls:\*\)"\]\}$'
expect "…ni la entrada de agy, y la del dueño se queda" "$(jq -c . "$AGY_HOOKS")" '^\{"other":\{"Stop":\[\{"type":"command","command":"/opt/otro/hook\.sh"\}\]\}\}$'
expect "…ni su status line, y los ajustes del dueño se quedan" "$(jq -c . "$AGY_SETTINGS")" '^\{"altScreenMode":"always","trustedWorkspaces":\["/home/dev/shop"\]\}$'
expect "…ni los hooks de Copilot CLI, y el fichero del dueño se queda" \
    "$([ -e "$COPILOT_HOOKS" ] && echo sigue || echo no) $(jq -c . "$COPILOT/hooks/other.json")" '^no \{"version":1,"hooks":\{\}\}$'
expect "…con una copia de cada uno" "$(grep -c -E 'Quitada la (entrada|status line) del kit de .*(hooks|settings)\.json \(copia:' "$T/driver.log")" '^2$'
expect "…ni el ayudante en los navegadores" "$(helper_in)" '^\[\]$'
expect "…ni la skill del kit" "[$(ls -d "$HOME/.claude/skills/twb-orchestrate" "$COPILOT/skills/twb-orchestrate" 2>/dev/null)]" '^\[\]$'
expect "…y las del dueño se quedan, también la que se llama como la del kit" "$(cat "$HOME/.claude/skills/mia/SKILL.md")|$(cat "$AGY_SKILL")" '^mi skill[|]la de agy es mía$'
expect "…ni la configuración" "[$(ls -d "$HOME/.config/tmux-web-bridge" 2>/dev/null)]" '^\[\]$'
expect "…ni el token de mensajes entre agentes" "[$(ls "$AGENT_TOKEN_FILE" 2>/dev/null)]" '^\[\]$'
expect "…ni la clave del hub, y las demás se quedan" "$(cat "$HOME/.ssh/authorized_keys")" '^ssh-ed25519 AAAAotra yo$'
expect "El tmux en marcha deja el kit: prefix x vuelve a ser el de tmux" "$(tmux -L twbkit list-keys -T prefix x)" 'confirm-before -p "kill-pane #P\? \(y/n\)" kill-pane'
expect "…exit-empty vuelve al de tmux, con tu espacio abierto" "$(tmux -L twbkit show -sv exit-empty) $(tmux -L twbkit list-sessions -F '#{session_name}')" '^on demo$'
expect "…y sus hooks y opciones" "[$(tmux -L twbkit show-hooks -g pane-focus-in 2>/dev/null)$(tmux -L twbkit show -gqv @twb_kit_dir)$(tmux -L twbkit show -gqv @twb_text)]" '^\[(pane-focus-in)?\]$'
expect "…y prefix + , vuelve a renombrar la ventana, como en tmux" "$(tmux -L twbkit list-keys -T prefix ,)" 'command-prompt -I "#W" "rename-window -- '"'"'%%'"'"'"'

# ------------------------------------------------------------ añadir la máquina desde el panel
printf 'set -g mouse on\nsource-file ~/tmux-web-bridge/host-kit/tmux.conf\nset -g @twb_test_last 1\n' > "$HOME/.tmux.conf"
expect "Instalar el kit desde cero (clon nuevo)" "$(run install "$NEW")" "^OK\$"
expect "…en la release" "$(git -C "$KIT" describe --tags)" "^v$NEW\$"
expect "…con la URL, el id y el token" "$(grep -E '^(HUB_URL|HOST_ID|NOTIFY_TOKEN)=' "$HOME/.config/tmux-web-bridge/notify.env" | tr '\n' ' ')" "^HUB_URL=https://twb.example.invalid HOST_ID=maquina NOTIFY_TOKEN=TOKEN-PRUEBA \$"
expect "La línea suelta de un kit anterior se cambia por el bloque en su sitio" "$(sed -n 2p "$HOME/.tmux.conf")|$(tail -n 1 "$HOME/.tmux.conf")|$(grep -c '^source-file' "$HOME/.tmux.conf")" "^# >>> tmux-web-bridge.*[|]set -g @twb_test_last 1[|]1\$"
expect "…y cargado en su tmux" "$(tmux -L twbkit show -gqv @twb_kit_version)" "^$NEW\$"

expect "…sin escribir ninguna regla de permisos" "$(allow_rules)" '^\["Bash\(ls:\*\)"\]$'
expect "…y, donde agy tiene su carpeta, vuelve a poner su entrada y su status line" \
    "$(jq -r '.["tmux-web-bridge"] | keys | length' "$AGY_HOOKS") $(jq -r '.statusLine.command | test("agy-statusline")' "$AGY_SETTINGS")" '^5 true$'

echo "Quitar la máquina con un settings.json de agy compartido (un enlace)"
mv "$AGY_SETTINGS" "$T/dotfiles/agy-settings.json"
ln -s "$T/dotfiles/agy-settings.json" "$AGY_SETTINGS"
: > "$T/driver.log"
# Y las skills de Claude Code en unos dotfiles.
mv "$HOME/.claude/skills" "$T/dotfiles/claude-skills"
ln -s "$T/dotfiles/claude-skills" "$HOME/.claude/skills"
# Un exit-empty tuyo, que el kit no tiene que pisar al irse.
printf 'set -s exit-empty off\n' >> "$HOME/.tmux.conf"
expect "Desinstalar" "$(run uninstall)" "^OK\$"
expect "…y el exit-empty de tu tmux.conf se queda" "$(tmux -L twbkit show -sv exit-empty)" '^off$'
expect "…deja el enlace como estaba y avisa de que lo deja" \
    "$([ -L "$AGY_SETTINGS" ] && echo enlace) $(jq -r '.statusLine.command | test("agy-statusline")' "$T/dotfiles/agy-settings.json") $(grep -c "^LEFT $AGY_SETTINGS es compartido" "$T/driver.log")" '^enlace true 1$'
expect "…pero sí quita la entrada de hooks.json, que no es un enlace" "$(jq -c keys "$AGY_HOOKS")" '^\["other"\]$'
expect "…y, como esa status line aún llama al clon, el clon se queda" "[$(ls -d "$KIT" 2>/dev/null)] $(grep -c "se deja el clon, porque $AGY_SETTINGS aún lo usa" "$T/driver.log")" "^\[$KIT\] 1\$"

expect "…y deja la skill del kit de la carpeta compartida, y lo dice" \
    "$(cmp -s "$REPO/host-kit/skills/twb-orchestrate/SKILL.md" "$CLAUDE_SKILL" && echo sigue) $(grep -c "^LEFT $CLAUDE_SKILL es compartido" "$T/driver.log")" '^sigue 1$'

# ------------------------------------------------------------ quitar la máquina sin espacios
echo "Quitar la máquina con su tmux sin ningún espacio"
alive() { if kill -0 "$1" 2>/dev/null; then echo en-marcha; else echo parado; fi; }
server="$(tmux -L twbkit display-message -p -t demo: '#{pid}')"
expect "Volver a instalar el kit" "$(run install "$NEW")" "^OK\$"
tmux -L twbkit kill-session -t =demo
expect "…con el kit, el servidor sigue sin espacios" "$(alive "$server") [$(tmux -L twbkit list-sessions -F '#{session_name}' 2>&1)]" '^en-marcha \[\]$'
# En tu tmux.conf sigue tu «set -s exit-empty off».
expect "Desinstalar" "$(run uninstall)" "^OK\$"
sleep 1
expect "…con tu exit-empty off, el servidor sin espacios sigue, y sin el kit" \
    "$(alive "$server") $(tmux -L twbkit show -sv exit-empty 2>&1) [$(tmux -L twbkit show -gqv @twb_kit_dir 2>&1)]" '^en-marcha off \[\]$'
# Sin esa línea, se acaba, como en tmux.
sed -i.x '/^set -s exit-empty off$/d' "$HOME/.tmux.conf" && rm -f "$HOME/.tmux.conf.x"
# Con la versión anterior al arreglo el servidor puede haber muerto: se arranca otro.
[ "$(alive "$server")" = en-marcha ] || {
    tmux -L twbkit -f /dev/null new-session -d -s demo -c "$HOME"
    server="$(tmux -L twbkit display-message -p -t demo: '#{pid}')"
}
expect "Volver a instalar el kit" "$(run install "$NEW")" "^OK\$"
tmux -L twbkit kill-session -t =demo 2>/dev/null || true
expect "…cargado en su tmux sin espacios" "$(alive "$server") $(tmux -L twbkit show -gqv @twb_kit_version 2>&1)" "^en-marcha $NEW\$"
expect "Desinstalar" "$(run uninstall)" "^OK\$"
for _ in $(seq 25); do [ "$(alive "$server")" = en-marcha ] || break; sleep 0.2; done
expect "…y sin un exit-empty tuyo, el servidor sin espacios se acaba" "$(alive "$server")" '^parado$'

echo
if [ "$FAILS" = 0 ]; then echo "Todo bien."; else echo "$FAILS comprobaciones fallidas (KEEP=1 para conservar $T)."; exit 1; fi
