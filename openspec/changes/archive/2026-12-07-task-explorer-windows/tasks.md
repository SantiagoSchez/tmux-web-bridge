# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/163-ventanas-del-explorador-de-tareas-centradas` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it. Done: the issue title's slug is longer than 64 characters, so the name keeps its first words

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change». The change touches only `web/src/components/TaskExplorer.tsx`, `web/src/components/TaskForm.tsx` and `web/src/styles.css`, and `web` has no tests; no `shared/` logic changes
  - `web/src/components/TaskExplorer.tsx`, `web/src/components/TaskForm.tsx`, `web/src/styles.css`: no tests (the `web` layer has no test runner); nothing in `shared/` changes, so no test of `server/src/` covers them. Tests up to date.
- [x] 2.2 Trace the bug: run `ka review-rounds escape --path web/src/components/TaskExplorer.tsx --line <n> --reason "A tap outside, Escape or a drag on a card whole closes the whole explorer instead of going back to the columns"` on the line of `ItemDetail` that passes `onClose={close}`, before the fix changes it. Done: line 554, escape E01, let through by PR #160
- [x] 2.3 Write into the web standards, with `/ka:update-docs`, the question a reviewer needed to catch it: for a sheet stacked over another of the same flow, what does its `onClose` (a tap outside, Escape, a drag) close, the step or the whole flow? And for a sheet of the «Tareas» view, does it follow a `.layout.desktop` or `.layout.mobile` rule it cannot reach? When the standards already ask it, name the section and change nothing. Done: the `Sheet` entry of «Structure» now says a stacked screen's `onClose` goes back to the screen below and never closes the whole flow; the layout half was already asked in «Conventions» (the «Tareas» view's layout carries neither class: style its sheets with media queries), unchanged

## 3. Centred windows and one step at a time (D1, D2, D3)

- [x] 3.1 In `web/src/styles.css`, after the `.layout.desktop` sheet rules, add `@media (min-width: 900px)` rules for `.tasks-layout` that centre the backdrop's sheet, give the sheet the 460 px width, the 16 px radius and bottom padding of a desktop sheet, and hide the grip; and `@media (max-width: 899px)` rules that give `.tasks-layout .sheet-top` the `touch-action: none` and no user selection of `.layout.mobile .sheet-top`. Check that the explorer's own widths, later in the file, still apply
- [x] 3.2 In `web/src/components/TaskExplorer.tsx`, drop `stacked` from `ItemDetail`'s `Sheet` and pass its `back` as `onClose`; drop `stacked` from the explorer's `TaskForm`
- [x] 3.3 In `web/src/components/TaskForm.tsx`, remove the `stacked` prop and pass `back ?? close` as the `Sheet`'s `onClose`; «A la cola», «Ejecutar ya» and «Guardar» keep calling `close`. Verify with `pnpm --filter web typecheck`
- [x] 3.4 Check by hand in headless Chrome (`agent-browser`) against an isolated hub (its own port, `dataDir`, `HOME` and `TMUX_TMPDIR`, `TMUX` unset, no tmux started), with Trello and GitHub answered by a `fetch` stand-in, at 1440×900 and at 390×844 with touch emulation: on the wide screen the grid, the columns, a card whole and the form are centred cards, and the card whole dims the columns below it; a tap outside the card whole leaves the columns with their search and the column in view; Escape on the form opened from the card whole shows the card whole; a tap outside the columns closes the explorer; «A la cola» closes the whole explorer; on the phone the sheets rise from the bottom and a drag down on the card whole goes back to the columns. Write what each check showed in this task. Done against an isolated hub with no machines and a `fetch` stand-in for GitHub only (one repository, 25 issues; Trello without an account), measuring each sheet's box, backdrop, `inert`, the search and the column's `scrollTop` with an eval script:
  - 1440×900: the grid is a card at 240–1200 × 315–585; the columns at 120–1320 × 68–833 (67 px above and below); the issue whole at 240–1200 × 262–638 over them, both backdrops `rgba(17, 17, 27, 0.6)`, so the columns show dimmed below it; the form at 240–1200 × 165–735 over the issue whole.
  - With the search «relleno» and the column scrolled to 400 px, a click outside the issue whole closed only it: the columns stayed with «relleno», `scrollTop` 400, and the focus back on its «Ver entera».
  - Escape on the form opened from the issue whole showed the issue whole; a second Escape showed the columns, the focus on «Ver entera».
  - A click outside the columns closed the explorer. After a click outside the issue whole, the browser's back button showed the grid, as from the columns.
  - 390×844: the sheets rise from the bottom (the columns and the issue whole at 0–390 × 101–844), with the grip and `touch-action: none` on their top; a mouse drag of 370 px down on the issue whole's top went back to the columns, the focus on its «Ver entera». The drag went with the mouse, which `dragToClose` takes like a finger below 900 px; no touch emulation.
  - «A la cola» was not pressed: the test hub has no machine, so the form cannot add a task. Its path is unchanged: `add` and `save` still call `close`, which sets `taskLayer` to null and shuts the whole explorer
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes. This first commit carries the change's OpenSpec artifacts

## 4. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 4.1 Run every command of the touched layers: `pnpm --filter web typecheck`. Verify that it passes. Done: clean
- [x] 4.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: all three apply and pass; `ka features-check` lists the two new `task-board` requirements as pending for step 7; `pnpm boundaries` finds no violation and warns, as on `master`, that TypeScript 7.0 is not a compiler dependency-cruiser supports

## 5. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs`: the web standards say that the explorer of «Tareas» marks its steps from the columns on as `stacked`; they now say that its stacked steps keep their own shade and close with their way back, and that the «Tareas» sheets centre through media queries
- [x] 5.2 Add a changelog entry with `/ka:changelog` (the explorer's windows centred on a computer, and a tap outside, Escape or a drag closing only the one on top)
- [x] 5.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 6. Review loop

<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: both requirements implemented (`web/src/styles.css`, `TaskExplorer.tsx`, `TaskForm.tsx`), D1 to D3 followed; one warning, the scenario «Adding the task» checked in code only (no machine in the test hub; `add` and `save` still call `close`); nothing to fix
- [x] 6.2 Run `/ka:adversarial-review task-explorer-windows`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Done: recorded at bfc80b1; no blocker and no question; two suggestions (R1-01 the standards' line on the `.tasks-layout` copies, R1-02 Escape's reliance on the listeners' order) and one nitpick (R1-03 fractional widths between 899 and 900 px) wait for the evaluator
- [x] 6.3 Open the pull request with `/ka:commit --pr`. Done: PR #164
- [x] 6.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: round 1 at acaa4da approved, no blocker, gate passed; `ka-evaluator` scored R1-01 5, R1-02 3 (dropped) and R2-01 6; R1-01 and R2-01 listed in the final review comment; nothing reached 8

## 7. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 7.1 Run `/ka:update-features task-explorer-windows` for the modified `task-board` capability. Done: «Tablero de tareas» gains «Ventanas centradas en el ordenador» and «Cerrar una ventana cierra solo esa», after the back button's section
- [x] 7.2 Run `ka features-check --strict` and verify that it exits 0. Done: exit 0, 304 sections verified
- [x] 7.3 Commit the catalogue with `/ka:commit`

## 8. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 8.1 The project has no E2E suite, so this step does not apply. Record it here. Recorded: not applicable

## 9. Human review

<!-- ka-step: 9 -->

- [x] 9.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. Answer: the owner takes it as good, without a manual review; the finger drag on a real phone and the windows on a real computer stay on the owner's list of checks on real devices

## 10. features-check before the archive

<!-- ka-step: 10 -->

- [x] 10.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0, 304 sections verified

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #163, and to remove the worktree.
