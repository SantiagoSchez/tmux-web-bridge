# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/204-nombre-de-ventana-en-grande-en-espacios-de-una` (the issue's slug shortened to fit 64 characters) from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec delta and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `web/src/components/Tree.tsx` and `web/src/components/WindowView.tsx` (no test, the layer has no runner; checked by hand in 3.3).
  - `web/src/components/Tree.tsx`, `web/src/components/WindowView.tsx`: no test (the layer has no runner, and no test under `server/src/` imports them); checked by hand in 3.3.
  - `web/src/menus.ts`, `web/src/components/Palette.tsx` (added by the adversarial review's fix): no test; checked by hand in 3b.4. `shared/space-names.ts` is new: its tests are added in 3b.1.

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

## 3b. Fixes of the adversarial review

- [x] 3b.1 Write the failing tests of `oneWindowNames` in `server/src/space-names.test.ts` (design D5, D6), one per scenario of the requirement «A one-window space leads with the window's name unless tmux named it»: a window named apart, a shell named after its command, a pinned name equal to the command, equal names, plus a generated title (not pinned, not the command) that leads. Verify they fail for the missing module.
  - 7 tests; they failed for the missing module `shared/space-names.js`.
- [x] 3b.2 Implement `oneWindowNames` in `shared/space-names.ts`; verify `pnpm --filter server test` passes, and see each test fail when its clause is broken.
  - 7 pass. Each clause broken in turn fails a test (pinned ignored, never automatic, equal names kept apart, the first pane instead of the active one); `!auto &&` on `pinned` was redundant (an automatic name is never pinned) and was removed.
- [x] 3b.3 Use it in `SoloSession` and `WhereLine`'s caller (`web/src/components/Tree.tsx`), the header of `web/src/components/WindowView.tsx`, `windowMenu` of `web/src/menus.ts` and `entries` of `web/src/components/Palette.tsx`; drop `other` in the row and the palette when `auto`; pass `window.name` to `WindowTabsRow`. Verify `pnpm --filter web typecheck` passes.
  - Typecheck of `web` and `server` passes.
- [x] 3b.4 Check by hand against an isolated hub, as in 3.3: a shell named after its command (row, header), the menu «⋯» from the row and from the header, the palette, and the «tmux» tab's tooltip with a file's tab open. Note the result under this task.
  - Wide (1400 px), two machines. Row of `term` (named `sleep` by tmux, its command): «term» in the large place, «sleep» once after it, only the folder under it. Headers: «term» / «sleep · linux-box»; «Login en el móvil» / «shop · linux-box»; «blog» / «linux-box». Menu «⋯» from the row and from the header: «Login en el móvil» with «shop · linux-box»; «term» for the shell. Palette: «Login en el móvil» with «shop · sleep · <folder> · linux-box», «term» with «sleep · …» (no repeat), «backend › web» unchanged. The «tmux» tab, with `config.yaml` open from «Archivos»: tooltip «Login en el móvil».
- [x] 3b.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
  - `pnpm --filter server test` 1090 pass; both typechecks pass.
- [x] 4.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - All three apply and pass (features-check with the 4 pending sections of step 7). `pnpm boundaries` exits 0 with the warning that predates this change: dependency-cruiser cannot read TypeScript 7.0.

## 5. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs` to confirm the standards match the branch (no API, payload, data model or environment variable changes; the flow visible to the owner is the row's and the header's names).
  - No standard describes the one-window row or the window header, and the change brings no new convention: no standards patch.
  - After the adversarial review's fix: `space-names.ts` added to the `shared/` modules of the web standards' Testing section; the changelog entry rewritten to cover the menu, the palette, the tab and the shell's automatic name.
- [x] 5.2 Add the changelog entry with `/ka:changelog` (a flow visible to the owner), referring to Issue #204.
- [x] 5.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 6. Review loop
<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Both requirements and their 7 scenarios map to `Tree.tsx` (`SoloSession`, `WhereLine`), `WindowView.tsx` and the `win-space` rule; design D1 to D4 followed. No critical issue or warning; the scenarios are covered by the manual check of 3.3, since `web` has no test runner. The open tasks are the later workflow steps.
- [x] 6.2 Run `/ka:adversarial-review window-name-first-in-one-window-spaces`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, triage its suggestions with `ka-evaluator` and `ka review-rounds triage`, ask its QUESTION findings, and fix its blockers and the suggestions routed to `fix` through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round recorded (pre-pr, at 9361d81): R1-01 REQUIRED (the «tmux» tab's tooltip named the space; an escape of PR #173), R1-02 and R1-03 QUESTION, escalated on the owner's answers (a name tmux gave does not lead; the menu and the palette follow the row), R1-04 SUGGESTION triaged to follow-up. The three blockers were fixed through the artifacts (spec rewritten into four requirements, design D5 and D6, group 3b), re-implemented, re-verified (`/opsx:verify`: the four requirements map to `shared/space-names.ts` and its 7 tests, `Tree.tsx`, `WindowView.tsx`, `menus.ts`, `Palette.tsx`; D1 to D6 followed) and committed in 3ed6b24.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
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
