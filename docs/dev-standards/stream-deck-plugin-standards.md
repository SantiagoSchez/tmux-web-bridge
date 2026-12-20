# stream-deck-plugin standards

The conventions of the `stream-deck-plugin` layer (stream-deck-plugin/**). The principles in [base-standards.md](base-standards.md) apply first; this document adds what is specific to this layer. Keep it short and concrete: a rule here is something a reviewer can check, and something the code does not already show. What the manifests, the directory tree or the linter say is left out, where it cannot go stale.

## Stack

- A plugin for Elgato's Stream Deck app (7.1 or later, macOS and Windows), written with Elgato's Node.js SDK `@elgato/streamdeck` 3.x, run by the app's own Node 24. Each action is a `SingletonAction` subclass that sets `manifestId` as a class field, which is all the SDK's `@action` decorator does: the build needs no decorator support.
- Vite through `scripts/build.mjs`: `src/plugin.ts` into one ES module, `dist/dev.twb.status.sdPlugin/bin/plugin.js`, with the SDK and its `ws` bundled in (the app runs it with no `node_modules` beside it), plus the static folder. Rollup, Elgato's template's bundler, is not introduced.
- The property inspector pages (`static/dev.twb.status.sdPlugin/ui/*.html`) use Elgato's sdpi-components v4, a copy kept in the repository with its licence: the inspector never loads a script from the network.
- `@elgato/cli` (a locked dev dependency) validates and packs the built folder into the `.streamDeckPlugin`.
- Tests with `node:test` and `node:assert/strict`, run by `tsx`.

## Structure

- The pure logic, what the keys show and do, lives in modules of its own with no SDK import: `poll.ts` (the poll state), `keys.ts` (each action's view), `turn.ts` (the long press's turn), `svg.ts` (a view drawn as SVG), `choices.ts` (what the inspector's pickers offer). The SDK is imported only by `plugin.ts`, `hub.ts` (the global settings, the poller, the latest status, opening a link) and `src/actions/*.ts`: `status-action.ts`, the base every action extends, and one file per action. `saved-settings.ts` reads and writes the copy of the global settings on disk, with `node:fs` and no SDK.
- What the owner reads (each key, its title and «Mostrar título», installing, the hub's address and token, «Abrir en») is in [`stream-deck-plugin/README.md`](../../stream-deck-plugin/README.md).
- The identifiers are fixed for good (the app keys every placed key on them): the plugin `dev.twb.status`, its folder `dev.twb.status.sdPlugin`, and the actions `dev.twb.status.<action>`. A new action takes `dev.twb.status.<name>`; an existing one is never renamed.
- The hub side lives in the server layer: the route and its token in `server/src/index.ts`, `server/src/auth.ts` and `server/src/bearer-token.ts`, the answer in `server/src/status.ts` (`hubStatus`), the contract in `shared/types.ts` (`HubStatus` and its `Status*` types), documented in the root `README.md` («Ruta de estado»).

## Boundaries

- What other layers this one may import lives in [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs), run by the `boundaries` check of `.claude/ka.json` (`pnpm boundaries`): `/ka:review-pr` leaves it to the tool. It may import `shared/` only.
- Inside the layer, not enforced by a tool: the pure modules (`poll.ts`, `keys.ts`, `turn.ts`, `svg.ts`, `choices.ts`) import neither the SDK nor `node:` modules, so their tests need no Stream Deck.

## Conventions

- **The plugin is a client of `GET /api/status` only.** It needs nothing a widget on another origin could not have: no other route, no other token. A key that needs more from the hub first adds it to the status route (server layer). A key that makes something happen (the «Atajo» key opening a folder's space) never does it itself: it opens a panel link (`folderHref` of `shared/panel-links.ts`), and the panel, with the owner's session, acts on it (the web layer's `openFolder.ts`). The key checks first, from the status, what the panel would refuse (`shortcutLink` of `keys.ts` gives null for a machine not connected, a folder gone from its list, a missing subfolder), and shows the alert mark instead of opening.
- **One poller for every key.** One request at a time, at most once a second, only while a key of the plugin is visible (`onWillAppear` / `onWillDisappear` across every action); a slow answer skips the tick. The keys show «Sin conexión» only after 5 s without a good answer, and «Token no válido» at the first 401.
- **An action's UUID never changes.** The Stream Deck app keeps each placed key by its action's UUID: renaming an action changes its `Name` in the manifest and the code's names, never its `UUID` (`dev.twb.status.claude` is «Agente esperando», once «Claude esperando»).
- **Animation without requests.** An animated action sets `animate` (ms) on `StatusAction`, which redraws its keys on a timer that runs only while one of them is on screen; the view takes the frame from the clock (`agentView` of `keys.ts`: on «Agente esperando», the mascot `{ agent, state, frame }` of the pane it reports, or of the key's `mascot` setting asleep), and `draw()` skips an unchanged image. The timer never asks the hub.
- **State a press leaves on a key.** What a press changes on a key's image, such as the turn of a «Todas» limits key (a `Rotation` of `keys.ts`, moved by `nextRotation`), is kept by its action per key id, outlives `onWillDisappear` like the title, and goes into the view as a plain value (`rotationTurn(rotation, now)`), so the view stays pure; the action redraws the key at once with `draw()`.
- **One version for hub and plugin.** `static/dev.twb.status.sdPlugin/manifest.json` carries `"Version": "0.0.0.0"`; `build.mjs` writes the repository's `VERSION` into the built manifest as `X.Y.Z.0`. The `.streamDeckPlugin` is attached to the GitHub release of the same tag.
- **Settings.** The hub's address, the token and «Abrir en» (`openIn`) are global settings (every key reads them), read by `Hub.configure`, which restarts the poll only when the address or the token changed; a key's own choices are its settings. Every reader of a setting defaults a missing field, so settings saved by an older version still load. A saved choice the hub no longer lists stays selected, marked «(no está)». The Stream Deck app deletes the global settings with the plugin, so `saved-settings.ts` keeps `hubUrl`, `token` and `openIn` in `twb/stream-deck.json` of the per-user application data folder (mode `0600`), written from `plugin.ts` on each change, and `startSettings` restores them at start when the global settings have neither a hub nor a token. A new global setting the owner types once is added to its `FIELDS`.
- **The app draws the title; the key draws the rest.** Each key gets a 144×144 SVG from `svg.ts` through `setImage()`, only when it changes. The manifest's states leave `ShowTitle` at its default, so the app draws the owner's title over the image, with the owner's font, colour and alignment; the plugin never draws it. `onTitleParametersDidChange` tells `StatusAction` whether the title is shown (`titleShown` of `keys.ts`: «Mostrar título» on and a title that is not blank); it keeps that per key id, across `onWillDisappear`, and passes it to `view(settings, titled, id)`, where a view leaves out its label line and keeps its values. Shapes inside a key are SVG, never emoji (each agent's mascot is pixel art of rectangles, drawn with its pose's mark from `shared/mascots.ts`, as the panel draws it; the count a badge at the top left, clear of the marks): the app draws the SVG with its own fonts. Colours are the panel's dark palette, and the thresholds come from `shared/` (`HIGH` of `machine-stats.ts`, the limits' of `limits.ts`), so a key and the panel never disagree.
- **Links open where «Abrir en» says.** A press calls `Hub.open(link)`. With «Navegador» it calls `streamDeck.system.openUrl()` with the hub's address and the panel link (the default browser; with Chrome and its link capturing on, the installed app takes it). With «App instalada» it hands the `web+twb:` link of `protocolLink` (`shared/panel-links.ts`) to `openWithSystem` of `hub.ts` (`open` on macOS, `explorer.exe` on Windows, through `execFile`, never a shell), since the SDK's `openUrl` takes every URL to the default browser and does not support custom schemes; the operating system hands it to the app that registered the protocol (the web layer's manifest and `launch.ts`).
- **Icons.** The plugin's own icon is a PNG of 256 and 512 px (`imgs/plugin.png`, `plugin@2x.png`, made from the panel's `web/public/icons/icon-512.png`): `streamdeck validate` refuses an SVG there. The category's and the actions' icons are SVG.
- **Languages.** Code, identifiers and comments in English; the keys' texts, the property inspector and the README in Spanish (Spain, «tú»).

## Forbidden patterns

- A second request loop, or a request per key: go through the poller.
- `fetch` without a timeout: the poller's request carries one, so a hub that hangs turns into «Sin conexión».
- A script or style loaded from the network in a property inspector page: keep a local copy.
- Renaming a UUID of the manifest: placed keys would be lost.

## Testing

- The pure modules are tested next to them (`src/<module>.test.ts`), one test per scenario of the `stream-deck-plugin` spec that they decide.
- The poller is tested against a real HTTP server on a loopback port the test picked, with an injected timer: never a mocked `fetch`.
- The actions are tested in `src/actions.test.ts` with the real hub and poller against the loopback server; only the key (`showAlert`, `setImage`), the browser (the `openUrl` the `Hub` takes) and the operating system's opener (its `openWithSystem`) are fakes, and the long press, the mascot's frames and the «Todas» turn run on `node:test`'s mock timers (one `tick` per frame, each followed by `hub.poller.idle()`: a single tick moves the mocked clock to its end before the timers run). What only the app can show (the inspector's connection, the images on a real key, Chrome taking the link) is checked by `streamdeck validate` and tried on the Mac by hand.
- The test, typecheck and lint commands are configured in `.claude/ka.json` and listed in the «Run tests, typecheck and lint» step of [the mandatory steps](../../.claude/rules/ka-mandatory-steps.md); never copy them here, where they would go stale.

## Common workflows

- **A new key action**: its UUID, name, tooltip, icon (`imgs/action-<name>.svg`) and inspector page in `static/dev.twb.status.sdPlugin/manifest.json` and `ui/<name>.html` (a picker that depends on another, as the folders on the machine, is sent again from the action's `onDidReceiveSettings`); its view in `keys.ts` with its tests; its class in `src/actions/<name>.ts`, registered in `plugin.ts`; the README; the `stream-deck-plugin` spec.
- **A new value on a key, or a new place a press opens**: first in `HubStatus` (`shared/types.ts`, `server/src/status.ts` with its test, the README's «Ruta de estado»), as the machine's `link` and `folders` were, then the view in `keys.ts` or the action's `onKeyDown`, with a fallback for an older hub that lacks it.
- **Trying a branch**: `pnpm --filter stream-deck-plugin package` builds and packs `dist/twb-stream-deck-vX.Y.Z.streamDeckPlugin`, the release's file; open it on the computer with the Stream Deck app, which replaces the installed plugin.
