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

## 3. Choice areas without a border (D1, D2, D3)

- [x] 3.1 In `web/src/styles.css`, give `.choice-area` `border: 0`, drop the border colour from its `:hover` rule and move that rule into `@media (hover: hover)`; keep `:active` and `:focus-visible`; update the comment above `.choice-areas`, which says the areas carry an outline. Verify with `pnpm --filter web typecheck`. Done: typecheck clean
- [x] 3.2 Check by hand in headless Chrome (`agent-browser`) against an isolated hub (its own port, `dataDir`, `HOME` and `TMUX_TMPDIR`, `TMUX` unset) whose tmux server is isolated (`-L`, `-f /dev/null`), with a pane showing a captured Claude Code question with tabs (a fixture of `server/src/fixtures/composer/` printed with `cat`): at 1440×900, read the computed `border-top-width` and `background-color` of every `.choice-area` at rest (0 px and transparent), with the pointer over one option (a tint on it only, 0 px border) and with the keyboard focus on one (an outline); at 390×844 with touch emulation, tap an option and read the same values after the tap (transparent, 0 px). Take a screenshot of the menu at rest. Write what each check showed here. Done against an isolated hub and tmux (`-S ./tsock`, `-f /dev/null`, `TMUX` unset), with a stand-in `claude` printing `2.1.337-question-multi.ansi` (11 areas: five options, «Next», three tabs, two arrows), driven over CDP; agent-browser cannot report `hover: hover`, so the mouse check ran in a Chrome started with `--blink-settings` for a hovering pointer:
  - 1440×900, `(hover: hover)` true: at rest all 11 areas `0px none` border, background `rgba(0, 0, 0, 0)`; with the pointer over «1. Manzana» only it took the 12 % lavender tint, border `0px`; pressed with the mouse, a 24 % tint, border `0px`; «2. Plátano» focused with `focusVisible` showed a `solid 2px` lavender outline.
  - 390×844 with touch emulation, `(hover: hover)` false, `maxTouchPoints` 5: at rest the same 11 transparent areas without a border; a tap on «1. Manzana» reached the pane (its `1` echoed in the terminal) and, after the finger lifted, every area was still transparent without a border.
  - The press tint on a touch screen could not be seen: under CDP touch emulation a plain `<button>` with no handler does not match `:active` either, so the emulation cannot show it; the `:active` rule is unchanged from `master`. It stays for the owner's check on a real phone.
  - Screenshots: the computer with the pointer over «1. Manzana» (only that row tinted, no box anywhere) and the phone after the tap (no mark)
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes. This first commit carries the change's OpenSpec artifacts

## 4. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 4.1 Run every command of the touched layers: `pnpm --filter web typecheck`. Verify that it passes. Done: clean
- [x] 4.2 Run the project checks that `ka scope` lists (`ka features-check`, `ka docs-check`, `pnpm boundaries`). Verify that each passes, or report it as not applicable. Done: all three apply and pass; `ka features-check` lists the new `claude-composer` requirement as pending for step 7; `pnpm boundaries` finds no violation and warns, as on `master`, that TypeScript 7.0 is not a compiler dependency-cruiser supports

## 5. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs`: check whether the web standards describe the choice areas' look, and update them if they do. Done: no standard described the outline; the «Conventions» entry of task 2.3 is the only change
- [x] 5.2 Add a changelog entry with `/ka:changelog` (the tap areas over a choice menu no longer show a border; only a tint on hover or press). Done: a `fixed` entry for `web` with Issue #165
- [x] 5.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 6. Review loop

<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: the requirement is implemented in `web/src/styles.css`, D1 to D4 followed; one warning, the press tint on a touch screen not seen under emulation (a plain button does not match `:active` there either; the rule is unchanged from `master`), left for the owner's check on a real phone; nothing to fix
- [ ] 6.2 Run `/ka:adversarial-review hide-choice-area-borders`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts
- [ ] 6.3 Open the pull request with `/ka:commit --pr`
- [ ] 6.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`

## 7. Update the feature catalogue

<!-- ka-step: 7 -->

- [ ] 7.1 Run `/ka:update-features hide-choice-area-borders` for the new `claude-composer` requirement; the section on tapping a choice menu's options, which says the areas are marked «con un borde suave», changes with it
- [ ] 7.2 Run `ka features-check --strict` and verify that it exits 0
- [ ] 7.3 Commit the catalogue with `/ka:commit`

## 8. Green E2E pipeline run

<!-- ka-step: 8 -->

- [ ] 8.1 The project has no E2E suite, so this step does not apply. Record it here

## 9. Human review

<!-- ka-step: 9 -->

- [ ] 9.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good

## 10. features-check before the archive

<!-- ka-step: 10 -->

- [ ] 10.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #165, and to remove the worktree.
