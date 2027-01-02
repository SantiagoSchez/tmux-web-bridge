# Design

## Context

See proposal.md for the motivation.

- The side list draws what `spaceCards()` (`shared/space-teams.ts`) returns. Each row that hangs is a `TeamRow` with its own `ListedSpace` (machine, space and number). `WindowEntry` (`web/src/components/Tree.tsx`) draws the badge on every row with `hang` and passes the name of its space to `WhereLine`. Neither knows the space of the row above.
- The board draws the `TeamNode` trees of `boardPlaces()` and `agentRows()` (`shared/board-teams.ts`) with `Lines`, `AgentRow` and `AgentGap` (`web/src/components/Family.tsx`). `AgentRow` always writes the machine, also with a single one. It never writes the space.
- The CSS that makes room for a badge on a touch screen asks for it with `:has(.machine-badge)`.

## Goals / Non-Goals

**Goals:**

- One rule for the list, decided in `shared/` and tested without a browser, and the same one on the board.
- What a row leaves out is always in view on a line above it.

**Non-Goals:**

- New styles: a row without its badge is laid out as the rows that never had one.
- A setting to bring the repeated words back.

## Decisions

### D1. A row of the side list knows whether its machine and its space are those of the row above

`TeamRow` gets two flags, each against the window it hangs from directly: `sameMachine`, whether both are on one machine, and `sameSpace`, whether both are listed in one space. `rowsUnder` sets them from the two `ListedSpace` it already holds: the first by the id of their machine, and the second by being the same object, which the windows of one space share. So names never count, two machines with a space of the same name differ, and a window linked into several spaces counts in the first that lists it, the one its team shows in.

`WindowEntry` draws the badge of a row that hangs only without `sameMachine`, and passes the name of its space only without `sameSpace`. The row of a one-window space never has the second: the agent it hangs from has a window of its own, in another space.

Alternative: one flag, the space, for both, as the first version did. Rejected by the owner after trying it: a row in another space of the same machine says again the machine that the rows above say.

Alternative: pass the machine and the space down `Team` and `Branches` and compare them in the component. Rejected: only a browser test could reach the rule.

### D2. The rule looks at the row it hangs from, not at the top of the team

An agent that «api» opened on the machine of the orchestrator, with «api» on another one, keeps its badge although the head of the card names that machine: under «api», a row that says nothing reads as being where «api» is. By the same reading, what a row leaves out is found by going up from agent to agent until one says it, and the row at the top is under the head of its space, or is the only row of it, which carries the badge. A sibling just above does not count: two agents on another machine both carry its badge, since neither hangs from the other.

### D3. On the board, a row compares its machine with that of the line above

`AgentRow` writes the machine when `BoardTask.host` is not that of the line above. No window is needed for it, so an agent in the queue, or with its window lost, follows the rule like any other.

`Lines` passes to each row the card on the line above when that line says its machine or leaves it out by this same rule: the card that holds the team, the agent of the detail, or a row. A gap does neither, so it passes none and the rows under it say theirs. A row with neither machine nor branch has no last line, so that no empty one takes height.

The first version compared the spaces of the two windows here too, with `sameSpace()` in `shared/board-teams.ts`. Nothing needs it now, and it goes with its tests.

### D4. The tip of a row does not change

`windowTip` goes on receiving `space` for every row that hangs, so its space shows whole on hover, with its machine when there are several. It is the only place left that writes both for a row that says neither.

## Risks / Trade-offs

- [A row whose line above scrolled out of view says neither its machine nor its space] → In the side list its number starts with that of its space, and the tip says both. On the board, the detail of the agent says its machine.
- [On the board a row in another space of the same machine says nothing of its space] → Those rows never named the space, and the detail does.
