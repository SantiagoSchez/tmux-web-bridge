# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/closed-spaces-come-back` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `scripts/test-spaces.sh`, `scripts/test-window-title.sh` (the `close` cases), `scripts/test-kit-update.sh` (the uninstall), `server/src/kit.test.ts`, `server/src/actions.test.ts` and `server/src/host-refresh.test.ts`, and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `tmux-spaces.sh` (`scripts/test-spaces.sh`): describes today's behaviour; tests added in this change (groups 3 and 4)
  - `tmux-window-title.sh` (`scripts/test-window-title.sh`): the `close` cases are up to date; tests added in this change (group 4)
  - `kit.ts` (`kit.test.ts`, `scripts/test-kit-update.sh`): the uninstall is up to date; tests added in this change (group 3)
  - `actions.ts` (`actions.test.ts`): no test covers the three closing actions; tests added in this change (group 4)
  - `host.ts` (`host-refresh.test.ts`): up to date; a case added in this change (group 3)
- [x] 2.2 No line holds the bug: the kit never set `exit-empty`, and nothing tied closing a space to tmux-resurrect's save
- [x] 2.3 Write into the host-kit standards, with `/ka:update-docs`, the question a reviewer needed to catch it (what happens to the tmux server, and to what the plugins restore, when the last space ends in each way it can end?), or name the section that already asks it

## 3. The server outlives its last space

- [x] 3.1 Delegate this group to `ka-developer`: layers `host-kit` and `server` (tests), tasks 3.2 to 3.6, `design.md` (D1, D5, D6) and the spec delta
- [x] 3.2 In `scripts/test-spaces.sh`, first, on a server of its own that loads `host-kit/tmux.conf`: closing the last space and opening another keeps the server's pid, and a fake save with `last` is not restored. Verify it fails before the change
- [x] 3.3 In `scripts/test-spaces.sh`, first: a server started with no `TERM` and a `tmux.conf` that sets `default-terminal "${TERM}"` before the kit gives its first pane `tmux-256color`; without that terminal in `infocmp`, `screen-256color`; a value of the owner's stays. Verify the first two fail before the change
- [x] 3.4 Set `exit-empty off` and the `default-terminal` fallback in `host-kit/tmux.conf` until 3.2 and 3.3 pass
- [x] 3.5 In `server/src/kit.test.ts` or `scripts/test-kit-update.sh`, first: uninstalling returns `exit-empty` to tmux's default, or to the owner's value in their `tmux.conf`, with the open space still there. Then add the line to `unloadKit` (D6)
- [x] 3.6 In `server/src/host-refresh.test.ts`, pin that a server alive with no sessions reads as a connected machine with no spaces and no error, and that a new space opens there. It passes already: see it fail once with `no current target` taken out of `noServer`
- [x] 3.7 Commit the group with `/ka:commit` once the tests of both layers pass; the commit carries the change's OpenSpec artifacts

## 4. A closed space stays closed after a restart

- [x] 4.1 Delegate this group to `ka-developer`: layers `host-kit` and `server`, tasks 4.2 to 4.6, `design.md` (D2, D3, D4) and the spec delta
- [x] 4.2 In `scripts/test-spaces.sh`, first, the cases of `tmux-spaces.sh closed`: with no space left and `@continuum-restore on` it removes `last` and keeps the save file; a `_tw-` session left does not count; with another space, with `@continuum-restore` unset, with no server and with a `last` that is a regular file it changes nothing. Verify they fail before the code
- [x] 4.3 In `scripts/test-spaces.sh`, first, the spaces nobody closed: the shells killed one by one with the server alive, `kill-server` and SIGTERM to the server each keep `last`. See the first two fail once with a `session-closed` hook that forgets the save (on SIGTERM no hook runs)
- [x] 4.4 Implement `cmd_closed` in `host-kit/tmux-spaces.sh` (D4), with its line in the header and in the usage
- [x] 4.5 In `scripts/test-window-title.sh` or `scripts/test-spaces.sh`, first: the kit's `close` of the last pane, window and space (with the confirmation, and with the popup of an open agent) forgets the save. Then chain the notice in `kill_target` and in the `confirm-before` of `cmd_close` (D3)
- [x] 4.6 In `server/src/actions.test.ts` and against a real isolated tmux, first: `killSession`, `killWindow` and `killPane` chain the notice, a kit without the verb and a machine without the kit close with no error, and a close that fails still fails. Then implement it in `server/src/actions.ts` with one helper
- [x] 4.7 Commit the group with `/ka:commit` once the tests of both layers pass

## 4b. Fix of the review before the pull request

- [x] 4b.1 Delegate this group to `ka-developer`: layers `host-kit` and `server`, tasks 4b.2 to 4b.5, findings R1-01 and R1-02, `design.md` (D4, D6) and the spec delta
- [x] 4b.2 In `scripts/test-kit-update.sh`, first: uninstalling takes the kit out of a running tmux with nobody attached, ends a server with no spaces, and leaves it running when the owner's `tmux.conf` sets `exit-empty off`. See them fail where the bug shows (tmux 3.2a to 3.5a for the first two)
- [x] 4b.3 In `unloadKit` (`server/src/kit.ts`), ask for the server with `list-sessions` and load both files in one call to tmux (D6); the same guard in `host-kit/install.sh`, with its test
- [x] 4b.4 In `scripts/test-spaces.sh`, first: `closed` with `$HOSTNAME` in `@resurrect-dir` removes that folder's `last`. Then expand it in `resurrect_dir`
- [x] 4b.5 Run `scripts/test-kit-update.sh` and `scripts/test-spaces.sh` in the containers with tmux 3.2a, 3.3a, 3.4 and 3.5a and note the result of each
  - tmux 3.2a, 3.3a, 3.4, 3.5a and 3.8 (this machine): both scripts pass. On 3.4 the case of `$HOSTNAME` uses `~`, since tmux-resurrect does not read `$HOME` well there
- [x] 4b.6 Fix the documents: R1-04 (the tests that start a real tmux) and R1-05 (the changelog entry), and R1-03 (the README's recovery) if the triage routes it to `fix`
- [x] 4b.7 Commit the group with `/ka:commit` once the tests of both layers pass

## 4c. Fix of round 3

- [x] 4c.1 Narrow the scenario «Uninstalling with nobody attached» to what the removal takes out (R3-01): the kit's keys and hooks, and `exit-empty`. Its other options (`set-clipboard`, `focus-events`, `user-keys`…) stay until the server restarts, as before this change
- [x] 4c.2 Update the catalogue with `/ka:update-features` (R3-01 and the nitpick on the folder for each machine)
- [x] 4c.3 `scripts/test-spaces.sh` leaves no process behind: it waits for the kit's hooks before it deletes their state folder. See it leave some before the fix
- [x] 4c.4 Commit the group with `/ka:commit` once the tests of both layers pass

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and the host-kit scripts (`scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`) and verify they pass
- [x] 5.2 Run `scripts/test-spaces.sh` and `scripts/test-window-title.sh` in containers with tmux 3.2a, 3.3a, 3.4 and 3.5a, without network and with a memory limit, as the host-kit standards say, and note the result of each
  - tmux 3.8 (this machine), 3.2a, 3.3a, 3.4 and 3.5a: both scripts pass
  - On 3.2a the case of the popup is skipped: `display-popup` has no `-T` there, so the kit's close of something with an agent does nothing. It is so on `master` too, and out of this change
- [x] 5.3 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Update the host-kit and server standards with `/ka:update-docs`: a closing command carries the `closed` notice, and an empty server is never taken as the owner's doing
- [x] 6.2 Say in the README that the server stays alive with no spaces, how to restart it, and how to get a forgotten save back
- [x] 6.3 Add the changelog entry with `/ka:changelog` and verify it says what the owner notices
- [x] 6.4 Commit the group with `/ka:commit` once the tests of both layers pass

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 7.2 Run `/ka:adversarial-review keep-closed-spaces-closed`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features keep-closed-spaces-closed` and verify `ka features-check --strict` exits 0
- [x] 8.2 Run the tests of both layers and commit with `/ka:commit` once they pass

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at d75a8cf: the owner declined it
- [x] 10.2 Ask the owner who reviews the pull request and record the answer
  - The owner takes it as good, without a manual review (2026-12-23)

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive keep-closed-spaces-closed -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
