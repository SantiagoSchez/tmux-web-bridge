# Proposal

## Why

On the «Agentes» board, an agent that opened others shows them as lines of text at the end of its card, and each of those agents also has a card of its own in some column, away from its orchestrator. The side list shows the same team as a tree, with mascots and states. The owner cannot tell from the board how a team is doing.

The progress of an OpenSpec change is text too («☑ 7/23 (30 %)»), in the list and on the cards. Comparing several agents means reading each number.

There is no GitHub issue: the owner asked for it in the chat, and approved the design on a local HTML sample.

In the same places, a window where no agent runs shows nothing, so its row looks unfinished beside the others.

## What Changes

- **A team is drawn inside its orchestrator's card**: one row per agent, nested as they were opened, with its mascot, its name, its state and for how long, the progress of its change, its machine and its branch. Pressing a row opens the detail of that agent.
- **An agent in a team has no card of its own while it does not need the owner.** The counts of the columns count cards, so an agent that works inside a team is not in the count of «Trabajando». The header goes on counting every agent.
- **An agent that waits for the owner leaves its team.** When it asks, asks for a permission, finishes a turn nobody has seen, fails to launch or loses its window, its mascot jumps to «Te esperan» with a card of its own. Its row becomes a gap that says where it is and why. When it no longer waits, it jumps back to its row.
- **The gap and the card lead to each other**: pressing the gap shows the card, and pressing «Del equipo de plan» on the card shows the gap.
- **The team can be folded** on each device, down to its count and the mascots of its agents. The agents already done are behind «Ver 2 hechos».
- **An orchestrator in «Hechas» does not hide who goes on.** Its agents that are not done have their own cards, in the column of their state.
- **The progress of a change is a bar** in the side list, in «Pendientes», on the cards, in the rows of a team and in the detail, with «7/23» over it. The pull request, the review round and the blockers stay as text beside it.
- **An empty column says when its agents are in a team**, so that «Trabajando» does not say that nobody works while a team does.
- **A window with no agent shows the icon of a terminal** where a window with one shows its mascot: in the side list, in the window search, in the header of the open window and in the windows view. The icon does not move. Today the place is empty, or a «▸» in the search. The owner asked for it while the change was under review.

## Non-goals

- Changing the names «espacio», «agente» and «ventana» in the panel and in what is told to the agents: it is a later change.
- Changing how the side list draws a team, apart from the bars.
- Changing which agent opened which, the team permission, the notices between agents or the push notifications.
- Answering a question from a row of the team: the agent's card and its detail do it.
- Dragging an agent into or out of a team. «Separar» goes on doing it.
- An icon for a window with no agent in the header of a space, in the summary of a folded one, in the tabs of the panes, in the window's tip or on the board, which name the command or draw only agents.
- Bars in the header of an open window, in the window's tip and in the graph of a change, which keep the text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-families`: the card of an orchestrator holds its agents as rows; when an agent leaves its team, what is left in its place, and how the team is folded and filtered.
- `board-jumps`: an agent that leaves its team, or goes back to it, jumps like a card that changes column.
- `task-board`: the counts of the columns count cards, the text of an empty column and the progress on a card.
- `change-progress`: the progress is a bar in the side list, in «Pendientes» and on the cards.
- `board-sessions`: a window that another agent opened may be a row of a team and not a card, and that row says which other agents its window has.
- `agent-launch`: an accepted launch is in the team of the agent that launched it, in the queue and at work, and not on a card of its own.
- `agent-mascots`: a window with no agent shows the icon of a terminal.
- `change-graph`: the tab keeps the progress as text, which the list no longer shows.

## Impact

- **Layers**: `server`, for the pure rules in `shared/` and their tests in `server/src/`, and `web`, for the board, the side list and their browser tests. The hub's own code does not change, nor do `browser-extension`, `stream-deck-plugin` and `host-kit`.
- **Contracts**: none change. No API route, message, stored data or environment variable is added, changed or removed. The panel already receives all it needs in `BoardTask.parent` and `PaneInfo.changes`.
- **External services**: none.
- **On the device**: one new preference, the teams folded on the board. A device without it shows every team open.
