# Proposal

## Why

When one agent splits a job among agents it opens in other spaces and machines, the owner sees unrelated cards scattered over the board, gets a notice from each one and approves each opening by hand. twb already knows which agent opened which, so it can show and handle them as one family without asking the owner to organise anything. The owner asked for it in the chat; there is no GitHub issue.

## What Changes

- **Families, with nothing to set up**. When twb opens a window for an agent's message or launch, the new card keeps which agent opened it. The orchestrator's card lists its agents and their states, and each of their cards names the agent that opened it.
- **Board filter**. Touching either end shows only that family. A second filter shows one project: the cards whose repository is the same, on any machine.
- **Side list**. The agents an orchestrator opened hang from its row in «Espacios», on whatever machine they run, joined by lines, and leave their own space's card. A line folds the team and says its states. No new block and no new order: each row shows its number and its machine. A space that twb opens for an agent goes next to that agent's space instead of last.
- **Whole numbers**. Each window's row shows its space's number and its own («2.3»). That number names an agent or a space in the owner's words: `twb-agent.sh send 4.3` and `launch --space 3` take it, and `list` prints it.
- **«Separar»**. The one manual action: it takes a card out of its family.
- **Team permission**. The card of an opening that waits for the owner offers «Permitir a su equipo». From then on that orchestrator opens agents, and exchanges messages with the ones it opened, without asking, only in the folders the owner added and within each machine's limit. It ends with the orchestrator's card, and «Ajustes» revokes it.
- **End-of-turn notices go to the orchestrator**. When an agent it opened finishes, twb writes the orchestrator a one-line notice and the owner gets none. If the orchestrator cannot be told, the owner is. Questions and permission requests always reach the owner.
- **`twb-agent.sh launch`**. An agent launches another one with a folder, a title, an optional new worktree and an optional agent. The launch is a task of the board: with the machine at its limit or the queue paused it waits in «En cola», and the command says so. `twb-agent.sh machines` prints where it can launch, the best place first by free room and load, and `launch auto` lets twb choose.
- **The skill `twb-orchestrate`**, installed by the kit. The owner asks for work in parallel in plain words; the agent chooses the machines, launches, and asks only when in doubt.
- Agents learn from the sentence they get at start that they should open other agents through twb, so the families form by themselves. When one tries it with `ssh` or `tmux`, the kit refuses the command and names `launch`.

### Contract changes

- `BoardTask` gains optional `parent` and `repo` fields, and `TaskOrigin` a new kind, `agent`.
- New `AgentLaunch` and `AgentTeam` types; `AgentDecision` gains `team`; the `by` of messages and activity events gains `team`.
- New routes for agents: `POST /api/agents/launches`, which takes a machine and a folder or the number of a space, and `GET /api/agents/machines`. `GET /api/agents` and `GET /api/agents/messages/:id` only gain fields. The `to` of `POST /api/agents/messages` also takes a number.
- New route for the panel: `POST /api/tasks/:id/separate`. New WebSocket messages for waiting launches and team permissions.
- New data files: `agent-launches.json`, `agent-teams.json` and `agent-tasks.json`. No existing file changes its format and no migration runs.
- No environment variable changes.

## Capabilities

### New Capabilities

- `agent-families`: which agent opened which, how the board and the side list show it, the team permission, and who hears of a finished turn.
- `agent-launch`: the command an agent launches another agent with, its approval, its place in the queue and what the agent is told.

### Modified Capabilities

- `agent-messaging`: the team permission as a way to accept a message, the decisions on one that opens a window, and the forms that run without a prompt.
- `task-board`: a new origin, «Separar» in the card's menu, and the project filter.
- `push-notifications`: more reasons to hold a notice back, named in the log, the notice of a launch, and a finish that waits while Claude Code has text to read.
- `list-order`: where a space that twb opened for an agent goes, and moving spaces and windows in a list where some hang from an orchestrator.
- `settings-screen`: the row «Mensajes entre agentes» shows how many permissions it lists, which its text left out.
- `space-list`: the agents an orchestrator opened hang from its row, each window shows its whole number, and «Pendientes» counts and shows the launches that wait for the owner.
- `agent-mascots`: the number over the mascot of a window's row is the whole one («2.1»), in a wider, nearly opaque label.
- `window-title` and `agent-providers`: the kit's hooks also refuse an agent opened around twb, and Copilot CLI's folder holds the kit's skill.

## Impact

- **server**: the shared rules (`shared/board.ts`, `shared/agent-messages.ts`, `shared/space-order.ts`), `board.ts`, `agent-messenger.ts`, `agent-store.ts`, `notifications.ts`, `space-order.ts`, `git.ts` and the wiring in `index.ts`.
- **web**: «Espacios», its dragging and its menus, the board, its cards and details, «Pendientes» and «Ajustes › Mensajes entre agentes».
- **host-kit**: `twb-agent.sh`, the new skill and its installation in `install.sh`, and the permission forms, the refusal and the start sentence of `tmux-window-title.sh`, with `agy-hook.sh` and `copilot-hook.sh`. It reaches the machines with a release; an older kit keeps everything it has today.
- **browser-extension** and **stream-deck-plugin**: no change of behaviour. They import `shared/`, so their typecheck and tests run.
- **External services**: none new.

### Non-goals

- Named groups, adding a card to a family by hand, or a block of families apart from «Espacios».
- A fixed number for each agent: the numbers follow the list, as today.
- Recognising agents opened with `ssh` or `tmux` directly, by the owner or by a script: nothing reliable says who opened them.
- One tmux session spanning several machines: tmux cannot do it.
- Letting an agent choose to skip permissions, or launch in a folder the owner did not add.
- A command that blocks until an agent ends: the notice to the orchestrator does that job.
- Messages between two agents of the same orchestrator without asking.
