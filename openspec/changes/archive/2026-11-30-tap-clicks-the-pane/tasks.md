# Tasks

## 1. Create the branch

- [x] 1.1 Create `bugfix/98-en-el-movil-un-toque-no-hace-clic-en-la-pane` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Look for tests of the terminal's touch handling (`bindTouch`, the `tap` handler of `web/src/components/TerminalView.tsx`) under `server/src/` and `shared/`; record «tests up to date» or «tests updated/added in this change» for each module the change touches. `web` has no test runner, so `shared/tap.ts` gets its tests in 3.1.
  - `web/src/components/TerminalView.tsx`: no test covers `bindTouch` or the `tap` handler, and no module of `shared/` holds touch logic, so there is nothing outdated to update. `shared/tap.ts`: tests added in this change (3.1).
- [x] 2.2 Trace the bug: run `ka review-rounds escape --path web/src/components/TerminalView.tsx --line <n> --reason "A tap on a touch device never sends the pane a mouse click: it only opens a link, moves the cursor or brings up the keyboard"` on the line of the `tap` handler that brings up the keyboard when not typing (`if (!typing) return focusInput();`), before the fix changes it; verify the escape is in the change's `review.json`.
  - Recorded as E01 on line 963, blamed to commit `afaca8e` («Move the cursor to a tapped cell while typing on touch»), which reached `master` without a pull request.

## 3. Decide what a tap does

- [x] 3.1 Write failing tests in `server/src/tap.test.ts` for `tapAction` and `clickReport` of `shared/tap.ts` (design D1, D2, D3): a tap on a link opens it with no click and no keyboard; typing moves the cursor with no click; at the live end with the mouse on it clicks and brings up the keyboard; scrolled back with the mouse on it only clicks; with the mouse off it brings up the keyboard at the live end and does nothing scrolled back; `clickReport(0, 0)` and a cell past column 223 give the SGR press and release with 1-based coordinates. See them fail.
  - Against a stub `shared/tap.ts` returning a fixed action and an empty report: 7 of 7 fail on their assertions.
- [x] 3.2 Implement `shared/tap.ts`; verify 3.1 passes with `pnpm --filter server test`.
- [x] 3.3 Confirm on the project's tmux that `mouse on` turns on SGR reports (mode 1006) on its client terminal: start an isolated tmux (`env -u TMUX -u TMUX_PANE`, its own `-S` socket, `-f` a file holding only `set -g mouse on`) under `script` and find `ESC[?1006h` in what it writes; record the tmux version and the result here.
  - tmux 3.8: on attach the client terminal ends with `ESC[?1006h ESC[?1000h ESC[?1002h` (SGR encoding, button and drag tracking).
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; this first commit carries the change's OpenSpec artifacts.

## 4. Carry out the tap in the terminal

- [x] 4.1 Rewrite the `tap` handler of `TerminalView` to gather the inputs (link under the finger, typing, `atEnd`, `term.modes.mouseTrackingMode !== 'none'`), call `tapAction`, send `clickReport` of the tapped cell through `sendRaw` before bringing up the keyboard, and keep opening links and moving the cursor as before; verify `pnpm --filter web typecheck` passes.
- [x] 4.2 Check by hand against an isolated hub and tmux (touch emulation through CDP, as in the testing standards), on a phone-sized viewport: a program that prints its mouse reports (for example `cat -v` after `printf '\e[?1000h\e[?1006h'`) receives one press and one release at the tapped cell; a tap on the other pane of a split window selects it; scrolled back, a tap sends the click and the keyboard does not come up; at the live end it comes up; a tap on a URL opens it with no click; while typing, a tap moves the cursor with no click. Record what was seen here.
  - Done at 412×915 with touch emulation, isolated tmux 3.8 (`mouse on`), the terminal websocket's frames read through CDP; a small program that asks for SGR reports logged what it received. Twice in a row: at the live end a tap sent `ESC[<0;11;6M ESC[<0;11;6m`, the program received it and the input proxy took the focus; after a drag up, the same tap sent the click and the focus stayed away; in a split window a tap on the right pane sent the click, tmux selected that pane and its program received the column relative to it; a tap on a URL opened a new tab and sent nothing; with the keyboard up (a 565 px viewport) a tap one cell after the prompt sent nine `ESC[D` and moved the cursor there, with no click; a long press showed «Copiar» and the next tap sent nothing.
  - Seen on the way, not changed: `keyboardShown()` learns the full height only when it runs with the input proxy focused, so the first tap after the keyboard comes up on a freshly loaded page is not taken as typing. That was already so; with this change that tap also sends a click to the line being typed.
- [x] 4.3 Commit the group with `/ka:commit` once the web typecheck and `pnpm --filter server test` pass.

## 5. Run tests, typecheck and lint

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass.
  - Server tests: 575 pass, 0 fail; both typechecks exit 0.
- [x] 5.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check` exits 0 with the two `terminal-touch` requirements pending for the catalogue step; `ka docs-check` exits 0 with no dead reference.

## 6. Documentation and changelog

- [x] 6.1 Run `/ka:update-docs` (a flow visible to the end user changed: what a tap does) and add a changelog entry with `/ka:changelog`.
  - `docs/dev-standards/web-standards.md` › Conventions: one line on `tapAction` deciding a tap and the click written as `clickReport` through `sendRaw`, never synthetic mouse events; › Testing: `tap.ts` added to the `shared/` modules tested from `server`. Changelog entry: `fixed`, scope `web`, Issue 98.
- [x] 6.2 Commit the group with `/ka:commit`.

## 7. Review loop

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 3/3 requirements implemented (`shared/tap.ts`, `web/src/components/TerminalView.tsx:961`), D1–D3 followed. One warning fixed in the artifacts: the `mouse off` scenario of `terminal-touch` and the proposal's Non-goals said the tap behaves as before, which contradicted the modified `terminal-focus` requirement (no keyboard while scrolled back); both now describe the keyboard at the live end. Not exercised: the sticky prompt with a real Claude Code (a program that logs its mouse reports stood in for it), left to the owner's check on a phone.
- [x] 7.2 The adversarial review does not apply: the click travels as ordinary terminal input on the existing `{ t: 'i', d }` message, whose shape does not change; the change touches no dependency wiring and no migration.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.5 Fix of review round 1 (R1-02, escalated by the owner): extend `server/src/tap.test.ts` so `tapAction` takes the time since the last click it sent (design D5): a tap less than `CLICK_GAP_MS` after it sends no click and still brings up the keyboard at the live end; one at the gap or later clicks; a first tap (no click before) clicks. See them fail.
  - With `CLICK_GAP_MS` at 0, the 150 ms and the 320 ms cases fail; the others pass, as they should.
- [x] 7.6 Implement D5 in `shared/tap.ts` and in the `tap` handler of `TerminalView` (the time of the last click sent, kept per terminal); verify 7.5 passes with `pnpm --filter server test`.
- [x] 7.7 Fix of review round 1 (R1-01): make `keyboardShown()` learn the full height when the page loads and on every resize of the visual viewport, starting over on a change of width (design D4), instead of only when it runs; verify `pnpm --filter web typecheck` passes.
- [x] 7.8 Check by hand against the isolated hub and tmux with touch emulation: on a freshly loaded page, a tap brings up the keyboard (a shorter viewport) and the very next tap on the line being typed moves the cursor with no click; two taps 150 ms apart on a pane send one click; two taps 700 ms apart send two. Record what was seen here.
  - Same setup as 4.2. After a reload, one tap at the prompt brought up the keyboard, and with the viewport at 565 px the next tap one cell after the prompt sent nine `ESC[D` and no click (before D4 that tap sent a click). Two taps 150 ms apart on a pane with the mouse sent one click; 700 ms apart, two. Cases A to F of 4.2 gave the same results again.
- [x] 7.9 Run `/opsx:verify` again and commit the fix with `/ka:commit` once `pnpm --filter server test` and both typechecks pass.
- [x] 7.10 Fix of review round 2 (R2-01): add the quick second tap to the proposal's «What Changes» and to the description of `terminal-touch`; verify `openspec validate tap-clicks-the-pane --strict` passes and commit with `/ka:commit`. No code changes.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.

## 8. Feature catalogue

- [x] 8.1 Run `/ka:update-features tap-clicks-the-pane` for the new `terminal-touch` requirements and the modified `terminal-focus` one.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. E2E pipeline

- [x] 9.1 The project has no E2E suite: this step does not apply.

## 10. Human review

- [x] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes it as good without a manual review (2026-11-30); the check of Claude Code's sticky prompt on a real phone is left to them once deployed.

## 11. features-check before the archive

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #98 and to remove the worktree.
