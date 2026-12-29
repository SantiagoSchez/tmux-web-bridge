# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `feature/orchestrated-agents` in its own worktree with `/ka:git-worktree create`; `git branch --show-current` prints it. There is no issue number: the owner asked for it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board-rules.test.ts`, `board.test.ts`, `task-routes.test.ts` and `task-seen.test.ts` and note, one line per module, whether they describe the current behaviour
  - the four files: up to date
- [x] 2.2 Read `agent-messages.test.ts`, `agent-messenger.test.ts`, `agent-store.test.ts`, `agent-window.test.ts` and `agent-tokens.test.ts`, with the same note
  - the five files: up to date
- [x] 2.3 Read `notifications.test.ts`, `notices.test.ts`, `open-notices.test.ts`, `space-order.test.ts`, `space-order-list.test.ts` and `git.test.ts`, with the same note
  - the six files: up to date
- [x] 2.4 Read the parts of `scripts/test-agent.sh` and `scripts/test-window-title.sh` on `twb-agent.sh`, the permission forms and the start sentence, with the same note
  - `test-agent.sh`: updated in this change (the lines of `help` it counts); the rest up to date
  - `test-window-title.sh`: up to date; the new forms are added
- [x] 2.5 Update the tests that describe what the deltas change (decisions on an opening message, held-back reasons, place of a new space); see each one fail
  - No case of the hub contradicts the deltas: they are new cases, written failing in groups 3 to 8. The case of `help` in `test-agent.sh` goes with group 7, which makes it pass

## 3. Shared rules and types

- [x] 3.1 Delegate this group to `ka-developer`: layer server, tasks 3.2 to 3.9, `design.md` and the spec deltas
- [x] 3.2 Add to `shared/types.ts` `TaskParent`, `BoardTask.parent`, `separated` and `repo`, the origin `agent`, `AgentLaunch`, `AgentTeam`, the decision `team`, `by: 'team'` and the bodies and answers of the new routes; every exhaustive `switch` compiles in every layer
- [x] 3.3 Test-first in `board-rules.test.ts`: `familyRoot`, `familyOf` and `familySummary`, with grandchildren, a closed orchestrator, a disconnected machine and a cycle (D1)
- [x] 3.4 Test-first: `filterTasks` by family and by project, and the counts and `stepWaiting` over its result (D13)
- [x] 3.5 Test-first: `roomOn` taken out of `planQueue`, whose tests still pass unchanged (D6)
- [x] 3.6 Test-first in `agent-messages.test.ts`: `teamAllows` for launches, openings and messages up, down, between siblings, to an agent it did not open and from a grandchild (D4)
- [x] 3.7 Test-first: the text of the finish notice for one and several agents, the header of a launched prompt, and the English text of each launch state
- [x] 3.8 Test-first in `space-order-list.test.ts`: `placeAfter`, with spaces already placed for the same agent (D15)
- [x] 3.9 Test-first: `rankMachines`, with room, load, limits, launches waiting, an account past its limit, a machine not connected and values not known (D20)
- [x] 3.10 Commit the group with `/ka:commit` once the tests of the shared rules pass, with the change's OpenSpec artifacts

## 4. Families on the hub

- [x] 4.1 Delegate this group to `ka-developer`: layer server, tasks 4.2 to 4.7, `design.md` and the spec deltas
- [x] 4.2 Test-first in `board.test.ts`: `tie` before and after the card appears, kept across a restart of the hub, dropped after 10 minutes, never over a `parent` already set or removed (D2)
- [x] 4.3 Test-first: the ties after a tmux restart, with one match and with two, and when a launch drops a session card (D3)
- [x] 4.4 Test-first in `agent-messenger.test.ts`: a message that opens a window ties both cards, and one to an open window ties nothing
- [x] 4.5 Test-first in `task-routes.test.ts`: `POST /api/tasks/:id/separate` from the panel's session, refused with an agent token or an access token
- [x] 4.6 Test-first in `git.test.ts` and `board.test.ts`: the repository of a pane and of a queued task, equal for `ssh` and `https`, without credentials (D14)
- [x] 4.7 Test-first in `space-order.test.ts`: a space opened for an agent goes below its family's, and a waiting place wins (D15)
- [x] 4.8 Commit the group with `/ka:commit` once the tests of the modules it changed pass

## 5. Team permission and launches on the hub

- [x] 5.1 Delegate this group to `ka-developer`: layer server, tasks 5.2 to 5.10, `design.md` and the spec deltas
- [x] 5.2 Test-first in `agent-store.test.ts`: `AgentTeamStore` and `AgentLaunchStore`, their files, damaged files, and ids shared with the messages (D4, D7)
- [x] 5.3 Test-first in `agent-messenger.test.ts`: the decision `team` accepts the opening and the sender's other openings, the permission accepts what `teamAllows` says and sends no push
- [x] 5.4 Test-first: an opening under the permission waits for room and opens when there is (D6)
- [x] 5.5 Test-first: the permission ends when the card is done, with a tmux restart and when revoked, and stays across a restart of the hub
- [x] 5.6 Test-first in a new `agent-launcher.test.ts`: the checks of machine, folder, agent, names, bounds and `skipPermissions`, each with its status code, before anything waits, and `auto` with three launches in a row and with two repositories of the same name (D9, D10, D20)
- [x] 5.7 Test-first: an accepted launch becomes a task with its `parent`, waits with its reason when the machine is full or the queue paused, and its result is told to the launching agent
- [x] 5.8 Test-first in `board.test.ts`: tasks of the origin `agent` in `agent-tasks.json`, never in `tasks.json`, and refused by `parseTaskRequest`
- [x] 5.9 Test-first: `reply` to a launch, from its pane and from another one
- [x] 5.10 Add the routes `POST /api/agents/launches` and `GET /api/agents/machines`, the new fields of `GET /api/agents` and of `status`, the WebSocket messages and the events of «Actividad», and wire it all in `index.ts`; route tests cover 400, 401, 404 and 409, and that no agent token decides anything
- [x] 5.11 Boot smoke test: start the hub with an empty data directory and with one of the current version, wait for its ready line in each case, and stop it
- [x] 5.12 Commit the group with `/ka:commit` once the tests of the modules it changed pass

## 6. Finished turns

- [x] 6.1 Delegate this group to `ka-developer`: layer server, tasks 6.2 to 6.5, `design.md` and the spec deltas
- [x] 6.2 Test-first in a new `family-notices.test.ts`: the notice to an empty box, one for several agents, a child that works again, and the turn marked as seen only after it is written (D11)
- [x] 6.3 Test-first in `notifications.test.ts`: both ways to a finish notice ask first, in both orders, and the owner gets it when the orchestrator is gone, disconnected or occupied for 10 minutes; questions and permissions never change
- [x] 6.4 Test-first: an orchestrator's finish notice held while its agents work, and sent one minute after the last one stops (D12)
- [x] 6.5 Test-first: the two new reasons in the `[push]` log lines
- [x] 6.6 Commit the group with `/ka:commit` once the tests of the modules it changed pass

## 7. The kit

- [x] 7.1 Delegate this group to `ka-developer`: layer host-kit, tasks 7.2 to 7.8, `design.md` and the spec deltas
- [x] 7.2 Test-first in `scripts/test-agent.sh`: `launch` with each option, a wrong order, no prompt and each answer of the hub; `launch auto`; `machines` with and without a folder; `list` with «opened by you» and `unreachable`; `status` of a launch
- [x] 7.3 Test-first in `scripts/test-window-title.sh`: the forms that run without a prompt and the ones that do not (double quotes, a chained command, another order, the delimiter in the middle), for Claude Code, Antigravity and Copilot CLI (D16)
- [x] 7.4 Test-first: the start sentence of the three agents says when to use `launch`, only with an agent token
- [x] 7.5 Write `launch` and `machines` in the help of `twb-agent.sh`, checking that an older hub's 404 is told as «the hub does not have this yet»
- [x] 7.6 Test-first in `scripts/test-window-title.sh`: `refuse_direct_agent` with `tmux` and `ssh`, and every form that must pass (resuming, print and end, `-S` and `-L`, a here-document, a commit message, no token), for the three agents (D18)
- [x] 7.7 Write the skill `twb-orchestrate` with `/ka:writing-skills`, printed too by the help (D19, D20)
  - The skills folder of agy comes from its built-in docs and that of Copilot CLI from GitHub's: 9.4 and 9.5 try them with the real agents installed here
- [x] 7.8 Test-first in `scripts/test-kit-update.sh`, with a home of its own: the installer writes the skill, updates it, leaves another of the same name and the owner's alone, and obeys `--skip-claude`
- [x] 7.9 Commit the group with `/ka:commit` once the tests of the kit pass

## 8. The panel

- [x] 8.1 Delegate this group to `ka-developer`: layer web, tasks 8.2 to 8.8, `design.md` and the spec deltas
- [x] 8.2 Show «Sus agentes» on the card and in the detail, and the name of the orchestrator, with the lines of a disconnected machine dimmed
- [x] 8.3 Add the board filter with its button, the choice of project in the header and the back step on the phone (D13)
- [x] 8.4 Add «Separar» to the «⋯» menu, with its icon
- [x] 8.5 Show waiting launches in «Pendientes» and under the terminal, with «Aceptar», «Rechazar» and «Permitir a su equipo» and what the last one allows; the same button on a message that opens a window (D5)
- [x] 8.6 List the team permissions in «Ajustes › Mensajes entre agentes» with «Revocar» and its confirmation
- [x] 8.7 Show the new events of «Actividad» and the new origin wherever a task's origin is named
- [x] 8.8 Check in a browser with an isolated hub, at 320 px, 390 px and 1440 px, in light and dark: no overflow, targets of 44 px, labels for a screen reader, and the keyboard reaches every new control
- [x] 8.9 Commit the group with `/ka:commit` once the web typecheck and the tests of the shared rules pass

## 9. Check with real agents

- [x] 9.1 Audit the payloads: list every producer and consumer of `BoardTask`, `TaskOrigin`, `AgentDecision`, `AgentMessage.by`, `AgentList` and the activity events (hub, panel, service worker, extension, Stream Deck plugin, kit), and confirm each one was updated or needs no change
  - done: no broken payload. The gaps found are in 9.6. Left as they are: a kit newer than its hub refuses `tmux` and gets a 404 from `launch` (until the hub is updated); «Permitir a su equipo» on an orchestrator whose tmux restarted saves no permission (the next launch asks again); older kits show some new fields with less detail; a message that waits for room is told to its sender only
- [x] 9.2 With an isolated hub and an isolated tmux server (`-S <path>`, `-f /dev/null`, a memory cap), ask a real Claude Code in the owner's plain words («Trabaja en estos issues en paralelo»), naming no command and no machine, to work on two issues, check that it launches without asking where, and that it asks when every machine is full; approve with «Permitir a su equipo», and check the family, the queue with the limit at 1, the notice of each finished turn and the single push of the orchestrator
  - done with real Claude Code: launches without asking where, asks when every machine is full, the team permission, the queue with the limit at 1 and the notices work. Found: the owner got two pushes for one orchestrator (9.6)
- [x] 9.3 In the same setup, check a tmux restart, the orchestrator closing first, a machine that stops answering, «Separar» and «Revocar»
  - done: all as specified. The family ties again after a tmux restart when the window keeps its name, as the kit restores it
- [x] 9.4 Check `launch` from Antigravity, and from Copilot CLI when it is installed here; note what could not be checked
  - done from Antigravity. Copilot CLI not checked. The machines were one computer behind a fake `ssh`, so a real network drop and another system are not checked either
- [x] 9.5 Ask a real Claude Code, Antigravity and, when it is installed here, Copilot CLI to open an agent with `tmux`: each one is refused and goes on with `launch`. Where a hook cannot refuse, correct the spec and D18
  - done: Claude Code and Antigravity are refused; Claude Code goes on with `launch` by itself, Antigravity once its owner asks again. Copilot CLI not checked
- [x] 9.6 Delegate the fixes of what the checks found to `ka-developer`: layers server and web, test-first, with `design.md` (D11, D12) and the spec deltas of `agent-families` and `agent-launch`
  - the owner gets one push for an orchestrator whose agents report while it works
  - an orchestrator's finish waits while an opening of its family waits for the owner's decision
  - the launching agent hears when a launch that had failed opens after a retry
  - «Actividad» says why a launch failed
  - the counts of the header and of the folded list include what the agents ask for, the tab icon tells a launch from a message, and the worked time of a pane stops at an agent's launch
- [x] 9.7 Run the double push again with real agents
  - done: one push in five of six turns. A second turn with no tool that lasted 67 s still gave two; and a launch whose folder was gone opened in another folder, since the space of that name was open. Both are in 9.8
- [x] 9.8 Delegate to `ka-developer`: layers host-kit and server, test-first, with `design.md` (D12) and the spec deltas of `push-notifications`, `agent-families` and `agent-launch`
  - the kit takes a `Stop` with text waiting in Claude Code's queue for a pause, and the hub's one-minute hold for what it typed goes away
  - a launch in a folder that is gone fails, also when its space is open
  - the log of a held push says when it waits for the owner's decision
- [x] 9.9 Run the long second turn again with real agents, and commit with `/ka:commit` once the tests of the modules changed pass
  - done: with real Claude Code, one push after the last `Stop` in every case: a second turn with no tool 90 s after the first, an orchestrator whose first launch is rejected while it writes, and a launch whose folder is gone. A queued `/context` holds nothing back. Copilot CLI, macOS, real SSH, Safari, Firefox and a real phone are not checked
- [x] 9.10 Delegate to `ka-developer`: layers server, web and host-kit, test-first, what `/opsx:verify` found in the code, with `design.md` and the spec deltas
  - done: eleven points confirmed in the code and fixed. Left as it was: `POST /api/tasks` and the move of a card take no token by themselves, and need the panel's session or identity as before
  - a space opened for an agent goes below the space that agent is in when it opens, also after a rename; an opening whose space never shows is forgotten
  - an agent's token cannot edit a task; `launch auto` compares every folder of that name; a machine whose folders could not be read goes last
  - a waiting turn that is seen, superseded or whose window closed leaves its log line; the family filter follows a tmux restart; one repository offers no choice of project
  - `launch` and `machines` wait for the hub longer than the hub may take
  - the tests that were missing
- [x] 9.11 Commit with `/ka:commit` once the tests of the modules changed pass

## 17. Fix of the review before the pull request

- [x] 17.1 R1-01 to R1-04 and R1-06, in the artifacts: the deltas of `agent-messaging`, `push-notifications` and `agent-launch`, and new ones of `space-list`, `window-title` and `agent-providers`, say what the change made of requirements it had left out
  - a sweep of every main spec against the code found eleven more of the same kind, amended here too
- [x] 17.2 Delegate R1-05 to `ka-developer`: layer host-kit, `put_skill` of `install.sh`, test-first in `scripts/test-kit-update.sh`, with the delta of `agent-launch` (scenario «A skills folder that cannot be written»)
  - a skill that cannot be written or removed is said in the output the panel shows, and the installation goes on. Left as it was: older sections of `install.sh` still stop at a folder of an agent that cannot be written
- [x] 17.3 Run the full test commands and commit with `/ka:commit`
  - `/opsx:verify` again on 21 requirements and 91 scenarios: no text lost; two scenarios made precise and three assertions added. 3412 server tests, the other layers' tests, every typecheck and the six kit scripts pass

## 18. Fix of round 2

- [x] 18.1 Delegate this group to `ka-developer`: layer server (with `shared/`), findings R2-01 and R2-02 of `review.json`, tasks 18.2 and 18.3, `design.md` and the spec deltas of `task-board` and `agent-launch`
- [x] 18.2 R2-01: clones of one repository are one project whatever the case of their remote and the SSH name of its host, on the board and in `launch auto`, test-first (scenario «Two spellings of one repository»)
- [x] 18.3 R2-02: the push of a launch always fits what Web Push carries, as a message's does, test-first (scenario «A launch with long names and a long prompt»); its title carries the 🤖 the panel shows a launch with
- [x] 18.4 Run the full test commands and commit with `/ka:commit`
  - 3421 server tests, 56 and 130 of the extension and the Stream Deck plugin, the six kit scripts and every typecheck pass; `/opsx:verify` on what the fix changed found nothing

## 19. Fix of round 3

- [x] 19.1 Delegate this group to `ka-developer`: layer server, the finding R3-01 of `review.json`, task 19.2, `design.md` (D14) and the spec delta of `task-board`
- [x] 19.2 The SSH names of the hosts are asked apart from the git scan, with a short limit, and remembered for each machine and host, failures included, test-first (scenario «An SSH configuration that takes too long»); the comments of `git.ts` and `fixtures/fake-ssh.ts` say what `ssh -G` runs
- [x] 19.3 Run the full test commands and commit with `/ka:commit`
  - 3425 server tests, 56 and 130 of the extension and the Stream Deck plugin, the six kit scripts and every typecheck pass; `/opsx:verify` on what the fix changed found nothing

## 20. Change of scope: rules of the side list and the numbers

- [x] 20.1 Delegate this group to `ka-developer`: layer server (with `shared/`), tasks 20.2 to 20.6, `design.md` (D21, D22) and the spec deltas of `space-list`, `list-order` and `agent-messaging`
- [x] 20.2 Read `space-list.test.ts`, `space-order-list.test.ts`, `space-order.test.ts`, `list-order.test.ts`, `reorder.test.ts`, `agent-messenger.test.ts`, `agent-launcher.test.ts` and `agent-routes.test.ts` and note whether they describe the current behaviour
  - `agent-messenger.test.ts`, `agent-launcher.test.ts` and `agent-routes.test.ts`: up to date; group 22 adds the numbers. The other five: up to date
- [x] 20.3 Test-first in a new `space-teams.test.ts`: `shared/space-teams.ts`, with agents on two machines, grandchildren, a closed orchestrator, a closed agent in the middle, a card in «Hechas», a cycle, a mixed space, a space with no card and agents in the orchestrator's own space
- [x] 20.4 Test-first: the summary of a team's states, its states when folded, and the whole number of a window
- [x] 20.5 Test-first: from a shown place to one of the whole order, for spaces and for windows, dragging, up, down and first
- [x] 20.6 Test-first in `space-order-list.test.ts`: `parseSpaceNumber` and `atNumber`, with a one-window space, several windows, a machine that does not answer and numbers nobody has
- [x] 20.7 Commit the group with `/ka:commit` once the tests of the shared rules pass, with the change's OpenSpec artifacts

## 21. Change of scope: the side list

- [x] 21.1 Delegate this group to `ka-developer`: layer web, tasks 21.2 to 21.8, `design.md` (D21) and the spec deltas of `space-list`, `list-order` and `agent-families`
- [x] 21.2 Test-first in `web/browser-tests`: the rows that hang, with their number, badge and space, the spaces without a card and the foot line of a mixed one
- [x] 21.3 Test-first: the line that folds a team, kept on the device, and the mascots of a folded team and of a folded space
- [x] 21.4 Test-first: dragging and «Subir», «Bajar» and «Poner arriba del todo» over the rows shown; a row that hangs is not dragged
- [x] 21.5 Test-first: the menu of a row that hangs, with «Separar» and the entries of a space without a card
  - folding, dragging and the menu: their tests were written after the code and each seen failing against the previous `web/src` and with a mutation of its behaviour
- [x] 21.6 Every window's row shows its whole number, in both views of the list
- [x] 21.7 Test-first: the card of a waiting launch and the board show the space the launch named
- [x] 21.8 Look at it in a browser at 320, 390 and 1440 px, light and dark, detailed and compact, with a folded team and a long name
  - looked at in Chromium at the three widths, both themes and both views: the whole number moved up and out so that it does not cover the eyes of the mascot
- [x] 21.9 Commit the group with `/ka:commit` once the tests it touched pass

## 22. Change of scope: numbers in the hub

- [x] 22.1 Delegate this group to `ka-developer`: layer server, tasks 22.2 to 22.5, `design.md` (D22) and the spec deltas of `agent-messaging` and `agent-launch`
- [x] 22.2 Test-first in `agent-messenger.test.ts`: `to` as a number, with each refusal, and a list that moves while the message waits
- [x] 22.3 Test-first: `GET /api/agents` with `num`, `you` and `spaceNums`, and `spaces` as it was
- [x] 22.4 Test-first in `agent-launcher.test.ts` and `board.test.ts`: a launch by the number of a space, its folder by name and by where it works, each refusal, the session kept by name, one closed before the launch opens, and an edited task
- [x] 22.5 Audit who reads and writes `AgentInfo`, `AgentLaunch` and `BoardTask`, and a boot smoke test of the hub
  - `AgentInfo` and `AgentList`: written by `agent-messenger.ts`, read by `twb-agent.sh list` only, which takes a hub without numbers
  - `AgentLaunchRequest` and `AgentLaunchResult`: `twb-agent.sh launch` and `agent-launcher.ts`, both with `space`
  - `AgentLaunch` and `BoardTask`: `space` is optional; the web shows it (21.7), the extension re-exports the type, the Stream Deck plugin reads counts only
  - boot: the hub started isolated, answered a list and a launch by number, and stopped
- [x] 22.6 Commit the group with `/ka:commit` once the tests it touched pass

## 23. Change of scope: numbers in the kit

- [x] 23.1 Delegate this group to `ka-developer`: layer host-kit, tasks 23.2 to 23.4, `design.md` (D16, D22) and the spec deltas of `agent-messaging` and `agent-launch`
- [x] 23.2 Test-first in `scripts/test-agent.sh`: `send <number>`, `launch --space <number>`, `list` with the numbers, and with a hub that gives none
- [x] 23.3 Test-first in `scripts/test-window-title.sh`: the two new forms run without a prompt with the three agents, and their unsafe variants do not
  - a machine name may no longer start with `-`, so that `--space` is never read as one
- [x] 23.4 `help` and the skill `twb-orchestrate` say how to use the numbers
- [x] 23.5 Commit the group with `/ka:commit` once the tests it touched pass

## 24. Fix of the verification of the new scope

- [x] 24.1 Delegate this group to `ka-developer`: layers server and web, tasks 24.2 to 24.5, `design.md` and the spec deltas
- [x] 24.2 Once a launch by number has opened, its answer names the space its window opened in, not the one asked, with its test
- [x] 24.3 On a touch screen, the badge of a row that hangs in a space with several windows takes no width from the lines under its name, with its test
- [x] 24.4 The test that says a new agent does not unfold a team adds one
- [x] 24.5 Browser tests for the scenarios of the side list that had none: folding «Espacios» (its five), the badge (a long name, a phone, a folded space in a narrow list), a launch that arrives while «Pendientes» is folded, a window dropped outside its space, a space with several windows that moves, and «Separar»
- [x] 24.6 Commit the group with `/ka:commit` once the tests it touched pass

## 25. Fix of round 6

The findings are of the deltas and lie in no layer: the session writes the fix.

- [x] 25.1 R6-01: the delta of `agent-mascots` says how a window's whole number looks over the mascot, the web standards say it too, and the browser test of «12.10» measures it against the bubble of the three mascots and the current window's bar, in both lists
- [x] 25.2 In the compact list, «12.10» no longer covers a corner of the mascot's bubble, found by the test of 25.1
- [x] 25.3 R6-02: the delta of `space-list` gives the foot of a space one line per orchestrator, with a scenario of two in one space and its test
- [x] 25.4 Commit the group with `/ka:commit` once the full test commands pass

## 10. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 10.1 `pnpm --filter server test` and `pnpm --filter server typecheck` pass
- [x] 10.2 `pnpm --filter web test` and `pnpm --filter web typecheck` pass
- [x] 10.3 `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` pass, since it imports `shared/`
- [x] 10.4 `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` pass, since it imports `shared/`
- [x] 10.5 `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` passes
- [x] 10.6 `ka pr-check --before-review` passes; commit any fix with `/ka:commit` once the commands pass
  - at `73fb6e1e`: 3496 server tests, 340 browser tests of `web` (5 skipped), 42 of the extension, 130 of the Stream Deck plugin, every typecheck and the six kit scripts pass; `ka pr-check` passes with the catalogue pending (group 13)

## 11. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 11.1 Run `/ka:update-docs`: the server, web and host-kit standards say where a family's tie lives, that a finish notice asks `FamilyNotices` first, that an agent's launch goes through the queue, and the new data files
- [x] 11.2 Update the README: the feature, the skill, the commands `launch` and `machines`, and the new routes
- [x] 11.3 Run `/ka:changelog` and check the entry with `ka changelog release --dry-run`
- [x] 11.4 Commit the group with `/ka:commit` once the tests that read those documents pass

## 12. Review loop
<!-- ka-step: 6 -->

- [x] 12.1 Run `/opsx:verify`, fix what it reports through the artifacts, run the full test commands again if a file changed, and commit with `/ka:commit`
  - 45 requirements and 136 scenarios read against the code by three agents: none missing. The seven differences found are fixed in 9.10 or in the deltas; 3412 server tests, the other layers' tests, every typecheck and the six kit scripts pass afterwards
- [x] 12.2 Run `/ka:adversarial-review orchestrated-agents`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions and fix its blockers in the group «Fix of the review before the pull request»
  - round 1: no defect of security or logic; four requirements the deltas had left out and two suggestions, all fixed in group 17. No questions
- [x] 12.3 Open the pull request with `/ka:commit --pr`
  - PR #270
- [x] 12.5 Run `/opsx:verify` on the new scope, fix what it reports through the artifacts, run the full test commands again if a file changed, and commit with `/ka:commit`
  - 25 requirements and 81 scenarios of the new scope read against the code by two agents: none missing. The differences found are fixed in group 24 or in the deltas; 3496 server tests, 373 browser tests of `web` (11 skipped), the other layers' tests, every typecheck and the six kit scripts pass afterwards
- [x] 12.6 Rewrite the description of PR #270 to the new scope with `gh pr edit 270 --body-file`
- [x] 12.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, then offer the suggestions routed to `follow-up`
  - after the change of scope, two rounds more: the first asked for two corrections of the deltas (group 25) and the second approves `2ed4e6f6` with no findings; the gate passes, with no suggestion nor question
  - three rounds on PR #270, the last approved on `04978e8` with no findings; the gate passes and no suggestion was routed to `follow-up`
  - `master` merged at `068425d0` (PR #269): every test command passes, the 254 browser tests of `web` included, and the round of `--source conflict` leaves no findings

## 13. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 13.1 Run `/ka:update-features orchestrated-agents`
  - after the change of scope: 7 sections more, and 15 updated
  - 65 sections: 37 new and 28 changed
- [x] 13.2 `ka features-check --strict` exits 0
- [x] 13.3 Run `ka pr-check --before-review` if a delta changed, run the test command of each layer touched, and commit with `/ka:commit` once they pass
  - after the change of scope: no delta changed; 3497 server tests, 379 browser tests of `web`, the extension, the Stream Deck plugin and the six kit scripts pass
  - no delta changed; 3425 server tests, the extension, the Stream Deck plugin and the six kit scripts pass

## 14. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 14.1 The project has no E2E suite; this step does not apply
  - does not apply: no E2E suite

## 15. Human review
<!-- ka-step: 9 -->

- [x] 15.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at fb73ba05: deployed after the owner's yes; the hub answers with that commit
  - at 8819b194: deployed after the owner's yes to this deploy; the hub answers with that commit
- [x] 15.2 Ask the owner with `AskUserQuestion` who reviews the pull request, and record the answer here
  - The owner tried 8819b194 on the hub, a team across two machines included, and takes it as good, without a manual review of the code. The first trial, at fb73ba05, had asked for the side list and the numbers

## 16. features-check before the archive
<!-- ka-step: 10 -->

- [x] 16.1 `ka features-check --strict` exits 0

## Workflow follow-up

- After the approval: `ka review-rounds human-review`, `openspec archive orchestrated-agents -y`, `ka pr-check --archived`, the tests, and the squash merge, only with the owner's yes.
- After the merge: `/ka:harness-feedback`, restore the hub after a branch trial, and propose removing the worktree.
- Then propose a release: the kit's commands reach the machines only with one.
