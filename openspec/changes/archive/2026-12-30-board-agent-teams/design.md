# Design

## Context

See proposal.md for the motivation and the specs for the behaviour. What the code does today:

- `shared/board.ts` holds the rules of the board. `settleColumns` says in which column each card is shown, `boardOrder` puts the cards of each column in order, and `familySummary` gives the flat list of «Sus agentes».
- `web/src/boardSettle.ts` runs `settleColumns` in an effect. When a card changes column it calls `beforeCardsMove` (`web/src/boardJump.ts`), which measures the page before `shownCards` changes, and the jump starts after the render.
- `web/src/components/Family.tsx` draws the lines of a family on the card and in the detail, and «Abierto por».
- `ChangeLines` (`web/src/components/Tree.tsx`) writes `changeLine` in the four places that show a change: a row of the side list, a card of «Pendientes», the card of a task and its detail.
- `shared/space-teams.ts` and `Team` of `Tree.tsx` draw the team of the side list. They work on windows, not on cards.

Everything is drawn by the panel from what the hub already sends:

```text
hub ── tasks, hosts ──▶ taskStates ──▶ settleColumns ──▶ boardPlaces ──▶ columns (own cards)
                                       (column of each)   (card or row)     └─▶ team of each card (rows, gaps)
                                                               │
                                                               └─ a place that changes ─▶ beforeCardsMove ─▶ jump
```

## Goals / Non-Goals

**Goals:**

- One pure function decides where each agent is drawn, tested without a browser.
- The jump between a row and a card uses the code of the jump between two columns, with its limits.

**Non-Goals:**

- Sharing components between the team of the side list and the one of the board. One draws windows and the other tasks, and they share the mascot, the words of the states and the bar.
- Changing `settleColumns` or what the hub stores.

## Decisions

### D1. One pure function says where each agent of the board is drawn

`boardPlaces(tasks, shown, states)`, in the new `shared/board-teams.ts`, takes the tasks the filter leaves, the settled column of each and, for a task that has none yet, its state. It returns, for each one, `{ in: 'column', column, gapIn }`, with the card that keeps its gap when it left a team, or `{ in: 'team', card }`, and the tree of rows and gaps of each card that holds a team. It walks each family from its top:

1. A task with no orchestrator among those tasks, or in a loop of orchestrators, has its own card.
2. With `K` the card that holds the walk and `c` an agent below it: when `K` is in «Hechas» and `c` is not, `c` gets its own card, `K` gets a gap, and the walk goes on below `c` with `c` as the card that holds.
3. When `c` is in «Te esperan», `c` gets its own card and `K` a gap, and the walk goes on below the gap with `K` still as the card that holds.
4. Otherwise `c` is a row of `K`.

The agents of one orchestrator go by `addedAt`, and by id on a tie.

It uses the settled column, not the state, so a state that lasts less than a second takes nobody out of a team, and a card in use stays where it is, with no rule of its own.

Alternative: mark in the hub which agents are out of their team. Rejected: it depends on the filter and on the settled column, which belong to each device.

### D2. Agents leave a team only towards «Te esperan», or out of a card in «Hechas»

The owner approved the first part: an agent that works stays in its team although its orchestrator rests. The second part avoids that agents at work are hidden in a closed card at the end of «Hechas», which leaves the board after 7 days. The gap stays in both cases, so the team keeps its full list.

Alternative: every agent in the column of its state, with a gap in its team. Rejected: it is today's board with gaps, and the owner chose to see the team together.

### D3. Columns count cards, and the header counts agents

`boardOrder` receives only the tasks with a card of their own for its columns, and goes on computing `waiting` from all of them. Who waits always has a card, except while it settles or its card is held, so the header, the arrows of the detail and «Te esperan» agree. An empty column says how many agents in its state are in teams, or «Trabajando» would say that nobody works while the header says that three do.

### D4. A jump starts when the place of an agent changes, not only its column

The effect of `boardSettle.ts` compares the places of before and after, both with the filter of now, and calls `beforeCardsMove` with those that change between two columns, from a team to a column, or from a column to a team. It no longer returns early when only the orchestrator changes, as with «Separar» or a tie that the hub records after the card appears. Two places in teams never jump: that agent goes with the card that holds it. A change of the filter moves nothing, as today.

`ColumnChange` becomes `PlaceChange`, a change between places. `planMoves` takes, for a row, the column of the card that holds it as the column in view or not, so the phone needs no rule of its own. `inTheAir` changes the count of a column only for the end of the jump that is a card.

### D5. A row out of sight lends its mascot's place to the line of its team

The mascot leaves from the row when it is drawn, from its mascot in the folded line when the team is folded, and from the head of the team when it is behind «Ver 2 hechos». It lands in the same places. A row takes the place of its gap at once and only its mascot is missing until it lands, because opening it as a card is opened left a hole in the team. When that place is scrolled out of the column, it is clamped to the edge, as today.

### D6. A press on a row holds the row and the card of its team

`pressed` becomes a list with both ids. If only the row were held, the card could change column under the finger. The element of an agent is found by `data-task` on a card or on a row, so the focus goes with the agent when it changes place.

A press on a gap holds its agent and the card of its team in the same way: the gap would become a row under the finger, and the press would do nothing. While it is there the gap keeps saying why its agent left, although it no longer waits, because a gap that got shorter would leave the finger on nothing.

### D7. The gap and the card find each other by the task's id

A function `showOnBoard(id, 'card' | 'gap')` goes to the tab on a phone, scrolls to the element, gives it the focus and marks it with an outline for 1.6 s. The rule that no column scrolls by itself holds: here the owner asks for it. Nothing has to be unfolded: a folded team keeps its gaps in view, and a gap is never behind «Ver 2 hechos». With reduced motion the scroll is immediate and the outline does not pulse.

### D8. The rows are buttons with no menu

A row is one button that opens the detail, where «⋯», «Separar» and «Ver ventana» are. A menu in each row would add a 44 px target to rows that nest inside a card, and a phone's card is 340 px wide. The row, the gap and the head are above the button that covers the card, as the links are.

The row also says the other agents of the window, as the card does («También en la ventana»), in one line of text with no mascots, because a row is one button. Without it, nothing on the board would say that one of them waits for the owner, since only the task's own agent takes it out of its team. The warnings of a launch stay in the detail.

### D9. The teams folded on the board are a preference of their own

`foldedBoardTeams`, by the id of the orchestrator's card, beside `foldedTeams`, which the side list keeps with the same ids. They are apart because the two views answer different questions: a team folded in the list to save room is one the owner may want open on the board. «Ver 2 hechos» is not stored: it goes back to hidden with a reload.

### D10. `ChangeLines` draws the bar, and the text of a change loses its progress

`shared/change-progress.ts` gets `changeParts(change, said)`, which returns the progress (`done`, `total`, `percent`) and the rest of the facts as text. `ChangeLines` draws from it a bar and the text beside it, so the four places and the rows of a team look alike. The window's tip is text and already takes its facts from `changeFacts`, so nothing uses `changeLine` any more and it goes.

The bar has one width everywhere (7em, or what is left in a narrower row), so that two bars one above the other can be compared. It is a `span` with `role="img"` and the label «7/23 (30 %)», not a `progress`, whose parts each browser styles in its own way. The number is written once, over the bar, in the colour of the text: the filled part is the accent mixed with the background, so the contrast is over 4.5:1 on both parts in the light and the dark theme.

### D11. One order of the states in the summary of a team

`familyCounts` gets one order for the board and the side list: who waits, who has finished, who works, who rests, then queued, not connected and done. Today the board starts with who works. The head of the team says first what needs the owner.

### D12. The mascots of a team stop when they are out of view

A moving mascot costs the main thread every frame. The team watches itself as a whole with `useScrolledOut`, apart from the head of its card, because a long team can be in view while the head is not. The rows of a folded team are not rendered, only its line of mascots.

### D13. One component draws the icon of a window

The four places that draw a window (`Tree.tsx`, `Palette.tsx`, `WindowView.tsx` and `Grid.tsx`) repeat the same `StateIcon` with the same properties, and three of them decide by themselves what to do with no state. They use one component, `WindowIcon`, beside `StateIcon` in `Mascot.tsx`: the `StateIcon` of the window when it has a state; the icon of a terminal when it has none and no pane runs an agent; nothing otherwise. The rule «no pane runs an agent» is a pure function of `shared/`, built on `agentOf`, tested from `server/src/`.

The icon is `IconTerminal` of `icons.tsx`, which the tab «tmux» of a window already uses, in the muted colour of the text. It is drawn inside the square box of the mascots, so the rules of the number over the corner and of the height of the rows hold with no change. It is an image named «Terminal», because it says what the window is.

An agent that has just started has no state for a moment. It shows nothing, as today, and not a terminal that would then change into its mascot.

Alternatives: a mascot with the shape of a terminal, in `shared/mascots.ts`. Rejected: the owner asked for an icon with no movement, and a mascot brings poses, palettes and the switch that turns them off. `StateIcon` drawing the terminal for every null state. Rejected: it also draws panes and spaces, where the owner asked for nothing.

## Risks / Trade-offs

- [The column «Trabajando» can show fewer cards than agents at work] → The header counts them all, and the empty column says where they are (D3).
- [A team of 20 agents makes a card longer than the screen] → It can be folded on each device, and the done ones are hidden.
- [An agent that asks often jumps out and back many times] → The second that `settleColumns` waits already filters what passes, and the limit of jumps at once applies.
- [The card of the orchestrator grows or shrinks when a row becomes a gap, and moves the cards below] → A gap is about as high as a row, and the cards below slide, as when a card arrives.
- [`boardJump.ts` finds cards by their class in several places] → D6 replaces them all by one lookup, and the browser tests cover a jump from a row and back.
- [Bars of the same change repeat in several rows, when the agents share a worktree] → It is what the text does today. It is the progress of the change, not of the agent.

## Migration Plan

No data changes. The hub serves the new panel with the release, and going back to the former one leaves an unused preference on the device.
