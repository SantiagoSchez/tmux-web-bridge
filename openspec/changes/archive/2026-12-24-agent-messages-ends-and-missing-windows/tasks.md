## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/agent-messages-ends-and-missing-windows` from `master` in its own worktree with `/ka:git-worktree create`. There is no GitHub issue, so the name carries no number

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/agent-messages.test.ts`, `agent-messenger.test.ts`, `agent-store.test.ts` and the tests of `actions.ts` and `tasks.ts`, and write one line per module: up to date, or updated in this change. The one-line header, the 404 of `reply` and the undeliverable end of a closed receiver are outdated by the delta
  - `agent-messages.test.ts`: updated in this change (header, names in it, notice); the rest up to date
  - `agent-messenger.test.ts`: updated in this change ("a receiver that closed…", "a message is refused when its ends…", push texts, `send` and `reply` awaited); the rest up to date
  - `agent-store.test.ts`: up to date; a case for a message whose receiver has no pane is added
  - `actions.test.ts`: up to date
  - `tasks.ts` has no test file of its own: its tests are in `ext.test.ts`, up to date
- [x] 2.2 Do the same with `scripts/test-agent.sh` and the `twb-agent.sh` cases of `scripts/test-window-title.sh`
  - `test-agent.sh`: updated in this change (output of `send`, `reply`, `status` and `list`, the help); requests by address up to date
  - `test-window-title.sh`: up to date; the cases of the new form are added

## 3. Rules and texts of the messages (server, shared)

- [x] 3.1 Delegate this group to `ka-developer`: layer `server` (`shared/`), tasks 3.2 to 3.6, `design.md` and the spec deltas
- [x] 3.2 Change the types of `shared/types.ts` (D1, D3): `AgentRef.pane` and `.window` nullable, `AgentMessage.opens` and `.openedAt`, `AgentSendRequest.to`, the ends in `AgentSendResult` and `AgentStatusResult`, `AgentList.machines`, `ActivityMessage.opened`
- [x] 3.3 Test-first, add `findAgentWindow()` (D2): one agent, several, no agent, missing with and without its session, a session named by its folder, a pane that is still there under another window name
- [x] 3.4 Test-first, add the check of a receiver named by session and window (D1, D6): empty, over 100 characters, control characters
- [x] 3.5 Test-first, rewrite the header of `deliveredText()` (D9): both ends, new, again, a machine that cannot reply, a rule, a reply, a name with an escape or with a line break and `[twb]`
- [x] 3.6 Test-first, make `noticeText()` name the receiver's machine, session and window, and tell why it was not delivered: no agent, window not opened, agent not started, 24 hours
- [x] 3.7 Commit the group with `/ka:commit` once the tests of `server` pass

## 4. The hub opens the window and delivers (server)

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, tasks 4.2 to 4.9, `design.md` and the spec deltas
- [x] 4.2 Test-first, add `openAgentWindow()` in `server/src/agent-window.ts` (D6): open session with and without its folder, session opened from a folder and from a subfolder, no folder, two folders of that name, `-d`, the pinned name with no `@name_auto`, the machine's agent without skipping permissions
- [x] 4.3 Test-first, make `send` and `reply` asynchronous and resolve the receiver by D2 and D7, with every refusal of the delta, a machine that does not answer in time included. Verify that `agentRoute` answers the status of a rejected promise
- [x] 4.4 Test-first, open the window of an accepted message and deliver to it (D4, D5): one window for two messages, one that appeared meanwhile, the agent that does not start in 60 s, the opening that fails, a hub that restarts between opening and saving, an agent with no state yet
- [x] 4.5 Test-first, open again a window that closed (D8): the receiver of an accepted message, the sender of a reply, a tmux server that restarted inside and after the 30 s, an agent that exited in an open window, a notice to a sender that is gone
- [x] 4.6 Test-first, name the three parts of both ends in the push notification with one machine and with several, and say when the window is new or closed (D10); add `machines` to `list` and both ends to the answers of `send`, `reply` and `status`
- [x] 4.7 Wire the new dependency in `server/src/index.ts` and pass the object form of `to` through the route, field by field
- [x] 4.8 Boot smoke test: start the hub with a temporary data folder and an isolated tmux socket, wait for its ready line, call `GET /api/agents` with no token and verify 401, and stop it
- [x] 4.9 Audit the payloads: list every producer and consumer of the types of 3.2 (hub, store, websocket, panel, `sw.js`, kit) and confirm each one was updated or needs nothing
- [x] 4.10 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass
- [x] 4.11 Test-first, keep `opens` and the receiver of a waiting message up to date while the owner decides (D10): its window closes, a missing one appears, no agent or several, a machine not connected, a tmux server just restarted. Commit it apart

## 5. The kit's command (host-kit)

- [x] 5.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 5.2 to 5.5, `design.md` and the spec deltas
- [x] 5.2 Test-first in `scripts/test-agent.sh`: `send <machine> '<session>' '<window>'` posts the object form, with accents, emoji and double quotes in the names; the address form is unchanged; wrong arguments print the usage
- [x] 5.3 Test-first in `scripts/test-agent.sh`: `send`, `reply` and `status` print both ends and what happens with the window, and still print id and state when the hub gives no ends; `list` prints each machine's sessions
- [x] 5.4 Update the command's help: the new form, when a window is opened, and that a window opened again does not know the earlier conversation
- [x] 5.5 Test-first in `scripts/test-window-title.sh`: `allow_agent` lets the new form through for Claude Code, Antigravity and Copilot CLI, and leaves to their permissions a name in double quotes, unquoted, with `$(…)` outside quotes, with a line break, with an apostrophe closed and opened again, and a command chained after it
- [x] 5.6 Commit the group with `/ka:commit` once the tests of `host-kit` pass

## 6. The panel (web)

- [x] 6.1 Delegate this group to `ka-developer`: layer `web`, tasks 6.2 to 6.5, `design.md` and the spec deltas
- [x] 6.2 Move the message card of `Tree.tsx` to a component of its own and give it the «De» and «Para» rows and the line about the window (D10)
- [x] 6.3 Show the waiting messages first in `PendingStrip`, and open the card in a sheet that closes once the message is decided (D11)
- [x] 6.4 In `Activity.tsx`, name both ends and the new window, and stop saying that every failed message lost its receiver; in `AgentRules.tsx`, say that a rule also lets twb open windows
- [x] 6.5 Check every panel scenario of the delta in a browser against an isolated hub, with touch emulation at 360 px and with a mouse at 1280 px: the card with long names, one machine and two, the strip with only a message and with panes, deciding from the sheet, deciding on another device, the back button. Verify with a screenshot of the card, the strip and the sheet
- [x] 6.6 Commit the group with `/ka:commit` once the typecheck of `web` passes

## 7. Check with real agents

- [x] 7.1 With an isolated hub and an isolated tmux (`-S`, `-f /dev/null`), send a message to a missing window for each agent this machine has signed in (Claude Code, Antigravity, Copilot CLI): the window opens, the header arrives whole with its lines, and the reply works. Write which agents were checked and which were not
  - Checked with Claude Code 2.1.358 (window opened in an open session) and Antigravity 1.6.4 (window opened in a session opened from its folder). The header arrived whole in both and both replied. The folder-trust question of Antigravity held the message past the minute without failing it. Copilot CLI is not installed on this machine: not checked.
- [x] 7.2 In the same setup, close the window of a delivered message's sender and reply to it: one window opens again, named as before, with the line about the earlier conversation
  - Checked with Claude Code: the window opened again once, in the background, named and pinned as before.

## 7b. Fix of the review before the pull request (server)

- [x] 7b.1 Delegate this group to `ka-developer`: layer `server`, findings R1-01 to R1-07, `design.md` and the spec deltas
- [x] 7b.2 Test-first, never deliver a message or a reply to its own sender (R1-01, D2)
- [x] 7b.3 Test-first, count the 30 seconds again at each stop or restart of tmux, for any missing window of the machine (R1-02, D8)
- [x] 7b.4 Test-first, close the window when starting its agent fails (R1-03), and open it in the session's folder when the folders cannot be read (R1-06, D6)
- [x] 7b.5 Test-first, with a real tmux, find again a window whose name has a backslash (R1-04, D2)
- [x] 7b.6 Test-first, take one folder added under `~` and by its absolute path as one at the send (R1-05, D7)
- [x] 7b.7 Test-first, open at most one window per message (R1-07, D5)
- [x] 7b.8 Verify with `/opsx:verify` and commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 7c. Fix of round 2 (server)

- [x] 7c.1 Delegate this group to `ka-developer`: layer `server`, finding R2-01, D2 of `design.md` and the spec delta
- [x] 7c.2 Test-first, find by its name a window or session whose name tmux 3.4 or older stores with a backslash before a `$` (R2-01, D2)
- [x] 7c.3 Verify with `/opsx:verify` and commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 7d. Fix of the human review (web)

- [x] 7d.1 Delegate this group to `ka-developer`: layer `web`, tasks 7d.2 and 7d.3, D10 of `design.md` and the spec delta
- [x] 7d.2 Show the card's three decisions in one row, each with its icon and its colour (H1, D10)
- [x] 7d.3 Check the card in a browser at 320, 360 and 412 px and in the list at 240 and 340 px, in both themes: one row, no label cut, every label at 4.5:1 or more
- [x] 7d.4 Bring the feature catalogue and the changelog entry of the card up to date with `/ka:update-features` and `/ka:changelog`
- [x] 7d.5 Verify with `/opsx:verify` and commit the group with `/ka:commit` once the typecheck of `web` passes

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 8.2 Run `pnpm --filter web typecheck` and verify it passes
- [x] 8.3 Run `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`, since both import `shared/`, and verify they pass
- [x] 8.4 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 8.5 Run `ka pr-check --before-review` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 With `/ka:update-docs`, update the agent messages conventions of `docs/dev-standards/server-standards.md` and `host-kit-standards.md` (window opened first and then pasted, one lookup by name, the forms the hook allows), and the feature and the API of `README.md`
- [x] 9.2 Add the changelog entries with `/ka:changelog`
- [x] 9.3 Commit the group with `/ka:commit` once the tests of the layers it touched pass

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review agent-messages-ends-and-missing-windows`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features agent-messages-ends-and-missing-windows` and verify `ka features-check --strict` exits 0
- [x] 11.2 Run the test commands of the layers the change touches and commit with `/ka:commit` once they pass

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at d48c308: deployed on the owner's go-ahead; the hub answers with that commit
  - at 387d594: deployed on the owner's go-ahead, with the buttons of the card fixed; the hub answers with that commit
- [x] 13.2 Review the fix of the owner's finding H1 (the buttons of the card, group 7d) with `/ka:review-pr` and record its round with `--source human`
- [x] 13.3 Ask the owner who reviews the pull request and record the answer
  - The owner took it as good, after trying the branch on the hub: a message by name opened its window, was delivered and got its reply

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive agent-messages-ends-and-missing-windows -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
