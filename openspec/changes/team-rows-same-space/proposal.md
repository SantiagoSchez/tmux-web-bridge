# Proposal

## Why

In the side list, the agents that another one opened hang from its row, and each row repeats its machine and its space. When they run in the very space of the agent they hang from, as a team launched with worktrees often does, every row says again what the head of the space already says, and the names of the agents lose the room those words take.

There is no GitHub issue: the owner asked for it in the chat, first for the machine and then for the name of the space.

## What Changes

- **A row in the space of the agent right above it says neither machine nor space.** In the side list it has no machine badge, and its second line starts at its branch or folder, with no «·» left alone. The space's name goes with a single machine too, where there were no badges.
- **Any other row stays as it is**: an agent on another machine, or in another space of the same machine, keeps both. It is compared with the agent it hangs from directly, not with the top of the team, and by the identity of the space, so two spaces with the same name are different.
- **The name of the agent takes the room of the badge**, in the detailed and the compact list, with a mouse and on a touch screen.
- **On the board, the rows of a team follow the same rule for the machine**, on the card of the orchestrator and in «Sus agentes» of its detail. Those rows never showed the space.
- **On hover, a row that hangs goes on telling its space and its machine**, as now.

## Non-goals

- The gap of an agent that left its team for a card of its own: it does not say its machine today, so the rows under it keep theirs, in any space.
- The number of a row, which still starts with the number of its space.
- The machine and the space on the cards of the board, in the head of a detail, in «Pendientes», in the search and in the grid.
- The name of a one-window space in its own row, which is the name of the space itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `space-list`: a row that hangs carries its machine's badge and the name of its space only when it is in another space than the agent it hangs from.
- `agent-families`: a row of a team says its machine only when it is in another space than the agent on the line above, or that line does not say it.

## Impact

- **Layers**: `server`, for the pure rules in `shared/space-teams.ts` and `shared/board-teams.ts` with their tests in `server/src/`, and `web`, for the side list, the teams of the board and their browser tests. The hub's own code does not change, nor do `browser-extension`, `stream-deck-plugin` and `host-kit`.
- **Contracts**: none change. No API route, message, stored data or environment variable is added, changed or removed.
- **External services**: none.
