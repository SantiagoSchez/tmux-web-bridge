# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/reopen-agent-in-its-worktree` from `master` in its own worktree
  - Created for this session by the agent that launched it, from `master` at af38cf11

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of `git.ts`, `agent-messages.ts`, `agent-window.ts`, `agent-messenger.ts`, `agent-store.ts` and `twb-agent.sh`, and write one line per module: up to date, or updated in this change
  - `git.test.ts`: tests added in this change (the worktree's folder and repository)
  - `agent-messages.test.ts`: tests added in this change (the worktree an end keeps, the header's line)
  - `agent-window.test.ts`: tests added in this change (the window in a worktree)
  - `agent-messenger.test.ts`: tests added in this change; the ones of a window opened again in the space's folder are of agents in no worktree and stay as they are
  - `agent-store.test.ts`: tests up to date
  - `scripts/test-agent.sh`: tests added in this change (the folder in the answers)
- [x] 2.2 Before the fix, run `ka review-rounds escape --pr 244 --reason "A closed agent's window opens again in the space's folder, never in the worktree its agent worked in"` and verify it is recorded: no line holds the bug, since nothing kept or checked the worktree
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: when twb opens again what closed, in which folder does it start, and what of the closed one does the hub still know to tell? Name the section instead if it already asks it

## 3. Keep the worktree of each end

- [x] 3.1 Delegate this group to `ka-developer`: layer `server` (`shared/` included), tasks 3.2 to 3.5, `design.md` (D1) and the spec delta «The hub keeps the worktree of each end of a message»
- [x] 3.2 Test first, in `git.test.ts`, with real repositories: a folder in a linked worktree, and a subfolder of it, give the worktree's top folder and the common git dir; the main checkout, detached too, gives `null`; a folder in no repository, and a scan that fails, give nothing. Verify it fails, then fill `PaneInfo.worktreeAt` in `parseGit` and `GitScanner.apply()`, and verify it passes
  - Red before the change: no `worktrees` in what `parseGit` gives; `undefined` where `{ folder, repo }` is expected in the pane; one change sent out where two are expected when the worktree moves. The scan that fails passed before, and fails with a mutation that keeps `null` for it
- [x] 3.3 Test first, in `agent-messages.test.ts`: each row of the table of D1 in `seenEnd`, that only the end's own pane with an agent on its own tmux server changes it, and that the same object comes back when nothing changes. Verify they fail, then change `readWindows` and `seenEnd`, and verify they pass
  - Red before the change: the end without `worktree` where the pane's is expected, still with it once in the main checkout, and the kept one where a worktree inside it is expected. What changes nothing (a folder of no repository, another pane, no agent, another tmux server, a submodule) passed before, and fails with mutations of `seenWorktree()` and of the filter by agent
- [x] 3.4 Test first, in `agent-messenger.test.ts`: the sender, the receiver and the launcher keep their worktree once closed, after a restart of tmux and with a hub started again from its files, and a reply's end carries it. Verify they fail, then copy it in `inWindow()`, and verify they pass
  - Red before the change: `undefined` for the three ends where their worktrees are expected, and for the end of a reply
- [x] 3.5 Audit every producer and consumer of `PaneInfo` and `AgentRef`, whose payloads gain a field, and write the result under this task
  - `PaneInfo`: written by `host.ts` and `GitScanner.apply()`. No reader but `readWindows()` uses the field; the board copies `git` and `repo` only into its cards, and the panel gets it in the tree and ignores it
  - `AgentRef`: written by `ref()`, `inWindow()`, `emptied()`, `placed()` and `seenEnd()`, and saved whole by the two stores. The answers to the kit (`agentEnd()`) and «Actividad» pick their fields. `agent-mail.ts` carries the end to the panel, whose readers ignore the field. The browser extension, the Stream Deck plugin and the kit never receive either
- [x] 3.6 Commit the group with `/ka:commit` once its test files pass, with the change's artifacts

## 4. Open the window in the worktree and say so

- [x] 4.1 Delegate this group to `ka-developer`: layer `server` (`shared/` included), tasks 4.2 to 4.7, `design.md` (D2 to D8) and the spec delta
- [x] 4.2 Test first, in `agent-window.test.ts`, with a real tmux on a socket of its own and real repositories: the window starts in the worktree with the space open and with it closed; in the space's folder when the worktree was deleted, when its folder is a plain one inside the main checkout, and when it is a worktree of another repository; a folder name that tmux would expand is kept; a check that fails opens no window. Verify they fail, then add the check to `openAgentWindow` (D2, D3), and verify they pass
  - Red before the code (got / expected): with the space open and with it closed, the space's folder / the worktree; a worktree deleted, a plain folder and another repository's worktree, `undefined` / `gone`; a name tmux would expand, the space's folder / that folder; a machine that does not answer, «Missing expected rejection» / «Dev box no contesta si el worktree «…» sigue ahí»
- [x] 4.3 Test first, in `agent-window.test.ts`: with `addedOnly`, a worktree of the added folder's repository outside that folder opens; one of another repository opens the added folder; with no added folder nothing opens. Verify they fail where the behaviour is new, and see the others fail with a mutation (D5)
  - Red: a worktree of the added repository, the added folder / the worktree; another repository's, `undefined` / `not-added`. «With no added folder nothing opens» passed before and fails with the check of the one added folder taken out
- [x] 4.4 Test first, in `agent-messages.test.ts`: the header's line for each way a window opens again, with other agents in the worktree, with control characters in a path, and for a message stored without `openedIn`, whose header is the one of today. Verify they fail, then write them in `deliveredText` (D4, D7), and verify they pass
  - Red: no line of the folder, nor of the other agents, nor cleaned of control characters. A message with no `openedIn` passed before and fails with the lines shown whatever `opens` is
- [x] 4.5 Test first, in `agent-messenger.test.ts`: a reply to a closed sender and a message whose receiver closed open in the worktree; two agents of one name each in their own; another agent open in the worktree is named in the header; the check that fails ends the message as `not-opened`, opens nothing and tells the sender; a second message for the window just opened names the same folder; the answers carry `worktree` before the window opens and `folder` after; a message stored without the worktree opens as today; the agent's command trusts no folder. Verify they fail, then write `openWindow()`, `openedIn` and `answer()`, and verify they pass
  - Red: the space's folder / the worktree, for the reply, for the receiver that closed and after tmux and the hub restarted; the failed check ended the message with another reason / «Dev box no contesta si el worktree «…» sigue ahí»; `openedIn` was `undefined` in the message and in the second one of the same window. «Trusts no folder» passed before and fails with `trust` passed in the order
- [x] 4.6 Audit every producer and consumer of `AgentMessage`, `AgentSendResult` and `AgentStatusResult`, whose payloads gain fields, and write the result under this task
  - Producers: only `server/src/agent-messenger.ts` (`answer()`, `openWindow()`, `moved()`). `agent-store.ts` keeps the fields as they come, and older messages load the same. Consumers that read them: `deliveredText()` and `host-kit/twb-agent.sh` (group 5). `index.ts`, `board.ts`, `agent-mail.ts`, `board-messages.ts` and the web receive `openedIn` and read none of it; the extension and the Stream Deck plugin use none of these types
- [x] 4.7 Test first, in `agent-messages.test.ts` and `agent-messenger.test.ts`, every scenario of «An agent of another worktree does not take the place of a closed one», with both replies accepted in one pass and in two, and with the folder of the window not read yet. Verify they fail where the behaviour is new, see the others fail with a mutation, then make the search leave those windows out (D8), and verify they pass
  - Red: 5 tests of `agent-messages.test.ts` (`agent` / `missing` for a window of another worktree) and 14 of `agent-messenger.test.ts` (the second reply went to `%20`, opened for the first / `%21` in its own worktree), in one pass and in two, and with the agent still starting
  - Seen failing with a mutation: «the owner opened an agent of that name in another worktree», with the rule off; «opened again in the main checkout», with `namesake` not asked for; after tmux restarted, with the rule applied there too
- [x] 4.8 Commit the group with `/ka:commit` once its test files pass

## 5. Print the folder in the command

- [x] 5.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 5.2 and 5.3, `design.md` (D7) and the spec delta «The command says where a message comes from and goes»
- [x] 5.2 Test first, in `scripts/test-agent.sh`: `reply` prints the worktree the agent would open in, `status` prints the folder it opened in, control characters in them are taken out, a hub that sends neither prints what it does today, and the help says where an agent opened again starts. Verify they fail before the text is written
  - Red before the change: none of the lines of the folder is printed, nor the sentence of the help. The hub that sends neither passed before, and fails with a mutation that prints both lines always (`It started in null.`)
- [x] 5.3 Print both in `describe_ends()` and add the sentence to `cmd_help()`, and verify `scripts/test-agent.sh` passes
- [x] 5.4 Commit the group with `/ka:commit` once its test files pass

## 6. Check with a hub of its own

- [x] 6.1 With a hub of its own (data folder, port and tmux socket apart from the owner's, `-f /dev/null`) and a fake agent, have an agent in a real worktree write to another, close its window and answer it: once with the worktree there, once with it deleted, and once after tmux and the hub restart. Write under this task the folder each window started in and what the agent and the command were told
  - With the code of `master`, a check of the script itself: the four windows opened in the main checkout, and two closed agents named `pagos` shared one window
  - With this branch, worktree there: `pagos` opens in `worktrees/pagos año 1` (it had closed in its folder `server`), the prompt says «You start in «…», the worktree where the agent that closed worked.», `reply` says «It opens in its worktree …, if that is still there.» and `status` «It started in ….»
  - Worktree deleted: it opens in `shop`, and the prompt says «The worktree where the agent that closed worked is gone: you start in «…/shop».»
  - tmux and the hub stopped and started between the reply and its acceptance: it opens in its worktree
  - Two closed agents named `pagos`, both answered in one go: two windows, each in its own worktree with its own reply

## 6b. Fix of the review before the pull request

- [x] 6b.1 Bring the deltas, `design.md`, `README.md` and `server-standards.md` up to date: the team permission and the worktrees of an added repository in `agent-families` (R1-03), a window opened later in another worktree in «Only a window opened later takes the place of a closed one» (R1-04), and the scenarios of 6b.3 and 6b.4
- [x] 6b.2 Delegate this group to `ka-developer`: layer server, findings R1-01 and R1-02, tasks 6b.3 and 6b.4, `design.md` (D2, D3, D4 and D5) and the spec deltas
  - Handed back with both tasks done. Not tried on macOS nor its bash 3.2; the script ran in sh, dash, bash and zsh
- [x] 6b.3 Test-first in `git.test.ts`, `agent-window.test.ts` and `agent-messenger.test.ts`: a git that fails on a worktree that is there (a broken configuration, the repository's folder out of reach, a git that exits with an error, and one that gives no git dir) opens no window, for the worktree and for the added folder of a team permission; a deleted folder inside another repository, and a plain folder in none, still count as gone (R1-01)
  - Seen failing before the code: «Missing expected rejection: a broken configuration, space closed» and, in the messenger, `accepted` instead of `failed` and `not-opened`. The folders that still count as gone passed at once, and fail under a script that always prints `F` or does not look whether the folder is there
- [x] 6b.4 Test-first in `agent-messenger.test.ts`: two agents of different names that closed in one worktree, both answered in one pass; the header of the second names the first, and once its window closed it does not (R1-02)
  - Seen failing before the code: `others` undefined instead of the name of the first agent. The cases that leave an agent out (window closed, agent gone, start failed, folder read elsewhere, another tmux server) passed at once, and each fails under a mutation of its condition
- [x] 6b.5 Run `/opsx:verify` and the full test commands of group 7, and commit with `/ka:commit` once they pass
  - `/opsx:verify`: no divergence. Server 3848 of 3848, the six host-kit scripts and web 1174 pass, with the typechecks. The check of 6.1 gives the same four results again

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
  - At `19e492a2`: 3831 of 3831 tests pass and the typecheck exits 0. A first run, with the web tests running at the same time, ended with exit 1 and its output cut, so the test that failed is not known
- [x] 7.2 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
  - At `19e492a2`: the six scripts exit 0
- [x] 7.3 Run `pnpm --filter web test` and `pnpm --filter web typecheck` and verify they pass: the panel compiles against the shared types
  - At `19e492a2`: 1174 tests pass and the typecheck exits 0
- [x] 7.4 Run `ka pr-check --before-review` and fix every failure
  - It failed on the length of a modified requirement, now shortened, and warned of the missing «Earlier decisions», now written. It passes, with the catalogue still to write in group 10

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 With `/ka:update-docs`, bring `README.md` and the standards up to date with the change, and verify no document still says that an agent opened again always starts in the space's folder
  - `README.md`: the agents' messages and `POST /api/agents/messages`. `server-standards.md`: a bullet on the worktree of each end of a message
- [x] 8.2 Add the changelog entry with `/ka:changelog`
- [x] 8.3 Commit the group with `/ka:commit`

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - Every scenario of the delta has its test or its check in `scripts/test-agent.sh`, and the code follows D1 to D8: nothing to fix. Full commands at `1fe0dd69`, after the documentation: server 3831 of 3831, the six host-kit scripts and web 1174 pass, with the typechecks
- [x] 9.2 Run `/ka:adversarial-review reopen-agent-in-its-worktree`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
  - Recorded as round 1, `pre-pr`, at `1fe0dd69`: four REQUIRED (R1-01 to R1-04), no suggestion and no question. Fixed in group 6b
- [x] 9.3 Open the pull request with `/ka:commit --pr`
  - PR #285
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - PR #285, round 1 of `/ka:review-pr`, full, at `d2fcc342`: approved with one nitpick (a test title). R1-01 to R1-04 resolved. The gate passes; no suggestion to triage, no question and no follow-up to offer
  - After merging `origin/master` (`b642bec2`), round of `--source conflict` at `6e253d07`: approved, nothing new; the gate passes. On the merged content: server 3949 of 3949, the six host-kit scripts and web 1295 pass, with the typechecks

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features reopen-agent-in-its-worktree` and verify `ka features-check --strict` exits 0
  - Five new sections and four updated in `docs/FEATURES.md`; `ka features-check --strict` exits 0
- [x] 10.2 Run the test commands of the touched layers and commit with `/ka:commit` once they pass
  - Server 3848 of 3848, the six host-kit scripts and web 1174 pass, with the typechecks

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply
  - Recorded: not applicable

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at `23d94d6e`: deployed by the session that launched this work, inside `6b4e5463`, with PR #280 and PR #284. The owner tried the three together on the hub
  - at `6e253d07`: not deployed again; outside `openspec/` its content is the one of `6b4e5463`
- [x] 12.2 Ask the owner who reviews the pull request and record the answer
  - The owner took it as good without a manual review, after trying it; the answer came through the session that launched this work

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0
  - Exits 0

## Workflow follow-up

- After the approval: `openspec archive reopen-agent-in-its-worktree -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
