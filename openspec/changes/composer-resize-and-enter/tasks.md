# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/177-el-campo-de-texto-propio-se-descoloca-sobre-una` from `master` in its own worktree with `/ka:git-worktree create` (the issue's title shortened to stay within 64 characters, prefix and number kept); `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of `composerKey`, `cedeKey`, `composerHides` and `composerRecheckMs` in `server/src/composer.test.ts` and say for each module whether they still describe the intended behaviour: the Enter-on-touch tests (lines 614 and 622) describe the old rule and are rewritten in 3.1; `TerminalView.tsx` and `Composer.tsx` have no tests (web has none).
  - `composerKey`: tests updated in this change (3.1). `cedeKey`, `composerHides`, `composerRecheckMs`: tests up to date. `TerminalView.tsx`, `Composer.tsx`: no tests; checked by hand in 3.4 and 4.2.
- [x] 2.2 Trace the bug before the fix changes its line: run `ka review-rounds escape --path web/src/components/TerminalView.tsx --line 1657 --reason "while it waits for its box after a resize, the composer stays drawn at its old row, only clamped inside the screen, so it shows over other text"`.
- [x] 2.3 Write the question a reviewer would have needed into the web standards with `/ka:update-docs`: what an element the panel keeps mounted and focused shows while what it covers is not on screen (a hold, a redraw), or name the section that already asks it.

## 3. Enter sends on every device

- [x] 3.1 Rewrite the Enter tests in `server/src/composer.test.ts` first, failing: Enter with text sends and Enter with the composer empty sends `\r` to the terminal with no `touch` in the context (design D2); Shift+Enter and Ctrl+Enter keep (Ctrl+Enter, already kept, gets its own test); the composing Enter still keeps. Only the removed `touch` tests failed: the rewritten ones pass on `master` too, where a missing `touch` reads as false; the behaviour that changed is tested in 3.6.
- [x] 3.2 Drop `touch` from `ComposerKeyContext` and the Enter rule of `composerKey` in `shared/composer.ts`, and from `cedeKey`'s call and `Composer.tsx`'s; update the JSDoc. `pnpm --filter server test` and `pnpm --filter web typecheck` pass.
- [x] 3.3 In `web/src/components/Composer.tsx` (design D3): `enterkeyhint="send"`; `onKeyDown` marks the line break a Shift or Ctrl Enter asked for, and the one of another Enter the rules keep as dropped; an `onBeforeInput` lets a marked-asked line break through, cancels a dropped one, and cancels an unmarked `insertLineBreak` or `insertParagraph` and runs Enter's action as `onKeyDown` does for a plain Enter (through `cedeKey` while ceding). `pnpm --filter web typecheck` passes.
- [x] 3.4 Check by hand in a touch-emulated headless Chrome against an isolated hub (its tmux with `-f /dev/null`, its own socket and `TMUX_TMPDIR`, a process named `claude` drawing an empty input box): Enter with text sends it; Enter empty sends Enter to the pane; Shift+Enter adds a line; a pasted text of three lines stays in the composer; a `beforeinput` `insertLineBreak` dispatched after a composing `keydown` sends instead of adding a line. Record the results here.
  - Touch panel (headless Chrome, `maxTouchPoints` 5) against an isolated hub: Enter with text sends (`send: true`, the pane gets the text and Enter), the composer is left empty and focused; Shift+Enter adds a line; a composing Enter (keydown 229 + `insertLineBreak`) sends the whole text with no new line; the same from an empty composer sends `\r` to the pane; a paste (`insertFromPaste`) is not cancelled; Ctrl+Enter sends nothing and Chrome adds no line (as on `master`: the spec delta now says only Shift+Enter adds one).
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass; the first commit also carries the change's OpenSpec artifacts.
- [x] 3.6 Fix of review round 1 (R2-01, R1-03): write first, in `server/src/composer.test.ts`, the tests of `lineBreakMark(e, kept)` and `lineBreakAction(mark, inputType)` (design D3), and see them fail: a kept Enter with Shift or Ctrl is asked, also while composing; another kept Enter not composing is dropped; a handled key, a composing plain Enter and any other key leave none; an asked line break is inserted, a dropped one cancelled, an unmarked `insertLineBreak` or `insertParagraph` runs Enter, and any other input type (`insertFromPaste`, `insertText`) is inserted. Then add both functions to `shared/composer.ts`, use them in `Composer.tsx` in place of its own decision, and see each test fail when its branch is inverted. `pnpm --filter server test` and `pnpm --filter web typecheck` pass.
- [x] 3.7 Check by hand again in the touch panel: Enter with text sends; Shift+Enter adds a line; a composing Enter sends; a held Enter from an empty composer sends one Enter and adds no line; a paste keeps its lines. Correct the PR description's test plan (3.1's tests, the new ones). Record the results here.
  - Touch panel against the isolated hub, with the decision in `shared/`: Shift+Enter adds a line and Enter then sends «uno\ndos» (the pane gets it and Enter), the composer left empty and focused; a composing Enter sends the whole text; a held Enter from an empty composer sends one `\r` and its repeats add no line; a paste is not cancelled. The PR description's test plan is corrected.
  - The tests of 3.6 failed before `lineBreakMark` and `lineBreakAction` existed, and each of ten branch inversions makes one fail.
- [x] 3.8 Commit the fix with `/ka:commit`.

## 4. The composer unseen while it waits for its box, and a free-text option last in the menu

- [x] 4.1 Add `waiting` to `ComposerPlace` (design D1): the holding branch of `detect` in `web/src/components/TerminalView.tsx` sets it with the clamped `y`; a place from a found box or option leaves it unset; `Composer.tsx` draws a waiting place with `opacity: 0` and `pointer-events: none`, with the textarea still mounted and focused. `pnpm --filter web typecheck` passes.
- [x] 4.2 Check by hand against the isolated hub, with the test tmux wrapper delaying `list-panes` and `list-windows` by 2 s (a machine over SSH) and a `claude`-named script that draws a question with a free-text option, cut short («↑ N more lines») at small heights and drawn again on SIGWINCH: with the composer over the option, shrink the viewport (the keyboard coming up) and type; the composer is not seen on the last row nor elsewhere until the hub reports the new size, then shows over the option holding what was typed. Also: grow the viewport back, and scroll the terminal back during the wait. Run the same steps on the code before 4.1 and record that the composer showed on the last row there. Record the results here.
  - Isolated hub, touch panel 412 px wide, a `claude`-named script drawing a question (free-text option «❯ 4.» under the cursor) and redrawing 0.4 s after SIGWINCH, `list-panes` slowed by 2 s; the composer sampled every 200 ms.
  - Control, the code before 4.1 (a waiting composer drawn as before): keyboard up (860 → 480 px, 19 rows): from 0.4 s to 2 s the composer is seen on the last row («Enter to select…»), then over «❯ 4.» on row 15.
  - Keyboard up with the fix: from 0.4 s to 2.4 s the composer has `opacity: 0`, keeps the focus and takes what is typed; at 2.6 s it shows over «❯ 4.» (row 15) holding it.
  - Keyboard down (480 → 860 px, 42 rows): unseen from 0.4 s to 2.4 s, then over «❯ 4.» on row 38 with the text.
  - Scrolled back by a finger swipe during the wait: unseen until the hold ends at 3.4 s, then hidden while scrolled back; «Ir al final» shows it over «❯ 4.» with the text kept.
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.
- [x] 4.4 Owner's trial of PR #181 (design D4): add to `server/src/fixtures/composer/` two screens of a question whose free-text option is last, rebuilt from the owner's phone capture of Claude Code 2.1.340 (cursor on option 3 holding «333» under a cut-short question, footer «Enter to submit · ctrl+g to edit in Vim · Esc to cancel»; cursor on option 1 with option 3 showing «Type something.»), and write first the failing tests in `server/src/choices.test.ts` and `server/src/composer.test.ts`: option 3 is free text in both; an option with a blank label is free text; `composerShows` covers it with «333»; a permission's last option and an ordinary option under the cursor are not free text.
- [x] 4.5 In `shared/choices.ts`, mark an option free text also when its label is blank or the placeholder «Type something» (with or without a period), or when it has the cursor and a row under the menu offers «ctrl+g to edit in Vim». `pnpm --filter server test` passes, and each new condition makes a test fail when removed.
  - The four new tests failed only on `free` before the change; each of five removals of the new conditions (placeholder, blank label, cursor with the hint) makes one fail. `pnpm --filter server test`: 1090 pass.
- [x] 4.6 Check by hand in the touch panel against the isolated hub, the fake `claude` drawing that question: the composer covers option 3 with its text, a tap on the option types nothing into the pane, and a tap on option 3 with the cursor on option 1 moves the cursor there (arrows, not «3»). Record the results here.
  - Fake `claude` drawing the 2.1.340 question: with the cursor on option 1, a tap on «3. Type something.» sends two ↓ and no «3»; with the cursor on option 3 holding «333», the composer shows over it holding «333», option 3 has no tap area, and two taps on the composer send nothing to the pane and keep its focus.
- [x] 4.7 Commit with `/ka:commit`.
- [x] 4.8 Fix of the review of the owner's finding (H1 REQUIRED, SUGGESTION and NITPICK, design D4): write first the failing tests in `server/src/choices.test.ts` and `server/src/composer.test.ts`: a numbered message above an input box of three lines, with «ctrl+g to edit in Vim» above the box, has no free-text option and `composerShows` does not cover it; the 2.1.340 question with its footer wrapped between «ctrl+g to» and «edit» still has option 3 free.
- [x] 4.9 In `shared/choices.ts`, read the hint only in the question's footer as D4 says, and correct the JSDoc of `MenuOption.free`. `pnpm --filter server test` passes, and each footer condition makes a test fail when removed.
  - The three new tests failed before `footerOffersEdit`; each of five weakenings of the footer rule (no «Enter to» check, no skipping of blank rows or of «↑ N more lines», one row only, a single space in the hint) makes one fail. `pnpm --filter server test`: 1093 pass.
- [x] 4.10 Commit with `/ka:commit`.
- [x] 4.11 Fix of R5-01, confirmed by the owner on Claude Code 2.1.340 (design D4): add `server/src/fixtures/composer/2.1.340-question-multi-free-last-typed.ansi`, rebuilt from the owner's capture (options 1 to 3 with descriptions, «❯ 4. [✔] 44» last, «Submit» right under it, the footer «Enter to confirm · ctrl+g to edit in Vim · Esc to cancel» wrapped), and write first the failing tests: option 4 is free text and `composerShows` covers it holding «44» as a multiple-choice answer; with the cursor on «Submit» no option is free text by the cursor.
- [x] 4.12 In `shared/choices.ts`, skip the row that moves on before the footer. `pnpm --filter server test` passes, and removing the skip makes a test fail.
  - The multiple-choice test failed only on `free` before the skip, which is the only condition added. `pnpm --filter server test`: 1096 pass.
- [x] 4.13 Commit with `/ka:commit`.
- [x] 4.14 Change of scope asked by the owner (design D5): write first the failing tests in `server/src/composer.test.ts` for `composerKey` over a free-text option: ↑ on the first line and ↓ on the last go to the terminal with text; ↑ off the first line, ↓ off the last, either with a selection, with Shift, or repeating, stay in the composer; over the box, ↑ and ↓ with text still stay.
- [x] 4.15 In `shared/composer.ts`, add `answer`, `firstLine` and `lastLine` to `ComposerKeyContext` and the rule of D5, with its JSDoc. `pnpm --filter server test` passes, and each condition of the rule makes a test fail when removed.
  - The new test failed before the rule; each of eight weakenings (no `answer`, `selection`, `repeat`, Shift, Ctrl or Alt check, no first or last line) makes a test fail. `pnpm --filter server test`: 1097 pass.
- [x] 4.16 In `web/src/components/Composer.tsx`, `flush()` as D5 says (shared write, no-op when the option holds the text, failure keeps the text and toasts), run on blur and before each key passed to the terminal from an answer, and offered as `ComposerTarget.flush` (`web/src/composer.ts`); the key context gets `answer`, `firstLine` and `lastLine`. In `web/src/components/TerminalView.tsx`, `pressArea` and the key bar's `press` send their keys after the flush. `pnpm --filter web typecheck` passes.
  - The first check of 4.17 found a second write: the composer, hidden by the ↑ it sent, lost the focus and wrote «abc» again over option 3, comparing with the option's text read before its write. Fixed in the same task: the composer keeps the text it wrote last and does not write it again, and a blur once it has left the page writes nothing. `pnpm --filter web typecheck` passes.
- [x] 4.17 Check by hand against the isolated hub, with the fake `claude` drawing the 2.1.340 questions: on a computer, with «abc» written over the free-text option, ↑ moves to the option above and the option shows «abc»; a click on another option writes «abc» and then moves; a click on the terminal writes it and the composer stays; on a phone, a key-bar ↑ and a tap on another option write it first. Record the keys the fake `claude` received.
  - A `claude`-named script drawing the 2.1.340 question and editing its free-text option as Claude Code does, which logs every byte it reads. Phone, single choice: tap on «4.», «abc» typed, key-bar ↑: the pane got `↓↓↓`, `abc`, then `↑`; option 4 reads «abc» and the cursor is on 3. Phone, multiple choice, tap on «1.» instead: `abc` (option 4 checked), then `↑1` (Manzana checked), no «1» in the option. Computer: «abc» and ↑ in the composer: `abc`, then `↑`; ↓ on the terminal brings the composer back holding «abc», focused; «d» and a click on the terminal: `Ctrl+E Ctrl+U ⌫⌫⌫⌫`, then `abcd`, and the composer stays; «e» and a click on «1.»: one write (`Ctrl+E Ctrl+U ⌫×5`, `abcde`), then `↑1`, which picks Manzana.
- [x] 4.18 Update the catalogue section of the free-text option and the keys on a computer with `/ka:update-features composer-resize-and-enter`, and the changed changelog entry with `/ka:changelog`.
- [x] 4.19 Commit with `/ka:commit`.
- [x] 4.20 Fix of the first review round after the reset (R1-01, R1-02, R1-03, design D5): write first the failing test in `server/src/composer.test.ts`: over a free-text option, Tab and Shift+Tab from the composer go to the terminal with ↑ before them, with or without text; over the box they go alone.
- [x] 4.21 In `shared/composer.ts`, that rule in `composerKey`. In `web/src/components/TerminalView.tsx`: the Tab-based seqs of the menu areas take ↑ also when the composer covers the free-text option; the terminal's keys (`onData`, the input proxy, the translated shortcuts, the typed prefix) go after a write on its way; the key-bar prefix arms the terminal first and goes after the write. In `web/src/components/Composer.tsx`, `submitAnswer` empties the option from the text a write left there. `pnpm --filter server test` and `pnpm --filter web typecheck` pass; removing the new rule makes the test fail.
  - The new test failed before the Tab rule, and fails again when the rule is removed. `pnpm --filter server test`: 1098 pass; both typechecks pass.
- [x] 4.22 Check by hand with the interactive fake question, multiple choice: «abc» written over an empty free-text option, then a tap on «Submit» moves to it (the pane gets `abc`, then `↑` and Tab); the key-bar prefix with «abc» unwritten sends the write before the prefix; Enter right after a write leaves «abc» once in the option. Record the bytes the fake question read.
  - Phone, multiple choice: «abc» over the empty option 4 and a tap on «Submit»: the pane got `abc` (option 4 checked), then `↑` and Tab together. Enter in the composer right after typing: `abc` once, no Enter, option 4 checked. Computer, single choice: «abc», a click on the terminal (the blur writes `abc`), then Enter in the composer at once: `Ctrl+E Ctrl+U ⌫×4`, `abc`, Enter; the answer is «4. abc», not doubled. Not checked by hand: the key-bar prefix, since the default key bar has no prefix button; its code arms the terminal before it sends the prefix through `sendTyped`.
- [x] 4.23 Update the PR description with D5, and the review loop task to the rounds of the new budget.
  - PR description rewritten with the questions of Claude Code 2.1.340 and design D5; task 7.4 unticked with the rounds of the new budget.
- [x] 4.24 Commit with `/ka:commit`.
- [x] 4.25 Fix of round 2 after the reset (R8-01, design D5): in `web/src/components/TerminalView.tsx`, `composerTerminal` arms the terminal at once for the tmux prefix and sends every key but Esc with `sendTyped`; in `web/src/components/Composer.tsx`, `runKey` hands the keys for the terminal to `onTerminal` without waiting for the write. `pnpm --filter web typecheck` passes.
  - `pnpm --filter web typecheck` passes.
- [x] 4.26 Check by hand on the computer with the interactive fake question: «kiwi» over the free-text option, then Ctrl+B and «n» pressed at once in the composer: the pane gets `kiwi`, then the prefix, then `n`, and the option keeps «kiwi». Record the bytes.
  - With a second window in the test session: «kiwi» typed over option 4, then Ctrl+B and «n» pressed at once in the composer. The fake question read `kiwi` and nothing after it (no Ctrl+E, no `n`); the panel's tmux client moved to window 1, so tmux took the prefix and «n» as next-window; option 4 still reads «kiwi».
- [x] 4.27 Commit with `/ka:commit`.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 5.2 web: `pnpm --filter web typecheck` passes.
- [x] 5.3 Project checks from `ka scope`: `ka features-check`, `ka docs-check` and `pnpm boundaries` pass, or are reported as not applicable.
  - All three apply and pass; `pnpm boundaries` finds no violation and warns that dependency-cruiser does not support the repository's TypeScript 7.0 (not from this change).

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs`: the web standards' lines on the composer's keys (Enter on touch) and on the wait after a resize, if they describe the old behaviour.
  - `docs/dev-standards/web-standards.md`, the composer's bullet: its keys follow one rule on every device and `onBeforeInput` turns an unannounced line break into Enter; the send button is no longer «the only way to send on a phone»; the wait after a resize is unseen (`ComposerPlace.waiting`).
- [x] 6.2 Add the changelog entries with `/ka:changelog`, both for Issue #177: a `fixed` one (the composer no longer shows over other text when the keyboard comes up or goes away) and a `changed` one (Enter sends on the phone; Shift+Enter on a hardware keyboard adds a line).
- [x] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 18/29 tasks done (the rest are steps 7 to 11); both requirements implemented, no `touch` left in the key rules, D1 to D3 followed. One fix: the scenario «Pasted without Enter right after the keyboard comes up» now says the composer shows over the box again first, since a waiting composer cannot be touched.
- [x] 7.2 Run `/ka:adversarial-review composer-resize-and-enter`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts.
- [x] 7.3 Open the pull request with `/ka:commit --pr`; its body closes Issue #177.
- [x] 7.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 8b71d58): R2-01 REQUIRED, the Enter tests passed on `master` and the line-break decision had no test; fixed in e82d1d3 (tasks 3.6 to 3.8). Round 2 (incremental, e82d1d3): approved, R2-01, R1-03 and R1-04 resolved; `ka review-rounds gate` passed on e82d1d3. R3-01 scored 4 by `ka-evaluator`: dropped.
  - Owner's trial (human rounds outside the budget): R4-01 fixed in edb1e20, R5-01 confirmed on Claude Code 2.1.340 and fixed in 566dd80; the human rounds approved 566dd80.
  - Budget reset for the change of scope of design D5 (the composer writes its answer into the option on leaving it). Round 1 (full, df6aa1c): R1-01 and R1-02 REQUIRED, R1-03 and R1-04 SUGGESTION; fixed in tasks 4.20 to 4.24.
  - Round 2 (incremental, a549b88): R8-01 REQUIRED, the prefix typed in the composer; fixed in 9c59b0f (tasks 4.25 to 4.27). Round 3 (final, 9c59b0f): approved; `ka review-rounds gate` passed on 9c59b0f. R8-02 scored 5 by `ka-evaluator`: listed in the final review comment of the pull request.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features composer-resize-and-enter` to rewrite the sections of the two modified requirements in `docs/FEATURES.md`.
  - `docs/FEATURES.md`: «Un cambio de tamaño no oculta el campo» (the composer unseen while it waits), «Las teclas en el ordenador» (a held Enter from an empty composer), «Escribir en el móvil» (Intro sends). `ka features-check --strict` exits 0.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at be96ed9: deployed on the hub on the owner's yes (deploy run 48369853942, success); before the trial the hub ran v1.42.0.
  - at 566dd80: deployed again on the owner's yes after the fixes of the owner's trial (deploy run 48377968411, success).
  - at cd9ae15 (the code of 9c59b0f): deployed again on the owner's yes after the change of scope of design D5 (deploy run 48389537725, success).
- [ ] 10.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that they take it as good.
  - Owner check on a real phone (from the adversarial review's R1-01): Intro while Gboard or the Samsung keyboard is still composing a word sends the whole text, with no new line and no word written back after the send; and the composer while the keyboard opens or closes over SSH.

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, merge with squash, restore the hub after the trial, then offer the issue comments and the worktree removal.
