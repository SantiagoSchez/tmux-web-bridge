# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/115-tmux-del-hub-en-macos-sin-agente-ssh-ni-utf-8` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `actions.test.ts`, `temp.test.ts`, `ext.test.ts`, `worktree-base.test.ts` and the tests of `host.ts` in `server/src/`, and write one line per module: up to date, or updated in this change. The tests that pin `tmux[0]` as `new-session` stay valid only when nothing is missing
  - `actions.test.ts`, `temp.test.ts` and `ext.test.ts`: updated in this change. Their fake hosts run the scripts with no locale, so they have to say what the machine lacks
  - `worktree-base.test.ts`: up to date; the case of the agent in `/var/run` is added
  - `host.test.ts` and `host-*.test.ts`: up to date; the check of a running server is added
- [x] 2.2 Before the fix, run `ka review-rounds escape --path server/src/worktree-base.ts --line 45 --reason "macOS's agent is searched only in /private/tmp"` and `ka review-rounds escape --path server/src/actions.ts --line 217 --reason "the tmux server the hub starts inherits an environment with no SSH agent and no UTF-8 locale"`, and verify both are recorded
  - Recorded as E01 (PR 29) and E02 (PR 235). E02 names the pull request that last rewrote the line; the call itself dates from the initial commit, which has no pull request
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: what environment does a process the hub starts on a machine inherit, and which locale and SSH agent does it have there?

## 3. The environment of the tmux server (server)

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.6, `design.md` and the spec deltas
- [x] 3.2 Test-first, add the script of `server/src/tmux-env.ts` (D2, D3), run with `/bin/sh` and fake `tmux` and `locale`: no server, a server with a UTF-8 locale, one not installed, `LC_ALL` set, no `locale` command, no UTF-8 locale on the machine
- [x] 3.3 Test-first, add the SSH agent to the script (D4), with real sockets in temporary folders and a fake `ssh-add`: missing, kept, gone, an agent with no keys, one that hangs, a socket that is not the user's agent, no agent at all. Both folders of launchd are covered
- [x] 3.4 Test-first, put the missing variables before `new-session` in the three callers (D1), and open the space when the check fails (D6)
- [x] 3.5 Test-first, check a running server once per pid in `HostMonitor` (D5): first reading, same pid, another pid, a check that fails, a poll during a check
- [x] 3.6 Test-first, make `sshAgent()` look in both folders of launchd, from the shared constant (D4)
- [x] 3.7 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 4. Check on a real tmux (server)

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, task 4.2, `design.md` and the spec delta; the session runs 4.3
- [x] 4.2 With a tmux of its own (`-S`, `-f /dev/null`, no `TMUX`) and zsh, add a test that opens a space through the hub's code on a machine with no locale and types «estás aquí»: the command receives it unchanged. Verify it fails without the fix
- [x] 4.3 Boot smoke test: start the hub with a temporary data folder and an isolated tmux wrapper, wait for its ready line, launch a task with accented characters on a server started with no locale, read what arrived, and stop it
  - The machine was reached through a fake `ssh` with an empty environment. The task's «¿estás aquí, señor?» arrived whole both on a server the task started and on one already running with no locale; the code of `master` gave `??est??s aqu??, se??or?` in both
- [x] 4.4 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, tasks 5.2 to 5.4, finding R1-01, `design.md` (D1, D2) and the spec delta
- [x] 5.2 Against a real tmux of its own (`-S`, no `TMUX`) whose `tmux.conf` sets `SSH_AUTH_SOCK` and `LC_CTYPE`, add a test that opens a space with no server running and finds the owner's values in its first pane. Verify it fails with `set-environment` before `new-session`
- [x] 5.3 Test-first, make the script say whether a server is running, and give the variables to the client that starts it, over SSH and on the hub's own machine (D1, D2). With a server running, `set-environment -g` stays
- [x] 5.4 Test-first, make the three callers open their space through the one function of `tmux-env.ts` that runs `new-session`, and keep the reading of `HostMonitor` and the failed check as they are (D5, D6)
- [x] 5.5 With `/ka:update-docs`, bring the line of `server-standards.md` about a new space up to date
- [x] 5.6 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 6. Fix of round 2

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, tasks 6.2 and 6.3, findings R2-01 and R2-02, `design.md` (D4, D5) and the spec delta
- [x] 6.2 Test-first, replace a dead `SSH_AUTH_SOCK` only when its path is of those a login session makes (R2-02, D4): each of the three patterns is replaced, and a path the owner chose stays, read by the hub or in a new space
- [x] 6.3 Add the test of the new scenario of R2-01: `LC_CTYPE` removed after the first reading is back when a space is opened, and not with the next reading
- [x] 6.4 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 7. Fix of round 3

- [x] 7.1 Say in the requirement «Panes reach macOS's SSH agent» which values may be replaced, instead of «no usable» (R3-01). It changes no behaviour, so it adds no scenario
- [x] 7.2 Commit the group with `/ka:commit`

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 8.2 Run `ka pr-check --before-review` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 With `/ka:update-docs`, add to `server-standards.md` that a new space is created through the module of the environment, never with a bare `new-session`
- [x] 9.2 Add the changelog entry with `/ka:changelog`, saying that windows already open need to be opened again
- [x] 9.3 Commit the group with `/ka:commit` once the tests of `server` pass

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review hub-tmux-environment`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features hub-tmux-environment` and verify `ka features-check --strict` exits 0
- [x] 11.2 Run the test command of `server` and commit with `/ka:commit` once it passes

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 4fdf4b4: deployed on the owner's yes; the hub answers that it runs that commit
- [x] 13.2 Ask the owner who reviews the pull request and record the answer. What only a real Mac shows: with no tmux server running, a space opened from the panel has `SSH_AUTH_SOCK`, `git fetch` works in it, and a task's prompt keeps its accented characters
  - The owner took it as good on 2026-12-26, with the branch running on the hub. The answer does not say what was checked on a real Mac

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive hub-tmux-environment -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
