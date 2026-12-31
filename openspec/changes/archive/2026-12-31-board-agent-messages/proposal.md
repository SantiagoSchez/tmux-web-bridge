## Why

Agents write to each other through twb, and the «Agentes» board shows nothing of it. A message that waits for the owner's decision is only in «Pendientes», away from the agent that sent it, and once accepted the owner cannot see who told what to whom without opening each terminal. The owner asked for it in the chat (there is no GitHub issue) and approved the design on a mock-up.

## What Changes

- An agent with a message that waits for the owner's decision goes to «Te esperan», though it goes on working. Its card says who it wants to write to, shows the text and has the three decisions of «Pendientes», where the message stays too. In its team it leaves the gap of an agent that asks.
- Once accepted, the agent goes back to its place and an envelope flies from its mascot to the receiver's. A message that a rule or a team permission lets through only shows the envelope.
- The last message an agent received stays at its card or its row, with who sent it, when and two lines of text. One accepted and not delivered yet says why.
- Pressing a message opens the conversation of the two agents in a side panel, whole and with its format.
- The hub sends the panel the accepted and delivered messages the board draws, cut, and answers the conversation of a card when it is opened.

## Capabilities

### New Capabilities

- `board-agent-messages`: the messages between agents on the «Agentes» board: the one that waits, on its sender's card; the last received, at its receiver; the envelope; and the conversation.

### Modified Capabilities

- `task-board`: a message that waits for the owner's decision counts as waiting for the owner, and decides the column and the urgency, also of a card just launched, of a disconnected machine or with its finished turn seen; the phone's back button and Escape close the conversation.
- `agent-families`: a row of a team carries the messages of its agent, and pressing one opens the conversation.
- `agent-messaging`: a message is decided from the board too, and the board names its ends in a shorter form.
- `board-jumps`: the number of mascots that jump at once also limits the envelopes.

## Non-goals

- What agents and the kit do to send, list or answer messages does not change, nor do the rules and the team permissions.
- The board says «delivered», never «read»: twb knows only that it pasted the message and sent it.
- The notices twb writes itself (a finished agent, a rejected message) are not messages between agents and do not show.
- The side list goes on counting a team by the state of its windows: a message that waits is in «Pendientes», next to it.
- An agent's launch that waits for the owner stays in «Pendientes» alone.
- Writing to an agent from the conversation: the detail of its card does that.

## Impact

- Layers: `server` (with `shared/`) and `web`. `browser-extension` and `stream-deck-plugin` compile `shared/` and are only typechecked. No external service.
- Contracts: a new `ServerMessage` variant `agentMail` (`AgentMail[]`), in the snapshot of `/ws` and on each change, and a new route `GET /api/tasks/:id/messages` (`AgentConversation`), which only the panel can call. `agentMessages` keeps its shape and content. No stored data changes.
