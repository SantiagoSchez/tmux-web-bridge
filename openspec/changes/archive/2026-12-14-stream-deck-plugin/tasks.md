# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/190-plugin-de-stream-deck-para-la-ruta-de-estado` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec deltas and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `server/src/status.test.ts` (`hubStatus` gains inputs and fields: updated in group 4), `server/src/machine-stats.test.ts` (`memUse`, `diskUse`, `HIGH`: reused as they are), `server/src/limits-check.test.ts` (the statusline filter `treeView` applies: reused), `web/src/components/LimitsBar.tsx` and `web/src/router.ts` (no test; the account choice moves to `shared/limits.ts`, tested in group 4), the extension's tests (untouched).
  - `server/src/status.test.ts`: tests up to date for the panes, counts and tasks; the load and the accounts are added in this change (4.3), and `hubStatus` takes them as optional inputs, so the existing tests stay as they are.
  - `server/src/machine-stats.test.ts`: tests up to date (`memUse`, `diskUse`, `HIGH` are reused unchanged).
  - `server/src/limits-check.test.ts`: tests up to date (the statusline filter `treeView` applies is reused unchanged).
  - `web/src/components/LimitsBar.tsx`: no test; the account choice it holds moves to `shared/limits.ts`, tested in this change (`server/src/limits.test.ts`, 4.1).
  - `web/src/router.ts`: no test; `launch.ts` only calls its `navigate()` and is checked by hand (5.2, 14.2).
  - `browser-extension/src/*.test.ts`: tests up to date (the extension is not touched).

## 3. The new layer, `stream-deck-plugin`

- [x] 3.1 Create the package `stream-deck-plugin/` (D1, D3): `package.json` with `build`, `typecheck` and `test` (`tsx --test src/*.test.ts`), `@elgato/streamdeck` 3.x and `@elgato/cli` as locked dependencies, `tsconfig.json`, `scripts/build.mjs` (Vite, one ES module for Node 24 in `dist/dev.twb.status.sdPlugin/bin/plugin.js`, the static folder copied, `VERSION` written into the manifest's `Version` as `X.Y.Z.0`), and `static/dev.twb.status.sdPlugin/manifest.json` (D2: UUID, category «twb», the four actions with their icons, `Nodejs.Version` 24, `Software.MinimumVersion` 7.1, macOS and Windows); add it to `pnpm-workspace.yaml`. Verify `pnpm install` and `pnpm --filter stream-deck-plugin build` succeed and `dist/dev.twb.status.sdPlugin/manifest.json` carries the repository's version.
  - Built with `pnpm --filter stream-deck-plugin build`: `dist/dev.twb.status.sdPlugin/bin/plugin.js` (one ES module that imports only `node:` modules) and a manifest with `"Version": "1.43.0.0"`. `src/plugin.ts` only connects for now (group 7 writes it). The `package` script comes with the release in group 8.
- [x] 3.2 Register the layer in `.claude/ka.json` (asking the owner to approve the write under `.claude/`): paths `stream-deck-plugin/**`, standards `docs/dev-standards/stream-deck-plugin-standards.md`, commands `pnpm --filter stream-deck-plugin test` and `typecheck`, the changelog scope `stream-deck-plugin`, and the boundaries check's paths; run `ka sync --scaffold` and fill the standards document it writes from D1 to D10 (stack, structure, boundaries, conventions); add the layer's row to `AGENTS.md`; add the layer to `.dependency-cruiser.cjs` (it may import only `shared/`) and to the root `boundaries` script. Verify `ka config` shows the layer, `ka docs-check` and `pnpm boundaries` pass.
  - Layer, changelog scope and boundaries paths in `.claude/ka.json`; `!stream-deck-plugin/**` added to the paths of the before-human-review action «Deploy the branch on the hub», since the plugin does not deploy with the hub. `ka sync --scaffold` wrote the standards document, the agent `stream-deck-plugin-developer` and the two allow rules of ka 1.7.1; `AGENTS.md`, `documentation-standards.md` (scope) and `openspec/config.yaml` (stack, architecture, standards) merged by hand and acknowledged. `ka docs-check`: no dead reference; `pnpm boundaries`: no violation (285 modules; its warning about TypeScript 7.0 was already there on `master`).
- [x] 3.3 Run `pnpm --filter stream-deck-plugin typecheck`; commit the group with `/ka:commit` (this first commit carries the change's OpenSpec artifacts).
  - Typecheck clean.

## 4. The status route gives the load and the limits

<!-- Tests first: each test is seen failing before the code it guards. -->

- [x] 4.1 Write `server/src/limits.test.ts` for `accountLimits(accounts, hosts, now)` (D7), one test per behaviour of «The status route gives each account's limits»: the fresher statusline reading wins, the hub's own reading wins when fresher, no statusline reading for an email two accounts share, a window whose reset passed reads 0, the order by alias, no email in the result. See them fail.
  - Seen failing: first for the missing module; then with the freshness flipped (3 fail), the shared-email check off (1), the reset rule removed (1), the alias order removed (2) and the freshest statusline reading not kept (1, after putting the fresher machine first in its test). Restored, the 9 tests pass.
- [x] 4.2 Implement `shared/limits.ts` (`accountLimits` and the 60/80 thresholds) and make `rows()` of `web/src/components/LimitsBar.tsx` and its `Meter` use them, keeping its rows of accounts only a statusline knows (`findReferences` on `rows` and `machineLimits` first); verify the tests pass and `pnpm --filter web typecheck` is clean.
  - `shared/limits.ts`: `LIMIT_LEVELS`, `limitLevel`, `shownUse`, `statuslineLimits`, `accountReadings` and `accountLimits`; `LimitsBar.tsx` takes `rows()` (its statusline-only rows kept on top), `Meter`'s value and level from it. `machineLimits` and `Scheduled.tsx` use `rows()` unchanged. `pnpm --filter web typecheck` clean, `pnpm --filter web build` builds.
- [x] 4.3 Extend `server/src/status.test.ts` for «The status route gives each connected machine's load» and the accounts of `hubStatus` (every scenario of both requirements); see them fail.
  - Five tests added (load in whole numbers with the main disk picked by its flag, a value not read, no load without a reading or a connection, the accounts as the strip shows them without email, an empty list); the four that need the new code failed first. The wrong-account scenario is decided by `treeView` (`limits-check.ts`, tested in `limits-check.test.ts`), whose hosts `hubStatus` receives.
- [x] 4.4 Add `StatusLoad`, `StatusAccount`, `StatusMachine.load` and `HubStatus.accounts` to `shared/types.ts`, `statusLoad()` and the new inputs to `hubStatus()` in `server/src/status.ts`, and pass `lastStats` and `accountsView(check)` from the route in `server/src/index.ts`; verify the tests pass.
  - Seen failing with the load given to a disconnected machine, any disk taken as main, the memory computed otherwise, absent values kept as `undefined` keys, and the accounts left empty; restored, the 12 tests pass. `pnpm --filter server typecheck` clean.
- [x] 4.5 Audit every producer and consumer of `HubStatus` (`grep -rn "HubStatus\|api/status"` over `server`, `web`, `shared`, `browser-extension`, `stream-deck-plugin` and `README.md`) and confirm each was updated; then a boot smoke test: start an isolated hub (own `TMUX_TMPDIR`, `TMUX` and `TMUX_PANE` unset, a `local` machine whose tmux runs with `-f /dev/null`, a temporary `dataDir`), wait for its ready log line, generate a status token, ask `GET /api/status` with `curl` and check `machines[].load` and `accounts` are there (plus 401 without the token), stop it and remove the folder. Record the outcome here.
  - Audit: `HubStatus` is produced only by `hubStatus()` (`server/src/status.ts`), called only by the route in `server/src/index.ts` (updated); its consumers in the repository are the README section «Ruta de estado» and the text of Ajustes › Ruta de estado (`web/src/components/StatusToken.tsx`), both updated, and the plugin (groups 6 and 7). `auth.ts` and `bearer-token.ts` only name the route.
  - Boot smoke test on an isolated hub (own `TMUX_TMPDIR`, a `local` machine whose tmux wrapper runs `-f /dev/null`, temporary `dataDir`, `TMUX` and `TMUX_PANE` unset): ready line «escuchando en», a status token generated, `GET /api/status` 401 without it, and with it `machines[0].load` `{cpu, mem, temp, disk}` and `accounts` with id, alias and plan and no email. Hub and tmux stopped, folder removed. The `local` machine shares this computer's `HOME`, so the hub read its Claude login: read only (the hub never renews a machine's login), and `~/.claude/.credentials.json` kept its time.
- [x] 4.6 Document the new fields in the `README.md` section «Ruta de estado».
  - The example gains `load` and `accounts`, with a line for each; the feature list's line and the text of Ajustes › Ruta de estado name them too.
- [x] 4.7 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; commit the group with `/ka:commit`.
  - `pnpm --filter server test`: 1033 pass, 0 fail; both typechecks clean.

## 5. The installed app takes an outside link in its open window

- [x] 5.1 Add `"launch_handler": { "client_mode": ["focus-existing", "auto"] }` to `web/public/manifest.webmanifest` and write `web/src/launch.ts` (D9): a `launchQueue` consumer, started from the panel's entry, that navigates with `navigate()` of `router.ts` to the hash of a target URL of this origin, and ignores another origin's; typed without casts beyond a narrowed runtime guard (the type is not in the DOM library).
  - The target URL is read by `launchHash` of `shared/panel-links.ts` (its hash, `#/` without one, nothing for another origin or a bad address), tested in `server/src/panel-links.test.ts` (3 tests; seen failing for the missing function, without the origin check and without the `#/` default). `launch.ts` narrows `window.launchQueue` at run time before using it; started from `main.tsx`.
- [x] 5.2 Check in a browser against an isolated hub that the manifest serves the launch handler and that the panel starts with no error where `launchQueue` is missing; the scenarios of «A link opened from outside reuses the installed app's window» are checked by the owner on the Mac (group 13). Record the outcome here.
  - Isolated hub (as 4.5) serving the built panel: `/manifest.webmanifest` carries the launch handler; in headless Chromium `launchQueue` exists, the consumer is set and the page loads with no page or console error. A browser without `launchQueue` was not run: there the guard returns null and nothing is set. The launch itself needs the installed app: the owner checks it on the Mac (14.2).
- [x] 5.3 Run `pnpm --filter web typecheck`; commit the group with `/ka:commit`.
  - `pnpm --filter web typecheck` clean; `pnpm --filter server test` 1036 pass, 0 fail.
- [x] 5.4 Fix of the pull request review (R2-01, escalated by the owner): opening the app from its icon, with no hash, moved the open window to the list and, at a cold start, added a `#/` entry to its history. Test first in `server/src/panel-links.test.ts`: `launchHash` gives null for a link of the panel's origin without a hash. Then make it so; `web/src/launch.ts` already ignores null. Run the server tests and the web typecheck, and commit with `/ka:commit`.
  - The test of a link with no hash (and with an empty `#`) now expects null, seen failing against the old `#/`; a new test keeps `#/` itself a place. `launchHash` gives null without a hash, so the open window stays where it was and a cold start adds no `#/` entry (the note of 5.1 describes the behaviour before this fix). The comment of `launch.ts` and the web standards say so. Server 1037 pass; server and web typechecks clean; `ka docs-check` clean.

## 6. What the keys show and do, as pure logic

<!-- Tests first: each test is seen failing before the code it guards. -->

- [x] 6.1 Write `stream-deck-plugin/src/poll.test.ts` for the poll reducer (D4): `unset` without address or token, `ok` on an answer, `unauthorized` on a 401 at once, `offline` only after 5 s without a good answer, back to `ok` at the next answer. See them fail; implement `src/poll.ts`; verify they pass.
  - Seven tests; seen failing for the missing module, then with the 5 s wait removed (3 fail), the reset of the wait on an answer removed (1) and `unset` never given (1); the refused-token test first passed with the `unauthorized` guard removed, so it now fails a request after the 5 s, and fails without the guard.
- [x] 6.2 Write `stream-deck-plugin/src/keys.test.ts`, one test per scenario of the key requirements of the `stream-deck-plugin` delta (the Claude key and its filters, the tasks key, the limits key with its colours, «—» and «Sin cuenta», the machine key with its default values, «—», red when disconnected and a high value set apart, and the three states that hide the status), on the views (D5). See them fail; implement `src/keys.ts` with the thresholds from `shared/`; verify they pass.
  - 16 tests on the views; seen failing for the missing module and with each of: the urgency sort, the waiting-state filter, the space filter, the machine filter, the high value, the limit level, the default second value, the red disconnected key, «Sin cuenta», «Token no válido» broken. Implementing it showed that an emoji drawn as SVG text depends on the app's fonts: the spec delta and D5 now say the state icons are shapes (question mark, speech bubble, check mark), and D5 names «Conectando…» before the first answer. The machine key also says «Elige una máquina» or «Sin máquina», and the limits key «Elige una cuenta», when nothing or something gone is chosen.
- [x] 6.3 Write `stream-deck-plugin/src/turn.test.ts` for the long press's turn (D6): the next pane after the last opened, the first after the last, the most urgent when the last no longer waits, and a short press that starts again. See them fail; implement `src/turn.ts`; verify they pass.
  - Four tests; seen failing for the missing module, with the machine left out of the pane's identity, without the wrap to the first and with the wrong start.
- [x] 6.4 Write `stream-deck-plugin/src/svg.test.ts` for `src/svg.ts` (D5): the texts of a view are in the SVG, escaped (`<`, `&`, quotes in a window name), and a long name is cut with «…». See them fail; implement it; verify they pass.
  - Five tests; seen failing for the missing module, without escaping, without the apostrophe's escape, without cutting and without the icon. A sample of every key drawn in a browser fits 144×144; the first glyph width cut «Sin conexión» and «Disco 100 %», so it is now 0.52 of the font size.
- [x] 6.5 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; commit the group with `/ka:commit`.
  - `pnpm --filter stream-deck-plugin test`: 32 pass, 0 fail; typecheck clean.

## 7. The plugin in the Stream Deck app

- [x] 7.1 Write `stream-deck-plugin/src/poller.test.ts` against a real HTTP server on a loopback port: one request per tick whatever the number of visible keys, none with no key visible, the `Authorization` header, a slow answer skipping the next tick, a 401. See them fail; implement `src/poller.ts` (D4) with an injectable timer; verify they pass.
  - Eight tests against a real loopback server; seen failing for the missing module and with each of: no in-flight guard, the timer stopped by any key leaving, no `Authorization` header, no 401 handling, the trailing slash kept; the «no address» test first passed with the configured guard removed, so it now waits past 5 s and checks the keys still ask to set the hub.
- [x] 7.2 Implement `src/plugin.ts` and the four actions (`src/actions/*.ts`): visibility counting, key settings, global settings, the press timer of D6, `setImage` with the views, `openUrl` with the hub's address and the link, `showAlert` with nothing to open, and the datasources of the property inspector (machines, spaces, accounts, with a saved choice the hub no longer has).
  - `src/hub.ts` (the poller, the latest status, opening a link through an injectable `openUrl`), `src/actions/status-action.ts` (visibility, settings, drawing only on change, the pickers' datasources) and one class per action; `manifestId` is a class field instead of the SDK's `@action` decorator, which only sets it, so the build does not depend on decorator support. The pickers' lists are pure, in `src/choices.ts` with `choices.test.ts` (5 tests: the hub's machines, spaces once and by machine, accounts by alias, a saved choice the hub no longer has marked «(no está)», unmarked before the first answer); seen failing with the saved choice never added, the machine filter, the dedup and the mark removed.
  - `src/actions.test.ts` runs the actions with the real hub and poller against a loopback server, with only the key and the browser faked (5 tests: a short press opens the most urgent link, nothing waiting shows the alert on a short and a long press, A B C A, the key redrawn when the answer comes, the tasks key opens `#/tasks` and alerts while the hub is not set); seen failing with a short action after a long one, the turn not recorded, no alert, a longer hold, no redraw, no alert with no hub, the wrong link. It found that redrawing through the SDK's action store missed keys outside the app, so the base class keeps its own keys. 50 pass; typecheck clean; the build imports only `node:` modules.
- [x] 7.3 Write the property inspector pages in `static/dev.twb.status.sdPlugin/ui/` (D8) with the vendored `sdpi-components.js` v4 and its licence: the hub section on every page (address, token as a password field), and per action its pickers (machine and space for «Claude esperando», account for «Límites de Claude», machine and its two values for «Máquina»).
  - Four pages with the hub section (global `hubUrl`, `token` as `sdpi-password`) and a hint on where the token is; the pickers are `sdpi-select` with `datasource` (machines, spaces with `hot-reload`, accounts) and the machine key's two values static, CPU and memory by default. `sdpi-components.js` v4.0.1 is copied from sdpi-components.dev with its MIT licence (`sdpi-components.LICENSE`). Each page loads in Chromium with no error; the Stream Deck connection itself is tried on the Mac (step 9).
- [x] 7.4 Build and validate: `pnpm --filter stream-deck-plugin build`, then `streamdeck validate` on `dist/dev.twb.status.sdPlugin`, and load the bundle with Node 24 (`node --check` and an import of `bin/plugin.js` with no Stream Deck arguments, which must fail only for the missing connection). Record the outcome here.
  - `streamdeck validate` first failed: the plugin's icon must be a PNG (256 and 512 px), not an SVG; `imgs/plugin.png` is the panel's `icon-512.png` resized and `plugin@2x.png` the same file. Then «Validation successful». `node --check bin/plugin.js` passes on Node 24.22.3, and running it with no arguments fails only with «Unable to establish a connection with Stream Deck, missing command line arguments», in the plugin's log.
- [x] 7.5 Write `stream-deck-plugin/README.md` in Spanish: what each key shows, installing the `.streamDeckPlugin`, setting the hub's address and the token (Ajustes › Ruta de estado), and turning on «Abrir enlaces compatibles» for the installed twb app in Chrome on the Mac.
  - Written after the extension's README: the keys, installing, the hub and token, Chrome's «Abrir enlaces compatibles», development. The standards document links it again, and now says what the code does: `manifestId` as a class field, `hub.ts`, `choices.ts`, the actions' test, the PNG plugin icon, SVG shapes for the state icons. D3 says the same. `ka docs-check`: no dead reference.
- [x] 7.6 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; commit the group with `/ka:commit`.
  - `pnpm --filter stream-deck-plugin test`: 50 pass, 0 fail; typecheck clean.
- [x] 7.7 Fix of the adversarial review (REQUIRED, contract): an older hub's answer without `accounts` made `limitsView` throw and the plugin's process end at the second throw. Test first: in `keys.test.ts`, the limits key with no `accounts` in the answer shows «—» for both uses; in `actions.test.ts`, a listener of the `Hub` that throws is reported and the other keys still redraw. Then type the poller's status as `PluginStatus` (`accounts` may be missing), make `limitsView` handle it, and call each `Hub` listener inside its own `try`/`catch` with an injectable error report (the SDK's logger by default). Run the layer's tests and typecheck and commit with `/ka:commit`.
  - Two tests, seen failing first (the limits key threw on an answer without `accounts`; the `Hub` took no options) and again with each fix removed: the limits key on an older hub shows «Límites 5 h — Sem —», and a `Hub` listener that throws is reported to `onError` while the other key still redraws. `PluginStatus` in `poll.ts` (`accounts` may be missing) is what the poller, the hub, the views and the pickers take; `Hub` takes `{ openUrl, onError }`, the SDK's logger by default. 53 pass; typecheck clean; the build validates.

## 8. Released with the hub

- [x] 8.1 Extend `.github/workflows/release.yml` (D10): install, typecheck, test and build `stream-deck-plugin`, `streamdeck validate` and `streamdeck pack` the built folder, and upload `twb-stream-deck-$TAG.streamDeckPlugin` before the release is published; run the same pack locally and check the file opens as a zip holding `dev.twb.status.sdPlugin/manifest.json` with the version.
  - A step guarded by `hashFiles('stream-deck-plugin/package.json')`, so the workflow still runs by hand on a tag older than the plugin: install, typecheck, test, `package`; the upload step attaches the plugin when it was built. The new `package` script (`scripts/package.mjs`) runs the locked `streamdeck validate` and `pack` with no schema update check and renames the file to `dist/twb-stream-deck-vX.Y.Z.streamDeckPlugin`. Locally it made `twb-stream-deck-v1.43.0.streamDeckPlugin`, a zip of 16 files under `dev.twb.status.sdPlugin/` whose manifest says `1.43.0.0`; in a clean copy with only the plugin installed, typecheck, the 50 tests and the package pass. The upload step was run with a stand-in `gh`, with and without the plugin file. The workflow itself runs at the next release.
- [x] 8.2 Update `docs/dev-standards/release-standards.md` (what the release carries, how the plugin is tried before the merge) and the root `README.md` (a short section on the Stream Deck plugin pointing to its README).
  - `release-standards.md`: the plugin does not deploy with the hub, a branch is tried with the `.streamDeckPlugin` from `package`, the release attaches it. Root `README.md`: a feature line pointing to `stream-deck-plugin/README.md`, and the «Ruta de estado» section names the plugin as a client. Checked what else builds the workspace: the `Dockerfile` copies each package's manifest before `pnpm install --frozen-lockfile`, but a simulation without the plugin's passes (pnpm skips a missing package) and the image builds only `server` and `web`, so it stays as it is; `deploy/install-hub.sh` runs `pnpm build`, which already built the extension and now builds the plugin too.
- [x] 8.3 Commit the group with `/ka:commit` once `ka docs-check` passes.
  - `ka docs-check`: no dead reference.

## 9. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 9.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck`, `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`; verify they pass.
  - At 463a3c3: server 1036 pass, 0 fail; browser-extension 23 pass; stream-deck-plugin 50 pass; the server, web, browser-extension and stream-deck-plugin typechecks clean.
- [x] 9.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - `ka scope` says all three apply. `ka features-check`: in sync, 347 sections, 16 pending (the change's requirements, written at step 7); `ka docs-check`: no dead reference; `pnpm boundaries`: no violation (308 modules; the TypeScript 7.0 warning already on `master`).

## 10. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 10.1 Run `/ka:update-docs`: the server standards (the new fields of `HubStatus` and `shared/limits.ts`), the web standards (`launch.ts`, the launch handler, `shared/limits.ts` among the shared pure logic), the browser-extension standards if they name the release assets, and the new layer's standards.
  - `server-standards.md`: `shared/` has four consumers (two lines), and a convention on `GET /api/status`: fields only added, load from `statusLoad()`, limits from `accountLimits()`. `web-standards.md`: outside links through `launch_handler` and `launch.ts`, and the limits strip on `shared/limits.ts`. The browser-extension standards name no file the branch changed; the new layer's and the release standards were updated with their groups. `ka docs-check`: no dead reference.
- [x] 10.2 Add the changelog entries with `/ka:changelog` (a new API field and a flow visible to the owner), referring to Issue #190: the plugin, and the status route's new fields.
  - Three entries referring to Issue #190: the plugin (added, stream-deck-plugin), the status route's load and limits (added, server), outside links into the open app window (changed, web).
- [x] 10.3 Commit the group with `/ka:commit` once `ka docs-check` passes.
  - `ka docs-check`: no dead reference.

## 11. Review loop
<!-- ka-step: 6 -->

- [x] 11.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue. D4 named the reducer `next(state, event, now)` with an `unset` event: it now says `startPoll` gives `unset` or `connecting` and `nextPoll` takes `answer`, `unauthorized` and `failed`. The machine key on a machine still `connecting` had no test: `keys.test.ts` has one, seen failing without that branch. Left for the Mac (step 9): the global settings set from one key, the two `app-launch` scenarios in Chrome, and the release scenario at the next release. The «wrong account» scenario of `status-api` rests on `hostView` (tested in `limits-check.test.ts`) and the route passing `treeView(check)`, checked by reading `index.ts` and by the boot smoke test of group 4.
- [x] 11.2 Run `/ka:adversarial-review stream-deck-plugin`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round on 7671970, recorded with `--source pre-pr`; no QUESTION. One REQUIRED (contract): an older hub's answer without `accounts` made `limitsView` throw and the plugin's process end at the second throw. Fixed through the artifacts (the requirement «The keys keep working with an older hub» and its scenario, D4, task 7.7), implemented with `/opsx:apply`, verified with `/opsx:verify`, committed as 8984d17; the first round on the pull request checks it. Its four suggestions and two nitpicks wait for the evaluator.
- [x] 11.3 Open the pull request with `/ka:commit --pr`.
  - PR #192: https://github.com/SantiagoSchez/tmux-web-bridge/pull/192
- [x] 11.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 046f262): R1-01 found fixed; one QUESTION (R2-01, the app's icon moved the open window to the list), escalated on the owner's answer and fixed in b051332 (task 5.4). Round 2 (incremental, b051332): R2-01 fixed, no blocker. `ka review-rounds gate`: passed on b051332. `ka-evaluator`: nothing at 8 or more; R1-02, R1-03 and R3-01 at 5, listed in the closing comment of PR #192; R1-04 (3), R2-02 (2) and the nitpicks dropped. R3-01's check added to task 14.2.

## 12. Feature catalogue
<!-- ka-step: 7 -->

- [x] 12.1 Run `/ka:update-features stream-deck-plugin`: the new `stream-deck-plugin` and `app-launch` capabilities, and the `status-api` sections of the two new requirements.
  - `/ka:update-features stream-deck-plugin`: two sections in «Ruta de estado» (load, limits), the new areas «Plugin de Stream Deck» (14 sections) and «Abrir la app desde fuera» (2), their index lines, and the index line of «Ruta de estado».
- [x] 12.2 Run `ka features-check --strict`; verify the exit code is 0.
  - `ka features-check --strict`: in sync, 365 sections, exit 0.
- [x] 12.3 Commit it with `/ka:commit`.
  - Committed with the catalogue.

## 13. E2E pipeline
<!-- ka-step: 8 -->

- [x] 13.1 The project has no E2E suite; this step does not apply.
  - The project has no E2E suite (`ka scope`: «the project has no E2E suite»).

## 14. Human review
<!-- ka-step: 9 -->

- [x] 14.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at a261749: deployed on the owner's yes, `deploy` run 49356700967 of the branch succeeded (the hub ran v1.43.0 before, from run 49326640507).
- [x] 14.2 Make the branch's `.streamDeckPlugin` reachable from the owner's computer and list what to try on the Mac: install it, set the hub, each key's scenarios, the long press, a revoked token, the link capturing of «A link opened from outside reuses the installed app's window», and opening the app from its icon while its window shows a pane («Opening the app from its icon keeps its place»).
  - Packed at a261749 (manifest 1.43.0.0, the version of the branch) and served on the owner's tailnet only, through the dev machine's preview tunnel; the checklist went to the owner in the chat.
- [x] 14.3 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner takes PR #192 as good without a manual review (asked after the gate passed on b051332 and the branch was deployed; no before-human-review action failed).

## 15. features-check before the archive
<!-- ka-step: 10 -->

- [x] 15.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.
  - `ka features-check --strict`: in sync, 365 sections, exit 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #190 and the worktree removal.
