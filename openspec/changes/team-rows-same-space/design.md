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

### D1. A row of the side list knows whether it is in the space of the row above

`TeamRow` gets `sameSpace`: whether its window is listed in the same space as the window it hangs from directly. `rowsUnder` sets it by comparing the two `ListedSpace` it already holds, which are the same object for the windows of one space. So names never count, two machines with a space of the same name differ, and a window linked into several spaces counts in the first that lists it, the one its team shows in.

`WindowEntry` draws the badge of a row that hangs, and passes the name of its space, only without `sameSpace`. The row of a one-window space never has it: the agent it hangs from has a window of its own, in another space.

Alternative: pass the machine and the space down `Team` and `Branches` and compare them in the component. Rejected: only a browser test could reach the rule.

### D2. The rule looks at the row right above, not at the top of the team

An agent that «api» opened in the space of the orchestrator, with «api» in another one, keeps its badge although the head of the card names that machine: under «api», a row that says nothing reads as being where «api» is. By the same reading, what a row leaves out is found by going up from row to row until one says it, and the row at the top is under the head of its space, or is the only row of it, which carries the badge.

### D3. On the board, a row compares the space its window is in now with that of the line above

`sameSpace(a, b, machine)`, in `shared/board-teams.ts`, takes two cards and the snapshot of the machine of the row, and says whether both windows are in one space: the same machine, the same tmux server and the same tmux id of the space. The space of a window is the one `taskWindow()` finds it in, as the card and the detail name it, and the one kept in `BoardTask.window` when the machine does not answer or the window is not there. The kept one alone would not do: the hub refreshes it for the card of a session, while that of a launched agent, the usual one in a team, keeps the space it opened in, although its window may have been moved to another with tmux. It is false for a card with no window yet (in the queue), with its window lost, or with no known server: where the space is not known, the row says its machine.

`Lines` passes to each row the card on the line above when that line says its machine or leaves it out by this same rule: the card that holds the team, the agent of the detail, or a row. A gap does neither, so it passes none and the rows under it say theirs. A row with neither machine nor branch has no last line, so that no empty one takes height.

Alternative: have the hub refresh the space of launched cards as it does with sessions. Rejected: it changes what the hub stores and sends for something the panel already has in the snapshot it draws from.

Alternative: leave out the machine whenever it is that of the line above, whatever the space, since the rows of the board do not name spaces. Rejected: the owner asked for one rule, and a team would read differently in the list and on the board.

### D4. The tip of a row does not change

`windowTip` goes on receiving `space` for every row that hangs, so its space shows whole on hover, with its machine when there are several. It is the only place left that writes both for a row that says neither.

## Risks / Trade-offs

- [A row whose line above scrolled out of view says neither its machine nor its space] → Its number starts with that of its space, and the tip says both.
- [The space kept for a window that is gone can be old] → The server and the machine are compared too, so the machine left out is always the right one.
