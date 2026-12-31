## Context

The hub carries the messages between agents (`server/src/agent-messenger.ts`): pending → accepted → delivering → delivered, or rejected, expired or failed. The panel gets only the pending ones (`agentMessages`), which «Pendientes» decides through `agentDecide` on `/ws`. The «Agentes» board knows nothing of them.

The column of a card comes from `boardColumn` in `shared/board.ts`, on two sides: the panel draws it (`web/src/boardSettle.ts`) and the hub records it in `moved` (`TaskBoard.placeCards`), so that every device shows the same order. Whether a card waits, its urgency, the count of its team and the reason of its gap come from its `TaskStatus`. A rule on one side only would give a different order on each device.

The owner approved a mock-up of the look and the behaviour. It is not in the repository, since it holds real names.

## Goals / Non-Goals

**Goals:**

- One rule, in `shared/`, that says which card a message belongs to and that a message that waits is a reason to wait for the owner.
- The state the agent has stays in view: the message adds to it and replaces nothing.
- Little on the wire: the hub keeps up to 500 messages of 8,000 characters.

**Non-Goals:** those of the proposal.

## Flow

```
agent ── twb-agent.sh send ──▶ hub: AgentMessageStore 'change'
                                 ├─▶ TaskBoard looks again: moved = «Te esperan» ──▶ tasks
                                 ├─▶ agentMail     (accepted + last delivered per receiver)
                                 └─▶ agentMessages (pending, whole)
panel: agentMessages ─▶ withWriting(status) ─▶ column, urgency, gap, decisions on the card
owner: «Aceptar» ── agentDecide (/ws) ──▶ hub: accepted ─▶ agentMail, then agentMessages
panel: the id is new in agentMail ─▶ the card goes back ─▶ the envelope flies
hub: pasted in the terminal ─▶ delivered ─▶ agentMail
owner: presses a message ── GET /api/tasks/:id/messages ──▶ AgentConversation
```

## Decisions

### D1. A message that waits is part of the status of its sender's card

`TaskStatus` gets `writes?: number`, when the oldest message of its agent that waits was sent. `withWriting(task, status, since)` of `shared/board.ts` adds it, after `withLaunching` and `withAnswered`, and only to a task in Doing. `boardColumn`, `boardOrder` (who waits and its urgency), `familyState` and `gapReason` read it, and `waitsForOwner` takes the status instead of the state. `state` does not change, so the card keeps its label. A card whose window shows no state counts as at rest (`seen`) while it writes.

In the count of a team, an agent that writes is one that waits, also with a finished turn; one whose machine does not answer goes on counting as disconnected. The side list counts by windows and does not know of messages (Non-goals).

The urgency is question, permission, message, finished turn, failed launch, lost window: a message holds up an agent less than a question and more than a turn already finished. A card with both takes the more urgent one and its time.

- Alternative: a new `TaskState` «writes». Rejected: it would replace «Trabajando», which the owner wants to go on seeing.
- Alternative: the hub writes the ids of the messages in each `BoardTask`. Rejected: the panel needs the match of D2 anyway for the received ones, and `tasks.json` would keep something that goes stale while the hub is stopped.

### D2. A message's end is a card by its window, or by its names

`endTask(tasks, ref)` of a new `shared/board-messages.ts` gives the card of an `AgentRef`: the one with its machine, tmux server and window; with none, the only live card on that machine with its space and window names (`plainName`); with none or several, no card. A live card is one that is not done and has not lost its window (`windowLost`). It serves the hub (the sender of D1, the route of D5) and the panel. The names cover a window twb opens again, which the messenger already follows by name.

When tmux starts again, the card found by its window is no longer live: a session goes to «Hechas» and a launched task loses its window, while the restored window gets another card. So with a found card that is not live, the only live card with the same names on **another** tmux server takes its place, and with none or several the one found stays. The server has to be another one because a window closed for good and one opened later with its name are two agents: the second must not show what the first received.

Two things stay as they are after a restart. A conversation open on the old card says that no message is left, since they are now on the new one. And between two agents that share a window, the messages of before show at the left, since their panes are no longer those of the card.

An end with no card is known in the conversation by its machine, space and window name. Two agents of one window share its card: in their conversation, those sent from the pane the card speaks for go at the right.

- Alternative: only the window id. Rejected: after a restart of tmux each agent would lose its last message and its conversations, and a message that waits would stay in «Hechas», where it moves no card.
- Alternative: the hub writes the new window in the kept messages. Rejected: the messenger already moves the ones not delivered when it looks at them, and the rest are history that the board would rewrite.

### D3. The accepted and delivered messages go in a message of their own, cut

A new `ServerMessage` `{ t: 'agentMail'; list: AgentMail[] }`, in the snapshot of `/ws` and when the list changes. `boardMail(messages)` of `shared/board-messages.ts` makes it: every message accepted or being pasted, and for each receiver the last one delivered. `AgentMail` has the id, the times, both ends, `replyTo`, `opens`, `waiting`, the status and the text without format marks (`plainMessage`), cut at 400 characters with `cut: true`. Only the first 1,600 characters of the text are cleaned of marks, which are looked for up to the end of their line: a long line of unclosed marks would hold up the hub on each change. A text longer than that is always cut. `messageStart(text)` does it, also for the panel, which draws a message that waits and the one an answer answers from their whole text. The hub compares the list with the one it sent last, since the store also changes for the notices to the senders.

It goes before `agentMessages`, so that an accepted message is never in neither list. `agentMessages` does not change: «Pendientes», the strip under the terminal and the dialog read it as today.

- Alternative: every message in `agentMessages`. Rejected: up to 4 MB on each change, and each place that reads it would have to filter.
- Alternative: the panel asks for the last message of each card. Rejected: a request per card on each change, and no way to know when the envelope flies.

### D4. The panel works out why a message has not been delivered

`mailHold(mail, task, machine)` of `shared/board-messages.ts` gives the reason from what the panel already has, in this order: the machine does not answer, the agent asks (and its mark has not outlived the question), its pane is in copy mode, its window is being opened or waits for room (`opens`, `waiting`), and, with none of them, that it will get there at once. The texts are Spanish, and the card and the conversation show the same ones. The conversation has the whole `AgentMessage`, whose `opens` stays after the window was found: `stillOpens(message)` says whether it counts, and `toMail`, the conversation and the messenger use it.

- Alternative: the messenger records the reason on each pass. Rejected: a write to disk and a broadcast every two seconds for something the snapshot of the machine already says.

### D5. The conversation is a route the panel asks when it opens it

`GET /api/tasks/:id/messages` answers `AgentConversation`: `{ messages: AgentMessage[] }`, every message the hub keeps with that card at one end, whole, the oldest first; 404 with `{ error }` when the card is not on the board. It is `panelOnly` and lives in `server/src/agent-mail.ts`, a function that takes what it needs, as `taskReplyRoutes`. The panel splits them by the other end (`conversations()` of `shared/board-messages.ts`), and asks again when `agentMail` or `agentMessages` change while the conversation is open.

What was rejected, expired or could not be delivered shows with its outcome: the owner opens the conversation to know what was said, and a gap where a message was would mislead.

- Alternative: send it by `/ws` with a request id. Rejected: every read on demand of the panel is a route.

### D6. The conversation is a layer of its own, over the detail

A signal `taskTalk` (`{ task, other? }`), beside `taskDetail`: a panel at the right, up to 600 px wide, and the whole screen under 900 px. It counts in `layers()`, `topOwner()` and `closeTop()` of `backButton.ts`, in Escape, in `covered()` of the jumps where it covers the board, and in `unsavedWork` as any panel over the page. It keeps what it read if the card leaves the board. Opening the detail of a task from the board or from its header closes it: the detail would open under it, out of reach.

- Alternative: a kind of `taskLayer`. Rejected: those are windows centred on the screen with a shade, and this one leaves the board in use, as the detail does.

### D7. The envelope waits for the card to be back

`web/src/boardMail.ts` keeps the ids seen in `agentMail`. The first list, those that come while the board is not in view and those within the grace of a reconnection only count as seen. A new one flies when both ends have a place on the board: it waits until the sender's card has no change of column pending and no jump under way, 3 s at most, then flies from where the card is. If the receiver has no card, it is tried again when it is delivered, and then dropped.

It uses the elements, the layer and the cancelling of `boardJump.ts` (`spotOf`, `endOf`, `layer()`, `cancelAll`), which get exported. A curve of one second, over the top or to one side when both ends are one above the other. The envelopes at once are at most the device's «Mascotas que saltan a la vez», counted apart from the jumps. With none in view of its two ends it does not fly.

A card goes back one second after the decision, as with any change of column (`SETTLE_MS`).

- Alternative: move the card at once after a decision. Rejected: the hub records `moved` with that second, and the order would differ for a moment between devices.

### D8. The decisions are one component

The buttons of `AgentAsks.tsx`, with the third one of `thirdDecision`, become `AskDecisions`, used by «Pendientes», the dialog, the card, the detail and the conversation. So a decision has the same names, colours and notes everywhere.

### D9. A row of a team is a button and its message another

`AgentRow` is a single button today, and a button cannot hold another. The last message is a sibling in the same `<li>`, inside its lines of the tree. On a card, the message goes over `.tb-card-hit`, as the other buttons of the card.

### D10. What the mock-up does not show

- An end with no card: its name stays, with no flight, and the conversation says that it is not on the board.
- Machine disconnected: the card stays dimmed in «Te esperan» with its decisions. Its state is not known, so once decided it waits there until the machine answers, as `boardColumn` does today.
- Team folded: no messages inside it, the envelope lands on the agent's small mascot, or on the head of the team when it is behind «Ver n hechos».
- «Hechas»: a card there does not move, does not count as waiting and shows its messages. An agent done in its team has no card: its row shows them.
- Several envelopes: each on its own, up to the number of D7.
- Board closed or another tab of the phone: nothing flies later; with one of the ends in the tab in view, the other end is its tab.
- A message that expires in view: its decisions go, and the conversation says so.

### D11. What differs from the mock-up

The session that wrote the change put the screenshots of the mock-up beside those of the panel, at 1400 and 390 px and in both themes. What is not in this list is alike.

The board and the team:

- The decisions have the icons and the colours of «Pendientes», and not three plain buttons: one component draws them everywhere (D8).
- The message that waits says when it opens a new agent, and what «Permitir a su equipo» allows, as «Pendientes» does: both change what the owner decides.
- A message not delivered says its reason under the sender and has no time. The mock-up has «ahora» and the reason under the text. The time of a received message is that of its delivery, which this one does not have yet, and the reason is not lost under a long text.
- A received message has a thin border, so its box keeps its size when the dashed border of one not delivered goes.
- The reasons other than the owner's answer (machine, copy mode, agent that starts) are not in the mock-up (D4).

The conversation:

- Every message has its mascot, its name and its time at the top. The mock-up leaves them out in a message that follows another of the same agent, and puts the time at the bottom. Two in a row can be hours apart, and each is read without looking at the one above.
- The mascots stand still at rest, and not in the state of now: the messages are from before.
- It closes with the cross of the other panels, and not with a «Cerrar» button. The buttons of the others are round and the chosen one is blue, as the choices of the panel.
- What was rejected, expired or could not be delivered says so, and what is being read or could not be read has its notice (D5).

The phone: the board has its tabs of today, and the mock-up only «Te esperan». The conversation covers the screen in both.

The envelope: the flight and the mark are those of the mock-up. The mark leaves after a few seconds.

## Risks / Trade-offs

- [The messages and the tasks come in two messages, so for a moment the card may say one thing and its column another] → The column waits a second before it moves (`SETTLE_MS`), more than what separates them.
- [Two windows with the same space and name on one machine] → `endTask` gives none when the window id is not found, rather than the wrong one.
- [The text of an agent in the panel] → The cards show it as text, never as HTML, and the conversation with `Markdown` and `imagesAsLinks`, as «Pendientes» does.
- [A conversation of hundreds of messages of 8,000 characters] → It is read once per opening and per change, only while open, and the hub keeps 500 at most.
- [`waitsForOwner` changes its parameter] → Its callers are three, all in this repository; the typecheck finds them.

## Migration Plan

Nothing stored changes. A panel open from before the release ignores `agentMail`, and loads itself again when it finds the new build. Going back to the version before needs nothing.

## Open Questions

None.
