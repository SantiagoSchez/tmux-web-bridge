# Proposal

## Why

In the side list, the agents that another one opened hang from its row, and each row repeats its machine and its space. When they run on the machine of the agent they hang from, and often in its very space, as a team launched with worktrees does, every row says again what the rows above already say, and the names of the agents lose the room those words take.

There is no GitHub issue: the owner asked for it in the chat, first for the machine and then for the name of the space. They tried a first version, which decided both by the space, and asked to decide each on its own: an agent in another space of the same machine still repeated the machine.

## What Changes

- **A row in the side list has the badge of its machine only when it is another than that of the row above**, whatever the spaces.
- **It has the name of its space only when it is another than that of the row above**, also with a single machine, where there were no badges. Without it, the second line starts at the branch or the folder, with no «·» left alone. Spaces go by their identity, so two with the same name on two machines are different.
- **So an agent in another space of the same machine says its space and not its machine, and one on another machine says both.** The row above is the one of the agent it hangs from directly, not the one at the top of the team.
- **The name of the agent takes the room of the badge**, in the detailed and the compact list, with a mouse and on a touch screen.
- **On the board, the rows of a team follow the same rule for the machine**, on the card of the orchestrator and in «Sus agentes» of its detail, an agent in the queue included. Those rows never showed the space.
- **On hover, a row that hangs goes on telling its space and its machine**, as now.

## Non-goals

- The gap of an agent that left its team for a card of its own: it does not say its machine today, so the rows under it keep theirs, on any machine.
- The number of a row, which still starts with the number of its space.
- The machine and the space on the cards of the board, in the head of a detail, in «Pendientes», in the search and in the grid.
- The name of a one-window space in its own row, which is the name of the space itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `space-list`: a row that hangs carries its machine's badge only on another machine than the agent it hangs from, and the name of its space only in another space.
- `agent-families`: a row of a team says its machine only when it is another than that of the agent on the line above, or that line does not say it.

## Impact

- **Layers**: `server`, for the pure rule in `shared/space-teams.ts` with its tests in `server/src/`, and `web`, for the side list, the teams of the board and their browser tests. The hub's own code does not change, nor do `browser-extension`, `stream-deck-plugin` and `host-kit`.
- **Contracts**: none change. No API route, message, stored data or environment variable is added, changed or removed.
- **External services**: none.
