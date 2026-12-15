# Design

## Context

The plugin (see the stream-deck-plugin standards) draws each key as a 144×144 SVG from a pure view (`keys.ts` → `svg.ts`), with `ShowTitle: false` in the manifest. `StatusAction` keeps each key's settings, redraws every key when the poller's view changes (once a second while the hub answers, since each answer is a new view) and skips a `setImage` whose image did not change. Links open with `streamDeck.system.openUrl()` through `Hub.open()`.

The Stream Deck app still offers its «Title» field on every key and sends what the owner types in `titleParametersDidChange` (`payload.title`, with `titleParameters.showTitle`). `UserTitleEnabled` is left at its default (true).

Opening in the installed app relies on Chrome capturing links that come from other programs (decision D9 of `2026-12-14-stream-deck-plugin`). The owner's panel app is installed with Brave, which opens them in a tab. Chromium registers an installed app's `protocol_handlers` with the operating system, so a `web+twb:` link reaches the app whatever browser is the default and whether or not link capturing applies. The launch then arrives in the app's `launchQueue` (the manifest's `launch_handler` already focuses the open window) with the handler's URL as `targetURL`.

## Goals / Non-Goals

**Goals:**
- Keep the views pure and tested without the SDK: the title, the rotation's turn and Clawd's frame are inputs of the view functions.
- No second request loop: the Clawd key and the rotation read the poller's latest view.

**Non-Goals:**
- An animated GIF or a sprite sheet file: Clawd is drawn as SVG rectangles, like the state icons.
- Following the Stream Deck app's title font, size, colour or alignment.

## Decisions

### D1. The owner's title is an input of every view, kept by `StatusAction`

`StatusAction` handles `onTitleParametersDidChange`, keeps `payload.title` per key and redraws the key. The title outlives `onWillDisappear`: a key that leaves the screen (another page, a folder) and comes back keeps the same context id, and the app is not documented to send the title again then; a removed key's entry is a few bytes. `view()` receives it: `view(settings, title)`. Each view function in `keys.ts` takes an optional `title` and puts it where its label goes: `machineView` in place of the machine's name in every branch that names it (connected, connecting, «Sin conexión», «Sin máquina»), `tasksView` in place of «Tareas», `limitsView` in place of the alias of a single account, `claudeView` as a small line above the count (in ink over a coloured key, where it takes the place of the state's icon: the key's colour still tells the state, and the icon, the title, the count and the window name do not fit together in 144 px), `clawdView` as a small line under the creature. A title is trimmed; an empty one is no title. The SVG is unchanged: the title is one more `KeyLine`, cut with «…» by `fit()` like any line. `svg.test.ts` checks that the tallest view of each key (every optional line at once: the Claude key waiting with a title, Clawd calling with a title, the machine and limits keys with a title) keeps every line inside the key. The key ignores `showTitle`: with the manifest's `ShowTitle: false` the app does not draw the title, and the README tells the owner to leave «Mostrar título» off, or the app draws it over the key.

Alternative: a «Título» field in the plugin's own property inspector. Refused: the app already shows a title field on every key, and a second one would leave the first doing nothing.

### D2. «Todas» is the account value `*`, and its turn comes from the clock

The limits key's picker lists «Todas» (value `*`) first, then the accounts; an account id is `accountUuid:organizationUuid`, so it is never `*`. `limitsView(view, settings, title, now)` with `*` picks the account at `Math.floor(now / ROTATE_MS) % accounts.length`, `ROTATE_MS = 5_000`, in the hub's order, and draws it like a single account, alias included (the title is ignored there: the alias is what tells the accounts apart). With an empty list it shows «Sin cuentas»; with no `accounts` field (an older hub) it shows the «—» uses as today. The turn needs no timer of its own: the key is redrawn at each answer, once a second, and the image changes when the turn does. While the hub does not answer, the key shows why, not an account, so the rotation has nothing to move.

Alternative: a per-key counter advanced by a timer. Refused: it adds a timer per key and state to clear, and a turn computed from the clock is the same on every «Todas» key.

### D3. Clawd is pixel art drawn in `svg.ts`, its frame chosen by the clock

`KeyView` gains `clawd?: { mood: 'working' | 'calling' | 'sleeping'; frame: number }`. `clawdView(view, title, now)` (in `keys.ts`) picks the mood from the status: `calling` when a pane is in state question, attention or done (the key's background then takes the most urgent state's colour, as the Claude key's does), `working` when a pane is busy, `sleeping` otherwise; and the frame as `Math.floor(now / FRAME_MS) % CLAWD_FRAMES`, `FRAME_MS = 250`, `CLAWD_FRAMES = 4`. A view that is not `ok` gives the same «Configura el hub», «Token no válido», «Sin conexión» or «Conectando…» as every key. `svg.ts` draws Clawd on a grid of square pixels, original pixel art after the mascot's description: an orange (`#d97757`) block body, two dark eyes, short arms on the sides and four legs. Each mood has 4 frames: at work, the body bobs and the arms move in turn; calling, it hops with an arm raised; asleep, its eyes are closed lines, the body breathes and a «z» rises.

Alternative: an animated GIF given to `setImage`. Refused: the app's support for GIF through `setImage` is not documented for SDK 3, the frames could not follow the status, and a binary asset cannot be tested like the SVG.

### D4. Animation runs on a timer only the Clawd action owns, only while a Clawd key is on screen

`StatusAction` gains an optional `animate` period: when set, the action starts a `setInterval` of that period at its first key on screen and clears it at its last key's `onWillDisappear`, and each tick redraws its keys (`draw()` still skips an unchanged image). `ClawdAction` sets it to `FRAME_MS`; the other actions leave it unset. The timer sends images to the app, never a request: the hub is still asked by the poller alone. A view that is not `ok` gives the same image at every tick, so an unreachable hub costs no `setImage`.

### D5. «Abrir en» is a global setting; the installed app's link is opened by the operating system

The global settings gain `openIn`: `'browser'` (the default, also for a missing or unknown value) or `'app'`. Every inspector page shows it as a select under the token. `plugin.ts` hands the global settings to the `Hub` (`hub.configure(settings)`, which narrows the address, the token and `openIn` and configures the poller). `Hub.open(link)` opens `<hub>/<link>` with `streamDeck.system.openUrl()` for `browser`, and the link `protocolLink(link)` of `shared/panel-links.ts` (`web+twb://panel/<link>`, beside `launchHash`, which reads it back) for `app`. The SDK opens every URL in the default browser and does not support custom schemes (its `system` guide says so), so the `web+twb:` link goes to the operating system instead: `openWithSystem` of `hub.ts` runs `open <link>` on macOS and `explorer.exe <link>` on Windows with `execFile`, never through a shell (the link carries a pane link the hub gave), and rejects when the command fails (`open` exits with an error when no app is registered for the scheme; on Windows, where `explorer.exe` exits with 1 even when it opened the link, only a command that did not run). `StatusAction.open` catches that failure, logs it and shows the key's alert mark, as it does when the hub is not set up. Both openers are injected into the `Hub`, as `openUrl` is today, so the tests see which one a press used. `Hub.configure` hands the poller a new address and token only when one of them changed, so changing «Abrir en» alone does not send the keys back to «Conectando…». The `web+twb://panel/` prefix gives a well-formed URL with an authority, which the operating system's URL handling accepts, and leaves the panel link as its hash.

Alternative: try `web+twb:` and fall back to `https:` when no app takes it. Refused: on macOS, where `open` does report that no app is registered, the alert tells the owner the app is missing, while a fallback would open a tab, which «App instalada» exists to avoid; on Windows `explorer.exe` reports nothing useful, so a fallback could not be decided there anyway.

### D6. The manifest registers `web+twb`, and `launchHash` takes the hash of the link it carries

`manifest.webmanifest` gains `"protocol_handlers": [{ "protocol": "web+twb", "url": "/?open=%s" }]`. The browser launches the app at `https://<hub>/?open=<the web+twb link, escaped>`. `launchHash(url, origin)` of `shared/panel-links.ts` returns, for an address of the panel's origin with an `open` parameter, the hash of that parameter when it is a `web+twb:` URL (null when it names no place), and keeps today's answer otherwise. `web/src/launch.ts` runs it for each `launchQueue` launch, as today, and once at load on `location.href`, so a launch the browser delivers by loading the page also lands; both then remove the `open` parameter from the address with `history.replaceState`, keeping the hash. Navigating twice to the same place is harmless (the «same place again» scenario of `app-launch`).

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

- [The app may not send `titleParametersDidChange` when the plugin starts, only when the owner edits the title] → its documentation describes it for title changes; the owner checks on the Mac (step 9) that a key keeps its title after restarting the app. If it does not, that is a finding of the human review, fixed through these artifacts.
- [The owner turns on «Mostrar título» in the app] → the app draws the title over the key's own; the README says to leave it off.
- [`open` or `explorer.exe` hands the link to an app other than the panel's, or to none] → the operating system's handler for `web+twb` is the one the browser registered at install; the owner checks it on the Mac at step 9, and with no app the press opens nothing, as the README says.
- [Brave may not register web app protocol handlers with the operating system] → it is Chromium's feature and Brave keeps Chromium's web app system; the owner checks it on the Mac at step 9. «Navegador» stays the default, so nothing changes until the owner picks «App instalada».
- [The installed app picks up the new manifest late] → Chromium updates an installed app's manifest on its next launches; the README says to reinstall the app when `web+twb:` links do nothing.
- [The first `web+twb:` link asks for permission] → Chromium asks once whether the app may open these links; the README says to allow it and remember the choice.
- [`setImage` four times a second for each Clawd key] → only while it is on screen, and only images, no request; a Clawd key is one key.
- [Clawd is Anthropic's mascot] → the key draws an original pixel-art rendering of it, with no asset copied.

## Migration Plan

Nothing to migrate: a missing `openIn` means «Navegador», and the existing account values are left as they are. Rolling back the plugin leaves `openIn` and `*` in the stored settings, which 1.44.0 ignores (`*` then shows «Sin cuenta»).
