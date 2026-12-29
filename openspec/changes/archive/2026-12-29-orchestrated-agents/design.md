# Design

## Context

twb already sees most of what this change needs. `AgentMessenger` opens a window when an accepted message names one that is not open, and records its window, pane and tmux server. `TaskBoard` makes a card for every window that runs an agent and owns the launch queue with its limits. What is missing is the tie between the card of the window that asked and the card of the window that opened.

- Messages cannot hold that tie: `AgentMessageStore` prunes them after 7 days or 500 messages.
- A message starts the machine's default agent, in the folder of that name, with no worktree and no title. An orchestrator that needs more has to use `ssh` or `tmux`, which twb cannot follow.
- Every opening asks the owner, unless a space rule covers the pair, and a rule names two spaces, not «whatever this agent opens».
- Every finished turn sends the owner a push notification, the ones only the orchestrator needs included.

### Flow of a launch

1. The agent runs `twb-agent.sh launch`. The kit posts to `POST /api/agents/launches` with the pane, the machine, the folder, the title, the options and the prompt. The hub takes the launching machine from the agent token.
2. `AgentLauncher` checks the machine, the folder, the agent and the bounds, and refuses what is wrong before the owner sees anything.
3. A team permission accepts it, or it waits in «Pendientes» with its push notification.
4. Once accepted, `TaskBoard.addFromAgent()` puts it in the Inbox with `origin.kind: 'agent'` and `parent`. `planQueue` launches it or gives the reason it waits.
5. `TaskBoard.launch()` opens the window through `launchOnHost()`, as for any task. The card already has its `parent`.
6. When the agent finishes a turn, `Notifier` asks `FamilyNotices` first. It writes the orchestrator the notice, marks the turn as seen and the owner gets nothing.

### Flow of a message that opens a window

Steps 1 to 3 are today's, with the team permission as one more way to be accepted. When `openWindow` records the window, it tells the board which window opened which. The board sets `parent` on the card, or keeps the pair until the card appears.

## Goals / Non-Goals

**Goals**

- A family forms and shows with no action of the owner.
- One tap lets an orchestrator work with the agents it opens, inside limits the owner already set.
- The owner hears from the orchestrator, and from any agent that asks something.
- An agent launches another one with everything a task of the board has, except skipping permissions.

**Non-Goals**

The ones of the proposal. Also: changing how Claude Code's own teammates are handled, which twb covers inside one pane.

## Decisions

### D1. The tie lives on the child's card

`BoardTask.parent` is `{ task, host, space, windowName }`: the id of the orchestrator's card, and its names to show once that card is gone. Everything else is computed from it: the tree, the counts, the filter. Pure functions in `shared/board.ts` do it (`familyRoot`, `familyOf`, `familySummary`), so the hub and the panel agree. They stop at a card already visited, so a damaged file with a cycle cannot hang them.

Deriving the tie from the messages was ruled out: they are pruned, and a launch has none.

### D2. Openings not yet tied are kept until both cards exist

The board's `adopt` runs every 5 s, so the window may exist before its card, or its card before the opening is recorded. `TaskBoard.tie(child, parent)` takes two window references (`host`, `serverPid`, `window`) and applies the tie at once or keeps it in `agent-teams.json` until both cards are there, for 10 minutes at most. A tie never replaces a `parent` that is already set, nor one the owner removed with «Separar» (`separated: true`).

### D3. A tmux restart ties again by names, only when they are unique

Session cards end when the tmux server does, and new ones appear. When `adopt` makes a card for a window whose machine, space and plain window name match exactly one card ended by that restart, the new card takes its `parent` and the cards that pointed at the old one point at the new one. Two matches tie nothing: a wrong family is worse than none. The names go through `plainName()`.

When `launch` drops the session card of the window it uses, it moves the ties the same way.

### D4. The team permission belongs to the orchestrator's card

**Context.** The owner chose a permission «valid between the orchestrator and the agents it opens, on any machine, in the added folders and within each machine's limit». An agent fooled by malicious text could open agents without each one being approved. The owner was told and accepted it.

**Decision.** `AgentTeamStore` (`agent-teams.json`) keeps `{ id, host, serverPid, window, task?, names, createdAt }`. The pure function `teamAllows(team, request, tasks)` in `shared/agent-messages.ts` answers for a launch, an opening message and a message between two open windows. It is checked by window and tmux server, so it never passes to another window with the same name, and D3 does not carry it over. It ends when the card is done, with a tmux restart, or when the owner revokes it. Only direct children are covered: an agent that opens its own agents asks for its own permission, so one approval never spreads down a tree.

**Consequences.** After a tmux restart the owner approves once more. The decision reaches the hub only from the panel's session (`agentDecide` with `team`); `AgentDecideRequest`, which the notification's buttons use, still takes only accept and reject. No route that an agent token opens can grant, extend or read a permission.

### D5. A message that opens a window offers the team permission in place of «Permitir siempre»

Four decisions do not fit in one row at 320 px, and a rule between two spaces is the wrong grant for «this agent opens others». The card of a message to an open window keeps «Permitir siempre». Existing rules keep accepting openings as today.

Granting it accepts the sender's other waiting openings that it covers, so an orchestrator that launches five asks once.

### D6. Openings by message under the permission wait for room

A message that opens a window skips the limits today, which is safe while the owner approves each one. Under the team permission nobody does, so `openWindow` first asks `roomOn(host)`, a pure function taken out of `planQueue` and shared with it. Without room, the message stays `accepted` with `waiting: <reason>`, and the messenger tries again when the board changes. Messages accepted by the owner or by a rule keep today's behaviour.

### D7. A launch is its own record until it is accepted, then a task

**Context.** Before the owner decides, a launch behaves like a message: «Pendientes», push, expiry, `status`. After that it is a task.

**Decision.** `AgentLaunch` lives in `agent-launches.json`, with ids from the same counter as the messages, so `status <id>`, `reply <id>` and the decision routes take one number with one meaning. `AgentMessageStore` gives the counter. Once accepted, the record keeps the task's id and the task holds the state.

**Consequences.** Putting launches in `agent-messages.json` was ruled out: a hub of an earlier version, after a rollback, would take one for a message and open its window. For the same reason, tasks with `origin.kind: 'agent'` go to `agent-tasks.json`, as session cards have a file of their own. A rollback leaves both files unread and harmless. The shared counter is written with `agent-messages.json`, whose `nextId` an earlier hub already respects.

### D8. A launch always goes through the queue

An accepted launch is added to the Inbox, never launched directly, whoever accepted it. `planQueue` stays the only place that enforces the limit. With room it starts within the same pass, so the owner sees no difference. The error or waiting reason of the task is what `launch` and `status` print, translated to English in the hub.

`AgentLauncher` is a new module, `server/src/agent-launcher.ts`. It holds the checks, the decisions and the notices to the launching agent. The board does not know about approvals.

### D9. An agent cannot skip permissions, by construction

`parseLaunchRequest` refuses `skipPermissions` with 400 instead of ignoring it, and `addFromAgent` sets it to `false` itself. `parseTaskRequest` still refuses the origins `agent` and `session`, so neither the panel's route nor the extension's can forge one.

### D10. Folders are named, never given as paths

`launch` takes the name `machines` prints: `shop`, or `projects/shop` for a subfolder of an added folder. The hub resolves it against the machine's `ProjectList`. A path, `..` or an unknown name is a 404, so an agent cannot reach outside what the owner added. `GET /api/agents/machines` shows names, never the absolute paths.

### D11. The orchestrator's notice replaces the owner's, and marks the turn as seen

`Notifier` has two ways to a finish notice: the kit's (`onScriptNotify`) and the fallback of a state change (`onTransition`). Both ask `FamilyNotices` (`server/src/family-notices.ts`) before sending, once per finished turn.

- It writes with the messenger's `notify`: `pasteIntoBox()` under `PaneLocks`, only into an empty box, checked again right before.
- Finished children wait in a list per orchestrator, so one notice names them all. A child that works again leaves the list.
- Once written, `markTurnsSeen()` runs on the child. That is what moves its card from «Te esperan» to «En reposo», with no new state.
- If it cannot write it in 10 minutes, or at once when the orchestrator's window is gone or its machine is not connected, the notice goes back to `Notifier`, which applies mute, quiet hours and the rest as always.

A turn the owner already saw, at the terminal or in the panel, is still told to the orchestrator, which has not seen it. The notice does not wait for the orchestrator to end its turn: the agent queues what it gets while it works.

The list is in memory. If the hub restarts, the turns not told are still unseen, and the owner sees them on the board.

The text is `[twb] The agent you opened in window "tests" (mac:%2, session "shop") finished its turn.` It holds only names twb already checks with `pasteSafe()`. It never quotes the child, so a child cannot put words in the notice.

### D12. An orchestrator's finished turn is held while its agents work

An orchestrator that ends its turn to wait would send one push per agent that finishes. The hub already holds a finish notice while Claude Code has background tasks; a family gets the same treatment. Only agents that work or launch hold it: one in «En cola» may wait for hours. A notice of D11 still to be written and a window being opened for a message of the family hold it too, since both are about to wake it. An agent that has agents of its own is told to its orchestrator once its family has been quiet for that same minute. When none works, the hub waits one minute for the orchestrator to start a turn (the notice of D11 usually wakes it) and then sends it.

The check with real agents found two cases where the owner got a push too many, so they hold it too:

- **A turn that ends with text waiting for Claude Code.** It keeps what is typed while it works and takes it the moment the turn ends, so another turn follows at once, and no hook says so: `UserPromptSubmit` runs when the text is queued. Its transcript does: it notes each text queued and each one taken (`queue-operation`), and at the `Stop` the ones waiting are still there. The kit reads it and takes that `Stop` for a pause, as it does with background work: the pane stays 🔨 and nothing is sent. It holds for every Claude Code pane, an orchestrator or not, and for what the owner types too. Over 1,214 real ends of turn, the kit's own function took for a pause 34 of the 35 that another turn followed at once, and three whose text was read later; the one it missed is a finish, as today. A first version held the push on the hub for one minute instead: a second turn with no tool and longer than that still gave two pushes, and a single one came a minute late. A queued command (`/model`) may start no turn, so it does not count; whatever the transcript does not make clear is a finish, as today. Antigravity and Copilot CLI keep no such note that the kit reads.
- **An opening that waits for the owner's decision.** Its own push already asked for the owner. Any decision, or its expiry, ends the wait.

The card shows the finished turn from the start. An owner who looks at the board sees it before the push arrives. The cost is that a question an orchestrator writes as plain text, without its question tool, reaches the phone later.

### D13. One board filter, in the panel

`boardFilter` is a signal of `taskBoard.ts`: `{ kind: 'family', root }`, `{ kind: 'project', repo }` or null. `filterTasks()` in `shared/board.ts` runs before `boardOrder()`, so columns, tab counts and the jump over who waits follow without code of their own. It is not saved: a board that opens half empty would hide work. On the phone it is one step of the back button, below an open detail.

### D14. A card knows its repository through the git scan

`gitScript` also prints the URL of the `origin` remote. `remoteRepo()` in `git.ts` turns it into `github.com/acme/shop`, the same for `ssh` and `https`, with no credentials and for any host (`parseRemote` knows only GitHub and Bitbucket, and gives no host), and the board keeps it as `BoardTask.repo`. For an `ssh` remote of any host but the three public sites, the hub then asks that machine, with `ssh -G`, which host its SSH configuration gives it, and a name of GitHub, GitLab or Bitbucket counts as that site. `ssh -G` runs the `Match exec` commands of that configuration and may look a name up, so it goes in a command of its own, after the scan and with a short limit, and the hub remembers the answer for each machine and host, a failure included, for an hour: a slow configuration never costs the scan, nor is it run every 15 seconds; a server of the owner's keeps the name written, since its address may change from one machine to another. Two names are compared without case (`repoKey()`), as those sites do. A queued task gets it from a scan of its folder when it is added or edited. The header shows `acme/shop`.

### D15. A space opened for an agent goes below its family's

`SpaceOrder` gets `placeAfter(space, parentSpace)`, called when the opening of a new space is recorded: right below the orchestrator's space and the ones already placed for it there. It runs once, when the space opens. The owner's later moves are never undone. A place that waits for that name after a tmux restart wins.

### D16. The command's options have one order

The permission hook decides with a regular expression over the whole line, so the form is narrow: `launch <machine> '<folder>' '<title>' [--worktree '<name>' [--base '<branch>']] [--agent <id>] <<'END'`. Names go in single quotes and the prompt in a quoted here-document, as in `send`. Antigravity and Copilot CLI reuse the same function and gain it at once. The command refuses any other order with a message that shows the right one.

### D17. No command that waits

`list` gives the states and the notice of D11 wakes the orchestrator. A command that blocks would hold its turn for as long as the child works.

### D18. The kit refuses the direct way and names the right one

The start sentence is advice, and an agent can ignore it. The `PreToolUse` hook already reads every command, so `refuse_direct_agent()` in `tmux-window-title.sh`, beside `allow_agent()`, answers `deny` with a reason that names `twb-agent.sh launch`. The agent corrects itself and the owner is not asked. The owner chose this over advice alone and over a question each time.

- It judges only the program each command runs, after removing here-documents, and what `ssh` or `tmux` gets as the command to run. A word in a quoted text of any other program never counts.
- When in doubt it does not refuse. It is a guide for agents that mean well, not a security barrier: a script or a variable gets past it.
- `--resume`, `--continue` and their short forms pass, since `launch` resumes nothing. So do the forms that print and end, and any tmux server named with `-S` or `-L`.
- Without an agent token it does nothing, because `launch` would not work.
- `agy-hook.sh` and `copilot-hook.sh` pass the refusal on in their own format. Today they only pass on an approval, so the task checks with each real agent that it obeys a refusal. Where one does not, the start sentence is all it gets, and the spec is corrected before the review.

### D19. No orchestrator mode: the owner's words and a skill do it

The owner already asks for it in plain words, and that has to be enough. A button or a command to declare an orchestrator would be one more thing to remember. A skill fits: its description is always in view and its text loads only when it is needed. The owner can also type its name.

- The text lives once, in `host-kit/skills/twb-orchestrate/SKILL.md`, in English with Spanish words of asking in its description. `twb-agent.sh help` prints its body after the commands, for an agent without skills.
- `install.sh` copies it to the skills folder of Claude Code (`$CLAUDE_DIR/skills`), Antigravity (`~/.gemini/config/skills`) and Copilot CLI. The first is known; the other two are checked with the real agent before they are written. A copy and not a link, because an owner may share those folders between machines whose clones live in different paths. For the same reason the skill never holds the path of `twb-agent.sh`: it uses the one the start sentence gives.
- A line in the file marks it as the kit's. The installer replaces or removes only a file with that line, and `--skip-claude` skips it.

- The finish notice (D11) says that a turn ended, never what was done. So the skill tells the orchestrator to ask, in each prompt, for a short report with `reply`.
- A worktree named by the repository's convention (`feature/42-…`) makes the board link the issue by itself, as it does for any branch with a number. `launch` needs no option for issues.
- The skill says to end the turn instead of asking `list` in a loop.

### D20. The hub chooses the machine, the agent decides when to ask

**Context.** The owner does not want to name machines: the agent should offer them, or launch where it sees best when there is no doubt.

**Decision.** The order is a pure function, `rankMachines()` in `shared/board.ts`, over what the hub already has: the tasks and limit of each machine, the reasons `planQueue` gives not to start, the last `MachineStats`, and the folders with their repository (D14). `launch auto` takes the first machine that fits when the launch arrives, counting the launches that wait, so several in a row spread out. The machine does not change afterwards: the owner approves what the card shows.

The hub has no opinion on what a job needs. That is the agent's: the skill lists the cases in which it asks, and in the rest it launches.

**Consequences.** Every orchestrator chooses the same way and the choice has tests, where a model weighing percentages would not. The load is a reading of a moment: a machine about to get busy looks free. The hub reads the load only while the panel shows some of its values; without it, tasks and limits decide.

### D21. The side list hangs a family without changing the order

**Context.** The owner tried the branch and missed the teams in the side list. A block apart from «Espacios» was turned down. Of four versions of the list shown as a page, the owner chose this one, with whole numbers on every window.

**Decision.** `shared/space-teams.ts` is a pure function over `listSpaces()` and the board's tasks. It answers the cards to draw: each with its windows, the rows that hang from each one, and its foot lines. The hub's order and numbers do not change, so shortcuts, search, the windows view and the kit know nothing about it.

- A window's card on the board is the open one, else the one in «Hechas». A window hangs from the nearest ancestor whose window is in the list now, following `parent.task` with a guard against cycles. With none, it stays in its space.
- Rows that hang go by the number of their space and then their window's.
- Only the row at the top of a tree has the line, which counts every row below it; the foot line of another space names that same row, which is where the owner finds the windows. The number of windows in the header of a folded space counts those that hang elsewhere, since its foot lines are hidden.
- The line of a team counts the rows below it. An agent in the queue has no row, and one on a machine that stopped answering keeps its row only while the list keeps that machine's spaces. The board still shows both.
- The fold is a list of card ids in the device's preferences. An id whose card has left the board is dropped when the list is written.
- The list shows some places and hides others, so dragging and the menus speak in shown places and `shownPlace()` and `menuPlaces()` in `shared/list-order.ts` turn them into places of the whole order: before the next shown one, or last. Its own place and the next one move nothing.
- A row that hangs is not dragged: its place is its parent's. Its menu has «Separar» where the others have «Subir» and «Bajar» and, when its space has no card, that space's entries.

**Consequences.** A list with teams reads «1, 2, 5»: the numbers in between are on the rows that hang. Alternative considered: moving the spaces of a team next to each other in the order. It moves what the owner placed, and a space may hold windows of two teams.

### D22. A number is an address for one moment

**Decision.** `parseSpaceNumber()` and `atNumber()` in `shared/space-order.ts` read «4» and «4.3» and find them in `listSpaces(order, hosts)`, the same function that numbers the panel. The hub resolves the number when the request arrives and from then on works with what it already keeps: the machine and pane of a message, the machine, folder and session name of a launch.

- The answer names the machine and the space, and the window of a message or the folder of a launch, so the agent and the owner see who it was. The kit already prints them. Once the launch opens, `space` is the one its window opened in.
- A launch in a space becomes the machine and folder of any other launch plus `space`, the session's name, on the launch and on its task. `launchTask` already opens a window of a session in a folder. If no session has that name by then, closed or renamed, the folder opens its own: a window named in a message is found by its name too.
- The folder comes from the ones the owner added, so a launch by number reaches nowhere a launch by name does not. By name first; else the added folder that holds the folder of the space's panes, when they agree on one. Panes outside every added folder do not count.
- `list` gains `num` in each agent, `you` for the caller and `spaceNums` beside `spaces`. `spaces` keeps its form, because older kits read it.
- `send` tells a number from an address by its form: an address has a colon.

**Consequences.** A number the owner said a minute ago may name another agent now, if the list moved in between. The skill tells the agent to check in `list` that the number is who the owner means when the owner also gave a name.

## Risks / Trade-offs

- **An orchestrator fooled by malicious text opens agents** → only in the owner's folders, within the machine's limit, at most 20 waiting, never without permission prompts, each one in «Actividad», and the permission ends with the card. The owner accepted what is left.
- **Agents that finish many short turns write many notices to their orchestrator** → notices waiting for the same box are one. Each still costs the orchestrator a turn.
- **The owner misses a finished turn** → the push is dropped only after the notice is written. Every other path ends in `Notifier`.
- **Two paths report the same finished turn** → `FamilyNotices` keys it by pane and turn, as `Notifier` does now. A test covers both orders.
- **Agents keep opening others with `ssh` or `tmux`** → the start sentence tells them not to and the kit refuses it (D18). One that still gets past shows as today, without a family.
- **The agent launches where the owner would not have** → it says where each one went, the owner can name machines or lower a machine's limit, and a queued launch can be edited.
- **The kit refuses a command it should not** → the forms are narrow, the tests hold the ones that must pass, and the reason tells the agent what happened, so it can tell the owner.
- **Another branch works on the launch dialog** (`feature/shared-launch-dialog`) → this change adds `addFromAgent` beside `add` and touches neither the dialog nor `launchTask`'s request, so a conflict stays small.
- **`Notifier`, `AgentMessenger` and `TaskBoard` now need each other** → `index.ts` builds them in today's order and passes functions, not instances. This is wiring: the tasks hold a boot smoke test.
- **A number names another agent because the list moved** → it is resolved when the command runs, the answer names the window, and without a permission the owner sees that name on the card before it is sent.
- **An agent disappears from where the owner looks for it** → its number does not change, its space's card says how many went and with whom, and «Separar» brings it back.

## Migration Plan

- Nothing to migrate. Missing files are empty stores; cards without `parent` or `repo` are as today. Families start with what is opened after the update.
- The kit reaches the machines with the release. Until then their agents form families through messages and have no `launch`.
- Rollback: an earlier hub ignores the three new files and the unknown fields. Launches in the queue are not shown until the hub is updated again.
