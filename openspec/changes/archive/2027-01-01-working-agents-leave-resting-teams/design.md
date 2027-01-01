# Design

## Context

See [proposal.md](./proposal.md) for the motivation. What shapes the approach:

- `boardPlaces` (`shared/board-teams.ts`) works out where each agent is drawn, from the column each card is shown in. It already lets an agent out of its team in two cases: the agent is in «Te esperan» (it leaves, and its own agents stay under its gap) or the card that holds it is in «Hechas» (it leaves with its own agents).
- The columns it reads are the settled ones (`settleColumns`, `web/src/boardSettle.ts`): a change of state moves a card once it has lasted a second, and never while the card is in use. What is in use is a list of ids, each held on its own.
- `placeChanges` and `planMoves` (`shared/board-jump.ts`) compare the places before and after, whatever made them change, and `web/src/boardJump.ts` draws the jumps.
- Until now the place of an agent at work depended on its own column and, rarely, on that of a closed card. With this change it depends on two columns that both change often.

## Goals / Non-Goals

**Goals:**

- One rule, in `boardPlaces`, for the board, the folded team, the gaps, the counts and the jumps.
- A card under the finger of the owner does not become a row because another agent changed state.

**Non-Goals:**

- Changing `agentRows` (the detail) or `shared/space-teams.ts` (the side list).
- Merging the changes of an orchestrator that works for a few seconds and stops again. See the risks.

## Earlier decisions

From `2026-12-30-board-agent-teams`:

- **D2, replaced.** It kept an agent at work in its team while its orchestrator rests, as the owner had approved, and rejected a card for every agent in the column of its state. With the board in use, the owner asked for «Trabajando» to show who works, and chose a card whenever the card that holds it is not in that column. The gap of D2 stays, so the team keeps its full list, and so do the agents at rest, in the queue and done.
- **D1, D3, D4, D5, stay.** One function says the places, columns count cards, and a jump follows a change of place. The reason D3 gives for the text of an empty «Trabajando» is gone, since that column now has a card whenever someone works.
- **D6, widened.** A press held the row and the card of its team. It now holds what its place depends on, also from a card (D3 below).

From `2026-12-29-board-state-columns`, D5 stays: a change waits one second before it moves the card.

## Decisions

### D1. An agent at work leaves with its team when its holder is not in «Trabajando»

In `lines()` of `boardPlaces`, the branch that today covers a closed holder covers two cases: the holder is in «Hechas» and the agent is not, or the agent is in `working` and the holder is not. In both the agent gets its own card with `gapIn`, its own team under it, and a gap with no agents.

The holder is the card that would draw the row, not the agent that opened it. An agent at work under one at rest is held by the card at the top; under the gap of one that waits, too. So the walk needs nothing else for the nested cases.

Alternative considered: keep its agents under the gap, as with «Te esperan». Refused: all of its agents at work would need a card each, apart from the one that coordinates them, and its card would say nothing of its team.

### D2. Only the agents at work leave, not the ones at rest or in the queue

The owner asked for «Trabajando» to show who works. A row at rest in a card at rest says what it has to, and one in the queue is in the count of its team. So «En reposo», «En cola» and «Hechas» can still be empty with agents in teams, and keep the text that says so. «Trabajando» cannot: a row at work is always in a card of that column. Its text in `IN_TEAMS` (`web/src/components/Tasks.tsx`) is removed, not kept unused.

### D3. What is in use also holds the card its place depends on

**Context.** The owner has the finger on the card of «api», in «Trabajando», and «plan», at rest, starts to work. Nothing holds «plan», so it moves, and the card of «api» becomes a row under the finger.

**Decision.** A pure function of `shared/board-teams.ts` takes the ids in use, the tasks and the places drawn, and adds what each one's place depends on, up to the top: the card that holds a row, or the card with the gap of an agent shown in another column than «Te esperan», and every orchestrator between the agent and that card. Those in between count because one that starts to work takes its agents to its own card: with «plan» and «api» at rest and «apiTests», which «api» opened, at work, the card of «apiTests» would become a row of the card of «api». The effect of `boardSettle.ts` passes its result to `settleColumns`. It works it out from the places it already computes for `beforeCardsMove`, and not from `boardDrawn`, which depends on what the effect writes.

**Consequences.** One shown in «Te esperan» has its card whatever its holder does, so it holds nobody: a half-written answer can stay for hours, and it must not keep an orchestrator out of its column. A press on a gap goes on holding its card and the one it is in, which `pressCard` already names; it also names the orchestrators in between, since an agent in «Te esperan» holds nobody by itself. A press holds a few more cards than the one pressed, for as long as it lasts.

### D4. The jumps keep their code

An orchestrator that starts or stops changes its column and the places of its agents at work in one render. `placeChanges` gives all of them, the orchestrator first, and `planMoves` lets jump as many as the device allows; the rest fade. An agent can now go from a card to a row of a card that moves in the same render: the mascot lands on the row of the new card, which is already in the page when the landing is measured. The browser tests cover it, since no unit test can.

Alternative considered: no movement for the agents that only follow their orchestrator. Refused: a card would vanish from «Trabajando» with nothing to say where it went.

### D5. The usual board of the browser tests has its orchestrator at work

`teamBoard()` (`web/browser-tests/board-fleet.ts`) has «plan» at rest with three agents at work, which now leaves it with no rows. Most of its tests are about rows, so «plan» works by default, and the tests about this change ask for `plan: 'idle'`. Only the column they look for changes in the others.

## Risks / Trade-offs

- [An orchestrator that gets a report works for some seconds and rests again, and its agents go into its card and out of it each time] → Accepted: both places are in «Trabajando», so the count of that column changes only by the orchestrator, changes under a second move nothing, and «Mascotas que saltan a la vez» limits the jumps.
- [«Trabajando» gets longer on a phone] → Accepted: it is what the owner asked for.
- [PR #280 changes `shared/board-teams.ts`, `Family.tsx`, their tests and the spec of the rows] → Whichever merges second merges `master`, and writes again its copy of each requirement that both modify, or the archive would undo the other one.
- [A menu open on an agent at work also keeps its orchestrator's card in its column] → Accepted: it ends when the menu closes, and the card shows its new state meanwhile.

## Migration Plan

Nothing is stored, so there is no migration. A panel open during the update reloads with the new build, as always.
