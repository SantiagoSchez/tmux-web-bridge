# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/241-dos-fallos-del-kit-cerrar-con-agente-en-tmux-3-2` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the `close`, `close-popup` and lock cases of `scripts/test-window-title.sh` and `scripts/test-spaces.sh`, and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `scripts/test-window-title.sh`: the cases that call `close-popup` directly never open the popup, so none could see the fault; those that rely on it closing or copying move to `close` in this change (group 3), and the wait for the lock gets its cases (group 4)
  - `scripts/test-spaces.sh`: the case of the popup is skipped where tmux has no `-T`; tests updated and added in this change (group 3)
- [x] 2.2 Run `ka review-rounds escape --path host-kit/tmux-window-title.sh --line <n> --reason "<the bug>"` for the `display-popup -T` of `cmd_close` and for the loop of `lock`, before the fix changes those lines
- [x] 2.3 Write into the host-kit standards, with `/ka:update-docs`, the questions a reviewer needed to catch them (does each tmux command exist, with those options, on 3.2? does every wait end?), or name the section that already asks them

## 3. Closing with an agent inside on every tmux

- [x] 3.1 Delegate this group to `ka-developer`: layers `host-kit`, tasks 3.2 to 3.6, `design.md` (D1, D2, D3, D5) and the spec delta
- [x] 3.2 In `scripts/test-spaces.sh`, first, with a real attached client: closing a space, a window and a pane with an agent inside shows the confirmation, `y` closes only that and copies the command, `n` closes and copies nothing, and the server keeps its pid with another space open. Take out the skip of the popup on a tmux without `-T`. Verify it fails on tmux 3.2a before the change
- [x] 3.3 First too: the popup has its title where tmux takes `-T`, and the question names the target where it does not; a client of 40x12 gets the confirmation; the notice of the copied command shows
- [x] 3.4 Implement D1, D2, D3 and D5 in `host-kit/tmux-window-title.sh`
- [x] 3.5 Move the cases of `scripts/test-window-title.sh` that relied on `close-popup` closing or copying to `close` with a real client, keeping what each one checks
- [x] 3.6 Run both scripts on this machine's tmux and in the containers with tmux 3.2a, 3.3a, 3.4 and 3.5a, and note the result of each: both scripts pass on the four versions
  - tmux 3.8 (this machine), 3.2a, 3.3a, 3.4 and 3.5a: both scripts pass. With the original script, 3.2a failed 19 checks of `test-spaces.sh` and 15 of `test-window-title.sh`
- [x] 3.7 Commit the group with `/ka:commit` once the tests of the layer pass; the commit carries the change's OpenSpec artifacts

## 4. The lock's wait ends

- [x] 4.1 Delegate this group to `ka-developer`: layers `host-kit`, tasks 4.2 and 4.3, `design.md` (D4) and the spec delta
- [x] 4.2 In `scripts/test-window-title.sh`, first, each under a time limit: the state folder deleted while a process waits, a file in its place, a folder without write permission, the same with another process's lock inside, an old lock that is still taken over, the overall limit, and the watcher of `agy` that tries again. Verify all but the last fail before the change
- [x] 4.3 Implement D4 in `lock` and in `agy-watch-loop`
- [x] 4.4 Commit the group with `/ka:commit` once the tests of the layer pass

## Fix of the review before the pull request

- [x] F1.1 Delegate this group to `ka-developer`: layers host-kit, tasks F1.2 and F1.3 (findings R1-01 and R1-02), `design.md` and the spec deltas
- [x] F1.2 R1-01: test in `scripts/test-spaces.sh` that closes the last space, with an agent inside, through the popup on every tmux: the tmux-resurrect save is forgotten and the resume command is copied. Verify it fails when `close_accepted` closes without `kill_target`
- [x] F1.3 R1-02: `lock` gives up 10 s after it began to wait, measured in time, with its test. Verify the test fails first
- [x] F1.4 Commit the group with `/ka:commit` once the tests of the layer pass

## Fix of round 1

- [x] G1.1 Delegate this group to `ka-developer`: layers host-kit, task G1.2 (finding R2-01), `design.md` (D3) and the spec deltas
- [x] G1.2 R2-01: `close` without a client resolves the current one before measuring. Test first in `scripts/test-spaces.sh`, with two clients, the larger one connected first
- [x] G1.3 Correct the host-kit standards: a wait is bounded by time (R2-02), and no tmux opens a popup larger than its client (R2-03)
- [x] G1.4 Commit the group with `/ka:commit` once the tests of the layer pass

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 5.2 Run `scripts/test-spaces.sh` and `scripts/test-window-title.sh` on the final code in containers with tmux 3.2a, 3.3a, 3.4 and 3.5a, without network and with a memory limit, and note the result of each
- [x] 5.3 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Update the host-kit standards with `/ka:update-docs`: nothing closes a space from inside its own popup, and a client is not asked for with `display-message -c` alone
- [x] 6.2 Add the changelog entry with `/ka:changelog` and verify it says what the owner notices
- [x] 6.3 Commit the group with `/ka:commit` once the tests of the layer pass

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 7.2 Run `/ka:adversarial-review fix-kit-close-and-lock`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features fix-kit-close-and-lock` and verify `ka features-check --strict` exits 0
- [x] 8.2 Run the tests of the layer and commit with `/ka:commit` once they pass

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at d7fa208: does not apply: no changed path matches its paths
- [x] 10.2 Ask the owner who reviews the pull request and record the answer: the owner took it as good on 2026-12-24, with no manual review

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive fix-kit-close-and-lock -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
