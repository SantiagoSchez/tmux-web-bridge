# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/152-en-el-movil-se-pierde-el-campo-de-texto` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/composer.test.ts` (`composerShows`), `server/src/panes.test.ts` (`windowFits`), the tests of `parseChoices` (only through `composer.test.ts` and the notifications today) and the new `server/src/choices.test.ts`, the tests that build a `HostMonitor` and call `refresh()` (`host-offline.test.ts`, `paste.test.ts`, `notifications.test.ts`), and the new `server/src/host-refresh.test.ts`. `web` has no tests
  - `server/src/composer.test.ts`: tests updated/added in this change (3.2 `composerHides`, 6.3 the free-text option); «no composer while a choice menu is on screen» still describes a menu without a free-text option under the cursor.
  - `server/src/panes.test.ts`: tests updated/added in this change (3.1 `windowSize`); the `windowFits` tests stay as they are.
  - `parseChoices`: no tests of its own today, only through `composer.test.ts`; tests added in this change in the new `server/src/choices.test.ts` (6.1, 6.2), which pin its labels and fingerprints.
  - `host-offline.test.ts`, `paste.test.ts`, `notifications.test.ts`: tests up to date (they await `refresh()` with no poll running, which D4 does not change).
  - `server/src/host-refresh.test.ts`: tests added in this change (4.1).
- [x] 2.2 Trace the bug before fixing it: run `ka review-rounds escape --path web/src/components/TerminalView.tsx --line <n> --reason "a shown composer hides 100 ms after a terminal resize, while the hub's polled window geometry is stale, and the phone's keys go to Claude Code's box"` on the line of `detect()` that hides a shown composer once its box has been missing for 100 ms (`if (now - missingSince.current >= 100) return hideComposer();`). Done: line 1478, recorded as E01, let through by PR #150
- [x] 2.3 Write the question a reviewer would have needed into the web standards with `/ka:update-docs`: what happens to a decision taken from the hub's polled tmux state right after the panel itself changed that state (a resize, a window switch), before the next poll reports it. If the web standards already ask it, name the section and change nothing. Done: they did not ask it; added to «Conventions» of the web standards, after the hub state signals

## 3. When a shown composer hides, in `shared/` (D1)

- [x] 3.1 Write failing tests in `server/src/panes.test.ts` for `windowSize` of `shared/panes.ts`: a split window's size is the right and bottom edge of its panes, a zoomed window's is its active pane's; and keep `windowFits` passing on top of it. See them fail, then implement `windowSize` and make `windowFits` use it
- [x] 3.2 Write failing tests in `server/src/composer.test.ts` for `composerHides` of `shared/composer.ts`: a box missing for less than 100 ms never hides; missing for 100 ms with tmux's window at the terminal's size hides; missing with the window at another size right after a resize holds; still at another size `RESIZE_HOLD_MS` after the resize hides. See them fail, then implement `composerHides`, `MISSING_HIDE_MS` and `RESIZE_HOLD_MS`
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. The hub reads tmux right after a terminal changes it (D3, D4)

- [x] 4.1 Write failing tests in a new `server/src/host-refresh.test.ts`, against a tmux server of its own (`TMUX` unset, its own `TMUX_TMPDIR` and socket, `-f /dev/null`) whose wrapper can hold `list-panes`'s output back: `refresh()` called while a poll that read the window at 80 columns is still running resolves with the window's new size (60 columns, resized after that poll read it); several `refresh()` calls during one poll run one more poll, not one each; three `refreshSoon()` calls within the debounce run one poll. Count the polls through a log the wrapper writes. See them fail
- [x] 4.2 Implement D4 in `HostMonitor.refresh()` (the running poll followed by one shared new poll) and D3's `refreshSoon()` (one `refresh()` 150 ms after the last call; cleared by `stop()`) until 4.1 passes, and run the other `HostMonitor` tests
- [x] 4.3 In `openTerminal()` of `server/src/terminal.ts`, call `host.refreshSoon()` after the pty starts, after each `r` message and after each `retarget` once `switch-client` has run. Verify with `pnpm --filter server typecheck`
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 5. The composer holds through a resize (D1, D2)

- [x] 5.1 In `TerminalView` (`web/src/components/TerminalView.tsx`): keep the time of the last `term.onResize`; in `detect()`, hide a shown composer whose box is missing only when `composerHides` says so, with `settled` from `windowSize(window)` against `term.cols` × `term.rows`, and schedule the next `detect()` at the end of the hold; while it holds, move the composer up only as far as its box's bottom needs to sit on the terminal screen's bottom; add the window's polled size to the dependencies of the effect that runs `detect()`. Verify with `pnpm --filter web typecheck`
- [x] 5.2 Check by hand against the isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a `tmux -f /dev/null` wrapper, `TMUX` unset) with Claude Code waiting, at 390 px with touch emulated, the keyboard emulated by changing the viewport's height over CDP, and a second tmux client of 120×40 standing in for a computer. Write what each check showed in this task:
  - The keyboard comes up and goes away in 12 steps over 300 ms, with «hola» in the composer and « adiós» typed 150 ms after: the composer never leaves the page, holds «hola adiós», and Claude Code's box stays empty.
  - The window opened on the phone after the computer's client typed into it last: the composer covers the box, in less time than the hub's poll interval (measure it with `pollIntervalMs` at 5000).
  - The computer's client typing into the window right after the phone's terminal resizes: the composer hides about 3 s later.
  - A wide window (1280 px): dragging a side column still keeps the composer over the box.

  Results, with `pollIntervalMs` at 5000 and the wrapper answering `list-panes` 0.6 s after reading tmux, as a machine over SSH would:
  - Keyboard: the composer never left the page (no removal seen by a `MutationObserver`), held «hola» with the keyboard up and «hola adiós» after it went away, kept the keyboard focus, and Claude Code's box stayed empty. The window's new size reached the panel about 700 ms after each resize (150 ms of `refreshSoon` plus the slow answer), and the composer followed the box from then on. With the hide rule of `master` put back (hide after 100 ms) the same run removed the composer for about 800 ms with the keyboard up and again with it down.
  - Window opened after the computer typed last (window 120×39): the composer covered the box 1025 ms after the tap, well inside the 5 s poll.
  - The computer typing 120 ms after the keyboard came up, before the hub read tmux: the composer hid 3010 ms after the resize. When the computer typed 300 ms after, once the hub had read the phone's size, the panel only learnt of the computer's size at the next 5 s poll and the composer hid then (6.5 s), as it did before this change: until that poll the panel's polled size matches its terminal, and tmux shows the phone the part of the window that holds the cursor, the box included.
  - 1280 px: dragging the list's edge 200 px and back kept the composer over the box, with «hola adiós» and the focus, and Claude Code's box stayed empty.
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. Where a choice menu's options and tabs are, in `shared/` (D5, D7, D9)

- [x] 6.1 Write failing tests in a new `server/src/choices.test.ts` for `choiceMenu` of `shared/choices.ts`, from rows captured from Claude Code v2.1.337 (design D5): each option's number, first row, rows (its description included, up to the next option, the rule or `Submit`), label and cursor in a single-choice question; the checked state and the row `Submit` in a multiple-choice one; the empty free-text option the cursor is on (`❯ 4. ` and `❯ 4. [ ] `); a permission; a numbered list with no cursor is no menu. Add tests that `parseChoices` returns the same labels and fingerprint as before for the same menus captured with the placeholder's text. See them fail, then split the row search out of `parseChoices` and implement `choiceMenu` until they pass
- [x] 6.2 Write failing tests in `server/src/choices.test.ts` for `questionTabs` of `shared/choices.ts`, from the tabs row captured from Claude Code v2.1.337: each tab's columns and label, the current one from the highlighted columns, the columns of `←` and `→`; a row that is not a tabs row gives nothing. See them fail, then implement it
- [x] 6.3 Write failing tests in `server/src/composer.test.ts`: `composerShows` returns the free-text option the cursor is on, with `answer.multi` and `left` at the label, in both question kinds; with its text when it holds some (rows joined, the trailing ` ✔` of a chosen answer dropped, a wrapped text of several rows); nothing when the cursor is on another option, or over a permission. Keep the existing test «no composer while a choice menu is on screen» for a menu with no free-text option under the cursor. See them fail, then implement it
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. The option and tab areas and the answer field (D6, D7, D8, D9)

- [x] 7.1 Add the option areas' component in `web/src/components/` and mount it from `TerminalView` over `.term-main`: one transparent button per option of `choiceMenu` (its rows, the pane's width) and one over `Submit` (or `Next`), found again on every redraw under the composer's conditions, hidden under the composer; a press sends the option's number (Tab for `Submit`), preceded by ↑ when the cursor is on the free-text option, with `sendRaw`, reaches the free-text option with ↓ or ↑, and never reaches the terminal's touch handling (`.term-box` isolated so xterm's layers stay under the areas); on a computer a press gives the keyboard to the terminal; on a phone a tap on the free-text option gives the keyboard to the input proxy within the tap. Add a button over each tab and over `←` and `→` of `questionTabs`, with the current tab read from the background colour of xterm's cells on that row: a tab sends Tab or Shift+Tab once per part between it and the current one, `→` Tab and `←` Shift+Tab, preceded by ↑ when the cursor is on a free-text option holding text. Style them in `web/src/styles.css` (outline, tint on hover and press, both themes). Verify with `pnpm --filter web typecheck`
- [x] 7.2 In `web/src/composer.ts`, keep the answers' drafts under their own key per machine and pane and let `ComposerTarget` say which field it edits; in `Composer.tsx`, take `answer` (no rule drawn when it grows, its own draft, the option's text to start with when it holds some); on send, when the option holds text, send Ctrl+E, Ctrl+U and the Backspaces of D7 and wait at most 1 s for `TerminalView` to read the option empty, else paste nothing, say «No se ha podido sustituir la respuesta» and keep the text; then paste with `send: false` and, in a single-choice question, send Enter through the terminal once the paste has answered. Verify with `pnpm --filter web typecheck`
- [x] 7.3 Check by hand against the isolated hub with Claude Code asked to use AskUserQuestion (one single-choice and one multiple-choice question), at 390 px with touch emulated and at 1280 px with the mouse, and a permission. Write what each check showed in this task:
  - A tap on the description of «2. Verde» answers Verde and goes on; taps on two fruits and on «Submit» check them and move on; a click on a permission's «3. No» refuses it.
  - A tap on «4. Type something.»: the keyboard comes up in the composer over the option; «morado oscuro» sent is the answer. In the multiple-choice question «kiwi» sent leaves «4. [✔] kiwi» and the composer over it holds «kiwi».
  - An answer typed on the terminal («morado») shows in the composer when the cursor reaches its option; changed to «morado oscuro» and sent, the answer is «morado oscuro». A two-line answer is replaced whole.
  - A three-part question: a tap on «Color» from the third part goes back to it, a click on «✔ Submit» shows the review, `→` from option 4 holding «morado» goes to the next part and keeps «morado».
  - «revisa el login» half written over the box is not in the answer field, and is back over the box after the question.
  - Scrolled back, no option takes a tap.

  Results, with Claude Code v2.1.337 asked for a three-part question (Color single, Frutas multiple, Tamaño single), then a one-part single question, then a Bash command in manual mode; taps sent as touch events at the centre of each area (its label and description rows) on the phone, clicks on the computer:
  - Taps on «1. Manzana» and «3. Fresa» checked both; a tap on «Next» (the cursor on the free-text option holding «kiwi») moved on to Tamaño. Clicks on «1. Sí» of the one-part question and on «1. Submit answers» of the review answered them. A click on the permission's «4. No» (its fourth option in this prompt) refused it. The single-choice areas over a description row were seen in place on a screenshot, not tapped there one by one.
  - A tap on «4. Type something.» from option 3: the composer «Respuesta para Claude Code» showed over the option, empty, with the keyboard; «morado oscuro» sent answered Color and moved on. «kiwi» sent in Frutas left «4. [✔] kiwi» with the composer over it holding «kiwi».
  - «mediano tirando a grande pero no demasiado, la verdad es que depende», typed on the terminal into Tamaño's option 3 (two rows), showed whole in the composer; replaced with «mediano» and sent, the review read «mediano». Back on Color, a tap on «4. morado oscuro ✔» showed «morado oscuro» in the composer, without the mark.
  - From the review, a tap on «Tamaño» went back one part (once xterm's link layer no longer covered the areas); from Tamaño a tap on «Color» went back two; `→` from Color's option 4 holding «morado oscuro» went to Frutas and the review still read «morado oscuro»; a click on «Submit» at 1280 px showed the review.
  - «revisa el login» written over the box (in one browser session; reopening the test browser empties its storage): the answer field over «3. Type something.» was empty; «mor» written there, the cursor moved up and back down, showed «mor» again; after the answer the composer over the box held «revisa el login».
  - In copy mode a page up, no area showed; after leaving it they came back.
  - Not checked: the option that cannot be emptied within a second (its message), and «5. Chat about this».
  - Found and fixed meanwhile: the tabs row of the review is more than six rows above its options (the search now goes up to the rule over the question); the areas were under xterm's link layer, which took the taps (`.term-box` isolated); on a computer the focus stayed on the page after a click (a press now gives the keyboard to the terminal).
- [x] 7.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 8. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 8.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass
- [x] 8.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable

## 9. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: the server standards (a terminal's resize, window switch and attach call `refreshSoon()`; `refresh()` resolves with a poll started after the call) and the web standards (the composer holds through a resize, `composerHides`; the option and tab areas and the composer over a free-text option, `choiceMenu`, `questionTabs`, the answers' drafts, the free-text option emptied before a paste; `choices.ts` in the list of shared logic tested from `server`)
- [x] 9.2 Add a changelog entry with `/ka:changelog` (on a phone the composer no longer disappears when the keyboard comes up or goes away, and shows when a window opens; the options and tabs of Claude Code's questions and the options of its permissions take a tap or a click, and a question's free-text option is written or edited in the composer)
- [x] 9.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 10. Review loop

<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review keep-composer-through-terminal-resize`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts
  - [x] 10.2.1 Recorded (round 1, `pre-pr`, at cfa093d): no questions; two REQUIRED findings, fixed by 10.2.2 to 10.2.5 through the spec delta (scenarios «From one part's answer to another» and «A numbered message in the conversation»), D6, D7 and D8
  - [x] 10.2.2 Write failing tests in `server/src/composer.test.ts`: `composerShows` gives the free-text option's `answer.question` («¿Cuál es tu color favorito?», «¿Qué frutas te gustan?»); `tappableMenu` gives the menu of a question and of a permission, and none for a numbered message sent (`❯ 1. Revisa el login`, `  2. Añade tests`) with the empty input box under it. Then implement `answer.question` in `answerBox` and `tappableMenu` in `shared/composer.ts` (D6, D7)
  - [x] 10.2.3 In the web: `areasFor` reads the menu with `tappableMenu`; `ComposerField` becomes `'box'` or `` `answer\t${question}` ``, so the drafts of answers are kept per question; `Composer` takes its field from `answer.question`, and `TerminalView` keys the composer by it (D7, D8)
  - [x] 10.2.4 Align the web standards with D6 on when ↑ goes before Tab, and describe `tappableMenu` and the answers' drafts per question there
  - [x] 10.2.5 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`
  - [x] 10.4.1 Round 1 recorded (`--pr 161`, at 00c9293): R1-01, R1-02 and R1-05 resolved; question R2-01 (does the cursor stop on the row «Submit»?) probed on Claude Code v2.1.337, where ↓ stops on it, and escalated on the owner's answer; fixed by 10.4.2 to 10.4.4 through the spec delta (scenarios «The cursor on «Submit»» and «From «Chat about this» to the free-text option») and D5, D6
  - [x] 10.4.2 Write failing tests in `server/src/choices.test.ts` from the new capture `2.1.337-question-multi-submit-cursor`: `choiceMenu` reads the menu with its cursor on the row `Submit` (`submitCursor`, no option under the cursor), `parseChoices` reads the same prompt there as with the cursor on an option, and `arrowsTo` gives one ↑ from that row to the free-text option, three ↓ from option 1 to the free-text option of a single-choice question, and two ↑ from «Chat about this» to the free-text option of a multiple-choice one. Then implement them in `shared/choices.ts` (D5, D6)
  - [x] 10.4.3 In `areasFor`, reach the free-text option with `arrowsTo` (D6)
  - [x] 10.4.4 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 11. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features keep-composer-through-terminal-resize` for the five requirements added to `claude-composer` and the two modified
- [x] 11.2 Run `ka features-check --strict` and verify that it exits 0
- [x] 11.3 Commit the catalogue with `/ka:commit`

## 12. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite, so this step does not apply. Recorded: not applicable

## 13. Human review

<!-- ka-step: 9 -->

- [x] 13.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. Answer (2026-12-07): the owner takes it as good, without a manual review
- [x] 13.2 The owner checks on a real phone what the emulation stands in for: the keyboard coming up and going away over the composer, opening a window with Claude Code waiting, and answering a question with taps on its options and tabs and with the free-text option, empty and with text to edit. Record the answer here. Answer: taken as good before this check, which the owner does on a real phone after the merge

## 14. features-check before the archive

<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #152, and to remove the worktree.
