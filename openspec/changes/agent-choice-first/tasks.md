# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/agent-choice-first` in its own worktree with `/ka:git-worktree create` and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/launch-agents.test.ts` (the agent proposed and sent, which this change must not alter), `server/src/dropdown.test.ts` (the list's placement and keys) and `server/src/mascots.test.ts` (the mascot at rest), and confirm `web` has no test of the dialog; output one line per module («tests up to date» or «tests updated/added in this change»)

## 3. The launch choices first

- [x] 3.1 Delegate this group to `ka-developer`: layer `web`, tasks 3.2 to 3.4, `design.md` and the spec delta
- [x] 3.2 In `ProjectDialog` of `web/src/components/Dialogs.tsx`, render `LaunchChoices` as the first child of the first screen's `Sheet` and remove its `.sheet-actions` (D1, D2); correct the comment of `LaunchChoices`, which places it at the left of the buttons. Verify `pnpm --filter web typecheck` passes
- [x] 3.3 In `RepoStep`, render `LaunchChoices` as the first child of its `Sheet` and leave only «Atrás» in its footer (D1). Verify `pnpm --filter web typecheck` passes
- [x] 3.4 In `web/src/styles.css`, add the margin of `.sheet > .launch-choices` (D3) and correct the comment of `.launch-choices`. Verify in the browser check of 3.5
- [x] 3.5 Check every scenario of the delta in a browser against an isolated hub (its own `TMUX_TMPDIR` and wrapper, as the testing standards say), at 360 px and 1280 px wide: the order from top to bottom, the repo step, a machine with `nvim`, Antigravity carried from the first screen to the repo step, «Otra carpeta» unchanged, and nothing scrolling sideways. Verify the order fails on `master` and holds on the branch, with a screenshot of each width
- [x] 3.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes; the commit carries the change's OpenSpec artifacts

## 4. The agent selector as a drop-down

- [ ] 4.1 Delegate this group to `ka-developer`: layer `web`, tasks 4.2 to 4.5, `design.md` and the spec deltas
- [ ] 4.2 In `web/src/components/Select.tsx`, add the optional `icon`, drawn in the trigger and in each option of `ListSelect`, and pick `ListSelect` when there is one (D4, D5). Verify `pnpm --filter web typecheck` passes
- [ ] 4.3 Hold the open list as a signal of `web/src/state.ts` in place of the `openLists` counter, and count and close it in `web/src/backButton.ts` without a fine pointer (D6). Verify `pnpm --filter web typecheck` passes
- [ ] 4.4 Rewrite `web/src/components/AgentPicker.tsx` over `Select`, with the mascots at rest only with the `mascots` preference on (D4), keeping its props so `Dialogs.tsx` and `LaunchFields.tsx` do not change. Verify `pnpm --filter web typecheck` passes
- [ ] 4.5 In `web/src/styles.css`, remove the rules of the button row, size the mascots of the trigger and the options, give the options `var(--tap)` without a fine pointer, and lay out the selector beside «Saltarse los permisos» (D5, D7). Verify in the browser check of 4.6
- [ ] 4.6 Check every scenario of the `launch-agent` and `panel-dropdowns` deltas in a browser against the isolated hub, with a mouse at 1280 px and with touch emulation at 360 px: the closed selector and its list with moving mascots, choosing, a tap outside over a folder, the back button once and twice, mascots off, the task form, the keyboard, and another drop-down unchanged in both modes. Verify with a screenshot of the open list at each width
- [ ] 4.7 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 5.1 Run `pnpm --filter web typecheck` and verify it passes
- [ ] 5.2 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [ ] 6.1 With `/ka:update-docs`, add to the `AgentPicker` convention of `docs/dev-standards/web-standards.md` where the choices go: first where a row launches with one tap, by the button where a button does; and in the drop-down convention, the `icon` of `Select`, when it opens the panel's list on touch, and its layer of the back button. Verify both sections say it
- [ ] 6.2 Add the changelog entry with `/ka:changelog` and verify `ka pr-check --before-review` accepts it
- [ ] 6.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 7. Review loop
<!-- ka-step: 6 -->

- [ ] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [ ] 7.2 Run `/ka:adversarial-review agent-choice-first`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [ ] 7.3 Open the pull request with `/ka:commit --pr`
- [ ] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 8.1 Run `/ka:update-features agent-choice-first` and verify `ka features-check --strict` exits 0
- [ ] 8.2 Run `pnpm --filter web typecheck` and commit with `/ka:commit` once it passes

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [ ] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 10.2 Ask the owner who reviews the pull request and record the answer

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive agent-choice-first -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
