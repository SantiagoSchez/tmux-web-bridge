# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/233-ventanas-en-sin-aviso-cuando-claude-code-termina-con` from `master` in its own worktree, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `scripts/test-window-title.sh` and `scripts/test-kit-update.sh`, and write one line per module saying «tests up to date» or «tests updated/added in this change»; the `teammate` case of the first one becomes the case of a teammate of which no hook arrived
  - `scripts/test-window-title.sh`: tests updated/added in this change (groups 3 and 4)
  - `scripts/test-kit-update.sh`: tests added in this change (task 3.5)
- [x] 2.2 Run `ka review-rounds escape --path host-kit/tmux-window-title.sh --line 417 --reason "every teammate counts as work that wakes Claude, and an idle one, which its Stop payload does not tell apart, keeps the window in 🔨 with no notice"` before any change to that line, and verify it records the pull request that let the bug through
- [x] 2.3 Write into the host-kit standards, with `/ka:update-docs`, the question a reviewer needed to catch the bug (does a rule on a field of an agent's hook payload rest on payloads captured in every state the thing can be in, the idle one included?), or name the section that already asks it
  - Written in «Conventions», «A rule on an agent's payload rests on captured payloads»; no section asked it

## 3. Host kit: follow the agents of a pane

- [x] 3.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 3.2 to 3.5, `design.md` (D1, D2, D4 and D5) and the delta of `push-notifications`
- [x] 3.2 Add to `scripts/test-window-title.sh` a helper that runs the commands of `host-kit/claude-hooks.json` for `SubagentStart`, `SubagentStop` and `TeammateIdle` with the captured payloads (generic names), and cases on the pane's `.agents` file: started, idle, woken, stopped while working, a payload with no `agent_id`, a tool used by an agent marked as idle, kept on `/clear` and on compaction, removed at the end of the session and on a new one. See them fail
  - `new_server` now waits for the previous tmux server to end: starting another at once failed 12 times out of 1319 in a loop («server exited unexpectedly»), and never out of 1164 with the wait
- [x] 3.3 Add a case that runs those three commands against a kit script that exits 2 and prints text, and expects exit code 0 and no output. See it fail
- [x] 3.4 Implement the verb `agent <start|stop|idle>`, the `.agents` file with its life (`forget_pane`, `clear`, `start`), the check of `tool pre` before the fast path's exit and the three hooks of `claude-hooks.json`, with the script's header and usage line; verify the cases of 3.2 and 3.3 pass
- [x] 3.5 Add to `scripts/test-kit-update.sh` that each new hook is installed once, also after a re-install, and that the uninstall leaves none of the three events; verify it passes, and see it fail without the hooks
- [x] 3.6 Commit the group, with the change's OpenSpec artifacts, with `/ka:commit` once the host-kit tests pass

## 4. Host kit: idle teammates do not hold the turn

- [x] 4.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 4.2 and 4.3, `design.md` (D3) and the delta of `push-notifications`
- [x] 4.2 Add to `scripts/test-window-title.sh` one case per scenario of the delta that ends a turn: every teammate idle (one notice, ✅, no `.pause`), one at work, one woken by a message, one kept from going idle, idle beside a subagent, a workflow and a scheduled wakeup, one stopped while it worked, after `/clear`, and of unknown state (no hook, and `TeammateIdle` with no `agent_id`); and what `.pause` lists in each pause. See them fail for the reason they name
- [x] 4.3 Implement the rule of D3 in `background_wakeups` and update the comments that explain the pause; verify the cases of 4.2 and the existing ones pass
- [x] 4.4 Check it with a real Claude Code: a tmux of its own (`-S`, `-f /dev/null`), `--setting-sources ''` and a settings file whose hooks call the working tree's script, with `XDG_CONFIG_HOME` pointing at a folder of its own so that nothing reaches the owner's hub. One teammate that goes idle leaves ✅, one at work keeps 🔨. Write the result under this task and close that tmux
  - Claude Code 2.1.356, a tmux of its own and a fake hub on loopback instead of an empty configuration folder, so the notices could be counted. alfa idle and beta at work: 🔨, no notice, and `.pause` lists beta alone. Both idle: ✅, no `.pause`, and two notices 0.8 s apart, one per turn Claude ended (see Risks in `design.md`). After `/clear` and another turn: ✅ and one notice, with both marks kept. That tmux and the hub are closed
- [x] 4.5 Commit the group with `/ka:commit` once the host-kit tests pass

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run every script of the host kit's tests (`scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`), and verify they pass
- [x] 5.2 Run `ka pr-check --before-review` and fix every failure it reports

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` for the `.agents` file and its life, the verb `agent`, the rule that a hook on an event whose exit code 2 blocks ends with `|| true`, and the new cases of `scripts/test-window-title.sh` (host-kit standards); list the sections it changed
  - `docs/dev-standards/host-kit-standards.md`: «Structure» (the `.agents` file), «Common workflows» (a Claude Code hook) and «Testing» (`test-window-title.sh`)
- [x] 6.2 Add the changelog entry with `/ka:changelog` (a fix visible to the end user, scope `host-kit`)
- [x] 6.3 Commit the group with `/ka:commit` once the host-kit tests pass

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [ ] 7.2 Run `/ka:adversarial-review idle-teammates-finish-notice`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers in the group «Fix of the review before the pull request»
- [ ] 7.3 Open the pull request with `/ka:commit --pr`
- [ ] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says, and tick this task once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 8.1 Run `/ka:update-features idle-teammates-finish-notice`
- [ ] 8.2 Run `ka features-check --strict` and verify it exits 0
- [ ] 8.3 Run the host-kit tests, and commit with `/ka:commit` once they pass

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [ ] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 10.2 Ask the owner who reviews the pull request, and record the answer here

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 11.1 Run `ka features-check --strict` and verify it exits 0, as the last task before `openspec archive`

## Workflow follow-up

- After the approval: `openspec archive idle-teammates-finish-notice -y`, `ka pr-check --archived`, commit the archive moves, merge with `gh pr merge --squash`, the harness feedback and the post-merge actions.
- The pull request closes issue #233; comment on it with its link.
- Propose a release: the fix reaches the machines only with the next kit.
