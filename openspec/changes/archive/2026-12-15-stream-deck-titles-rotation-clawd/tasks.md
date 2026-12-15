# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/193-stream-deck-titulos-propios-rotacion-de-cuentas` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.
  - Created with `/ka:git-worktree create`; `git branch --show-current` prints `feature/193-stream-deck-titulos-propios-rotacion-de-cuentas` (the issue's title shortened to 64 characters).

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec deltas and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `stream-deck-plugin/src/keys.test.ts` (every view gains the title; `limitsView` gains «Todas»; `clawdView` is new), `svg.test.ts` (Clawd's pixel art), `choices.test.ts` (accounts with «Todas»), `actions.test.ts` (the title event, the animation timer, `openIn`), `poller.test.ts` and `poll.test.ts` (untouched), `server/src/panel-links.test.ts` (`launchHash` with `?open=`), `web/src/launch.ts` (no test; its decision stays in `launchHash`).
  - `stream-deck-plugin/src/keys.test.ts`: tests up to date for today's labels; tests added in this change for the title (3.1), «Todas» (4.1) and Clawd (5.1).
  - `stream-deck-plugin/src/svg.test.ts`: tests up to date; Clawd's drawing added (5.2).
  - `stream-deck-plugin/src/choices.test.ts`: tests up to date; `accountChoices` is unchanged, «Todas» is prepended by the action and tested in 4.1.
  - `stream-deck-plugin/src/actions.test.ts`: tests up to date; the title event (3.3), the animation timer (5.3) and `openIn` (6.3) added.
  - `stream-deck-plugin/src/poller.test.ts`, `poll.test.ts`, `turn.test.ts`: tests up to date (not touched).
  - `server/src/panel-links.test.ts`: tests up to date for today's cases; `?open=` cases added (6.1).
  - `web/src/launch.ts`: no test; its decision stays in `launchHash`, and the load-time path is checked in a browser (6.2).

## 3. The owner's title on every key

- [x] 3.1 In `keys.test.ts`, write failing tests for the title (D1): «A machine key renamed», «A tasks key renamed», «A title on the Claude key» (above the count, window name below), «The title cleared» (empty and blank titles), «A disconnected machine keeps the title», and the title in place of a single account's alias; see each fail.
- [x] 3.2 Give `machineView`, `tasksView`, `limitsView` and `claudeView` an optional `title` (trimmed, empty is none) as D1 says; verify the tests of 3.1 pass.
- [x] 3.3 In `actions.test.ts`, write a failing test: a key whose `onTitleParametersDidChange` carries «Cola» is drawn with «Cola», and a second event with an empty title draws «Tareas» again; then make `StatusAction` keep the title per key, pass it to `view(settings, title)`, and redraw on the event (6b.2 later keeps it across `onWillDisappear`). Verify it passes.
  - Five tests in `keys.test.ts`, seen failing (5 fail) before `ownTitle` and the `title` parameter of the four views; one in `actions.test.ts`, seen failing before `onTitleParametersDidChange` in `StatusAction`.
- [x] 3.4 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; commit the group with `/ka:commit` (this first commit carries the change's OpenSpec artifacts).

## 4. «Todas» on the limits key

- [x] 4.1 In `choices.test.ts` and `keys.test.ts`, write failing tests (D2): «Every account offered» (the limits key's picker lists «Todas», value `*`, first), «Two accounts in turn» (the account at `now` 0, 5 000 and 10 000 ms), «An account added while rotating», «No account» («Sin cuentas»), the title ignored with «Todas», and an older hub without `accounts` keeping «—»; see each fail.
- [x] 4.2 Implement them: `LimitsAction.choices` prepends «Todas»; `limitsView(view, settings, title, now)` with `ROTATE_MS`; the action passes `Date.now()`. Verify the tests pass.
  - Three tests in `keys.test.ts` and one in `choices.test.ts`, seen failing (the module had no `ALL_ACCOUNTS`) before the code. The picker's list is the pure `limitsAccountChoices` of `choices.ts`, which `LimitsAction.choices` returns; it does not mark a saved «Todas» as gone.
- [x] 4.3 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; commit the group with `/ka:commit`.

## 5. The Clawd key

- [x] 5.1 In `keys.test.ts`, write failing tests for `clawdView(view, title, now)` (D3): «A pane at work» (mood `working`, the frame changing with `now`), «A pane waits» (mood `calling`, the most urgent state's background), «Nothing runs» (mood `sleeping`), «The hub goes down» («Sin conexión»), and the title as a line under Clawd; see each fail.
- [x] 5.2 In `svg.test.ts`, write failing tests: a view with `clawd` draws Clawd's body in `#d97757` and its eyes, each mood's 4 frames differ from one another, and the moods differ (asleep has no open eyes); see them fail. Implement Clawd's pixel art in `svg.ts` and `clawdView` in `keys.ts`; verify 5.1 and 5.2 pass.
- [x] 5.3 In `actions.test.ts`, write failing tests with `node:test`'s mock timers (`setInterval`, `Date`): a Clawd key on screen with a busy pane gets a new image after `FRAME_MS`; after its `onWillDisappear` no image comes and no timer is left; the hub still receives one request a second; a press opens `<hub>/#/`. Then add the optional `animate` period to `StatusAction` (D4) and `ClawdAction` in `src/actions/clawd.ts`, registered in `plugin.ts`. Verify they pass.
- [x] 5.4 Add the action to the manifest (`dev.twb.status.clawd`, «Clawd», its tooltip, `imgs/action-clawd.svg`, `ui/clawd.html` with the hub, token and «Abrir en» fields, `ShowTitle: false`) and add the key to the README's list of keys. Verify `pnpm --filter stream-deck-plugin package` builds and `streamdeck validate` (run by it) passes.
  - `clawdView` (4 tests) and the drawing (3 tests) seen failing before `keys.ts` had them; the frames were checked by eye in a browser (all 24, three moods with and without a title). The two action tests failed before `ClawdAction` existed. Node's mock timers move `Date` to the end of a `tick` before running the intervals, so the test ticks one frame at a time. With the timer's `clearInterval` removed, the suite never ends (the interval keeps the process alive), which is how a leaked timer shows. The «Abrir en» field of `ui/clawd.html` comes with the other pages' in 6.4. `pnpm --filter stream-deck-plugin package` validates and packs the plugin.
- [x] 5.5 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; commit the group with `/ka:commit`.

## 6. Opening through web+twb

- [x] 6.1 In `server/src/panel-links.test.ts`, write failing tests for `launchHash` (D6): `https://hub.example/?open=web%2Btwb%3A%2F%2Fpanel%2F%23%2Ftasks` gives `#/tasks`; `?open=web%2Btwb%3A%2F%2Fpanel%2F` gives null; an `open` that is not a `web+twb:` URL, or of another origin, gives null; today's cases keep their answers. See them fail, then implement it in `shared/panel-links.ts`; verify they pass.
- [x] 6.2 Add `protocol_handlers` to `web/public/manifest.webmanifest`, and make `web/src/launch.ts` also run `launchHash` once at load on `location.href`, removing the `open` parameter with `history.replaceState` after both kinds of launch (D6). Verify `pnpm --filter web typecheck` passes and, in a browser against a local hub, that `/?open=web%2Btwb%3A%2F%2Fpanel%2F%23%2Ftasks` lands on the board with the address `/#/tasks`.
- [x] 6.3 In `actions.test.ts`, write failing tests (D5): with `openIn` missing, a «Tareas» press opens `<hub>/#/tasks` («The default»); with `openIn: 'app'`, a «Claude esperando» press opens `web+twb://panel/#/h/dev-box/w/12/p/12` («Opening in the installed app»). Then add `Hub.configure(settings)`, which reads `openIn` beside the address and the token, and make `plugin.ts` hand it the global settings. Verify they pass.
- [x] 6.4 Add the «Abrir en» select (`global setting="openIn"`, «Navegador» by default, «App instalada») under the token on every inspector page; rewrite the README's «Que se abra en la app del panel» for both ways (the protocol, its first permission prompt, reinstalling the app when links do nothing, leaving «Mostrar título» off), and describe the title and «Todas» in its list of keys.
  - `launchHash` (`panel-links.test.ts`): the place of a `web+twb` launch seen failing before the code; a round trip through `protocolLink`, the plugin's builder, added. In a browser, `web/dist` served by `vite preview` (no hub needed for the address): `/?open=web%2Btwb%3A%2F%2Fpanel%2F%23%2Ftasks` shows the «Tareas» board at `/#/tasks`; `web+twb://panel/` and an `open` of another origin leave `/` on the list. The plugin's three `openIn` tests failed before `Hub.configure`; a fourth, «changing «Abrir en» alone keeps the keys showing the status», failed before `Hub.configure` kept the poll for an unchanged address and token (added to D5). The «Abrir en» select is on the five inspector pages, `ui/clawd.html` included.
- [x] 6.5 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, `pnpm --filter stream-deck-plugin test` and `typecheck`; commit the group with `/ka:commit`.

## 6b. Fix of the adversarial review's blockers

- [x] 6b.1 In `svg.test.ts`, write a failing test (D1): the tallest view of each key fits (a «Claude esperando» key waiting with a title, Clawd calling with a title, a machine key and a limits key with a title): every `<text>` baseline is at most 144 − 8 and every Clawd rectangle is inside the key; see it fail on the Claude key. Then make `claudeView` draw the title in place of the state's icon; verify it passes, and the scenario «A title on the Claude key».
- [x] 6b.2 In `actions.test.ts`, write a failing test («The title after another page»): a key with the title «Cola» that leaves the screen and comes back, with no new title event, is drawn with «Cola». Then keep the titles across `onWillDisappear` (D1); verify it passes.
- [x] 6b.3 In `actions.test.ts`, change the «App instalada» tests to inject both openers and check that the press hands `web+twb://panel/…` to the system opener and nothing to `openUrl`, and the browser press the reverse; see them fail. Then add `openWithSystem` to `hub.ts` (D5: `execFile` of `open` on macOS, `explorer.exe` on Windows, no shell, a failure logged) as the `Hub`'s default system opener. Verify they pass and `pnpm --filter stream-deck-plugin package` builds and validates.
- [x] 6b.4 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; re-verify with `/opsx:verify`, and commit the group with `/ka:commit`.

  - The fit test failed on the Claude key («a line at 149») before its title took the icon's place; it checks Clawd's four calling frames too. The title test failed («Tareas» drawn) before the titles outlived `onWillDisappear`. The opener tests failed (the link went to `openUrl`) before `Hub.open` handed it to `openWithSystem`; that function runs a real process and is tried on the Mac (12.2). `pnpm --filter stream-deck-plugin package` validates; 77 tests pass, typecheck clean. `/opsx:verify` again: the three changed scenarios have their tests, D1 and D5 match the code; the stream-deck-plugin standards' line on links updated to `openWithSystem`.

## 6c. Fix of the first pull request round's blockers

- [x] 6c.1 (R2-01) In the Clawd action test, wait for `hub.poller.idle()` after each frame's tick, so that a request per frame would count; see it fail against a `ClawdAction` that asks the hub at each frame, then pass against the real one.
- [x] 6c.2 (R2-02) In `actions.test.ts`, write a failing test («No app takes the link»): with «App instalada» and a system opener that rejects, a «Tareas» press shows the alert mark and opens nothing in the browser. Then make `openWithSystem` reject on failure, `Hub.open` pass the failure on, and `StatusAction.open` log it and show the alert (D5). Verify it passes.
- [x] 6c.3 Say in the stream-deck-plugin standards' testing section and in `actions.test.ts`'s header that the system opener is a fake too.
- [x] 6c.4 Run `pnpm --filter stream-deck-plugin test` and `typecheck`; re-verify with `/opsx:verify`, and commit the group with `/ka:commit`.

  - 6c.1: with a `fetch` to the status route added to `ClawdAction.view`, the test fails («5 requests in a second»); with the real action it passes. 6c.2: the test failed (no alert) before `StatusAction.open` caught the opener's failure; `Hub`'s default opener no longer swallows it. 78 tests pass, typecheck clean, `ka docs-check` clean. `/opsx:verify` again: «No app takes the link» has its test, D5 matches the code.

## 6d. Fix of the second pull request round's blocker

- [x] 6d.1 (R3-01) Rewrite D5's refused alternative, which said `open` and `explorer.exe` never report whether an app took the link: on macOS `open` does, and the key shows the alert; on Windows it does not. Say in the plugin's README that with no app installed the key shows the alert.
  - D5's alternative rewritten; README «Que se abra en la app del panel» updated. No code changes; `/opsx:verify`: D5 matches `openWithSystem` and `StatusAction.open`.

## 6e. The owner's review on the Mac

The owner tried the branch and asked for four changes (`ka review-rounds reset`): a press on a «Todas» key moves to the next account; a press on «Máquina» opens the machine's first window; the title is the Stream Deck app's own, and a key with a shown title leaves out its label; Clawd moves onto «Claude esperando». The proposal, the design (D1 to D4, D7) and the spec deltas (`stream-deck-plugin`, `status-api`) say what changes.

- [x] 6e.1 Review the tests of the modules these changes touch, one line per module: `stream-deck-plugin/src/keys.test.ts`, `svg.test.ts`, `actions.test.ts`, `choices.test.ts`, and `server/src/status.test.ts`.
  - `stream-deck-plugin/src/keys.test.ts`: tests updated in this change (the title as `titled`, Clawd inside `claudeView`, the rotation's turn).
  - `stream-deck-plugin/src/svg.test.ts`: tests updated in this change (the badge in place of the state icon; the tallest Claude view).
  - `stream-deck-plugin/src/actions.test.ts`: tests updated/added in this change (the title with `showTitle`, the Claude key's animation, the presses on «Todas» and «Máquina»); `setUp` takes its options as an object.
  - `stream-deck-plugin/src/choices.test.ts`: tests up to date.
  - `server/src/status.test.ts`: test added in this change (the machine's link); the disconnected machine's `deepEqual` already refuses a link.
- [x] 6e.2 (D7) In `server/src/status.test.ts`, write failing tests: «The machine's first window» (the link of the first space's first window) and «A disconnected machine» without a link; see them fail. Add `link` to `StatusMachine` and to `hubStatus`, and name the field in the `README.md` section «Ruta de estado». Verify they pass.
  - Seen failing (no `link`) before `hubStatus` took the first window of `sessions[0]`; 13 pass after.
- [x] 6e.3 (D1) In `keys.test.ts`, write failing tests for `titleShown(title, showTitle)` and for each view with `titled`: the machine's name left out in every branch, «Tareas» left out, a single account's alias left out, «Todas» keeping its alias, and the label back when `titled` is false. In `actions.test.ts`, a key whose title event carries «Cola» with `showTitle` on leaves out «Tareas», one with `showTitle` off or a blank title shows it, and the flag outlives a page change. See them fail; then make `StatusAction` keep `titled` per key and pass it to `view()`, give the views their `titled` parameter, drop `ownTitle`, and drop `ShowTitle: false` from the manifest's states. Verify they pass.
- [x] 6e.4 (D2) In `keys.test.ts`, write failing tests for `rotationTurn`, `nextRotation` and `limitsView` with a turn. In `actions.test.ts`, with mock timers: a «Todas» key with two accounts shows the second right after a press and opens nothing, and the first again `ROTATE_MS` later; a press on a «Todas» key with no account shows the alert mark; a press on a key set to one account opens `#/`. See them fail; then keep a rotation per key in `LimitsAction` and redraw the key on a press. Verify they pass.
- [x] 6e.5 (D7) In `actions.test.ts`, write failing tests: a press on «Máquina» opens the machine's `link`, and `#/` for a machine without one; see them fail. Make `MachineAction` open it. Verify they pass.
- [x] 6e.6 (D3, D4) In `keys.test.ts`, write failing tests for `claudeView(view, settings, now)`: calling with the most urgent state's colour, the count as the badge and the window name; at work with the filter's busy panes and no badge; asleep when the filter keeps no busy pane; the frame changing with `now`. In `svg.test.ts`: the badge drawn with the count at the top right, no state icon left, and the tallest Claude view inside the key. In `actions.test.ts`: the Claude key animates while on screen, asks the hub one request a second, stops when it leaves. See them fail; then move Clawd into `claudeView`, add `badge` to `KeyView` and drop `icon`, set `animate` on `ClaudeAction`, and remove `ClawdAction`, its manifest entry, its inspector page and `clawdView` (its image becomes «Claude esperando»'s action icon). Verify they pass.
  - 6e.3 to 6e.6: `keys.test.ts` failed to load (no `START_ROTATION`, `titleShown`), `svg.test.ts` failed 2 (badge, tallest view) and `actions.test.ts` failed 6 (the two title tests, the Claude animation, both «Todas» presses, the machine press) before the code. The machine press, the «Todas» press and the single-account press cover R1-03 at the action level.
- [x] 6e.7 Run `pnpm --filter stream-deck-plugin test`, `typecheck` and `package`, and `pnpm --filter server test` and `typecheck`; commit the group with `/ka:commit`.
  - Plugin: 81 tests pass, typecheck clean, package validated. Server: 1042 tests pass, typecheck clean; web typecheck clean.

## 6f. Fix of the first round's process failures on the new budget

- [x] 6f.1 `ka pr-check` refused three requirement texts over 500 characters. «The Claude key shows the panes that wait for the owner» is reworded; the machine key's press moves to the ADDED «A press on the machine key opens its first window», with its two scenarios; the status route's machine link moves from the MODIFIED requirement to the ADDED «The status route gives each machine's first window», which leaves the existing one as it was. The catalogue gets the two new sections. No code changes.
  - `openspec validate --strict`: valid; `ka features-check --strict`: 371 sections, exit 0.

## 6g. The «Atajo» key

The owner asked, after trying the branch, for a shortcut key that opens a folder's space on a machine (`ka review-rounds reset`). D8 and the deltas (`stream-deck-plugin`, `status-api`, `app-launch`) say what it does.

- [x] 6g.1 Review the tests of the modules this group touches, one line per module: `server/src/status.test.ts`, `server/src/panel-links.test.ts`, `stream-deck-plugin/src/keys.test.ts`, `choices.test.ts`, `actions.test.ts`; `web/src/openFolder.ts` and `router.ts` have no test (their decisions go in `shared/panel-links.ts`).
  - `server/src/status.test.ts`: tests updated/added in this change (folders; the error machine's exact answer gains `folders: []`).
  - `server/src/panel-links.test.ts`: tests added in this change (`folderHref`, `parseFolderHref`).
  - `stream-deck-plugin/src/keys.test.ts`, `choices.test.ts`, `actions.test.ts`: tests added in this change (the «Atajo» key); the rest up to date.
  - `web/src/openFolder.ts`, `router.ts`: no unit test, as the web layer has none; checked in a browser (6g.4).
- [x] 6g.2 In `server/src/status.test.ts`, write failing tests: «Two folders» and «A disconnected machine keeps its folders». Add `StatusFolder` and `StatusMachine.folders` to `shared/types.ts`, the folders to `hubStatus` and its call in `server/src/index.ts`, and the field to the README's «Ruta de estado». Verify they pass.
  - Seen failing (2 tests), then 14 pass.
- [x] 6g.3 In `server/src/panel-links.test.ts`, write failing tests for `folderHref` and `parseFolderHref`: a folder, a folder and a subfolder, characters that need encoding, the round trip, and other hashes (a window, the list, a link without `folder`) read as none. Implement them in `shared/panel-links.ts`. Verify they pass.
  - Seen failing (missing export), then 11 pass.
- [x] 6g.4 Add `web/src/openFolder.ts` (D8), imported from `main.tsx`: on a folder link it replaces the address with `#/`, waits for the websocket and the machine, runs `openProject` and shows the space with `openSessionWhenReady`, or toasts that the machine does not answer. Check it in a browser against an isolated hub with a fake machine if one can be set up; otherwise record what was checked and leave the rest to the owner's trial.
  - Checked with agent-browser against an isolated hub (own port, data, HOME, `TMUX_TMPDIR`, tmux socket `-S`, empty command): the link opened the space «shop» in its folder and showed it; going back showed the list; the same link again went to «shop» and opened no other; `work` with `sub=api` opened «api» in `work/api`; a folder not among the machine's showed «Esa carpeta no está entre las de Lab» on the list; the `web+twb` launch (`/?open=…`) opened it and dropped the parameter; a machine that never answers gave «No se pudo abrir /tmp: nadie no responde» after 20 s.
- [x] 6g.5 In `keys.test.ts`, `choices.test.ts` and `actions.test.ts`, write failing tests for the «Atajo» key: `shortcutView` (folder and machine names, the subfolder's name, «Sin conexión» in red, «Conectando…», «Sin máquina», «Sin carpeta», the folder's name left out under a shown title, «Elige una máquina» and «Elige una carpeta»), `folderChoices` (the chosen machine's folders, a saved one that is gone kept as «(no está)»), and the presses (the link opened, the alert with the machine down or the folder gone). Then add `shortcutView`, `folderChoices`, `ShortcutAction` (`src/actions/shortcut.ts`, registered in `plugin.ts`), its manifest entry, icon and inspector page (`ui/shortcut.html`: «Máquina», «Carpeta», «Subcarpeta» and the global settings). Verify they pass.
  - Seen failing (missing exports and module), then 90 pass. A folder with subfolders and no subfolder set says «Escribe la subcarpeta» and opens nothing (added to D8).
- [x] 6g.6 Audit the `HubStatus` payload: list every producer and consumer of `StatusMachine` (`server/src/status.ts`, `server/src/index.ts`, the plugin's `keys.ts`, `choices.ts` and actions, the README's «Ruta de estado») and confirm each was updated for `folders`.
  - Producers: `server/src/status.ts` (`hubStatus` takes the folders), `server/src/index.ts` (passes `settings.value.folders`). Consumers: `stream-deck-plugin/src/keys.ts` (`shortcutView`, `shortcutLink`), `choices.ts` (`folderChoices`), `actions/shortcut.ts`; `poller.ts` passes the body as it comes; `claude.ts`, `limits.ts`, `machine.ts` do not read it; the README's «Ruta de estado» shows the field. All updated.
- [x] 6g.7 Run the tests and typechecks of `server`, `web` and `stream-deck-plugin`, and `pnpm --filter stream-deck-plugin package`; commit the group with `/ka:commit`.
  - server 1046 pass, typecheck clean; web typecheck clean; stream-deck-plugin 90 pass, typecheck clean; package validated.

## 6h. Fix of the first review round on the second budget

- [x] 6h.1 Fix R7-01 of the review on the second budget (round 1): in `keys.test.ts` and `choices.test.ts`, write failing tests for «A folder added twice» (both entries of `~/work` offered with different values; each key shows and opens its own) and «A subfolder name the panel would refuse»; then add `folderKey`, match it in `shortcutTarget` and `folderChoices`, refuse the subfolder with `folderNameProblem`, use `baseName` of `shared/folders.ts` (R7-02), and move the «When the hub cannot be read» heading back above its tests (R7-03). Run the plugin's tests and typecheck, and commit with `/ka:commit`.
  - Seen failing (5 tests), then 93 pass; typecheck clean; `pnpm boundaries` no violations; package validated. The catalogue's table and the plugin's README gain «Subcarpeta no válida».

## 6i. The settings kept across a reinstall

The owner asked that the hub's address and the token survive a reinstall of the plugin (`ka review-rounds reset`). D9 and the `stream-deck-plugin` delta say what it does.

- [x] 6i.1 Review the tests of the modules this group touches: `stream-deck-plugin/src/hub.ts` (its tests in `actions.test.ts`), `plugin.ts` (no test: the SDK's entry point). One line per module.
  - `hub.ts`: tests up to date (`actions.test.ts` still drives `Hub.configure`, unchanged). `plugin.ts`: no test, the SDK's entry point; its decision lives in `saved-settings.ts` (`startSettings`), tested. New `saved-settings.test.ts` in this change.
- [x] 6i.2 In `src/saved-settings.test.ts`, write failing tests against a temporary folder: the file's place per platform (`settingsFile`), a round trip of `writeSaved` and `readSaved` keeping only `hubUrl`, `token` and `openIn`, the file's mode `0600` and its folder's `0700`, an unreadable or broken file read as none, and `startSettings` (a reinstall takes the file's settings and asks to restore them; global settings with an address or a token win; no file keeps the global settings; both fields emptied stay empty). Then write `src/saved-settings.ts`, and wire it in `plugin.ts` (read and decide at start, `setGlobalSettings` when restoring, write at start and on each `onDidReceiveGlobalSettings`, a failed write logged). Verify they pass.
  - Seen failing (module missing), then 8 pass; a mutation of `startSettings` (the file always wins) fails one. The SDK's listener does not get the answer to `getGlobalSettings()` (it carries an `id`), so the empty settings of a reinstall never reach the file first (noted in D9).
- [x] 6i.3 Run the plugin's tests and typecheck, `pnpm boundaries` and `pnpm --filter stream-deck-plugin package`; commit the group with `/ka:commit`.
  - stream-deck-plugin 101 pass, typecheck clean; `pnpm boundaries` no violations (312 modules); package validated.

## 6j. Fix of the first review round on the third budget

- [x] 6j.1 Fix R9-01: give `startSettings` the discriminated return type of D9 and drop the cast of `plugin.ts`; pass the extra field of `saved-settings.test.ts` through a variable instead of `as never`. Run the plugin's tests and typecheck, and commit with `/ka:commit`.
  - `SavedSettings` became a type alias: an interface has no index signature, and the SDK's `setGlobalSettings` wants a JSON object (noted in D9). Typecheck clean with no cast left; 101 pass; package validated.

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`; verify they pass. The browser-extension and host-kit layers are not touched.
- [x] 7.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - At c502a50: server 1041 pass, 0 fail; stream-deck-plugin 75 pass, 0 fail; the server, web and stream-deck-plugin typechecks clean. `ka scope` says all three checks apply: `ka features-check` in sync (365 sections, 5 pending, written at step 7); `ka docs-check` no dead reference; `pnpm boundaries` no violation (309 modules; the TypeScript 7.0 warning already on `master`).

- [x] 7.3 After group 6e, run the commands of 7.1 and the checks of 7.2 again; verify they pass.
  - Plugin 81 tests, server 1042 tests, every typecheck clean (group 6e). `ka docs-check` clean; `pnpm boundaries` no violations (308 modules; its warning about TypeScript 7.0 was there before); `ka features-check` reports the catalogue sections of the removed Clawd requirement and the renamed title requirement, which 10.4 rewrites.

- [x] 7.4 After group 6g, run the commands of 7.1 and the checks of 7.2 again; verify they pass.
  - at 421b83c: server 1046 pass and typecheck clean; web typecheck clean; stream-deck-plugin 90 pass and typecheck clean; `ka docs-check` no dead reference; `pnpm boundaries` no violations (310 modules); `ka features-check` in sync with 3 pending (the catalogue step, 10.5).

## 8. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs`: the stream-deck-plugin standards (the title as an input of the views, the `animate` timer, `openIn` and the `web+twb` link, the fifth action) and the web standards (the manifest's protocol handler and `launch.ts` at load).
  - `stream-deck-plugin-standards.md`: `hub.ts` holds the global settings; the README lists the title and «Abrir en»; a new convention «Animation without requests»; «Settings» with `openIn` and `Hub.configure`; «Keys are drawn, not titled» with the owner's title; «Links open where «Abrir en» says» in place of «Links open with the default browser». `web-standards.md`: outside links through the `web+twb` protocol handler and `launch.ts` at load. The root `README.md`'s line on the plugin. `ka docs-check`: no dead reference.
- [x] 8.2 Add the changelog entries with `/ka:changelog`, referring to Issue #193: the plugin's title, «Todas», Clawd and «Abrir en» (stream-deck-plugin), and the panel app taking `web+twb:` links (web).
  - Five entries referring to Issue #193: the title, «Todas», the Clawd key and «Abrir en» (added, stream-deck-plugin), and the panel app taking `web+twb` links (changed, web).
- [x] 8.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

- [x] 8.4 After group 6e, run `/ka:update-docs`: the stream-deck-plugin standards (the title drawn by the app and `titled`, the rotation's press, Clawd on «Claude esperando», the machine's link; four actions again), the server standards (`StatusMachine.link`), and the plugin's README.
  - stream-deck-plugin standards: the title drawn by the app and `titled`, a press's state per key (the rotation), the animation on «Claude esperando», a place a press opens added to `HubStatus` first. Server standards: links of the status route built with `windowHref()`. Plugin README: «Claude esperando» with Clawd, «Todas» on a press, «Máquina» opening its first window, the title with «Mostrar título»; the Clawd key removed. Root README: the plugin's line.
- [x] 8.5 Rewrite the plugin's changelog entries with `/ka:changelog` (the title, «Todas» on a press, Clawd on «Claude esperando», the machine key opening its machine) and add one for the status route's `link` (server); commit with `/ka:commit` once `ka docs-check` passes.
  - Rewritten: the title, «Todas» and Clawd (now on «Claude esperando», `changed`). Added: «Máquina» opening its first window (stream-deck-plugin, `changed`) and the machine's link of the status route (server, `added`).

- [x] 8.6 After group 6g, run `/ka:update-docs` (the stream-deck-plugin standards: a key that opens a link the panel acts on; the web standards: `openFolder.ts`; the server standards: the status route's folders; the plugin's README) and `/ka:changelog` (the «Atajo» key; the status route's folders; the panel's folder link), and commit with `/ka:commit`.
  - `docs/dev-standards/stream-deck-plugin-standards.md`: a key that makes something happen opens a panel link and checks first what the panel would refuse; a picker that depends on another; `folders` beside `link`. `docs/dev-standards/web-standards.md`: an action link is not a route (`openFolder.ts`). `docs/dev-standards/server-standards.md`: where a machine's folders come from. `stream-deck-plugin/README.md` and the root `README.md`: the «Atajo» key. Changelog: 130438966 (stream-deck-plugin, the key), 130439012 (server, the folders), 130439057 (web, the folder link).

- [x] 8.7 After group 6i, run `/ka:update-docs` (the stream-deck-plugin standards: where the global settings are kept; the plugin's README: a reinstall keeps the hub) and `/ka:changelog` (the settings kept across a reinstall), and commit with `/ka:commit`.
  - `docs/dev-standards/stream-deck-plugin-standards.md`: `saved-settings.ts` among the modules, and where the global settings are kept. `stream-deck-plugin/README.md`: «Instalación», a reinstall keeps the hub. Changelog: 164148827.

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue: the 12 open tasks are steps 6 to 10. Every scenario of the `stream-deck-plugin` delta has a test (`keys.test.ts`, `svg.test.ts`, `choices.test.ts`, `actions.test.ts`); «Placing a Clawd key» rests on the manifest, checked by `streamdeck validate`. Of `app-launch`, `launchHash` and the round trip through `protocolLink` are tested, and «The app is closed» and «A web+twb link that names no place» were checked in a browser; «The app is already open» (the launch queue of an open window) is left for the Mac at step 9. Two drifts in the design fixed: D3 named the frame count `FRAMES` (it is `CLAWD_FRAMES`), and D5 and task 6.3 named `hub.configure(hubUrl, token, openIn)` (it takes the global settings).
- [x] 9.2 Run `/ka:adversarial-review stream-deck-titles-rotation-clawd`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round on 0032e47, recorded with `--source pre-pr`; no QUESTION. Two REQUIRED: «App instalada» handed the `web+twb:` link to `streamDeck.system.openUrl()`, which the SDK documents as not supporting custom schemes; a titled «Claude esperando» key with a pane waiting drew the window name below the key (baseline 149 of 144). Fixed through the artifacts (D1, D5, the scenarios «A title on the Claude key», «The title after another page» and «Opening in the installed app», group 6b). Its two suggestions wait for the evaluator.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
  - PR #194: https://github.com/SantiagoSchez/tmux-web-bridge/pull/194
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 9d7a52a): R1-01 and R1-02 found fixed; one REQUIRED (R2-01, the Clawd test's request count could not fail) and one QUESTION (R2-02), escalated on the owner's answer (Mac only; alert when no app takes the link) and fixed in 78c899b (group 6c). Round 2 (incremental, 78c899b): one REQUIRED (R3-01, D5's refused alternative contradicted the code), fixed in 53463bd (6d). Round 3 (final, 53463bd): no blocker. `ka review-rounds gate`: passed on 53463bd. `ka-evaluator`: nothing at 8 or more; R1-04 (6) listed in the closing comment of PR #194; R1-03 (4) dropped.

- [x] 9.5 After group 6e, run `/opsx:verify` again and fix what it reports through the artifacts.
  - Every scenario of the modified and added requirements has its test (`keys.test.ts`, `svg.test.ts`, `actions.test.ts`, `choices.test.ts`, `server/src/status.test.ts`). One drift fixed in the design: D1 named `view(settings, titled)`, the code passes the key's id too, which D2's rotation needs.
- [x] 9.6 Run `/ka:review-pr` in rounds on the budget the reset opened (its first round is a full review), until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 0b8b18a): no finding; R1-04 resolved, R1-03 covered by the «Todas» press test; `ka pr-check` refused three requirements over 500 characters, fixed in 6f (b2189b1). Round 2 (incremental, b2189b1): no finding. `ka review-rounds gate`: passed on b2189b1; no suggestion pending for `ka-evaluator`.

- [x] 9.7 After group 6g, run `/opsx:verify` again and fix what it reports through the artifacts.
  - at ef633b0: no critical issue and no warning. The three new requirements and the modified actions category map to `keys.ts` (`shortcutView`, `shortcutLink`), `choices.ts` (`folderChoices`), `actions/shortcut.ts`, the manifest, `server/src/status.ts`, `shared/panel-links.ts` and `web/src/openFolder.ts`; each scenario has a test (`keys.test.ts`, `choices.test.ts`, `actions.test.ts`, `status.test.ts`, `panel-links.test.ts`), except those of `app-launch`'s folder link, checked in a browser (6g.4) since the web layer has no tests. D8 is followed. The open tasks are the workflow's later steps.
- [x] 9.8 Run `/ka:review-pr` in rounds on the budget the second reset opened (its first round is a full review), until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 60c6bc6): R7-01 REQUIRED, R7-02 SUGGESTION, R7-03 NITPICK; fixed in 6h. Round 2 (incremental, bba0aa8): the three resolved, one process nitpick (fixed in the task list). `ka review-rounds gate` passed on bba0aa8; no suggestion pending for `ka-evaluator`.

- [x] 9.9 After group 6i, run `/opsx:verify` again and fix what it reports through the artifacts.
  - No critical issue and no warning. «The hub's settings survive a reinstall of the plugin» maps to `saved-settings.ts` and `plugin.ts`; its scenarios are tested in `saved-settings.test.ts` (a start that restores, a changed hub written, a forgotten hub kept forgotten). D9 is followed. The wiring of `plugin.ts` has no test (the SDK's entry point).
- [x] 9.10 Run `/ka:review-pr` in rounds on the budget the third reset opened (its first round is a full review), until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 6d3fda2): R9-01 REQUIRED (fixed in 6j), R9-02 and R9-03 SUGGESTION; R8-01 resolved. Round 2 (incremental, f86128b): R9-01 and R9-03 resolved. `ka review-rounds gate` passed on f86128b; `ka-evaluator` scored R9-02 at 5, listed in the final comment of the pull request.

## 10. Feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features stream-deck-titles-rotation-clawd`: the `stream-deck-plugin` requirements added and modified, and the `app-launch` requirement added.
  - Sections written: «Cinco teclas en la categoría «twb»» (renamed from four), «Todas las cuentas por turno», «La tecla de Clawd», «El título de cada tecla», «Abrir en el navegador o en la app» (Plugin de Stream Deck) and «Los enlaces web+twb van a la app» (Abrir la app desde fuera).
- [x] 10.2 Run `ka features-check --strict`; verify the exit code is 0.
  - `ka features-check --strict`: in sync, 370 sections, exit 0.
- [x] 10.3 Commit it with `/ka:commit`.

- [x] 10.4 After group 6e, run `/ka:update-features stream-deck-titles-rotation-clawd` again (the `stream-deck-plugin` requirements modified and added, the `status-api` requirement added, after 6f), then `ka features-check --strict`, and commit with `/ka:commit`.
  - Rewritten: «Las máquinas y sus Claude» (status-api: the machine's link), «Cuatro teclas en la categoría «twb»», «La tecla de Claude» (Clawd, table of moods), «Una tecla de Claude por máquina o por espacio», «La tecla de límites», «Todas las cuentas por turno» (the press), «La tecla de una máquina» (the press), «El título de cada tecla» (anchor renamed to `a-key-leaves-its-label-to-the-owner-s-title`). Removed: «La tecla de Clawd». `ka features-check --strict`: 369 sections in sync, exit 0.

- [x] 10.5 After group 6g, run `/ka:update-features stream-deck-titles-rotation-clawd` again (the shortcut key, the actions in the category, the status route's folders, the panel's folder link), then `ka features-check --strict`, and commit with `/ka:commit`.
  - Done before the review of 9.8, so that it reads the catalogue. Written: «Cinco teclas en la categoría «twb»» (rewritten), «Atajo a una carpeta» (new, with a table of its states), «El título de cada tecla» (the shortcut's line), «Las carpetas de cada máquina» (new, status-api), «Un enlace que abre el espacio de una carpeta» (new, app-launch). `ka features-check --strict`: 374 sections in sync.

- [x] 10.6 After group 6i, run `/ka:update-features stream-deck-titles-rotation-clawd` again (the settings kept across a reinstall), then `ka features-check --strict`, and commit with `/ka:commit`.
  - Written: «El hub y el token sobreviven a una reinstalación» (new). `ka features-check --strict` in sync.

## 11. E2E pipeline
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply.
  - The project has no E2E suite (`ka scope`: «the project has no E2E suite»).

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 53463bd: deployed on the owner's yes, `deploy` run 49506530763 of the branch succeeded (the hub ran v1.44.0 before, from run 49361154764).
  - at b5495ec: deployed again on the owner's yes after the owner's review, `deploy` run 49542255491 of the branch succeeded (the status route's machine link).
  - at bba0aa8: deployed on the owner's yes, `deploy` run 49589990067 of the branch succeeded (the hub ran v1.44.0 before, from run 49583732166, after other branches' trials).
  - at f86128b: deployed on the owner's yes, `deploy` run 49594269039 of the branch succeeded (only the plugin had changed since bba0aa8).
- [x] 12.2 Make the branch's `.streamDeckPlugin` reachable from the owner's computer and list what to try on the Mac: a title on each key, after another page or folder and after restarting the Stream Deck app, «Todas» rotating, the Clawd key's three moods, and «Abrir en: App instalada» with the panel app installed with Brave (the permission prompt, the open window taking the link, the app closed).
  - Packed at c16bf13 (manifest 1.44.0.0, the version of the branch) and served on the owner's tailnet only, through the dev machine's preview tunnel; the checklist went to the owner in the chat.
- [x] 12.4 Package the plugin of the new head and make it reachable from the owner's computer as in 12.2; list what to try on the Mac: the title with «Mostrar título» (the label gone, after a restart), a press on «Todas», a press on «Máquina», Clawd on «Claude esperando» in its three moods with the badge.
  - Packed at b5495ec and served at the same address as 12.2; the checklist went to the owner in the chat.
- [x] 12.5 Package the plugin of the new head and make it reachable from the owner's computer as in 12.2; list what to try on the Mac: an «Atajo» key on a folder (its space opened, then reused), a subfolder, a machine down.
  - at bba0aa8: packaged and served at the same address as 12.2 (123232 bytes, with `ui/shortcut.html` and `imgs/action-shortcut.svg`).
- [x] 12.6 Package the plugin of the new head and make it reachable as in 12.2; the owner tries a reinstall on the Mac (uninstall, install, the hub kept).
  - at f86128b: packaged and served at the same address as 12.2 (124251 bytes).
- [x] 12.3 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner tried the branch on the Mac twice («La pruebo yo en el Mac»: it works, then the review changes, then the «Atajo» key), and after the settings kept across a reinstall took the pull request as good without another manual review («La doy por buena»). Unverified on the Mac: the «Atajo» key and a reinstall keeping the hub.

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.
  - at f86128b: 375 sections in sync, exit 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #193 and the worktree removal.
