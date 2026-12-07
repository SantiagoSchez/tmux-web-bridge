# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/165-zonas-tactiles-de-un-menu-de-opciones-no-deben-verse` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it. Done: the issue title's slug gives 67 characters, so the name drops its first word «las»

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change». The change touches only `web/src/styles.css`; the `web` layer has no test runner and no `shared/` logic changes
  - `web/src/styles.css`: no tests (the `web` layer has no test runner); nothing in `shared/` changes, so no test of `server/src/` covers it. Tests up to date.
- [x] 2.2 Trace the bug: run `ka review-rounds escape --path web/src/styles.css --line <n> --reason "The tap areas over a choice menu draw a border at all times, so the owner sees boxes over Claude Code's menu"` on the `border:` line of `.choice-area`, before the fix changes it. Write the escape id and the pull request it names here. Done: line 1940, escape E01, let through by PR #161
- [x] 2.3 Write into the web standards, with `/ka:update-docs`, the question a reviewer needed to catch it: for an element laid over the terminal's text, does it change how the text looks at rest, and is its `:hover` rule inside a hover media query so a tap on a phone does not leave it marked? When the standards already ask it, name the section and change nothing. Done: «Conventions» gains an entry: an element laid over the terminal's text to take a tap shows nothing at rest and puts its `:hover` rule inside `@media (hover: hover)`
- [x] 2.4 After the scope change, read the tests of the modules the new groups touch and write one line per module: `server/src/paste.test.ts` (`sendComposer` with Claude Code working: today it expects no Enter, which group 5 changes), `server/src/composer.test.ts` (`composerHides`, `findInputBox`, which group 6 changes) and `server/src/dictation.test.ts` (`dictationSubmits`, which must not change). Update the ones that describe the old behaviour in the group that makes them pass
  - `server/src/paste.test.ts`: «a composer text to Claude Code working is pasted as is, without Enter» describes the old behaviour; updated in group 5.
  - `server/src/composer.test.ts`: «a box missing for 100 ms hides the composer once tmux reports the size the terminal has» expects a hide 40 ms after a resize once settled; updated in group 6. `composerSubmits` gets its tests there in group 5.
  - `server/src/dictation.test.ts`: tests up to date; `dictationSubmits` does not change.
- [x] 2.5 Trace the send button bug: run `ka review-rounds escape --path web/src/styles.css --line <n> --reason "On a phone the composer's send button is taller than the box's row and sticks out over its top rule"` on the `height: max(var(--cell-h), 32px)` line of `.composer-send`, before the fix changes it. Write the escape id and the pull request it names here. Done: line 2076, escape E02, let through by PR #150
- [x] 2.6 Trace the hiding composer: run `ka review-rounds escape --path shared/composer.ts --line <n> --reason "After the phone keyboard resizes the terminal, the composer hides 100 ms after tmux takes the new size, while Claude Code still redraws, and the keys go to tmux"` on the `return m.settled || m.resizedMs >= RESIZE_HOLD_MS;` line of `composerHides`, before the fix changes it. Write the escape id and the pull request it names here. Done: line 254, escape E03, let through by PR #161
- [x] 2.7 Write into the web standards, with `/ka:update-docs`, the questions a reviewer needed: for an element over a terminal row, does it stay within that row on a phone, a finger-sized target included? And for a wait that ends when tmux reports a new size, does the program in the pane still need time to redraw after it? When the standards already ask them, name the section and change nothing. Done: «Conventions» extends the overlay entry (within its rows on a phone, an invisible extension for the finger) and gains an entry on waiting for the pane's program to redraw after tmux settles

## 3. Choice areas without a border (D1, D2, D3)

- [x] 3.1 In `web/src/styles.css`, give `.choice-area` `border: 0`, drop the border colour from its `:hover` rule and move that rule into `@media (hover: hover)`; keep `:active` and `:focus-visible`; update the comment above `.choice-areas`, which says the areas carry an outline. Verify with `pnpm --filter web typecheck`. Done: typecheck clean
- [x] 3.2 Check by hand in headless Chrome (`agent-browser`) against an isolated hub (its own port, `dataDir`, `HOME` and `TMUX_TMPDIR`, `TMUX` unset) whose tmux server is isolated (`-L`, `-f /dev/null`), with a pane showing a captured Claude Code question with tabs (a fixture of `server/src/fixtures/composer/` printed with `cat`): at 1440×900, read the computed `border-top-width` and `background-color` of every `.choice-area` at rest (0 px and transparent), with the pointer over one option (a tint on it only, 0 px border) and with the keyboard focus on one (an outline); at 390×844 with touch emulation, tap an option and read the same values after the tap (transparent, 0 px). Take a screenshot of the menu at rest. Write what each check showed here. Done against an isolated hub and tmux (`-S ./tsock`, `-f /dev/null`, `TMUX` unset), with a stand-in `claude` printing `2.1.337-question-multi.ansi` (11 areas: five options, «Next», three tabs, two arrows), driven over CDP; agent-browser cannot report `hover: hover`, so the mouse check ran in a Chrome started with `--blink-settings` for a hovering pointer:
  - 1440×900, `(hover: hover)` true: at rest all 11 areas `0px none` border, background `rgba(0, 0, 0, 0)`; with the pointer over «1. Manzana» only it took the 12 % lavender tint, border `0px`; pressed with the mouse, a 24 % tint, border `0px`; «2. Plátano» focused with `focusVisible` showed a `solid 2px` lavender outline.
  - 390×844 with touch emulation, `(hover: hover)` false, `maxTouchPoints` 5: at rest the same 11 transparent areas without a border; a tap on «1. Manzana» reached the pane (its `1` echoed in the terminal) and, after the finger lifted, every area was still transparent without a border.
  - The press tint on a touch screen could not be seen: under CDP touch emulation a plain `<button>` with no handler does not match `:active` either, so the emulation cannot show it; the `:active` rule is unchanged from `master`. It stays for the owner's check on a real phone.
  - Screenshots: the computer with the pointer over «1. Manzana» (only that row tinted, no box anywhere) and the phone after the tap (no mark)
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes. This first commit carries the change's OpenSpec artifacts

## 4. The send button on the box's row (D5)

- [x] 4.1 In `web/src/styles.css`, under `@media (pointer: coarse)`, give `.composer-send` the row's height (`var(--cell-h)`) and keep its 40 px width; add a `.composer-send::before` centred on the button, as wide as it and `max(100%, 32px)` tall, that takes the taps. Verify with `pnpm --filter web typecheck`. Done: the coarse rule keeps only the width (the base rule already sets `height: var(--cell-h)`); typecheck clean
- [x] 4.2 Check by hand in headless Chrome at 390×844 with touch emulation, against the isolated hub with a stand-in `claude` printing `2.1.337-empty.ansi`: the button's box lies between the box's two rules (its top at or below the composer's top, its bottom at or above the composer's bottom), `document.elementFromPoint` 8 px above and 8 px below the button's centre is the button, and a tap there with text in the composer sends it (the stand-in logs the paste and the Enter). Take a screenshot. Write what each check showed here. Done with a 60-column copy of `2.1.337-empty.ansi` (the phone's pane is 69 columns), `(pointer: coarse)` true:
  - the button spans 674–691 px, the composer's row exactly (17 px), so it covers neither rule; before, it was 32 px tall and reached 15 px over the top rule;
  - `elementFromPoint` at the button's centre, 8 px above and 8 px below is the send button; 20 px above it is the terminal;
  - with «revisa el login» in the composer, a tap 8 px above the button's centre sent it: the composer emptied and the stand-in read `revisa el login`. No Enter followed because the stand-in carries no kit mark, so the hub takes it for a pane that cannot take one;
  - the screenshot shows the button on the `❯` row, at the right of it
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 5. Send with Enter while Claude Code works (D6)

- [x] 5.1 In `server/src/composer.test.ts`, write the failing tests of `composerSubmits` with the captured screens of `server/src/fixtures/composer/`: a working pane whose screen shows the empty box (`2.1.337-empty`) gets Enter; a working pane showing a permission (`2.1.337-permission`) or a question gets none; a working pane with no box on screen gets none; a working pane in copy mode, a pane that is not Claude Code, an empty text and `send` false get none; a waiting or finished pane gets Enter whatever the screen. See them fail. Done: six tests, read with `plainScreen` (new in `fixtures/screen.ts`: the rows as `capture-pane -p` gives them, faint text kept); they failed on the missing export
- [x] 5.2 Add `composerSubmits(send, pane, text, rows)` to `shared/composer.ts`: `dictationSubmits`, or a `busy` pane running Claude Code, not in copy mode, with text, whose rows have an input box and no choice menu. Make 5.1 pass. Done: 61/61 (Later: 6b.2 dropped the `choiceMenu` clause; the box alone decides)
- [x] 5.3 In `server/src/paste.test.ts`, change «a composer text to Claude Code working is pasted as is, without Enter» into two tests with a stand-in that prints a captured screen before it becomes the fake Claude Code: working with the empty box on screen gets Enter (the app gets the line); working with a permission on screen gets none. See the first fail. Done: three tests (box on screen, permission on screen, and the old one kept for no box on screen, with `claudePaneShowing`); the first failed before 5.4
- [x] 5.4 In `server/src/paste.ts`, make `sendComposer` use `composerSubmits`, capturing the pane (`capture-pane -p -J`) only when the poll marks it `busy`; leave `typeDictation` on `dictationSubmits`. Update the doc comments of `sendComposer` and `POST /api/paste`. Make 5.3 pass with `pnpm --filter server test`. Done: 16/16 in `paste.test.ts`, 966/966 in the server; the doc comments of `PasteRequest.send` and `PasteResult.sent` in `shared/types.ts` updated too
- [x] 5.5 Audit the callers of `POST /api/paste` and `sendComposer`: list each one and confirm it handles `sent` true for a working pane (the panel's composer only toasts when it is false). Write the list here. Done:
  - `sendComposer`: only `POST /api/paste` (`server/src/index.ts`), which returns `sent` as it gets it.
  - `POST /api/paste`: `web/src/components/Composer.tsx` twice. `submitAnswer` sends `send: false` and presses Enter itself: unaffected. `submit` reads `sent`: true calls `onSend('sent')` and shows no toast, the path a waiting Claude Code already took, so a working one that queues the message is handled the same.
  - No other caller in `web`, `server`, `shared` or `browser-extension`
- [x] 5.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. The composer holds through Claude Code's redraw (D7)

- [x] 6.1 In `server/src/composer.test.ts`, write the failing test of `composerHides`: a composer missing for 500 ms, 1 s after a resize, with tmux already reporting the new size (`settled`), does not hide; it hides once 3 s have passed since the resize. Keep the tests of a missing box with no resize and of tmux keeping another size. See it fail. Done: four tests (under 100 ms never hides; 100 ms hides with no resize in 3 s; the composer holds at 40 ms, 1 s and 2.999 s after a resize; the hold ends at 3 s). The test of tmux keeping another size went with `settled`. They cannot fail against the old function: its bug came in through the `settled` input that 6.2 removes, which the new contract has no way to pass. The failing run that shows the bug is 6.3's, on the committed code
- [x] 6.2 In `shared/composer.ts`, make `composerHides` hide only once `RESIZE_HOLD_MS` have passed since the last resize, whatever `settled` says, and drop `settled` from `ComposerMiss` if nothing else reads it; update its caller in `web/src/components/TerminalView.tsx` and the doc comments. Make 6.1 pass. Done: `ComposerMiss` is `{ missingMs, resizedMs }`; `detect()` in `TerminalView.tsx` no longer reads the window size for it, and holds while `resizedMs < RESIZE_HOLD_MS`; 61/61 in `composer.test.ts`
- [x] 6.3 Check by hand in headless Chrome at 390×844 with touch emulation, against the isolated hub with the stand-in that takes 0.5 s to redraw after a resize and 40-column copies of `2.1.337-question-single` and `2.1.337-question-single-free-empty`: tap the free-text option, shorten the viewport by 330 px as the keyboard would, type «morado»; the composer stays with the focus and holds «morado», and the stand-in reads nothing but the arrows. Write what the check showed here, and that the cause on a real phone stays for the owner's check. Done against the isolated hub and tmux, driven over CDP, with the panel's tmux client at 53×26 once the viewport is 514 px tall (the terminal box 399 px). The stand-in first ran its redraw inside its `WINCH` trap, which the loop's `read -t` cut short, so it never redrew; it now marks the resize in the trap and redraws from the loop:
  - committed code, 0.5 s redraw: the composer goes for about 0.8 s after the keyboard comes up (the focus on the terminal's input), then comes back; keys typed in that gap would reach tmux (not typed in this run)
  - this change, 0.5 s redraw: the composer stays with the focus throughout, holds «morado», and the stand-in reads only the three arrows
  - this change, immediate redraw: the same
  On a real phone the keyboard animates and the redraw of a long conversation takes longer; whether the owner's case is this one stays for the owner's check
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 6b. Fixes from the adversarial review (R2-01, R2-02, R2-03)

- [x] 6b.1 In `server/src/composer.test.ts`, write the failing test of R2-03: a working pane whose screen shows the owner's numbered message above the empty box (the screen of the test «a menu takes taps only with no input box under it») gets Enter. See it fail. Done: it failed on the `choiceMenu` clause
- [x] 6b.2 In `shared/composer.ts`, drop the `choiceMenu` clause of `composerSubmits` and update its doc comment (D6). Make 6b.1 pass. Done: 62/62
- [x] 6b.3 In `server/src/paste.test.ts`, write the failing test of R2-01: Claude Code working with its empty box on screen, sent, and a permission drawn on the pane (cleared screen, `2.1.337-permission`) after the paste and before the Enter, through a tmux wrapper that draws it on the pane's tty after `paste-buffer`: `sendComposer` returns false and the app gets no line until the test ends it. See it fail. Done: the wrapper `tmux-drawing` clears the pane's tty and prints the permission after each `paste-buffer` once `draw-on` holds the tty; it failed (`true`, the Enter sent)
- [x] 6b.4 In `server/src/paste.ts`, give `pasteIntoPane` an optional `confirm`, run after the pause and before the Enter, that can withhold it, and return whether Enter was sent; make `sendComposer` pass one that captures the pane again and asks `composerSubmits`, when it decided Enter from a `busy` pane, and return what `pasteIntoPane` did. Update the doc comments. Make 6b.3 pass. Done: `pasteIntoPane` returns whether it sent Enter; its other callers (`typeDictation`, the dropped path and the scratchpad note in `index.ts`) pass no `confirm` and ignore the result; 17/17 in `paste.test.ts`
- [x] 6b.5 In `server/src/composer.test.ts`, write the failing tests of R2-02: `composerHides` with `boxText` hides a composer missing for 100 ms within the 3 s after a resize, and holds it under 100 ms; `composerYields` is true for a box holding text (`2.1.337-typed`, `old-box-typed`) at the terminal's size, false for an empty box, a free-text answer, a screen with no box, a window that does not fit, copy mode and the composer's own send. See them fail. Done: three tests; they failed on the missing export
- [x] 6b.6 In `shared/composer.ts`, add `boxText` to `ComposerMiss` and `composerYields(o: ComposerState)`; in `web/src/components/TerminalView.tsx`, pass `boxText: composerYields(...)` to `composerHides`, and rewrite the stale comment above `polledSizeKey` (the adversarial review's nitpick). Make 6b.5 pass. Done: 65/65; `detect()` builds the `ComposerState` once for `composerShows` and `composerYields`; web typecheck clean
- [x] 6b.7 Check by hand with the stand-in of 6.3: after the keyboard comes up over the question, the check of 6.3 still passes. Done: with the 0.5 s redraw the composer holds through the keyboard, takes «morado», and the stand-in reads only the three arrows
- [x] 6b.8 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 6c. Fix from review round 1 (R2-02)

- [x] 6c.1 In `server/src/composer.test.ts`, write the failing tests of `composerRecheckMs({ missingMs, resizedMs, boxText })`, the time until `TerminalView` reads the screen again for a shown composer whose box is missing: within the hold, at the hold's end when the box does not hold text; when it does, once `MISSING_HIDE_MS` have passed since the box went missing, never before 0; out of the hold, at `MISSING_HIDE_MS`. See them fail. Done: three tests; they failed on the missing export
- [x] 6c.2 Add `composerRecheckMs` to `shared/composer.ts`; in `web/src/components/TerminalView.tsx`, schedule `detect()` with it and keep the composer inside the shorter screen only while it holds for a redraw (not over a box with text). Make 6c.1 pass and run `pnpm --filter web typecheck`. Done: 68/68 in `composer.test.ts`; `detect()` schedules with `composerRecheckMs` and moves the composer into the shorter screen only while `holding` (within the hold, no box with text); `MISSING_HIDE_MS` no longer imported there; web typecheck clean; the check of 6.3 still passes
- [x] 6c.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 7. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 7.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that they pass. Before the scope change only the web typecheck applied, and it passed. Done at 911e904: 966/966 server tests, both typechecks clean; run again after the review fixes: 974/974, both typechecks clean
- [x] 7.2 Run the project checks that `ka scope` lists (`ka features-check`, `ka docs-check`, `pnpm boundaries`). Verify that each passes, or report it as not applicable. Done: all three apply; `ka features-check` passes with four pending sections for step 10, `ka docs-check` finds no dead reference, `pnpm boundaries` finds no violation (252 modules)

## 8. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs`: check whether the web standards describe the choice areas' look, and update them if they do. Done: no standard described the outline; the «Conventions» entry of task 2.3 is the only change
- [x] 8.2 Add a changelog entry with `/ka:changelog` (the tap areas over a choice menu no longer show a border; only a tint on hover or press). Done: a `fixed` entry for `web` with Issue #165
- [x] 8.3 Run `/ka:update-docs` for the scope change: the web standards' composer entry (the hold through a resize, the send button) and the server standards, if they say when the composer's paste gets Enter. Add changelog entries with `/ka:changelog`: a `fixed` one for the send button and the composer that hid with the keyboard over a question, a `changed` one for sending while Claude Code works. Done: the web standards' composer entry says the composer holds 3 s after a resize whatever the polled size says (the send button is covered by the «Conventions» entry of task 2.7); the server standards say `sendComposer()` decides its Enter with `composerSubmits()`, Enter to Claude Code working when the capture shows its box and no menu; a `fixed` entry (`web`) and a `changed` entry (`server`), both with Issue #165 (Later: the server standards' line follows 6b.2, the box read before the paste and right before the Enter)
- [x] 8.4 Commit with `/ka:commit` if the documentation or the changelog changed

## 9. Review loop

<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts. Before the scope change it found the border fix complete, with one warning (the press tint on a touch screen, not visible under emulation). After it, at accde04: 30/40 tasks, the open ones being steps 6 (9.1 to 9.4) to 10; the three added and two modified requirements implemented and checked (unit tests, `paste.test.ts`, browser checks 3.2, 4.2 and 6.3); the removed one gone from `sendComposer`; one warning fixed: design's risk on D7 still said the stand-in reproduced the bug only with a slow redraw, from the run with the broken stand-in, and now says what 6.3 saw
- [x] 9.2 Run `/ka:adversarial-review hide-choice-area-borders`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Before the scope change, round 1 at 73a3a6f found no blocker; its question R1-01 (a touch screen with a hovering pointer) was withdrawn on the owner's answer and the requirement narrowed to devices whose pointer does not hover. After the scope change, round 2 at 4cad3f2 (recorded as `pre-pr`): three REQUIRED, fixed through the artifacts in group 6b and re-verified with `/opsx:verify` (the change valid, every added and modified scenario covered by a unit test, `paste.test.ts` or a browser check, one stale comment in `shared/types.ts` fixed): R2-01, the Enter decided on a screen read before the paste; R2-02, the hold covering a box that holds text; R2-03, the untested `choiceMenu` clause. Its suggestion R2-04 waits for the evaluator, and its nitpick (a stale comment) is fixed in 6b.6
- [x] 9.3 Open the pull request with `/ka:commit --pr`. Done: PR #167
- [x] 9.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: PR #167, round 1 (full, at 3c1bb36) left R2-02 open, fixed in group 6c; round 2 (incremental, at ff1dff1) resolved it, and `ka review-rounds gate` passed on ff1dff1. The evaluator scored R1-02 4 (dropped) and R2-04 5, listed in the pull request's final review comment

## 10. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features hide-choice-area-borders` for the `claude-composer` requirements the change adds, modifies and removes; the section on tapping a choice menu's options, which says the areas are marked «con un borde suave», changes with them. Done: «Un cambio de tamaño no oculta el campo» and «Enviar lo escrito» rewritten; «Mientras Claude Code trabaja, se pega sin Enter» renamed to «Si el panel no acepta Enter, se pega sin Enter» with the new anchor (the removed requirement's migration names it); «Las zonas de un menú no se ven» and «El botón de enviar, en la fila de la caja» added; «Las opciones de un menú se pueden tocar» no longer speaks of a border
- [x] 10.2 Run `ka features-check --strict` and verify that it exits 0. Done: exit 0, 311 sections verified
- [x] 10.3 Commit the catalogue with `/ka:commit`

## 11. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite, so this step does not apply. Record it here. Recorded: the project has no E2E suite; step 8 does not apply

## 12. Human review

<!-- ka-step: 9 -->

- [x] 12.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. The owner's checks on a real phone: the press tint on an option, the send button on the box's row, and answering a question with the keyboard up. Done: the owner took the pull request as good without a manual review (2026-12-07); the checks on a real phone stay pending for the owner

## 13. features-check before the archive

<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #165, and to remove the worktree.
