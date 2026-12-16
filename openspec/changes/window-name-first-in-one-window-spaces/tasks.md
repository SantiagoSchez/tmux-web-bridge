# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/204-nombre-de-ventana-en-grande-en-espacios-de-una` (the issue's slug shortened to fit 64 characters) from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec delta and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `web/src/components/Tree.tsx` and `web/src/components/WindowView.tsx` (no test, the layer has no runner; checked by hand in 3.3).
  - `web/src/components/Tree.tsx`, `web/src/components/WindowView.tsx`: no test (the layer has no runner, and no test under `server/src/` imports them); checked by hand in 3.3.

## 3. The window's name leads in the solo row and its header

- [x] 3.1 In `SoloSession` of `web/src/components/Tree.tsx`, show `window.name` in the `session-name` span, with `pinned` when `window.pinned` (design D1, D2). Give `WhereLine` an optional `space` that it renders first on the second line, ellipsised, then « · » and the branch, worktree or folder, or alone when no folder is known (D4), with its rule in `web/src/styles.css`; pass the space's name when it differs from the window's. In the condensed list only, put the space's name first in the `win-meta` list. Leave the buttons' accessible names on the space's name. Verify `pnpm --filter web typecheck` passes.
  - First pass put the space's name in the first line's `win-meta`; the manual check showed a long title hides it there, and the owner chose the second line (D4).
- [x] 3.2 In the header of `web/src/components/WindowView.tsx`, show `window.name` as the title of a solo window, with `pinned` when `window.pinned`, and build its `wv-sub` from the space's name when it differs and the machine's name when several machines show, joined with « · » (design D3); leave the non-solo branch as it is. Verify `pnpm --filter web typecheck` passes.
- [x] 3.3 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, a tmux with `-f /dev/null`, every call with `-S <socket>`), wide and phone-sized: each scenario of the spec delta (a window named apart, a window with the space's name, a name set by hand, the header with several machines and with one). Note the result under this task.
  - Wide (1400 px), detailed: «Login en el mó…» over «shop · …tchpad/hub»; «blog» with «sleep» and only the folder under it; «deploy» in the pinned colour over «api · …»; «Revisar el log…» over «repo · feature…» (the space whole, the branch cut first); the rows of «backend» (two windows) unchanged.
  - Phone (390 px), detailed: «Login en el móvil» over «shop · …4/scratchpad/hub»; condensed: «deploy api · sleep», and a long title alone, as the command hid before.
  - Header, two machines: «Login en el móvil» / «shop · linux-box»; «blog» / «linux-box»; «deploy» pinned / «api · linux-box»; «worker» / «backend · 1/2 · linux-box» (unchanged). One machine: «blog» with an empty line under it; «Login en el móvil» / «shop».
  - The first pass hid the space's name behind a long title; the artifacts were updated (D4) and the space's name moved to the second line.
- [x] 3.4 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts, once `pnpm --filter web typecheck` passes.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `pnpm --filter web typecheck`; verify it passes.
- [x] 4.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - All three apply and pass (features-check with the 2 pending sections of step 7). `pnpm boundaries` exits 0 with the warning that predates this change: dependency-cruiser cannot read TypeScript 7.0.

## 5. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs` to confirm the standards match the branch (no API, payload, data model or environment variable changes; the flow visible to the owner is the row's and the header's names).
  - No standard describes the one-window row or the window header, and the change brings no new convention: no standards patch.
- [x] 5.2 Add the changelog entry with `/ka:changelog` (a flow visible to the owner), referring to Issue #204.
- [x] 5.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 6. Review loop
<!-- ka-step: 6 -->

- [ ] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [ ] 6.2 Run `/ka:adversarial-review window-name-first-in-one-window-spaces`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, triage its suggestions with `ka-evaluator` and `ka review-rounds triage`, ask its QUESTION findings, and fix its blockers and the suggestions routed to `fix` through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
- [ ] 6.3 Open the pull request with `/ka:commit --pr`.
- [ ] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says, triaging each round's suggestions, until `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered.

## 7. Feature catalogue
<!-- ka-step: 7 -->

- [ ] 7.1 Run `/ka:update-features window-name-first-in-one-window-spaces`: the sections of the two requirements of `one-window-spaces`.
- [ ] 7.2 Run `ka features-check --strict`; verify the exit code is 0.
- [ ] 7.3 Commit it with `/ka:commit`.

## 8. E2E pipeline
<!-- ka-step: 8 -->

- [ ] 8.1 The project has no E2E suite; this step does not apply.

## 9. Human review
<!-- ka-step: 9 -->

- [ ] 9.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
- [ ] 9.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 10.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #204 and the worktree removal.
