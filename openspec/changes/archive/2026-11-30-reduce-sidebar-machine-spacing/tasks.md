# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/89-menos-separacion-vertical-entre-maquinas-en-la-lista` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Confirm the change touches no tested module: `web` has no test runner and `web/src/styles.css` has no test. Record «tests up to date (no tests cover the stylesheet)».

## 3. Halve the gap between machines

- [x] 3.1 In `web/src/styles.css`, set `.host` `padding-top` from 16px to 8px and `.tree.compact .host` `padding-top` from 8px to 4px, leaving `.host-head`, `.host-toggle` and the space rows unchanged; verify with `git diff` that only those two values changed.
- [x] 3.2 Check by hand in a browser, against an isolated hub with at least two machines, that the gap between machines is half of what it was in the detailed and the compact view, on a wide and on a phone-sized viewport, and that the first machine still clears the list's top edge.
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes; this first commit carries the change's OpenSpec artifacts.

## 4. Run tests, typecheck and lint

- [x] 4.1 Run `pnpm --filter web typecheck` and verify it passes.
- [x] 4.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.

## 5. Documentation and changelog

- [x] 5.1 Confirm no standards document describes the spacing (`/ka:update-docs` finds nothing to change), and add a changelog entry with `/ka:changelog` for the visible change.
- [x] 5.2 Commit the group with `/ka:commit`.

## 6. Review loop

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 6.2 The adversarial review does not apply: the change only edits two CSS values; it touches no message or job payload, no dependency wiring and no migration.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.

## 7. Feature catalogue

- [x] 7.1 No requirement changes (`skip_specs: true`): `/ka:update-features` does not apply; verify `ka features-check --strict` exits 0.

## 8. E2E pipeline

- [x] 8.1 The project has no E2E suite: this step does not apply.

## 9. Human review

- [x] 9.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. The owner took it as good without a manual review (2026-11-30).

## 10. features-check before the archive

- [x] 10.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #89 and to remove the worktree.
