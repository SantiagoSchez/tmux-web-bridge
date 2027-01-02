# Design

## Context

See [proposal.md](./proposal.md) for the motivation. What shapes the approach:

- `expiredDone` (`shared/board.ts`) holds the rule of the 7 days: a done task is kept while its window is open with an agent or its machine does not answer. The condition is a closure inside it. `TaskBoard.remove` (`server/src/board.ts`) has a looser one: it refuses only an open agent.
- The filter and the column a card is shown in belong to each device. The hub knows neither, so it cannot know on its own what the owner has in view.
- `boardPlaces` (`shared/board-teams.ts`) says where each agent is drawn. A done agent under a done card is a row of it; under a card of another column it is a row there. `boardDrawn` (`web/src/taskBoard.ts`) has its result for the tasks the filter leaves.
- The column a card is shown in can lag behind its stage (`settleColumns`), so a card drawn in «Hechas» may have been reopened.
- The panel confirms what cannot be undone with the `confirm` dialog of `web/src/state.ts`.

## Goals / Non-Goals

**Goals:**

- One rule for what can leave «Hechas», read by the hub and by the panel.
- Nothing is removed that the dialog did not count.

**Non-Goals:**

- Joining the rule with that of a single «Quitar» (see D2).

## Earlier decisions

- `2026-12-06-tasks-board`, D10, stays: the origin is told when a task gets to Done, and nothing after that. Clearing tells it nothing.
- `2026-12-27-agentic-task-board`, D15, stays: the board has no maximum, and Done empties by itself after 7 days. Clearing brings that forward.
- `2026-12-30-board-agent-teams`, D2, stays in what this change uses: a card in «Hechas» hides no agent that is not done, which has a card of its own, so the card can leave without taking it.

## Flow

1. The panel works out, from `boardDrawn` and its machines, which shown tasks can leave. With any, it draws «Limpiar».
2. A press opens the dialog with that plan, which is fixed from then on.
3. Confirming sends `POST /api/tasks/clear-done` with the ids of the plan.
4. The hub removes, among them, those in Done that nothing holds, saves once and sends the board to every panel (`tasks`), as with any change.
5. It answers with the counts. The panel shows a notice only when something it asked for stayed.

## Decisions

### D1. The panel sends the ids it counted, and the hub decides among them

The request is `{ ids: string[] }` (`ClearDoneRequest`) and the answer `{ removed, open, offline }` (`ClearDoneResult`), three counts. The panel sends the tasks the dialog said would go, and not those it said would stay: an agent closed while the dialog is open must not take with it a task the owner was told stays. The hub checks each again, since its state may have changed, and ignores the ids it does not have or that are no longer in Done.

Alternatives considered:

- Sending the filter and letting the hub work out the tasks. Refused: the hub would need the rules of the filters of each device, and it would remove a task that got to Done after the dialog counted them.
- One `DELETE` per task. Refused: a save and a message to every panel for each, and a failure halfway leaves the list half cleared.

### D2. The rule is `doneHeld`, taken out of `expiredDone`

`doneHeld(task, machine)` in `shared/board.ts` says what keeps a done task: `'open'`, `'offline'` or `null`. `expiredDone`, the hub's `clearDone` and the panel use it. A single «Quitar» goes on accepting a task whose machine does not answer: there the owner has chosen that one, and it is the only way to remove a card of a machine that will not come back.

### D3. What is in view is the cards of «Hechas» and the rows of their teams

The rows go with their card, also when the team is folded: its head says how many agents it has, and the dialog counts them. If they stayed, each would come back as a card of its own in the column just cleared. A done agent in the team of a card of another column is in view in that column, not in «Hechas», and stays. A done card whose agent still works leaves, as after 7 days: that agent has its own card already, and `nameParents` keeps the name of who opened it.

A row that is held stays and becomes a card of «Hechas», which the dialog has told. A task drawn in «Hechas» whose stage is no longer Done is left out of the plan.

### D4. The plan and its texts are in `shared/board-clear.ts`

Plain functions: the plan (ids, how many are in teams, how many stay by reason), what the dialog says and the notice of the answer. They take the places of `boardPlaces` and need no browser, so they are tested from `server/src/board-clear.test.ts`, and `board-teams.ts` is not edited while PR #280 is open.

### D5. «Limpiar» is an action of the board with its own icon

It joins `TASK_ACTIONS` with a broom, since the bin is «Quitar» and the cards' menus offer that one beside it. Its visible text is «Limpiar» and its accessible name «Limpiar «Hechas»», which starts with what is seen. On a computer it is at the right of the column's head, outside the heading, so that the heading still reads «Hechas 3», and every head is as tall as the one with the button, so that all the lists start at one line. On a phone the columns have no head, so it has a row over the cards, outside what scrolls.

With nothing to remove it is not drawn, rather than disabled. A column left with only open agents has no button: the detail of each says why it cannot be removed, and a card of a machine that does not answer is dimmed.

The search's «Acciones» gets no entry: it lists what the panel does from anywhere, and this depends on what the board shows at that moment, as the queue's limits and its pause, which have none either.

### D6. The focus goes back to the button, or to the column when it is gone

The dialog leaves the focus on the page's body. The button takes it back when its dialog closes, as `TaskMenuButton` does, and when it is removed while it has the focus it hands it to the column.

What takes the focus is the part of the column that scrolls, a group named «Hechas», and not the section around it. With the section focused, Page Down would not scroll the cards, neither after clearing nor after a click between them, since a click gives the focus to the closest element that can have it. «Limpiar» is outside that part, so in Safari on macOS, where a click does not focus a button, a press on it leaves the focus on the page, and the button gets it back when the dialog closes.

The focus ring is drawn around the whole column, over its cards: on the part that scrolls, the cards cover it and the rounded corners cut it.

A dialog opened with the keyboard takes the focus on «Cancelar», as the one of the «⋯» menu does. Without that the focus stays behind it, on the board.

### D7. The empty column no longer speaks of the last 7 days

«Nada terminado en los últimos 7 días.» is false after clearing. It becomes «Ninguna tarjeta. Lo que termina se queda aquí 7 días.», which is true in both cases and says how long a task lasts.

## Risks / Trade-offs

- [The owner clears a team whose rows were folded] → The dialog says how many of the tasks are in teams.
- [A hub of an earlier version gets the request from a newer panel] → The hub serves its own panel, and an open page reloads with the new build, so they differ only for a moment. It would answer 404, shown as a notice.
- [Two devices clear at once] → The second request finds no task, removes nothing and says nothing: the board is as both asked.

## Migration Plan

Nothing is stored in a new way. Going back to the earlier version leaves the board as it is; what was removed does not return.
