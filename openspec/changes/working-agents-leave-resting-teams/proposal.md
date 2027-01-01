# Proposal

## Why

The owner looks at «Trabajando» on the «Agentes» board to know what is being done, and it does not show an agent at work when the one that opened it rests: that agent is only a row inside a card of «En reposo». An orchestrator ends its turn as soon as it has shared out the work, so this is the usual state of a team, and the column can be empty with several agents at work. The owner reported it in the chat (there is no GitHub issue).

## What Changes

- An agent at work has a card of its own in «Trabajando» whenever the card that would hold it is in another column: «En reposo» or «Te esperan». Until now only the one of «Hechas» let its agents out.
- Its team keeps its place with a gap that says «Está en «Trabajando»» and leads to the card, and the card says «Del equipo de», as with an agent that waits for the owner. The agents it opened go with it, in the team of its card.
- When the orchestrator goes back to work, those cards become rows of its team again; when it stops, they leave it. Their mascots jump between the row and the card, within the device's number of jumps at once.
- A press on the card of such an agent, or its menu open, also holds the card of its team, so that the card does not become a row under the finger.
- An empty «Trabajando» no longer says how many agents work in their teams: with this rule there is never one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-families`: an agent at work leaves the team of a card that is not in «Trabajando»; the scenarios of the rows, the gaps and the cards say what the orchestrator does.
- `board-jumps`: an orchestrator that starts or stops working makes its agents at work jump, and a press on the card of one of them holds its team's card.
- `task-board`: what an empty column says of the agents in teams no longer covers «Trabajando».
- `board-sessions`: a window opened by the message of an agent at rest gets a card in «Trabajando» once its agent works.
- `agent-launch`: an accepted launch is a row of the team while the agent that asked for it works, and a card of its own otherwise.
- `board-agent-messages`: an orchestrator whose message waits goes to «Te esperan» without its agents at work.

## Non-goals

- The colours of the mascots, which the owner reported in the same message: another change.
- The teams of the side list and «Sus agentes» in the detail, which go on listing every agent.
- Agents at rest, queued or done: they stay as rows, whatever their orchestrator does.
- A setting to choose between both ways of showing a team.

## Impact

- Layers: `server` (only `shared/board-teams.ts` and its tests) and `web` (`boardSettle.ts`, `TaskCard.tsx`, `Tasks.tsx` and the browser tests). `browser-extension` and `stream-deck-plugin` compile `shared/` and are only typechecked. No external service.
- Contracts: none changes. No API or WebSocket payload, stored data nor environment variable is touched: each device works out the places from what the hub already sends.
- The open pull request «leave out the machine and space a team row repeats» (PR #280) changes the same files; whichever merges second resolves the conflict.
