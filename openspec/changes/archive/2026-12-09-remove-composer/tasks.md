# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/182-quitar-el-campo-de-texto-propio-y-las-zonas-tactiles` from `master` in its own worktree with `/ka:git-worktree create` (the issue's slug cut to fit 64 characters); verify with `git branch --show-current` in the worktree.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches and write one line per module here, «tests up to date» or «tests updated/added in this change»:
  - `server/src/composer.test.ts` (`shared/composer.ts`): tests updated in this change. The file is deleted; its `uploadName` test moves to `server/src/upload.test.ts`, and its tests of where `findInputBox` finds the box move to `server/src/claude-box.test.ts`, asserting only the box's place (design D4); the three of `uploadedName` and those of the text, markers, removal, keys and holds go with it, since only the composer called them.
  - `server/src/choices.test.ts` (`shared/choices.ts`): tests updated in this change. The cases of what `findMenu` finds go through `parseChoices`; the free-text option, `arrowsTo` and `questionTabs` cases go (design D5).
  - `server/src/paste.test.ts` (`server/src/paste.ts`): tests updated in this change. The two `deliverDictation` tests, the eight composer-text tests of `sendComposer`, the menu-key test and the three `pasteRequestOf` tests go; `typeDictation`'s own tests already type a dictation into the pane (design D6). The `pasteIntoPane` and dictation-to-pane tests stay up to date.
  - `server/src/notifications.test.ts` (`server/src/notifications.ts`): tests up to date; it does not read the screens of `parseChoices`.
  - `server/src/host-refresh.test.ts` (`refreshSoon` of `server/src/host.ts`): tests up to date; the behaviour stays (design D2).
  - `server/src/dictation.test.ts`, `server/src/scratchpads.test.ts`: tests up to date; they do not touch the composer.
  - `server/src/index.ts` and `server/src/terminal.ts`: route handlers and the terminal bridge have no unit tests (server standards); the boot smoke test of 4.6 covers the routes.

  `web` has no test runner: its checks are the manual ones of group 3.

## 3. Panel: the composer and the choice areas go

- [x] 3.1 Before deleting anything, record by hand against an isolated hub how each input path behaves with «Campo de texto propio» off, on a computer (agent-browser, 1280×900) and on a touch device (agent-browser with the touch init script, 412×860). The paths are:
  - typing a message and Enter;
  - Esc, Tab and the arrows;
  - the key bar's arrows, Enter, sticky Ctrl and prefix;
  - a scratchpad note's paste button;
  - a paste and a drop of a file;
  - 📎;
  - a question of Claude Code answered with the arrows and Enter, and with a digit;
  - a tap that clicks a pane of a split window;
  - a file link in the other pane of a split window.

  Use a fake `claude` that draws the input box and a question. Run tmux only through the isolated wrapper (its own socket, `-f /dev/null`, its own `TMUX_TMPDIR`). The results go here and are the reference for 3.4.

  - at f4bfd2e (master), «Campo de texto propio» off, isolated hub (its own tmux socket through `-S`, `-f /dev/null`, fake `HOME` and `TMUX_TMPDIR`), a fake `claude` logging every byte it reads. The computer is agent-browser at 1280×900, with a mouse click on the terminal. The touch device is agent-browser at 412×860 with `maxTouchPoints` 5, a CDP touch tap on the terminal and the input proxy focused. The results:
    - Input box, both devices:
      - «hola» arrives as `h o l a`;
      - Enter, Esc, Tab and ↑ arrive as `\r`, `\x1b`, `\t` and `\x1b[A`;
      - no composer is shown.
    - Touch only:
      - the key bar's ↑ and Enter arrive as `\x1b[A` and `\r`;
      - its sticky Ctrl then «a» arrives as `\x01`;
      - its prefix `^b` then «q» reaches tmux (nothing in the pane), and «x» typed after tmux's display-panes ends reaches the pane.
    - Computer only:
      - a scratchpad note's paste button (title «Pegar en el panel, sin Enter») types `nota de prueba`;
      - a pasted image types `/tmp/twb-uploads/…-foto.png ` without Enter;
      - 📎 with `informe.txt` types `/tmp/twb-uploads/…-informe.txt ` without Enter.
    - Single-choice question, both devices:
      - ↓ ↓ Enter moves the cursor to 3 and submits;
      - the digit 2 picks option 2;
      - on touch, the key bar's ↓ and Enter pick option 2;
      - the panel lays 4 areas over the question, and a tap or a click on option 3's row sends the key `3`.
    - Split window, both devices: the path `docs/notas.md` printed in the unselected left pane opens that pane's file in the viewer, and with tmux's mouse on, a click or a tap on the left pane selects it.
- [x] 3.2 Delete the composer from the panel (design D1, D3, D7):
  - delete `web/src/components/Composer.tsx`, `web/src/composer.ts` and `web/src/components/ChoiceAreas.tsx`;
  - in `TerminalView.tsx`, remove the composer, the areas and the key routing that only the composer needed, and have the touch tap find Claude Code's box when it is tapped instead of keeping it from the last redraw (design D7); `findInputBox` still comes from `shared/composer.ts` until 4.1;
  - remove the setting from `Settings.tsx` and the `composer` field from `prefs.ts`;
  - in `dictation.ts`, drop the composer branch and the `into` parameter;
  - in `Scratchpads.tsx`, drop the composer branch and its button title;
  - remove the send icon from `icons.tsx`, and the composer's and the areas' rules from `styles.css`;
  - remove `.composer-input` from `KEPT_FIELDS` in `panelBuild.ts`;
  - rewrite the comment in `WindowView.tsx`.

  Verify:
  - `pnpm --filter web typecheck` passes;
  - `grep -rn -i "composer\|ChoiceAreas\|choice-area" web/src` finds only the import of `findInputBox` from `shared/composer`, which 4.1 moves.
- [x] 3.3 Check that `pnpm --filter web build` succeeds and that the built panel loads against the isolated hub of 3.1 with no error in the browser console.
  - Result: the build succeeds; both devices load `index-Dt9UG-5c.js`, the new build, with no page error and no console error.
- [x] 3.4 Run the checks of 3.1 again on both devices and record the results here. Each path must behave as recorded in 3.1. On top of that, nothing may be drawn over Claude Code's input box or a question, the Ajustes sheet must no longer offer «Campo de texto propio», and a tap on a question's option must send a click like any other tap, with no key.
  - Results with the new build (the same scripts and hub as 3.1):
    - Input box, both devices: «hola» arrives as `h o l a`; Enter, Esc, Tab and ↑ arrive as `\r`, `\x1b`, `\t` and `\x1b[A`; nothing is drawn over the box.
    - Touch only: the key bar's ↑ and Enter arrive as `\x1b[A` and `\r`; its sticky Ctrl then «a» arrives as `\x01`; its prefix then «q» reaches tmux (nothing in the pane), and «x» after display-panes ends reaches the pane.
    - Computer only: the note's paste button (title «Pegar en el panel, sin Enter») types `nota de prueba`; a pasted image types `/tmp/twb-uploads/…-foto.png ` and 📎 with `informe.txt` types `/tmp/twb-uploads/…-informe.txt `, both without Enter.
    - Single-choice question, both devices: ↓ ↓ Enter moves the cursor to 3 and submits; the digit 2 picks option 2; on touch, the key bar's ↓ and Enter pick option 2. No area is laid over the question, and a tap or a click on option 3's row sends no key to Claude Code.
    - Split window, both devices: the left pane's `docs/notas.md` opens that pane's file in the viewer, and a click or a tap on the left pane selects it.
    - Ajustes, both devices: the sheet shows «Notificaciones» and no «Campo de texto propio».
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes. The commit also carries the change's OpenSpec artifacts.

## 4. Hub and shared: what only the composer used goes

- [x] 4.1 Upload names and Claude Code's box (design D4):
  1. Write `server/src/upload.test.ts` first, with the `uploadName` test of `server/src/composer.test.ts` importing from `shared/upload.js`, and `server/src/claude-box.test.ts` with its tests of where `findInputBox` finds the box (both forms, the fixtures' screens, a permission and a past prompt that are no box), asserting only `top` and `height` and importing from `shared/claude-box.js`. Both fail until the modules exist.
  2. Create `shared/upload.ts` with `UPLOAD_DIR` and `uploadName`, and `shared/claude-box.ts` with `findInputBox` cut down to `top` and `height`, each with JSDoc and a module comment. Point `server/src/index.ts` and `TerminalView.tsx` at them.
  3. Verify: `pnpm --filter server test` and `pnpm --filter web typecheck` pass. See each `claude-box` test fail by breaking one rule of `findInputBox` once (the rule above the `❯` row not required, the older form's bottom border ignored), then restore it.
- [x] 4.2 The choices tests (design D5):
  1. Rewrite `server/src/choices.test.ts` so that every case of what `findMenu` finds goes through `parseChoices`: a single choice, a multiple choice, the cursor on the row that moves on, a numbered list with no cursor, a permission, and the existing fingerprint test.
  2. Delete the tests of the free-text option, `arrowsTo` and `questionTabs`.
  3. Move the fixtures these tests and `server/src/claude-box.test.ts` read to `server/src/fixtures/claude-code/`, delete the others, and keep in `server/src/fixtures/screen.ts` only the helpers a test still calls. Point `server/src/paste.test.ts` at the new folder, and delete `server/src/composer.test.ts`, which reads the deleted fixtures and whose tests of what stays moved in 4.1.
  4. Verify: the tests pass. See each rewritten test fail by breaking `findMenu` once (the cursor ignored, the last option dropped), then restore it.
  - Result: `pnpm --filter server test` passes (981 tests). The cursor ignored fails tests 1–4, 6 and 7; the last option dropped fails 1–5 and 7; a menu taken with no cursor fails 8; the cursor on `Submit` unread fails 5 and 6.
- [x] 4.3 Strip `shared/choices.ts` down to `parseChoices` and what `findMenu` needs for it (design D5). Run it after 4.4: until then `server/src/paste.ts` loads `shared/composer.ts`, which imports what this removes. Verify:
  - `pnpm --filter server test` passes;
  - `grep -rn "choiceMenu\|arrowsTo\|questionTabs" server shared web/src` finds nothing.
  - Result: `pnpm --filter server test` passes (968 tests) and the grep finds nothing; `findMenu` keeps the options' number, text, rows and cursor, and the cursor on `Submit`.
- [x] 4.4 Remove the paste route and the dictation's `into` (design D6):
  1. Delete the tests of `pasteRequestOf`, `sendComposer` and `deliverDictation` in `server/src/paste.test.ts`.
  2. Remove `sendComposer`, `pasteRequestOf`, `deliverDictation` and the `key` option of `pasteIntoPane` from `server/src/paste.ts`, with the test setup only their tests used.
  3. Remove `POST /api/paste` from `server/src/index.ts`, and have `POST /api/dictate` call `typeDictation` without reading `into`.
  4. Remove `PasteRequest` and `PasteResult` from `shared/types.ts`.
  5. Verify: `pnpm --filter server test` and `pnpm --filter server typecheck` pass, and `grep -rn "api/paste\b\|\bPasteRequest\|PasteResult\|deliverDictation\|MenuKey" server/src shared web/src browser-extension/src` finds nothing but `shared/composer.ts`, which 4.5 deletes.
  - Result: typecheck passes and `pnpm --filter server test` passes (968 tests); the grep finds only `shared/composer.ts`.
- [x] 4.5 Delete `shared/composer.ts` (its test went in 4.2). Rewrite the comments that name the composer:
  - in `server/src/terminal.ts`, so they name the links of a split window (design D2);
  - in `shared/panel-build.ts`.

  Verify:
  - `grep -rn -i "composer" server shared web/src` finds nothing;
  - `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.
  - Result: deleted together with 4.3, once nothing imported it; the comments in `terminal.ts` and `panel-build.ts`, and the one of `DictateResult.text` in `shared/types.ts`, rewritten. The grep finds nothing, and the three commands pass.
- [x] 4.6 Boot smoke test: build the panel and the hub (`pnpm --filter web build`, `pnpm --filter server build`). Start `node server/dist/index.js` with a temporary `TMUX_WEB_CONFIG` (a free loopback port, a temporary `dataDir`), wait for its ready log line, then stop it. Also check:
  - `POST /api/paste` answers 404;
  - `POST /api/upload` still stores a file and types its path into a pane of the isolated tmux.
  - Result: both builds succeed; the hub, started from `server/dist` with the isolated config of 3.1 (loopback port, temporary `dataDir`, isolated tmux), logs «escuchando en», and stops when killed. `POST /api/paste` answers 404; `POST /api/upload` of `humo.txt` stores `/tmp/twb-uploads/…-humo.txt` holding `humo` and types `/tmp/twb-uploads/…-humo.txt ` into the fake claude's pane, without Enter.
- [x] 4.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 5.2 web: `pnpm --filter web typecheck` passes.
- [x] 5.3 Project checks from `ka scope`: `ka features-check`, `ka docs-check` and `pnpm boundaries` pass (the branch changes `server/**`, `web/**` and `shared/**`).
  - Result: `ka scope` applies all three. `ka features-check` passes (317 sections verified, 51 pending for the catalogue step); `ka docs-check` passes once 6.1 removed the references to the deleted files; `pnpm boundaries` finds no dependency violation (271 modules).

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` and verify that `grep -n -i "composer\|choice area\|ChoiceAreas\|tappableMenu" docs/dev-standards` finds nothing:
  - in `web-standards.md`, delete the lines about the composer, the areas over a choice menu and the composer's attachments, and remove `composer.ts` from the list of shared modules tested from `server/src`;
  - in `server-standards.md`, delete or repoint the lines that name `shared/composer.ts` or `POST /api/paste`.
  - Result: in `web-standards.md`, the four lines about the composer, its cede, its attachments and the areas are gone; the line about elements laid over the terminal now says the panel draws nothing over a program's screen to take its input; the tap line names `shared/claude-box.ts`, read when the tap comes; the reload and polled-state lines no longer name the composer; the shared modules list names `claude-box.ts`, `choices.ts` and `upload.ts` with `fixtures/claude-code/`. In `server-standards.md`, the paste line keeps `pasteIntoPane` and `typeDictation` and names `shared/upload.ts`. The grep finds nothing and `ka docs-check` passes.
- [x] 6.2 Add the changelog entry with `/ka:changelog`: type `removed`, scope `web`, `--issue 182`. It says that the panel's own text field over Claude Code and the tap areas over its questions are gone, and that you now type, dictate and paste notes straight into Claude Code and answer questions with keys.
- [x] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 7.2 Run `/ka:adversarial-review remove-composer`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features remove-composer`. It removes the area «Campo de texto propio» with its index line, and the sections of the removed requirements of the other capabilities. It moves «The hub reads a window's new size right away» under `terminal-links`, and rewrites the sections of the requirements added again under a new name.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 219bc2f: deployed on the hub with the owner's yes (deploy run 48418544156, success); before the trial the hub ran the branch of PR #181 (deploy run 48389537725).
- [x] 10.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.
  - The owner takes the pull request as good, without a manual review (asked after the deploy of 10.1).

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive` (it retires `claude-composer`), run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial».
- Offer:
  - a comment on Issue #182 and its closing;
  - closing Issue #177 as resolved by the removal;
  - the removal of this worktree and of the worktree of PR #181.
