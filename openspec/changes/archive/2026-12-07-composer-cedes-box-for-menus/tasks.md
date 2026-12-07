# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/168-el-campo-de-texto-propio-debe-ceder-la-caja-a` from `master` in its own worktree; verify `git branch --show-current` prints it. Done: the worktree existed when the change started, on `origin/master` (852c2b0); the issue title's slug is cut to keep the worktree name within 64 characters

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/composer.test.ts` (`composerShows`, `composerYields`, `findInputBox`), `server/src/tap.test.ts` (`tapAction`) and `server/src/paste.test.ts` (`pasteIntoPane`, `sendComposer`). `Composer.tsx` and `TerminalView.tsx` have no tests (the `web` layer has no test runner)
  - `server/src/composer.test.ts`: tests up to date; tests added in this change (`menuCede` in group 3, `composerShows` with `ceding` in group 5, the menu fixtures in group 6), and its shared `ComposerState` (`claude`) gains `ceding: false`.
  - `server/src/tap.test.ts`: tests up to date; «a tap while typing moves the cursor» still holds inside the box and with no box; its `base` gains `outsideBox: false` and tests are added in group 6.
  - `server/src/paste.test.ts`: tests up to date; tests added in group 4 (`pasteRequestOf`, the key after the paste).
  - `Composer.tsx`, `TerminalView.tsx`: no tests (the `web` layer has no test runner).

## 3. When the composer cedes (D1)

- [x] 3.1 In `server/src/composer.test.ts`, write the failing tests of `menuCede(prev, next, caret)`: `/` typed into an empty composer cedes with no text; `@` typed into an empty composer, after «revisa » and after a line break cedes with the text before it; `/` after «mira », `@` after «ana», `@` with text after the caret, a selection replaced by `@`, two characters inserted at once, a deletion and any other character do not cede. See them fail. Done: five tests in three cycles; the first two failed on the missing export and on `@`; the refusals of text after the caret, a selection, two characters and a deletion failed with the single-character check taken out (a first version of the last test passed without it and was rewritten)
- [x] 3.2 Add `menuCede` to `shared/composer.ts` with its doc comment. Make 3.1 pass with `pnpm --filter server test`. Done: `MenuKey`, `MenuCede` and `menuCede`; 1003/1003
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts. Done: 02a65cc

## 4. The paste route sends the key (D3)

- [x] 4.1 In `server/src/paste.test.ts`, write the failing tests of `pasteRequestOf(body)`: a valid request, with and without `key`; a `key` with `send: true`, a `key` other than `/` and `@`, a missing host, a pane id that is not one, a `send` that is not a boolean, an empty or whitespace-only text and a text over `COMPOSER_MAX_CHARS` give the route's error message. See them fail. Done: three tests; they failed on the missing export
- [x] 4.2 In `server/src/paste.test.ts`, write the failing test of the key after the paste, on the isolated tmux: a pane whose program asks for bracketed paste (`printf '\033[?2004h'`) and reads raw bytes into a file gets `\x1b[200~mira \x1b[201~@` from `sendComposer(host, pane, 'mira ', false, '@')`, with no Enter. See it fail. Done: it failed with `\x1b[200~mira \x1b[201~`, the key missing
- [x] 4.3 Add `key?: '/' | '@'` to `PasteRequest` in `shared/types.ts`; in `server/src/paste.ts`, add `pasteRequestOf`, give `pasteIntoPane` an optional `key` typed with `send-keys -l` after `SUBMIT_PAUSE_MS`, and pass it through `sendComposer`; in `server/src/index.ts`, make `POST /api/paste` narrow with `pasteRequestOf` and log the key, never the text. Update the doc comments. Make 4.1 and 4.2 pass with `pnpm --filter server test`. Done: `key?: MenuKey`; the route keeps its own check of the host and the pane; 1007/1007, both typechecks clean
- [x] 4.4 Audit the producers and consumers of `PasteRequest`, `POST /api/paste`, `sendComposer` and `pasteIntoPane`: list each one and confirm it builds or reads the new field correctly, or ignores it safely. Write the list here. Done:
  - `PasteRequest`: built by `pasteRequestOf` (`server/src/paste.ts`), read by `POST /api/paste` (`server/src/index.ts`), which passes `key` to `sendComposer`. No other reader; `index.ts` no longer imports it.
  - `POST /api/paste`: `web/src/components/Composer.tsx` twice (`submitAnswer` and `submit`), neither sends `key` today, so both are unchanged; group 5 adds the cede's call. No caller in `browser-extension` or `host-kit`.
  - `sendComposer`: only `POST /api/paste`.
  - `pasteIntoPane`: `typeDictation`, the dropped path (`index.ts`) and the scratchpad note (`index.ts`) pass no `key` and behave as before; `sendComposer` passes it only with a menu key.
- [x] 4.5 Boot smoke test: start an isolated hub (its own `TMUX_TMPDIR`, data dir and port, `TMUX` unset, a `local` machine whose tmux wrapper runs `-f /dev/null`), wait for its ready log line, and call `POST /api/paste` with `curl`: 400 for a `key` with `send: true` and for the key `!`; 200 for «mira » with the key `@` into a test pane, whose screen then shows «mira @». Stop it. Record the answers here. Done: the hub (its own config, `dataDir`, `HOME` and `TMUX_TMPDIR`, a tmux wrapper with `-f /dev/null` and a relative socket, `TMUX` unset) logged «tmux-web-bridge escuchando en http://127.0.0.1:7698 (1 máquinas, …)». With the hub's own `Origin`: a `key` with `send: true` → 400 «Petición inválida»; the key `!` → 400 «Petición inválida»; «mira » with `@` → 200 `{"sent":false}`, and the pane's program (bracketed paste asked, raw bytes kept) read `ESC[200~mira ESC[201~@`. The hub logged «[campo] prueba %0: 5 caracteres, sin enviar, tecla @», without the text. Hub and tmux server stopped
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. Done: c078f3c

## 5. The composer cedes and stays aside (D2, D4, D5)

- [x] 5.1 In `server/src/composer.test.ts`, write the failing tests of `composerShows` with `ceding`: an empty box (`2.1.337-empty`) gives null while `ceding` and the box without it; a question's free-text option is still returned while `ceding`. See them fail. Done: the test of the box failed; the one of the free-text option passed before 5.2, since it pins that ceding leaves the option alone
- [x] 5.2 Add `ceding` to `ComposerState` and `CEDE_HOLD_MS` (3000) to `shared/composer.ts`, and make `composerShows` return null for Claude Code's box while `ceding`. Update its doc comment. Make 5.1 pass with `pnpm --filter server test`. Done: 1009/1009
- [x] 5.3 In `web/src/components/TerminalView.tsx`, add the cede hold (pane and time limit), pass `ceding` to `ComposerState` in `detect()`, end the hold when `composerYields()` reads the box holding text, run `detect()` again when it ends, and add `composerCeded(typed)`: set the hold, `hideComposer()`, then `sendRaw(typed)` when it is not empty. Pass it to `Composer` as `onCeded`. Verify with `pnpm --filter web typecheck`. Done: `composerCeded` also ends the send's cover, in the same call as the hold (D4); web typecheck clean
- [x] 5.4 In `web/src/components/Composer.tsx`, decide on `input` (not composing, not a paste, drop or yank) and on `compositionend` with `menuCede`, never over `answer` or while `busy`; put the value back to the text before the character and cede as D4 says: wait for `removed()`, empty itself and its draft, `onSend('start')`, call `POST /api/paste` with the key when the text is not whitespace only, then `onSend('over')` and `onCeded(typed meanwhile)`, or with no text to paste `onCeded(whitespace + key + typed meanwhile)`; on failure, the text, the character and what was typed meanwhile in the composer, with the error's notice (`restoreComposer` when it is no longer mounted). Verify with `pnpm --filter web typecheck`. Done as D2 and D4 now say: it decides on every input against the value from before a composition, and on `compositionend`; a synchronous `ceding` flag keeps one character from ceding twice and keeps Enter, the send button and `submit` from reaching Claude Code before the paste; a text over the limit keeps its key with the limit's notice; on success it calls `onCeded` alone, which ends the cover. Web typecheck clean
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: 57f774e

## 6. A tap outside the box clicks while typing on the terminal (D6)

- [x] 6.1 Capture, from a real Claude Code in an isolated tmux (`-f /dev/null`, its own `TMUX_TMPDIR`, `TMUX` unset), started in a temporary folder holding only a few dummy files, its screen with `/` typed (the menu of commands) and with `@` typed (the file menu), as `server/src/fixtures/composer/<version>-menu-commands.ansi` and `<version>-menu-files.ansi`. Check that they hold nothing of the owner's (no path, project or account name) before keeping them. Done on the owner's choice of a clean config: Claude Code 2.1.337 with `CLAUDE_CONFIG_DIR` holding only a copy of the login and `tui: fullscreen`, `HOME` and the work folder (`~/proyecto`: `README.md`, `src/`, `notas.txt`) in the scratchpad, `env -i`, tmux `-f /dev/null` on a relative socket. `2.1.337-menu-commands.ansi` (`/` in the empty box) and `2.1.337-menu-files.ansi` («revisa @»): in the fullscreen view both menus sit above the box, the commands one marking its row with `❯`. They hold the version, the plan, `~/proyecto`, the built-in commands and generic notices. Also checked there: a paste keeps its trailing space and line break and an `@` typed after either opens the file menu; a `/` or `@` inside a paste opens the menus too (design D3)
- [x] 6.2 In `server/src/composer.test.ts`, write the tests that read those fixtures: `findInputBox` finds the box holding `/` (and `@`) with the menu above it, and `composerYields` is true on them. See them fail if the box is not found, and fix `findInputBox` if so. Done: two tests; they passed at once, the box being found under both menus and neither menu read as a choice menu, so `findInputBox` did not change; they pin it on real screens
- [x] 6.3 In `server/src/tap.test.ts`, write the failing tests of `tapAction` with `outsideBox`: typing and outside the box clicks (when tmux takes the mouse and the gap allows) and keeps the keyboard; typing inside the box, or with no box, moves the cursor; a link still opens. See them fail. Done: the test of a tap outside the box failed; the one of a link outside the box passed before 6.4, since it pins that a link still wins
- [x] 6.4 Add `outsideBox` to `TapState` in `shared/tap.ts` and make `tapAction` follow D6. Update the doc comments. Make 6.3 pass with `pnpm --filter server test`. Done: 12/12 in `tap.test.ts`
- [x] 6.5 In `web/src/components/TerminalView.tsx`, keep in `detect()` the screen rows of the box `findInputBox` finds on the pane's rows (its text rows, the row above and the row below), null when there is none, and pass `outsideBox` to `tapAction` from the tapped row. Verify with `pnpm --filter web typecheck`. Done: `boxSeen`, from the box of a pane running Claude Code, its columns those of the pane, so a tap on another pane of the window is outside it; web typecheck clean
- [x] 6.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: b7adb3b

## 7. Check against a real Claude Code, and the fixes it and the adversarial review asked for

- [x] 7.1 Check by hand against an isolated hub (its own port, `dataDir`, `HOME` and `TMUX_TMPDIR`, `TMUX` unset, tmux with `-f /dev/null`) with a real Claude Code in a pane, in headless Chrome at 1440×900 and at 390×844 with touch emulation, driven over CDP, and write what each check showed here. Done on Claude Code 2.1.337 with a clean configuration (no message sent to the model):
  - `/` in the empty composer: the menu of commands opens, the composer hides, «com» typed next filters it in the terminal; the command sent, the composer shows again empty with the focus. Seen: «❯ /com» with the filtered menu and the composer hidden; with the four characters deleted on the terminal the composer came back empty with the focus; `/help` run from the ceded box opened its screen, and when it closed the composer was back, empty, with the focus;
  - «revisa » then `@`: the box shows «revisa @» with the file menu, so the paste kept its trailing space; after a line break the same. Seen: «❯ revisa @» with the file menu, «src» typed next reached the terminal (`@src`); «revisa», a line break and `@` gave the box two lines, «revisa» and «@», with the menu;
  - «mira /», «ana@» and an `@` with text after the cursor stay in the composer. Seen: the three stayed («foo @bar» for the last), the pane untouched;
  - `@` with `[Image #1]` in the box: the marker stays first; `/` with a marker in the box: whether the menu opens. Seen: «[Image #1] @» with the file menu; «[Image #1] /» opened no menu, the composer hidden with the `/` in the box until it was deleted: the rule is narrowed in 7.2 so that `/` does not cede with an attachment in the box;
  - «revisa » then `@src` typed at once, with the hub's answer held back 1 s in the page: the box shows «revisa @src». Seen: «❯ revisa @src»;
  - the machine offline (the paste answering 502): the composer holds «mira @» with the notice. Seen: «mira @» in the composer with the error's notice, the box empty;
  - on the phone emulation, a tap on a row of the menu with the input proxy focused: whether Claude Code (fullscreen view) picks it, and that no arrow is sent. Seen: the tap on the `/artifacts` row sent only the click (`ESC[<0;9;37M` and its release) and Claude Code wrote «/artifacts» in the box; the scenario holds as written;
  - whether a `/command` at the start and an `@path` sent as a paste from the composer take effect in Claude Code, and whether Claude Code's marking of pasted text changes how it treats a message sent from the composer. Seen: «/help» pasted from the composer stayed as plain text in the box (no marker for a short paste) and Enter ran it. The isolated hub sent no Enter itself (the pane had no kit hooks, so it never read as waiting): the Enter was pressed on the pane after the paste. An `@path` and the effect of the marking on a message are not checked: both need a message sent to the model, which this check does not do; the owner checks them in the human review
- [x] 7.2 In `server/src/composer.test.ts`, write the failing test that `menuCede` does not cede a `/` typed into the empty composer with an attachment in Claude Code's box, while an `@` there still cedes (D1); add the argument to the other calls. See it fail. Done: it failed on the `/` ceding
- [x] 7.3 Give `menuCede` the `attachments` argument in `shared/composer.ts` and pass `markers.length > 0` from `Composer.cedeOn`. Update the doc comments. Make 7.2 pass with `pnpm --filter server test` and check `pnpm --filter web typecheck`. Done: 1014/1014, web typecheck clean; against the real Claude Code, `/` with «[Image #2]» in the box stayed in the composer
- [x] 7.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: 9300083
- [x] 7.5 In `server/src/composer.test.ts`, write the failing tests of `cedeKey(e, c)` (D4): while ceding, Esc, Tab, Shift+Tab and a Ctrl+letter that `composerKey` sends are kept, Enter is kept as `\r` on a computer and a phone, Backspace and the arrows are kept only with the textarea empty, the tmux prefix goes to the terminal at once, and letters, Shift+Enter and the editing keys stay the textarea's; and of `cededKeys(text, keys)`: keys merged into the letters at the lengths they were pressed at, a length past the text taken as its end. See them fail. Done: six tests; `cedeKey` and `cededKeys` missing first, then against empty versions all six failed on the behaviour
- [x] 7.6 Add `cedeKey` and `cededKeys` to `shared/composer.ts` with their doc comments. Make 7.5 pass with `pnpm --filter server test`. Done: 1020/1020
- [x] 7.7 In `Composer.tsx`, follow D4: capture the textarea the cede starts on and read the letters from it, never from `inputRef`; while ceding, route `onKeyDown` through `cedeKey`, recording kept keys with the textarea's length; on success call `onCeded(host, pane, cededKeys(...))` and empty the draft only when it answers true, else report `onSend('over')` and keep the letters in the pane's draft; on failure restore the text, the key and the letters, the kept keys dropped. In `TerminalView.tsx`, keep the open `host:pane` in a ref, make `composerCeded(host, pane, typed)` answer false and do nothing for another pane, and clear `cedeTimer` in the unmount cleanup (the adversarial review's nitpick). Verify with `pnpm --filter web typecheck`. Done: `cede(c, el)` reads its own textarea (the draft once unmounted), holds keys in `held`, hands them with `onCeded(host, pane, typed)`; `composerCeded` checks `openPane` (cleared on unmount); `restoreComposer` gains `glue`, so a failed cede's text and key go before the letters without a line break; web typecheck clean
- [x] 7.8 Check by hand against an isolated hub with a real Claude Code, the paste's answer held back 1 s in the page: `@`, «src» and Tab typed at once reach Claude Code in that order; `@` and «x», then another pane opened before the answer, leave the other pane's composer and draft untouched, send nothing and keep «x» in the first pane's draft. Done on Claude Code 2.1.337 over CDP, recording the frames the terminal sent: «revisa », `@`, «src» and Tab typed in 6 ms went as the paste with `key: "@"` and, once the held answer came, one frame `src\t` (Claude Code took the Tab before filtering its menu and completed «@rojo.png», as with fast typing on the terminal); with the answer held 4 s, `@` and «x» then window 1 opened: no frame was sent, window 1's composer showed with its draft «borrador B», its pane untouched, and pane %0's draft held «x»
- [x] 7.9 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: a1b61a4 (1020/1020, both typechecks clean)
- [x] 7.10 In `TerminalView.tsx`, give `composerSend` a `cede` phase that covers the box with no time limit until `composerCeded` or `over` ends it, and make `Composer.cede` report it instead of `start` (D4, the review's R2-01). Verify with `pnpm --filter web typecheck`. Done: `composerSend('cede')` sets the cover to `Infinity`, ended by `composerCeded` or `over`; `Composer.cede` reports it; web typecheck clean
- [x] 7.11 Check by hand against an isolated hub with a real Claude Code, the paste's answer held back 6 s in the page: «sr» typed before the 5th second and «c» after it reach Claude Code after the key in that order, and the composer covers the box until the answer. Done over CDP with the answer held 6 s: at 5.6 s the composer still covered the box holding «sr», «c» joined it, and one frame `src` went once the answer came, 6.2 s after the paste; the box read «revisa @src»
- [x] 7.12 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: 5b23e43 (1020/1020, both typechecks clean)
- [x] 7.13 Make `.composer-send` the containing block of its tap extension (`position: relative` in `web/src/styles.css`, D7), the human review's finding: a tap on the composer's text reached the send button. Done: `position: relative` on `.composer-send`; the escape recorded with `ka review-rounds escape` on `web/src/styles.css:2139` before the fix
- [x] 7.14 Check in headless Chrome at 390×844 with touch emulation, against an isolated hub with a real Claude Code: `elementFromPoint` on the composer's text gives the textarea, a tap there focuses it and sends nothing, and a tap a few pixels above the send button still hits it. Done over CDP: before the fix `elementFromPoint` gave `composer-send` at nine points of the composer's text and taps there focused nothing; after it, all nine gave the textarea, each tap focused it and it kept the focus with the screen shortened as by the keyboard; the button still takes a tap 10 px above its centre; the pane received nothing
- [x] 7.15 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done at 1dfb620: server tests 1020/1020, both typechecks clean

## 8. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 8.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that they pass. Done at 9300083: server tests 1014/1014, both typechecks exit 0
- [x] 8.2 Run the project checks that `ka scope` lists (`ka features-check`, `ka docs-check`, `pnpm boundaries`). Verify that each passes, or report it as not applicable. Done: `ka features-check` passes with the four new requirements pending for step 7 of the rule (task 11); `ka docs-check` finds no dead reference; `pnpm boundaries` finds no violation (253 modules) and warns that dependency-cruiser does not support the repository's TypeScript 7.0, which this branch does not change

## 9. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: the web standards' composer entry (when it cedes, the cede hold, the keys typed meanwhile, the tap outside the box) and the server standards' line on `POST /api/paste` (the key after the paste, `pasteRequestOf`). Done: `web-standards.md` gains a bullet on the cede after the composer's and a sentence on the tap outside the box; `server-standards.md` the menu key and `pasteRequestOf` in the paste line; nothing they said went stale
- [x] 9.2 Add a changelog entry with `/ka:changelog`: an `added` entry for the composer ceding the box to Claude Code's menus, naming the optional `key` of `POST /api/paste`, with Issue #168. Done: `changelogs/unreleased/20261207T170754521-feature-168-el-campo-de-texto-propio-debe-ceder-la-caja-a.json`
- [x] 9.3 Commit with `/ka:commit` if the documentation or the changelog changed. Done: c2be336

## 10. Review loop

<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done at c2be336: `openspec validate` passes; the five added or modified requirements of `claude-composer` and the modified one of `terminal-touch` map to `shared/composer.ts` (`menuCede`, `composerShows`'s `ceding`), `Composer.tsx` (`cedeOn`, `cede`), `TerminalView.tsx` (`composerCeded`, `boxSeen`), `server/src/paste.ts` (`pasteRequestOf`, the key in `pasteIntoPane`) and `shared/tap.ts`; D1 to D6 followed; no critical issue or warning. One suggestion: «Right after an X» rests on `Composer.cede` awaiting `removed()` and is neither tested (the web layer has no tests) nor exercised in 7.1. Again after the adversarial review's fix, at a1b61a4: `openspec validate` warned that «Keys typed while the composer cedes keep their order» passed 500 characters, so the pane switch became its own requirement, «A cede that ends on another pane types nowhere» (`TerminalView.composerCeded`'s `openPane` check, `Composer.cede`'s `hand`), and the keys requirement was shortened; the held keys map to `cedeKey` and `cededKeys` with their tests; no critical issue or warning. Again after the fix of R2-01: valid; «A hub slower than a send» maps to `composerSend('cede')` and `Composer.cede`, checked in 7.11; D4 followed; no issue. Again after the human review's fix, at 1dfb620: valid; «A tap on the composer's text» maps to `position: relative` on `.composer-send`, which bounds its absolute `::before` to the button, checked in 7.14; D7 followed; no issue
- [x] 10.2 Run `/ka:adversarial-review composer-cedes-box-for-menus`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Done at c2be336, recorded as round 1 (pre-pr): two blockers, R1-01 (a cede read the shared composer ref, so after a pane switch another pane's draft reached the terminal) and R1-02 (keys for Claude Code went before the paste, Enter was dropped); no question. Fixed through the spec delta (two scenarios), D4 and tasks 7.5 to 7.9, committed in a1b61a4; the nitpick on `cedeTimer` fixed with them. The suggestion R1-03 waits for the evaluator
- [x] 10.3 Open the pull request with `/ka:commit --pr`. Done: PR #170
- [x] 10.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: round 1 (full, d6a102f) found R2-01, the cede's cover ending after 5 s, fixed through the artifacts in 5b23e43; round 2 (incremental, e6005f2) found no blocker and the gate passed on e6005f2. `ka-evaluator` scored R3-01 7 and R2-02 5, listed in the final review comment, and R1-03 and R3-02 4, dropped; none reached 8

## 11. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features composer-cedes-box-for-menus` for the `claude-composer` requirements the change adds and modifies and the modified `terminal-touch` requirement. Done: five new sections in the «Campo de texto propio» area of `docs/FEATURES.md` (before «El ajuste que apaga el campo»), and the bodies of «Cómo recibe el servidor central lo que envías» and «Enlaces, escritura y selección siguen igual» rewritten
- [x] 11.2 Run `ka features-check --strict` and verify that it exits 0. Done: exit 0, 318 sections verified
- [x] 11.3 Commit the catalogue with `/ka:commit`. Done: a9f9740

## 12. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite, so this step does not apply. Record it here. Done: recorded, the project has no E2E suite

## 13. Human review

<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 5d29869: deployed on the hub, asked first; run 47912545822 succeeded. Before the trial the hub ran `master` (run 47839535657)
  - at 242623d: deployed again with the human review's fix (1dfb620), asked first; run 47918039304 succeeded
- [x] 13.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. The owner's checks on a real phone: `@` and `/` from an Android and an iOS keyboard, a tap on Claude Code's menu, and the keyboard staying up after ceding; and on any machine, a message with an `@path` sent from the composer reaching Claude Code with the file attached (task 7.1 could not send one)
  - First answer, at dec859a: the owner reviewed it on the hub and said it works, except that on a phone a tap on the composer's text did not always focus it, which happened before this change too; asked to fix it here (D7, tasks 7.13 to 7.15)
  - Second answer, at 242623d (the fix deployed on the hub): the owner takes the pull request as good, without another manual review

## 14. features-check before the archive

<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0, 318 sections in sync with the change's deltas

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, then run the after-merge action.
- Offer to comment on and close Issue #168, and to remove the worktree.
