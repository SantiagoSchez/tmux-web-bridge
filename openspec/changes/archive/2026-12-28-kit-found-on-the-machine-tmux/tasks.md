# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/264-prueba-intermitente-de-terminal-test-ts` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/kit.test.ts`, `server/src/host-refresh.test.ts`, `server/src/machines.test.ts` and `server/src/terminal.test.ts`, and write one line per module: up to date, or updated in this change
  - `kit.test.ts`: updated in this change. Its only test of the clone's version has no tmux, so it cannot see which server is asked
  - `host-refresh.test.ts`, `machines.test.ts`: up to date. The first gives its machine a socket of its own and never looks at the kit; the second reads what the check printed, not how it asks
  - `terminal.test.ts`: its cases are up to date; only the comment of its cleanup changes
- [x] 2.2 Before the fix, run `ka review-rounds escape --path server/src/kit.ts --line 183 --reason "The kit's script asks the default tmux server instead of the machine's socket"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `host-kit-standards.md` the question that would have caught it: does each script that asks tmux something reach the machine's own server, socket included? Name the section instead if it already asks it
  - «Conventions», «A hub script asks the machine's own tmux server»

## 3. The kit is looked up in the machine's own server

- [x] 3.1 Delegate this group to `ka-developer`: layers `host-kit` and `server`, tasks 3.2 to 3.4, `design.md` and the spec delta
- [x] 3.2 In `server/src/kit.test.ts`, add the three scenarios of the spec delta against real tmux servers of the test's own (`-S`, `-f /dev/null`, `TMUX` unset, `TMUX_TMPDIR` in a temporary folder), and verify they fail with the previous code
- [x] 3.3 Make `kitDirLines`, `checkScript` and `kitVersionScript` ask through `tmuxCommand` (D1) and update their callers in `kit.ts` and `host.ts`; verify the tests of 3.2 pass
- [x] 3.4 Correct the comment of the final cleanup of `server/src/terminal.test.ts` (D2)
- [x] 3.5 With the calls that name no socket held back until the cleanup, as in the reproduction, run `terminal.test.ts` ten times under a memory limit and write under this task how many such calls there were and how many runs failed
  - Before the fix: 8 calls with no socket in a run, and the clean-up failed with `ENOTEMPTY` in 1 of 3 runs. After it: 0 such calls and 0 failures in 10 runs
- [x] 3.6 Commit the group with `/ka:commit` once `kit.test.ts`, `machines.test.ts`, `host-refresh.test.ts` and `terminal.test.ts` pass

## 4. Fix of the review before the pull request

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, finding R1-01, task 4.2, `design.md` and the spec delta
- [x] 4.2 R1-01: in `server/src/kit.test.ts`, add the scenario «A server that does not say where the kit is» with `onTmuxMachine`, and verify it fails with `[ -n "$k" ]` taken out of `kitDirLines`
- [x] 4.3 In `host-kit-standards.md`, make the rule require `TmuxExec.tmuxCommand` and give `tmuxFunction()` as the usual way to call it (nitpick of the same review)
- [x] 4.4 Commit the group with `/ka:commit` once the full test commands pass

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 5.2 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 5.3 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 With `/ka:update-docs`, bring the standards up to date with the change
- [x] 6.2 Add the changelog entry with `/ka:changelog`
- [x] 6.3 Commit the group with `/ka:commit`

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - No issue: the requirement and its scenarios, the one added by the fix of the review included, have code and test, and D1 and D2 are followed
- [x] 7.2 Run `/ka:adversarial-review kit-found-on-the-machine-tmux`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features kit-found-on-the-machine-tmux` and verify `ka features-check --strict` exits 0
- [x] 8.2 Run the test commands of `server` and `host-kit` and commit with `/ka:commit` once they pass

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at dd10cbc: the owner declined it; the hub keeps running another pull request's branch
- [x] 10.2 Ask the owner who reviews the pull request and record the answer
  - The owner takes it as good, with no manual review

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive kit-found-on-the-machine-tmux -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
