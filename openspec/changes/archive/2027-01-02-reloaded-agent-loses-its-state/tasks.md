# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/286-reloaded-agent-loses-its-state` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the cases of `scripts/test-window-title.sh` that end a session (`clear`, `SessionEnd`) or reload a pane, and write one line per script: up to date, or updated in this change
  - `scripts/test-window-title.sh`: updated in this change. The case «Copilot termina el turno y cierra la sesión» ends the session from outside a live Copilot CLI, which is a late end; the others end it with no agent in the pane, or with no payload, and stay. None ends a session after another agent has started
  - `scripts/test-spaces.sh`: up to date. It ends no session
- [x] 2.2 Before the fix, run `ka review-rounds escape --path host-kit/tmux-window-title.sh --line 1203 --reason "SessionEnd clears the pane's state without asking whether the agent that ends is still the pane's"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `host-kit-standards.md` the question that would have caught it: when a hook changes what the kit keeps of a pane, can it arrive after another agent has started there, and how does it know whose state it is?

## 3. The end of a replaced agent (host-kit)

- [x] 3.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 3.2 to 3.5, `design.md` and the spec delta
- [x] 3.2 In `scripts/test-window-title.sh`, add the late end (D4): with a fake agent running in the pane and its state written, a `SessionEnd` from outside keeps mark, session, folder, state and icon, for Claude Code, for Copilot CLI, and for a Copilot CLI that replaced a Claude Code. Verify the three fail with the previous code
- [x] 3.3 Add the ends that do clear: Claude Code and Copilot CLI from inside the pane (the existing Copilot CLI case moves there), `/clear` from inside, which clears and lets the next `SessionStart` mark the pane again, one from outside with only a shell in the pane, and one from outside when the marked agent has gone and an unmarked one of another kind runs. Verify they pass before and after the fix
- [x] 3.4 Change `cmd_clear` as D1, D2 and D3 say, and bring the comments that describe it up to date. Verify the cases of 3.2 pass
- [x] 3.5 Run `scripts/test-window-title.sh` whole and verify it exits 0
- [x] 3.6 Commit the group with `/ka:commit` once `scripts/test-window-title.sh` passes

## 4. Check with real agents

- [x] 4.1 With a real Claude Code in a tmux of its own (`-S`, `-f /dev/null`) and a throwaway configuration, delay its `SessionEnd` 0.8 s and reload it with the kit's `reload` and with `respawn-pane -k`, with the previous code and with the branch's; check `/clear` and `/exit` too. Write the results under this task
  - Previous code: after 3 `respawn-pane -k` and 2 `reload`, the pane has no mark and no state in the 5. Branch: it keeps both in the 5. In every one the new `SessionStart` ended before the old `SessionEnd`
  - `/clear` keeps the mark and `/exit` clears it, in both
- [x] 4.2 With a hub of its own on that tmux, send a message to the reloaded agent without typing in its pane, with the previous code and with the branch's, and write under this task whether it is delivered
  - Previous code: the message, once accepted, is still `accepted` after 25 s and is not on the agent's screen
  - Branch: `delivered` at the first look, 0.5 s after it was accepted, and on the agent's screen
- [x] 4.3 Ask an agent on a Mac of the owner, when one is available, to run `scripts/test-window-title.sh` of the branch without `install.sh`, and write the result under this task, or that it could not be tried
  - At 9fbc5496, on macOS 27.2.1 with tmux 3.8: exit 0, 887 ✓ and no ✗, the three late ends among them. At 6ee39e05: exit 0, 911 ✓ and no ✗, with the test script run by Bash 5.2 and by Bash 3.2. The kit always runs there with `/bin/bash` 3.2.57
  - At f943c425 the test script run with Bash 3.2 gave 9 ✗, all in the cases of teammates. Its line 1112 writes a default value with `\}`, which Bash 3.2 keeps as it is, so the JSON is not valid. The line is older than this change

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: layer `host-kit`, findings R1-01 and R1-03, tasks F.2 to F.5, `design.md` (D2, D5) and the spec delta
- [x] F.2 Test first, in `scripts/test-window-title.sh`, with a real `respawn-pane -k` between the two agents: a busy Copilot CLI replaced by one with another `--resume`, the old end arriving before any message, before the new title in one case and after it in another, ends in 🤖 with the new session (R1-01). Verify both fail with the code of 73de22b9
- [x] F.3 Test first: a Claude Code replaced with `respawn-pane -k` by one that has not started its session loses the old state with the old end, and the late ends of group 3 have a `respawn-pane -k` between the two agents where they had one process for both
- [x] F.4 Write `<pane>.panepid` where an agent starts, remove it in `forget_pane`, and change `late_end` and `cmd_clear` as D2 and D5 say. Verify the cases pass
- [x] F.5 A late end on a pane with no `.agent` file reads it as Claude Code and keeps its state (R1-03). Verify it fails with the default of `late_end` taken out
- [x] F.6 Bring the bullet of `host-kit-standards.md` to D2
- [x] F.7 Commit the group with `/ka:commit` once the test command of `host-kit` passes
  - The six scripts exit 0, 1461 ✓ and no ✗. The checks of 4.1 and 4.2 repeated with this code give the same results as before

## Fix of round 2

- [x] G.1 Delegate this group to `ka-developer`: layer `host-kit`, finding R2-01, tasks G.2 to G.4, `design.md` (D5) and the spec delta
- [x] G.2 Test first: a Copilot CLI replaced with `respawn-pane -k` by one whose program opens late, with the old title up, ends idle with the new `--resume` once it sets its title. Verify it fails with the code of f943c425
- [x] G.3 Test: a node program that replaces a Copilot CLI, with the old title up, is left with no mark by the old end
  - It passes with the code of f943c425 too: the repaint of the same run drops a Copilot CLI mark with no Copilot CLI running (`state_of_pane`). With that drop taken out in a copy, it fails without the check of `cmd_clear` and passes with it
- [x] G.4 Change `cmd_clear`, `cmd_title_changed` and the way out of `title-changed` before the lock as D5 says. A title with a session known changes nothing, and the one that completes it keeps the state. Verify the cases pass
- [x] G.5 Commit the group with `/ka:commit` once the test command of `host-kit` passes
  - The six scripts exit 0, 1475 ✓ and no ✗. The check of 4.1 repeated with this code gives the same results
  - The commit also takes the `\}` of 4.3 out of the test script, so it runs with Bash 3.2

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 5.2 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 With `/ka:update-docs`, bring `host-kit-standards.md` up to date with what `cmd_clear` checks
- [x] 6.2 Add the changelog entry with `/ka:changelog`
- [x] 6.3 Commit the group with `/ka:commit`

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 7.2 Run `/ka:adversarial-review reloaded-agent-loses-its-state`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - Round 1: one REQUIRED, fixed in 6ee39e05. Round 2: approved with no findings; the gate passes on 6ee39e0. No follow-ups to offer

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features reloaded-agent-loses-its-state` and verify `ka features-check --strict` exits 0
- [x] 8.2 Run the test command of `host-kit` and commit with `/ka:commit` once it passes
  - A first run failed «…y es el único vigilante de ese panel», the intermittent failure of Issue #268, which this change does not touch. The second one exits 0, 1475 ✓

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 6ee39e0: does not apply: no changed path matches its paths
- [x] 10.2 Ask the owner who reviews the pull request and record the answer
  - The owner took it as good and asked for the merge, without a manual review

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive reloaded-agent-loses-its-state -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
