# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/254-macos-ventana-de-agy-sin-estado-ni-mascota` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the cases of `scripts/test-window-title.sh` and `scripts/test-spaces.sh` that depend on `tree_runs`, `agent_gone` or `copilot_session`, and write one line per script: up to date, or updated in this change
  - `scripts/test-window-title.sh`: updated in this change. Its cases describe the intended behaviour, but all of them call the kit from outside the agent, so none sees the fault, on a Mac either
  - `scripts/test-spaces.sh`: up to date. The save of tmux-resurrect asks from outside the agent, as in real use
- [x] 2.2 Before the fix, run `ka review-rounds escape --path host-kit/lib.sh --line 125 --reason "pgrep -P leaves out its own ancestors on macOS, so an agent that starts the kit counts as gone"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `host-kit-standards.md` the question that would have caught it: which process starts this check, and does the tool give the same answer on macOS when what it looks for is an ancestor of the one that asks?

## 3. The process tree of a pane (host-kit)

- [x] 3.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 3.2 to 3.5, `design.md` and the spec delta
- [x] 3.2 In `scripts/test-window-title.sh`, add the cases of D4 for `agy`: an `agy` that runs the kit's status line and hooks from inside its pane keeps its mark, session, state and icon after several repaints, and loses them when it exits. Verify the first fails with the previous code on Linux
- [x] 3.3 Add the same cases for Copilot CLI, whose hooks run from inside its pane: working during the turn, finished at its end, cleared when it exits. Verify the first fails with the previous code on Linux
- [x] 3.4 Add `process_tree` to `host-kit/lib.sh` and make `tree_runs` and `copilot_session` read it (D1, D2), with no `pgrep` left in either. Verify the new cases and the existing ones of both pass
- [x] 3.5 Measure `tree_runs` before and after on Linux, with the agent running and gone, and write both times under this task
  - Milliseconds per call, mean of 200, before → after. With about 120 processes: agent running, 29 → 10; agent gone, 37 → 10. With about 620 processes: agent running, 121 → 43; agent gone, 156 → 44
- [x] 3.6 Commit the group with `/ka:commit` once `scripts/test-window-title.sh` and `scripts/test-spaces.sh` pass

## 4. Check on a real Mac

- [x] 4.1 Push the branch and ask an agent on the owner's Mac, with `twb-agent.sh send`, to run the branch's kit in a tmux of its own (`-S`, `-f /dev/null`), without `install.sh` and without touching the installed kit
- [x] 4.2 With a real `agy` there: a trace of the previous code shows the state deleted from its status line, and with the branch's code the state stays after several repaints and goes when `agy` exits. Write the result under this task
  - macOS 27.2.1, tmux 3.8, `agy` 1.6.4, idle, repainted ten times in each run. Previous code: 3 runs of 4 without mark or state in every repaint; the first run kept them, and why was not found. A trace from inside `agy` shows `write_state idle`, `agent_gone`, an empty `pgrep -P` and `forget_pane`. The branch's code: 3 runs of 3 with the mark and idle in every repaint. All of them clean after `agy` exits
  - From inside `agy`, `pgrep -P` answered nothing and `pgrep -a -P` gave its pid, in every call
- [x] 4.3 The same with a real Copilot CLI when that Mac has it; otherwise with the new cases of `scripts/test-window-title.sh` on macOS. Write the result under this task
  - That Mac has no Copilot CLI. The new cases on macOS, run on their own: the previous code fails 13 of 18, the five states of Copilot CLI among them; the branch's code fails one, «just opened», because tmux named the fake `copilot`, a link to bash, `bash`
- [x] 4.4 Make the fake agents of the new cases copies of bash instead of links, run the new cases again on macOS and write the result under this task
  - The 18 checks of both blocks pass on macOS with the branch's code and Homebrew's bash 5.2. A copy of the system's `/bin/bash` is killed there (exit 137), so without another bash the fake agents do not start
  - The rest of `scripts/test-window-title.sh` stops before the new cases on macOS, with the previous code as with the branch's: links to `sleep`, the linked `/tmp` and `"$title»"` in a UTF-8 locale. It is older than this change, and is fixed in «Fix of round 2»

## Fix of round 2

- [x] F1.1 Delegate this group to `ka-developer`: finding R2-01, layer `host-kit`, tasks F1.2 to F1.4, `design.md` (D5)
- [x] F1.2 In `scripts/test-window-title.sh`: the physical path of the test folder, the fake agents as copies of bash with a check at the start that such a copy runs, and no `set -e` stop on a check that fails. Verify it passes on Linux
- [x] F1.3 Put braces around every variable followed by a character that is not ASCII in `host-kit/*.sh` and `scripts/test-*.sh`. Verify none is left
- [x] F1.4 Write in `host-kit-standards.md` what these faults teach: braces before a character that is not ASCII, and fake programs as copies
- [x] F1.5 Run the whole script on macOS through the agent on the owner's Mac, bring back what it had to change there, and write the result under this task
  - macOS 27.2.1, tmux 3.8, Homebrew's bash 5.2.37, at 517f519: exit 0, 640 checks pass and none fails, twice in a row (about 290 s each). Nothing had to change there.
  - `test-agent.sh`, `test-native-host.sh` and `test-statusline.sh` exit 0 there. `test-spaces.sh` does not: one check fails (`/tmp` against `/private/tmp`) and it stops when its tmux client does not connect, in «Los atajos de host-kit/tmux.conf para un espacio nuevo». It is outside R2-01 and stays as it is.
- [x] F1.6 Commit the group with `/ka:commit` once the test command of `host-kit` passes

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 5.2 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 With `/ka:update-docs`, bring `host-kit-standards.md` up to date with `process_tree`
- [x] 6.2 Add the changelog entry with `/ka:changelog`
- [x] 6.3 Commit the group with `/ka:commit`

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 7.2 Run `/ka:adversarial-review macos-agent-process-tree`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features macos-agent-process-tree` and verify `ka features-check --strict` exits 0
- [x] 8.2 Run the test command of `host-kit` and commit with `/ka:commit` once it passes

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 39fa72e: does not apply: no changed path matches its paths
- [x] 10.2 Ask the owner who reviews the pull request and record the answer
  - The owner takes it as good, without a manual review, once the fix of R2-01 is in and its round passes

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive macos-agent-process-tree -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
