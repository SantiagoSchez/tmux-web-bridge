# Design

## Context

The plugin (see the stream-deck-plugin standards) draws each key as a 144×144 SVG from a pure view (`keys.ts` → `svg.ts`), with `ShowTitle: false` in the manifest. `StatusAction` keeps each key's settings, redraws every key when the poller's view changes (once a second while the hub answers, since each answer is a new view) and skips a `setImage` whose image did not change. Links open with `streamDeck.system.openUrl()` through `Hub.open()`.

The Stream Deck app offers its «Title» field on every key, draws the title over the key's image with the owner's font, size, colour and alignment (top, middle, bottom) when «Mostrar título» is on, and sends both in `titleParametersDidChange` (`payload.title`, `payload.titleParameters.showTitle`). `UserTitleEnabled` is left at its default (true).

The status route lists each machine's Claude panes only: nothing in it names a machine's windows, so a machine key cannot link to one without a new field.

Opening in the installed app relies on Chrome capturing links that come from other programs (decision D9 of `2026-12-14-stream-deck-plugin`). The owner's panel app is installed with Brave, which opens them in a tab. Chromium registers an installed app's `protocol_handlers` with the operating system, so a `web+twb:` link reaches the app whatever browser is the default and whether or not link capturing applies. The launch then arrives in the app's `launchQueue` (the manifest's `launch_handler` already focuses the open window) with the handler's URL as `targetURL`.

## Goals / Non-Goals

**Goals:**
- Keep the views pure and tested without the SDK: whether the title is shown, the rotation's turn and Clawd's frame are inputs of the view functions.
- No second request loop: the Claude key's animation and the rotation read the poller's latest view.

**Non-Goals:**
- An animated GIF or a sprite sheet file: Clawd is drawn as SVG rectangles.
- Laying the key's values out around the title: the owner picks the title's alignment.

## Decisions

### D1. The Stream Deck app draws the title; a key with a shown title leaves out its label

The manifest's states show the title by default (no `ShowTitle: false`), so the app draws what the owner types, as the owner styles it. The plugin never draws the title. `StatusAction` handles `onTitleParametersDidChange` and keeps per key whether a title is shown: `titleShown(title, showTitle)` of `keys.ts`, true when `showTitle` is on and the title is not blank. That flag outlives `onWillDisappear`: a key that leaves the screen (another page, a folder) and comes back keeps the same context id, and the app is not documented to send the title again then; a removed key's entry is a few bytes. `view(settings, titled, id)` receives it (the key's id lets an action find what it keeps per key, such as the rotation of D2), and each view function in `keys.ts` takes `titled` and, when true, leaves out its label line: `machineView` the machine's name in every branch that names it (connected, connecting, «Sin conexión», «Sin máquina»), `tasksView` «Tareas», `limitsView` the alias of a single account. The values stay, centred as before; the owner aligns the title where it does not cover them. «Claude esperando» has no label, and «Todas» keeps the alias, which tells the accounts apart: both ignore `titled`.

Alternative: keep drawing the title in the key's own style (the first version of this change). Refused by the owner at the review: the app's title can be placed, coloured and sized, the key's cannot.

Alternative: draw the label too and let the app's title cover it. Refused: two texts on top of each other, and the owner would have to empty the label's place by hand.

### D2. «Todas» is the account value `*`; its turn comes from the clock and from presses

The limits key's picker lists «Todas» (value `*`) first, then the accounts; an account id is `accountUuid:organizationUuid`, so it is never `*`. The turn of a key is a `Rotation { step, at }`: `rotationTurn(r, now) = r.step + Math.floor((now - r.at) / ROTATE_MS)`, `ROTATE_MS = 5_000`, and `limitsView(view, settings, titled, turn)` with `*` shows the account at `turn % accounts.length`, in the hub's order, alias included. A key starts at `{ step: 0, at: 0 }`, so every «Todas» key shows the same account until it is pressed. A press on a «Todas» key sets its rotation to `nextRotation(r, now) = { step: rotationTurn(r, now) + 1, at: now }` and redraws it at once: the next account, which then stays 5 seconds. `LimitsAction` keeps the rotation per key, kept across `onWillDisappear` like the title. With one account chosen, a press opens the panel as before. A press on a «Todas» key with no account to move to (none in the answer, an older hub, a hub that does not answer) shows the alert mark. With an empty list the key shows «Sin cuentas»; with no `accounts` field (an older hub) it shows the «—» uses as before. The clock's turn needs no timer: the key is redrawn at each answer, once a second.

Alternative: a press only, with no rotation by itself. Refused by the owner: the key keeps moving, and a press skips ahead.

### D3. «Claude esperando» shows Clawd, drawn in `svg.ts`, its frame chosen by the clock

`KeyView` gains `clawd?: { mood: 'working' | 'calling' | 'sleeping'; frame: number }` and `badge?: string`, and loses the state icon. `claudeView(view, settings, now)` looks at the key's panes, those its machine and space filter keeps: `calling` when one is in state question, attention or done, over the most urgent state's colour, with their count as the badge and the most urgent pane's window name as the line below; `working` when none waits and one is busy; `sleeping` otherwise, both on the rest colour with no count and no line. The frame is `Math.floor(now / FRAME_MS) % CLAWD_FRAMES`, `FRAME_MS = 250`, `CLAWD_FRAMES = 4`. A view that is not `ok` gives the same «Configura el hub», «Token no válido», «Sin conexión» or «Conectando…» as every key. `svg.ts` draws Clawd on a grid of 7 px squares, original pixel art after the mascot's description: an orange (`#d97757`) block body, two dark eyes, short arms on the sides and four legs. Each mood has 4 frames: at work, the body bobs and the arms move in turn; calling, it hops with an arm raised; asleep, its eyes are closed lines, the body breathes and a «z» rises. The badge is a circle in the key's ink at the top right corner, drawn last, over Clawd's raised arm if they meet, with the count in the key's colour, as an app icon's badge.

Alternative: a separate «Clawd» key beside «Claude esperando» (the first version of this change). Refused by the owner at the review: one key shows both.

Alternative: an animated GIF given to `setImage`. Refused: the app's support for GIF through `setImage` is not documented for SDK 3, the frames could not follow the status, and a binary asset cannot be tested like the SVG.

### D4. Animation runs on a timer only the Claude action owns, only while one of its keys is on screen

`StatusAction` has an optional `animate` period: when set, the action starts a `setInterval` of that period at its first key on screen and clears it at its last key's `onWillDisappear`, and each tick redraws its keys (`draw()` still skips an unchanged image). `ClaudeAction` sets it to `FRAME_MS`; the other actions leave it unset. The timer sends images to the app, never a request: the hub is still asked by the poller alone. A view that is not `ok` gives the same image at every tick, so an unreachable hub costs no `setImage`.

### D5. «Abrir en» is a global setting; the installed app's link is opened by the operating system

The global settings gain `openIn`: `'browser'` (the default, also for a missing or unknown value) or `'app'`. Every inspector page shows it as a select under the token. `plugin.ts` hands the global settings to the `Hub` (`hub.configure(settings)`, which narrows the address, the token and `openIn` and configures the poller). `Hub.open(link)` opens `<hub>/<link>` with `streamDeck.system.openUrl()` for `browser`, and the link `protocolLink(link)` of `shared/panel-links.ts` (`web+twb://panel/<link>`, beside `launchHash`, which reads it back) for `app`. The SDK opens every URL in the default browser and does not support custom schemes (its `system` guide says so), so the `web+twb:` link goes to the operating system instead: `openWithSystem` of `hub.ts` runs `open <link>` on macOS and `explorer.exe <link>` on Windows with `execFile`, never through a shell (the link carries a pane link the hub gave), and rejects when the command fails (`open` exits with an error when no app is registered for the scheme; on Windows, where `explorer.exe` exits with 1 even when it opened the link, only a command that did not run). `StatusAction.open` catches that failure, logs it and shows the key's alert mark, as it does when the hub is not set up. Both openers are injected into the `Hub`, as `openUrl` is today, so the tests see which one a press used. `Hub.configure` hands the poller a new address and token only when one of them changed, so changing «Abrir en» alone does not send the keys back to «Conectando…». The `web+twb://panel/` prefix gives a well-formed URL with an authority, which the operating system's URL handling accepts, and leaves the panel link as its hash.

Alternative: try `web+twb:` and fall back to `https:` when no app takes it. Refused: on macOS, where `open` does report that no app is registered, the alert tells the owner the app is missing, while a fallback would open a tab, which «App instalada» exists to avoid; on Windows `explorer.exe` reports nothing useful, so a fallback could not be decided there anyway.

### D6. The manifest registers `web+twb`, and `launchHash` takes the hash of the link it carries

`manifest.webmanifest` gains `"protocol_handlers": [{ "protocol": "web+twb", "url": "/?open=%s" }]`. The browser launches the app at `https://<hub>/?open=<the web+twb link, escaped>`. `launchHash(url, origin)` of `shared/panel-links.ts` returns, for an address of the panel's origin with an `open` parameter, the hash of that parameter when it is a `web+twb:` URL (null when it names no place), and keeps today's answer otherwise. `web/src/launch.ts` runs it for each `launchQueue` launch, as today, and once at load on `location.href`, so a launch the browser delivers by loading the page also lands; both then remove the `open` parameter from the address with `history.replaceState`, keeping the hash. Navigating twice to the same place is harmless (the «same place again» scenario of `app-launch`).

### D7. The status route gives each machine's first window; the machine key opens it

`StatusMachine` gains `link?: string`: for a connected machine, `windowHref(machine, window)` of its first space's first window, as the hub's tree view (the panel's order) lists them, so `#/h/<machine>/w/<window>`; absent for a machine that is not connected or has no window. The field is only added, as the server standards ask of `HubStatus`. `MachineAction` opens that link, and `#/` when the machine is missing from the answer or has no link (an older hub included), as before.

Alternative: a panel route for a machine (`#/h/<machine>`). Refused: the panel has none, and the hub already knows which window comes first.

### D8. «Atajo» opens a panel link, and the panel opens the folder's space

The plugin's token can only read, and stays so: the key never creates anything itself. `folderHref(host, folder, sub?)` of `shared/panel-links.ts` builds the link `#/h/<host>/open?folder=<path>[&sub=<name>]` (each part URL-encoded), and `parseFolderHref(hash)` reads it back; both are tested from `server`, as `launchHash` is. A press on an «Atajo» key opens that link through `Hub.open`, so «Abrir en» applies to it as to every key.

In the panel, `router.ts` does not make the link a page: it parses as the list. `web/src/openFolder.ts` watches the route; when the address carries a folder link, it puts `#/` in its place (`navigate('#/', true)`, so going back never runs it again), waits up to 20 seconds until the websocket is open and the machine is in the tree with status `ok`, then runs the tree action `openProject` with the folder, the subfolder and the owner's `skipPermissions`, exactly as «Nuevo espacio» opens a folder that is not a repository, and shows the space with `openSessionWhenReady`. `openProject` already reuses an open space of that name and refuses a folder that is not among the machine's. A failure is the action's own toast; a machine that never answers gives the toast «No se pudo abrir <carpeta>: <máquina> no responde».

A machine may hold the same path twice, on its own and as a folder with subfolders, and `openProject` tells them apart by whether a subfolder comes (`sameFolder` of `shared/folders.ts`). The key's setting `folder` therefore names the entry, not only its path: `folderKey(f)` of `keys.ts` is the path, followed by `/*` for a folder with subfolders, the value `folderChoices` gives and `shortcutTarget` matches. The key's picker needs the machine's folders: `StatusMachine` gains `folders?: StatusFolder[]` (`name`, `path`, and `subfolders: true` for a folder with subfolders), from the hub's settings, for every machine whatever its connection, passed to `hubStatus` as one more argument. A folder with subfolders takes the subfolder's name in a text field of the inspector («Subcarpeta»): the status route never asks a machine, and its subfolders are on the machine's disk.

The key (`shortcutView` of `keys.ts`) shows the folder's name (the subfolder's when set; its label, left out under a shown title) and the machine's name below, both on the rest colour; a disconnected machine turns it red with «Sin conexión», a connecting one says «Conectando…», a machine the hub no longer has «Sin máquina», a folder no longer among the machine's «Sin carpeta», a folder with subfolders with no subfolder set «Escribe la subcarpeta», and a subfolder name the panel refuses (`folderNameProblem` of `shared/folders.ts`: a `/`, a leading dot) «Subcarpeta no válida». A folder the hub no longer gives is named with `baseName` of `shared/folders.ts`. A subfolder set on a folder without subfolders is ignored. `shortcutLink(view, settings)` gives the link a press opens, or null in each of those cases. A press shows the alert mark instead of opening when `shortcutLink` gives null: the machine is not connected, the folder is not among its folders (an older hub, which gives no folders, included), or the subfolder is missing or refused.

Alternative: a write token for the plugin, which would open the space itself. Refused with the owner: whoever holds that token could open spaces on the owner's machines, and the press opens the panel anyway.

Alternative: the folder typed as a path. Refused with the owner: a typo shows only at the press, and the panel would have to add the folder to the machine's list.

### D9. The global settings are kept in a file of the owner's folder too

Uninstalling a plugin deletes its global settings in the Stream Deck app, so a reinstall asked for the hub's address and the token again. `src/saved-settings.ts` keeps a copy in `twb/stream-deck.json` under the operating system's per-user application data folder (`~/Library/Application Support` on macOS, `%APPDATA%` on Windows, `$XDG_CONFIG_HOME` or `~/.config` elsewhere): `hubUrl`, `token` and `openIn`, nothing else. It is written with mode `0600` in a folder of mode `0700`, through a temporary file renamed over it, so a crash never leaves half a file. Each time the plugin receives its global settings, and once at start, it writes them when they differ from the file. The SDK's listener of `onDidReceiveGlobalSettings` does not receive the answer to `getGlobalSettings()` (it carries an `id`), so the empty settings a reinstall starts with never reach the file before `startSettings` reads it.

At start (`plugin.ts`), `startSettings(global, saved)` decides, and its answer says with its type what it carries (`{ settings: SavedSettings; restore: true } | { settings: GlobalSettings; restore: false }`), so the restored settings go to `setGlobalSettings` without a cast (`SavedSettings` is a type alias, which the SDK's JSON object accepts, not an interface): global settings with neither an address nor a token, and a file that has one, mean a reinstall; the plugin then takes the file's settings and writes them back into its global settings (`setGlobalSettings`), so every key's settings page shows them. Any other case keeps the global settings, which are the owner's latest edit. Clearing both fields in a settings page clears the file too, so the owner can forget the hub. A file that cannot be read or parsed counts as none; a failed write is logged and changes nothing else.

Alternative: the token in the macOS Keychain. Refused with the owner: it works only on the Mac, and macOS may ask for permission to read it; the Stream Deck app keeps the same token in plain text in its own settings anyway.

## Flow

```mermaid
sequenceDiagram
  participant K as Stream Deck key
  participant P as Plugin (Hub.open)
  participant OS as Operating system
  participant B as Browser (Chromium)
  participant A as Panel app window
  K->>P: press
  P->>OS: open / explorer.exe "web+twb://panel/#/tasks"
  OS->>B: the handler the app registered
  B->>A: focus-existing, launchQueue targetURL = https://hub/?open=web%2Btwb...
  A->>A: launchHash → #/tasks, navigate, drop ?open
```

With «Navegador», the plugin opens `https://<hub>/#/tasks` as today and the rest of D9 of `2026-12-14-stream-deck-plugin` applies.

## Risks / Trade-offs

- [The app may not send `titleParametersDidChange` when the plugin starts, only when the owner edits the title] → its documentation describes it for title changes; the owner checks on the Mac (step 9) that a key keeps its title, without its label, after restarting the app. If it does not, that is a finding of the human review, fixed through these artifacts.
- [The app's title covers the key's values] → the owner aligns it top, middle or bottom; the label it replaces is gone, so its place is free.
- [Keys placed with 1.44.0 keep «Mostrar título» off] → the app stores it per key; the README says to turn it on in the «T» menu.
- [`open` or `explorer.exe` hands the link to an app other than the panel's, or to none] → the operating system's handler for `web+twb` is the one the browser registered at install; on the Mac a press with no app shows the alert mark.
- [Brave may not register web app protocol handlers with the operating system] → it is Chromium's feature and Brave keeps Chromium's web app system; the owner checks it on the Mac at step 9. «Navegador» stays the default.
- [The installed app picks up the new manifest late] → Chromium updates an installed app's manifest on its next launches; the README says to reinstall the app when `web+twb:` links do nothing.
- [The first `web+twb:` link asks for permission] → Chromium asks once whether the app may open these links; the README says to allow it and remember the choice.
- [`setImage` four times a second for each «Claude esperando» key] → only while it is on screen, and only images, no request.
- [Clawd is Anthropic's mascot] → the key draws an original pixel-art rendering of it, with no asset copied.
- [The token sits in a file of the owner's folder] → readable only by the owner (`0600`), as the Stream Deck app already keeps it in its settings; it only reads the status.
- [Any page can link to the panel's folder link] → opening it does what «Nuevo espacio» does with one of the machine's own folders and types nothing but the machine's command; the panel needs the owner's session, and `openProject` refuses any other folder.
- [The status route lists folder names and paths to whoever holds the read-only token] → the token already lists every pane's machine, space and window; the folders' names and paths are of the same kind.

## Migration Plan

Nothing to migrate: a missing `openIn` means «Navegador», and the existing account values are left as they are. Rolling back the plugin leaves `openIn` and `*` in the stored settings, which 1.44.0 ignores (`*` then shows «Sin cuenta»). The status route's new `link` and `folders` are ignored by readers that do not know them.
