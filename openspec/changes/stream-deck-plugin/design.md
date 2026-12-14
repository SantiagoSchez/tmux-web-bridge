# Design

## Context

See proposal.md for the motivation. What exists today:

- `GET /api/status` is built by `hubStatus()` of `server/src/status.ts` from `treeView(checkNow())` and the board, in `server/src/index.ts`. Its token, scope and CORS are settled (`status-api` spec); this change only adds fields to its answer.
- A machine's load lives in the hub as `lastStats` (`server/src/index.ts`), the last `MachineStats` each `MachineStatsReader` reported; a reader does not read a value the panel hides (`machine-stats` spec), and drops the machine's load when it goes stale. `shared/machine-stats.ts` already computes the panel's percentages (`memUse`, `diskUse`) and thresholds (`HIGH`).
- An account's 5-hour and weekly use, as the usage strip shows it, is chosen in the browser: `rows()` of `web/src/components/LimitsBar.tsx` takes, per account of `accountsInfo`, the fresher of the hub's reading (`ClaudeAccount.usage`) and a statusline's (`HostInfo.limits`, already filtered by `checkLimits` in `treeView`), skipping an email two accounts share; `Meter` shows 0 % once `resetsAt` has passed.
- The panel is a PWA (`web/public/manifest.webmanifest`, `display: standalone`, no `launch_handler`) with hash routes (`web/src/router.ts`: `#/`, `#/tasks`, `#/h/<host>/w/<window>[/p/<pane>]`).
- The browser extension is the model of an out-of-hub client: its own pnpm package, built with Vite, tested with `node:test` through `tsx`, released as an asset of the GitHub release by `.github/workflows/release.yml`, with shared contract types in `shared/types.ts`.
- Elgato's SDK `@elgato/streamdeck` 3.x needs Node 24 in the Stream Deck app (7.1 or later). Actions are `SingletonAction` subclasses registered with `streamDeck.actions.registerAction()`, keyed by their `manifestId` (which the SDK's `@action({ UUID })` decorator sets); settings per key and global settings go through `streamDeck.settings`; the property inspector (an HTML page in the plugin) talks to the plugin with `sendToPlugin` / `sendToPropertyInspector`; `streamDeck.system.openUrl()` opens a URL with the default browser. `@elgato/cli` validates and packs the `.sdPlugin` folder into a `.streamDeckPlugin`.

## Goals / Non-Goals

**Goals:**

- The plugin is a client of `GET /api/status` only: it needs nothing from the hub that a widget on another origin could not have.
- Panel and keys never disagree: the hub computes the same load percentages and the same account use the panel shows, with the same shared code.
- Everything that decides what a key shows is pure and tested without the Stream Deck app.

**Non-Goals:**

- Running the plugin's tests inside the Stream Deck app, or an E2E suite for it: the app runs only on macOS and Windows; the owner checks the keys by hand (step 9).
- A second token type or any write route.

## Flow

```
Stream Deck app ──(websocket, SDK)── plugin (Node 24, one process)
                                       │  1 Hz while ≥1 key visible
                                       │  GET <hub>/api/status  Authorization: Bearer <status token>
                                       ▼
                                     hub: index.ts STATUS_ROUTE
                                       hubStatus(treeView(check), board.list, lastStats, accountsView(check), now)
                                         machines[].panes      (as today)
                                         machines[].load       (new: lastStats → statusLoad())
                                         accounts[]            (new: accountLimits() of shared/, as LimitsBar)
                                       ◄── HubStatus JSON
plugin: poll state → keys.ts (pure view per action and settings) → svg.ts → action.setImage(data URL)
key press: link of the pane / #/tasks / #/ → streamDeck.system.openUrl(<hub> + link)
  → default browser (Chrome) → link capturing → installed panel app
  → launch_handler focus-existing → launchQueue consumer in the panel → navigate(hash)
property inspector (ui/*.html, sdpi-components) ⇄ plugin: global settings (hub, token), key settings,
  and the lists of machines, spaces and accounts from the latest answer (sendToPlugin datasources)
```

## Decisions

### D1. The plugin is a layer of its own, `stream-deck-plugin/`

Context: the plugin is released with the hub but runs in another program, on another machine, with its own SDK and runtime. Decision: a pnpm workspace package `stream-deck-plugin` at the root, a new layer in `.claude/ka.json` (paths `stream-deck-plugin/**`, commands `pnpm --filter stream-deck-plugin test` and `typecheck`, changelog scope `stream-deck-plugin`), with its standards document `docs/dev-standards/stream-deck-plugin-standards.md` written by `ka sync --scaffold` and filled from this design, its row in `AGENTS.md`, and a rule in `.dependency-cruiser.cjs` that lets it import only `shared/` (and only types and pure helpers). Consequences: the boundaries check's paths and `pnpm boundaries` include `stream-deck-plugin/src`; the plugin and the hub share the `HubStatus` type, so a change of the contract breaks the plugin's typecheck instead of a key in production. Alternative: a folder inside `browser-extension/`; refused, the two have nothing in common but being clients.

### D2. The plugin's identifier is `dev.twb.status`

The plugin's UUID is `dev.twb.status`, its folder `dev.twb.status.sdPlugin`, and its actions `dev.twb.status.claude`, `dev.twb.status.tasks`, `dev.twb.status.limits` and `dev.twb.status.machine`, under the category «twb». The UUID names the plugin forever (the app keys the installed plugin and every placed key on it), so it never changes; it is not published on the Marketplace, so no domain is claimed. It names no person or machine (the repository is public).

### D3. Built with Vite into one file, the SDK bundled

`scripts/build.mjs` builds `src/plugin.ts` with Vite into `dist/dev.twb.status.sdPlugin/bin/plugin.js`, one self-contained ES module for Node 24 with `@elgato/streamdeck` and its `ws` bundled in, and copies `static/dev.twb.status.sdPlugin/` (the manifest, the property inspector pages, the icons) next to it, writing the repository's `VERSION` into the manifest's `Version` as `X.Y.Z.0`. Each action sets `manifestId` as a class field instead of using the SDK's `@action` decorator, which only sets that field, so the build needs no decorator support. Alternative: Rollup, as Elgato's template does; refused to keep one bundler in the repository, as the extension does.

### D4. One poller for every key, at 1 Hz, only while a key is visible

A single `Poller` in the plugin counts the visible keys of every action (`onWillAppear` / `onWillDisappear`) and runs a 1 s timer only while the count is above zero; it sends one request at a time (a request still in flight skips the tick) with a 4 s timeout. Its state is pure (`poll.ts`): `startPoll(configured, now)` gives `unset` without an address or a token and `connecting` with them, and the reducer `nextPoll(poll, event, now)`, over the events `answer(status)`, `unauthorized` and `failed`, gives `unauthorized`, `offline` (no good answer for 5 s, so a single lost request does not flash the keys) or `ok(status)`. After each change it re-renders every visible key: the `Hub` calls each action's listener on its own, so one that throws is logged and neither stops the others nor ends the plugin's process (the SDK turns a second uncaught error into an exit). The poller accepts an answer with `machines` and `tasks`; an answer without `accounts`, from a hub older than the plugin, keeps them absent (`PluginStatus` of `poll.ts`, a `HubStatus` whose `accounts` may be missing), and the limits key then shows «—» for both uses instead of «Sin cuenta». A change of the global settings resets it and polls at once.

### D5. What a key shows is a pure view, drawn as SVG

`keys.ts` turns (poll state, action, key settings) into a `KeyView` (background colour, an optional state icon, and lines of text with their colour and size), one function per action; `svg.ts` draws a `KeyView` as a 144×144 SVG data URL given to `action.setImage()`, and the key's title stays empty so the app does not draw over it. Colours are the panel's dark palette: question `#ca9ee6`, attention `#ef9f76`, done `#a6d189`, rest `#303446` with `#c6d0f5` text, red `#e78284`, amber `#e5c890`; the thresholds come from `shared/` (`HIGH` for the load, 60/80 for the limits, a new shared constant that `LimitsBar.tsx` also uses). Long names are cut with an ellipsis to fit the key. The state icons (question mark, speech bubble, check mark) are drawn as SVG shapes, not emoji: the app renders the SVG with its own fonts, where an emoji may not exist. Before the first answer, the keys show «Conectando…». The tests run on the views, and on the SVG only for escaping and for what text it holds.

### D6. The press logic is a small state per key

A key down starts a 500 ms timer; if it fires, the key runs its long action and marks the press consumed; a key up before it runs the short action. Only «Claude esperando» has a long action. Its turn is pure (`nextInTurn(panes, lastOpened)`): the pane after the last one this key opened, by its `host`/`pane` ids, in the status' urgency order, the first one when the last is gone or after the last. A short press opens the first pane and records it, so the turn starts again from there. With nothing to open, the key calls `showAlert()`. The other actions open `#/tasks` or `#/`.

### D7. The status route computes the load and the limits with the panel's own code

`hubStatus()` takes two more inputs: the machines' latest `MachineStats` and the accounts' view. For each connected machine with stats, `statusLoad()` gives `{ cpu?, mem?, temp?, disk? }` as whole numbers (`Math.round`, the same rounding the panel shows), `mem` from `memUse()` and `disk` from `diskUse()` of the first (main) disk; an absent value stays absent. For the limits, the choice of `rows()` in `LimitsBar.tsx` moves to `accountLimits(accounts, hosts, now)` in a new `shared/limits.ts`: per hub account, the fresher of its own reading and its statusline reading (none when another account shares its email), with the use set to 0 once its window restarted; the panel keeps its rows of accounts only a statusline knows, built on top. `HubStatus.accounts` lists `{ id, alias, plan?, fiveHour?, sevenDay? }` with `{ pct, resetsAt }`, in the strip's order (by alias). The email is left out: the token is read-only but can sit in a config file of another program.

New types in `shared/types.ts`: `StatusLoad`, `StatusAccount`; `StatusMachine.load?: StatusLoad`; `HubStatus.accounts: StatusAccount[]`.

### D8. The property inspector uses Elgato's sdpi-components, vendored

Each action has its HTML page in `static/dev.twb.status.sdPlugin/ui/`, built with sdpi-components v4, whose script is copied into the repository with its licence (Elgato recommends a local copy, and the inspector then works offline). The hub section (`<sdpi-textfield global setting="hubUrl">`, `<sdpi-password global setting="token">`) is on every page, so the owner can set it from any key. Machine, space and account pickers are `<sdpi-select>` with a `datasource` the plugin answers from its latest status (`onSendToPlugin`), adding the saved choice when the hub no longer has it, marked «(no está)». The machine key's values are two selects (first value, second value or «ninguno»), CPU and memory by default.

### D9. Opening in the installed app relies on Chrome's link capturing and a launch handler

The plugin opens `<hub><link>` with `streamDeck.system.openUrl()`. With Chrome as the default browser and «Abrir enlaces compatibles» turned on for the installed twb app, Chrome hands the link to the app. The manifest gains `"launch_handler": { "client_mode": ["focus-existing", "auto"] }`, so Chrome focuses the app's open window instead of opening another and queues the launch; `web/src/launch.ts` sets a `launchQueue` consumer that, when the target URL is of this origin, navigates to its hash with `navigate()` of `router.ts`; a target with no hash (the app's start address, from its icon) moves nothing, so the window stays where it was and its history keeps no extra entry (`launchHash` of `shared/panel-links.ts` gives null for it). A browser without `launchQueue` ignores both, and a link then opens a new window or a tab. Alternative: the plugin launching Chrome with `--app-id`; refused, it would tie the plugin to one browser's binaries and profile paths.

### D10. Released as a GitHub release asset

`.github/workflows/release.yml` installs, typechecks, tests and builds `stream-deck-plugin` as it does the extension, runs `streamdeck validate` and `streamdeck pack` from `@elgato/cli` (a dev dependency of the package, so the version is locked) on the built folder, and uploads `twb-stream-deck-$TAG.streamDeckPlugin` with the extension's zip, before the release is published.

## Risks / Trade-offs

- [The Stream Deck app runs only on macOS and Windows; nothing here can drive it] → the logic is pure and tested; the build is validated with `streamdeck validate` in CI; the owner tries the keys on the Mac before the merge (step 9), from a local `.streamDeckPlugin` built on the branch.
- [Chrome's link capturing is off by default for an installed app, or Chrome is not the default browser] → the link opens in a tab of the default browser; the plugin's README says how to turn it on.
- [A `launch_handler` changes how every outside link opens the installed app, notifications included] → the service worker focuses or opens windows itself (`clients.openWindow`), which the launch handler does not govern; the panel's consumer only navigates within its own origin.
- [The SDK's major version moves fast (3.x needs Stream Deck 7.1)] → the manifest declares the minimum app version, and the SDK is locked by `pnpm-lock.yaml`.
- [`HubStatus` grows] → only optional or new fields; programs that read it keep working (server standards: no rename or removal without the owner's go-ahead).
- [The token is kept by the Stream Deck app in its settings, in plain text] → it is the read-only status token, revocable in Ajustes › Ruta de estado.

## Migration Plan

Nothing to migrate: the hub's answer only grows, the panel's manifest gains a key, and the plugin is new. Rollback is a release without it; an installed plugin keeps working against an older hub except for the limits and machine values, which show «—».

## Open Questions

None.
