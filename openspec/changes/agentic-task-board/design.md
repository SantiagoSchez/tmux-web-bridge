# Design

## Context

The board is drawn by `web/src/components/Tasks.tsx` from two broadcast signals: the tasks (`BoardTask[]`, from `server/src/board.ts`) and the machines' snapshots, which already hold each pane's state, since when it has it, its git branch and its OpenSpec changes. So most of what the new cards show is in the browser already. Three things are not: the question on the agent's screen, a way to answer it with free text, and a task with no card, issue or email.

What exists and is reused:

- `respondToChoice` (`server/src/notifications.ts`) answers a push's button: it reads the pane, parses the menu with the provider's `parseChoices`, compares a fingerprint of the whole menu and only then types the option's keys.
- `pasteIntoBox` (`server/src/paste.ts`) pastes into an agent's input box and presses Enter only once the box shows the text.
- `PreviewCache` (`/api/previews`) captures screens on demand, and `Grid.tsx` draws them.
- `LaunchFields.tsx` and `TaskForm.tsx` hold the launch fields; `Mascot.tsx` the animated mascots.

The look was validated by the owner on an HTML mock-up kept outside the repository. This document records what the mock-up settled; the specs hold the behaviour.

## Goals / Non-Goals

**Goals:**

- The owner knows from the board alone which agent has each task, what it is doing and who waits for them.
- A question, a permission or one more instruction never needs the terminal, and never types anything into the wrong place.
- A task needs no card and no issue.
- The next change, `delegated-tasks`, can add a parent, a result and an approval to a task without redoing the card, the detail or the reply routes.

**Non-Goals:**

- Fields for that next change: nothing is added to `BoardTask` for it now.
- A general chat with an agent: the detail shows its screen, not a transcript.
- Any change in the kit.

## The flow of an answer

```
board visible and some task's pane in question/attention
  web   -> GET /api/tasks/questions            every 2 s
  server   for each such task: pane + serverPid -> capture-pane -> provider.parseChoices
  web   <- { questions: { <task>: TaskQuestion | null } }
owner presses an option, or «Enviar» / «Responder»
  web   -> POST /api/tasks/:id/answer { fingerprint, options?, text? }
  server   lock of the pane -> capture again -> same fingerprint?
             no  -> 409, nothing typed
             yes -> keys of the option | toggles + submit | steps of the free field
  web   <- 200, or 409/502 with the reason; the text stays unless 200
  kit      the agent's hook changes the pane's state -> snapshot -> the card
```

## Decisions

### D1. A task written by hand is a fourth kind of origin

**Context:** `TaskOrigin` is a union discriminated by `kind` (`trello`, `github`, `mail`) and every task has one.

**Decision:** Add `{ kind: 'own'; title: string }`, and `own` to `WorkItemKind`. The panel sends only `{ kind: 'own' }`; the hub derives the title from the prompt when it adds the task and again when it edits it, with a pure function in `shared/board.ts` that the form also uses for the worktree's name. `taskKey` returns `null` for it and `openTaskOf` never matches a `null`. `BoardDeps.ready` needs no account, and `launch` and `done` do nothing outside.

**Alternatives:** An optional `origin`: every reader would need a check the compiler does not name one by one, while the union's exhaustive switches point at each. A title typed by the owner: one more field on a phone for something the first line already says.

**Consequences:** Each `switch` on `kind` stops compiling until it handles `own`. `url` no longer exists on every origin, so readers of `origin.url` must narrow first.

### D2. The extension's route refuses the new kind

**Context:** `POST /api/tasks` and `POST /api/ext/tasks` both end in `board.add`. The second is opened by an access token.

**Decision:** The kinds a caller may send are a parameter of `board.add`: all four from the panel, the three existing ones from `/api/ext/tasks`, which answers 400 to `own`.

**Alternatives:** Taking it in both: it would widen what a token can do with nobody asking for it.

**Consequences:** A mail client that wants a task with no email keeps needing one. Opening it later is one line.

### D3. Questions are read by a route the board polls, not broadcast

**Context:** Reading a question costs one `capture-pane` per waiting pane, over SSH on remote machines. The project's rule is that what only an open tab shows is read when asked.

**Decision:** `GET /api/tasks/questions` answers every waiting task at once: `TaskQuestion`, or `null` when the screen has not been readable as a question for 3 s. Until then the task is left out of the answer and the card says nothing, since its menu may be about to be drawn. The board asks every 2 s while it is visible and the snapshot says that some task's pane is in `question` or `attention`, and at once when one gets there. The hub shares a capture younger than 1.5 s between devices, as `PreviewCache` does.

```ts
interface TaskQuestion {
  /** Ties an answer to this very question (hash of ChoicePrompt.identity). */
  fingerprint: string;
  kind: 'question' | 'permission';
  text: string;
  options: { key: string; label: string; checked?: boolean }[];
  /** Takes several answers: options carry `checked`, and the answer names all the ticked ones. */
  multiple: boolean;
  /** The agent draws a field for the owner's words that the hub knows how to fill. */
  freeText: boolean;
}
```

**Alternatives:** Putting the question in the snapshot: every device would pay for it, board or not. One request per task: more requests for the same captures.

**Consequences:** A question shows on the card up to about 2 s after the state changes. The card says «Te pregunta» meanwhile, from the snapshot.

### D4. The answer route takes the whole answer and retypes nothing it has not checked

**Context:** `respondToChoice` takes one key. A question with several answers needs a set, and the marks may have changed in the terminal.

**Decision:** `POST /api/tasks/:id/answer` with `{ fingerprint, options?: string[], text?: string }`. The hub resolves the task's pane and its `serverPid`, captures, and answers 409 unless the fingerprint is the same. For one answer it sends the keys of `answerKeys`. For several it toggles only the options whose mark on that screen differs from the set asked for, reads again to check the marks, and only then submits. `respondToChoice` and this route share the reading and the fingerprint, moved to a module of their own (`server/src/answers.ts`); `/api/respond` keeps its contract.

**Alternatives:** Sending each tick as it is made: two devices would fight over the marks, and «Cancelar» would not exist.

**Consequences:** The fingerprint of a question with several answers includes its marks, so a tick made in the terminal after the card was drawn refuses the answer once, and the card shows the new marks.

### D5. The free text is driven by the provider, step by step

**Context:** Each agent draws its field differently: Claude Code has a last row «Type something else» in the menu («Type something.» before 2.1.358), Antigravity «Write-in...», Copilot CLI «Other (type your answer)». The three were probed in an isolated tmux (Claude Code 2.1.358, `agy` 1.6.4, Copilot CLI 1.0.129); their screens are fixtures under `server/src/fixtures/`. In all three a bracketed paste arrives whole, keeps its line breaks and never submits.

**Decision:** The free answer is offered for the three. `ChoicePrompt` gains `freeRow`, the row of the field when the screen shows one (and whether the cursor is on it), and `parseChoices` leaves it out of `choices`. `AgentProvider` gains an optional `freeAnswer`: the keys that reach the field, a reader that says from a screen whether the field is open and what it holds, and the keys that submit. `server/src/answers.ts` runs it: go to the field, wait until the reader sees it open and empty, paste the text, trimmed, wait until it holds the text, submit. The field holds the text when what it shows, with every whitespace removed, ends the text sent. Any wait that ends without what it expects stops there and answers 502, with no submit. A provider without `freeAnswer`, or a screen with no `freeRow`, gives `freeText: false`.

Claude Code:

- **Field:** the last numbered row of a question, not of the review or a permission. With text in it, its label is that text, so it is known by its place.
- **Reach:** arrows from the row under the cursor (from «Submit», one Up). Digits are not used: on the field's row they are typed as text, and with several answers its digit only ticks it.
- **Reader:** open when the cursor is on the row and the footer says «ctrl+g to edit in». Empty when the row holds the faint placeholder, also when Claude Code draws its cursor as one inverse cell on the placeholder's first letter, which is not faint itself. A closed, empty row is grey. Text stays on the row when the cursor leaves it, its next lines indented under it.
- **Submit:** one answer: Enter. Several: Enter moves to «Submit» or «Next», and Enter there goes on. Several questions end in «1. Submit answers / 2. Cancel».
- **Ticks and text:** typing ticks the field's row, and both are sent. A draft left there stays ticked: without a text from the card, the row is unticked with its digit.
- **Other keys:** Enter on an empty field does nothing. Escape declines the question and moves the draft to the input box.
- **Limits:** a tall text scrolls the question and its rows out of the pane («↑ N more lines»). Up to 9,891 characters arrived exact.

Antigravity:

- **Field:** «Write-in...», which keeps its label.
- **Reach:** its digit, from any row.
- **Reader:** open when «Your answer:» and the footer «enter Submit · esc Back» («Submit All» on the last question) show. There is no placeholder: empty is blank rows between them. It shows only the last 3 or 4 rows of the text.
- **Submit:** Enter. It goes to the next question, and on the last one sends everything: there is no review.
- **Ticks and text:** tick with the digits first, then open the field: there digits and space are text. Enter sends both.
- **Other keys:** Enter on an empty open field submits an empty answer. Escape closes the field and discards its draft. A paste on the menu with the field closed is ignored. While the field is open an option cannot be picked, so the hub refuses that answer and keeps the draft.
- **Limits:** trailing blank lines are sent and make the field look empty, hence the trim. A result over about 10 KB of UTF-8 is cut in the middle before it reaches the model, which is told of a file with the whole of it. 1,987 characters arrived exact; 9,891 (10,895 bytes) were cut.

Copilot CLI:

- **Field:** «Other (type your answer)», renamed «Other (type your answer below)» under the cursor, which draws a box under the footer (faint rules, `❯`). Both labels stay out of `choices`.
- **Reach:** arrows only; digits do nothing. Being on the row opens the box. With several answers, Enter on the empty field hides it and a paste is then lost: Up and Down bring it back.
- **Reader:** open when the box shows. Empty when it reads «Type your answer...», which is not faint. A paste of more than 10 lines shows as `[Paste #N - L lines]`, which counts as the text when L is its number of lines. A draft is out of sight while the cursor is elsewhere.
- **Submit:** Enter on the row. On an empty field it sends nothing.
- **Ticks and text:** space toggles an option (on the field it is a space). Enter on the field sends ticks and text; Enter anywhere else drops the draft. Several fields are tabs: Enter goes on and the last one sends everything, with no review.
- **Other keys:** Escape cancels the question. A paste with the cursor on an option is ignored.
- **Limits:** the surrounding whitespace is trimmed. In a short pane the question and options scroll out. 9,891 characters arrived exact.

The parsers change with it: Claude Code's stops offering its row (today a notice can offer it as its last button, and typed text changes the identity); Copilot CLI's learns the footer of several answers («space toggle») with its `•` and `✓` marks, and finds the footer above an open box; and Copilot CLI's `readBox` answers null under a question, since today it takes the question's field for the input box and a message pasted there would answer it.

**Alternatives:** One key sequence for the three: they do not share it. Typing blind and trusting the timing: a permission that takes the field's place would be answered by the text. Asking for the whole text on screen before submitting: no agent shows a long one whole.

**Consequences:** A new version of an agent that changes its field loses the free answer on the card, never the options. On a long text the check sees only its end (in Copilot CLI, only its number of lines). Antigravity may cut a very long answer for its model. Tabs and characters outside the basic plane were not probed.

### D6. A stopped answer leaves the field as it is

**Context:** When a wait fails after the paste, the text may be in the field or not.

**Decision:** The hub sends nothing else: no Escape and no erasing. The panel says that the answer could not be given, keeps the text and offers «Ver ventana».

**Alternatives:** Undoing with Escape: in the three agents Escape cancels the whole question.

**Consequences:** The owner may find their text in the terminal's field, unsent.

### D7. Writing to the agent never empties its box

**Context:** Messages between agents empty the receiver's box before pasting. Here the draft in the box is the owner's own.

**Decision:** `POST /api/tasks/:id/message` with `{ text }`, 1 to 10,000 characters, uses `inputBoxFree` on a fresh snapshot and `pasteIntoBox` with `empty: false`, over `pasteSafe(text)`. It adds no header: the text is the owner's. It is refused with 409 for a task out of Doing, a pane in `question` or `attention`, a box with something in it, and a pane in copy mode, each with its own message.

A pane stays in `attention` after a permission is refused: no hook of the agent says it. So the screen decides for those two states: with no menu on it and the input box drawn, seen so for a few seconds and not only in the instant before the menu shows, the agent asks nothing and takes the text. `GET /api/tasks/questions` names those tasks apart (`answered: string[]`), and the panel says «Ya no pregunta nada» without claiming that the agent stopped: a command just allowed looks the same. The mark of the window does not change.

Text starting with «!» opens a shell. Claude Code takes it as text when the «!» is not the first thing in the box (`splitPaste`), and Antigravity takes it as it is. Copilot CLI runs it whatever comes before, blanks included, so the hub refuses it with 409 before pasting.

**Alternatives:** Emptying the box, as the messages do: it would lose what the owner typed in the terminal. Queueing the text until the box is free: the owner would not know when it goes.

**Consequences:** A forgotten draft in the terminal stops the box until the owner opens the window. The message says it.

### D8. One lock per pane for everything the board types

**Context:** An answer takes several steps with waits between them. Two devices, or an answer and a message of another agent, could interleave.

**Decision:** `answers.ts` keeps the panes being typed into. The two board routes and `/api/respond` take the lock and answer 409 when it is held. `AgentMessenger` asks for the same lock before it pastes, and leaves the message for its next pass when it is held.

**Alternatives:** A lock for the board's routes only: a message between agents could still land in the middle of a free answer.

**Consequences:** The messenger gains a dependency, passed where `index.ts` builds it. That wiring needs the boot smoke test.

### D9. The state of a card is computed in `shared/`

**Context:** The card, the order, «Te esperan», the tabs and the detail all need to know what state a task is in and whether it waits for the owner.

**Decision:** Pure functions in `shared/board.ts`: `taskState(task, machine)` (one of launching, queued, failed, question, permission, answered, finished, seen, working, lost, offline), `waitsForOwner(state)` and `boardOrder(tasks, states)`. The panel only maps each state to its words, its mascot and its tint. `taskState` answers with the time the state began when the hub knows it, and with null for a task in Done and for a window with no agent state (no kit, or a shell in it), whose card says «Abierta» as before.

| State | Comes from | Waits for the owner |
|---|---|---|
| failed | Inbox task with `error` | yes |
| question, permission | pane `question`, `attention` | yes |
| finished | pane `done` | yes |
| lost | `windowLost`, or no such window | yes |
| seen | pane `idle` | no |
| working | pane `busy` | no |
| answered | the question left the screen and the mark did not (D16) | no |
| offline | machine not connected | no |
| launching, queued | Inbox task | no |

«Te esperan» goes in this order: permission and question by `PRIO`, finished, failed, lost; inside each, the one that has waited longest.

**Alternatives:** Working it out in the component: it cannot be tested there, since the web has no test runner.

**Consequences:** `delegated-tasks` adds its states to this table.

### D10. The detail is a layer of the board, a panel on a computer

**Context:** `taskLayer` holds one thing over the board: the explorer or an edit form. The phone's back button counts its steps.

**Decision:** `taskLayer` gains the kinds `new` (the form) and `limits`. The detail is a signal of its own, `taskDetail` (a task id), since a form can be open over it; `backButton.ts` counts it as one step under `taskLayer`. At 900 px or more it is a panel of 460 px beside the columns, under the board's header, which stays in use; below, it covers the whole board. Its top bar holds the arrows and the place of the task among those that wait (D16), and the close button. It has no shade and traps no focus on a computer. `shortcuts.ts` lets the board's shortcut work with the detail open and stops it, as now, under a form.

**Alternatives:** A centred window, as the others: the owner could not watch the board while looking at one task, which is what the detail is for. The arrows in the header, at the sides of «Te esperan»: tried on the mock-up and refused by the owner, who wants them on the detail they change.

**Consequences:** The columns shrink when the detail opens on a computer; at 900 px they keep a minimum width and the board scrolls sideways inside itself, never the page.

### D11. The detail reads one screen, with the grid's component

**Context:** `/api/previews` captures every pane of every machine, which is right for the grid and too much for one task.

**Decision:** The route takes `pane=<machine>:<pane>` and captures only that one, with its own freshness. `usePreviews` and `PaneShot` leave `Grid.tsx` for a file of their own and take that pane as an option.

**Alternatives:** Embedding a real terminal: it would count as a window opened, resize the pane to the panel and take the keyboard.

**Consequences:** The screen is a picture of the text, up to 2 s old. Reading it marks nothing: the detail that shows it tells the hub what is on screen (D24).

### D12. Drafts live in memory, by task

**Context:** An answer is written in two or three sittings: the owner looks at the terminal in between.

**Decision:** A signal in `web/src/taskDrafts.ts` keeps, per task, the free answer, the ticks and the text for the agent, and one draft of «Nueva tarea». A free answer keeps its text when the question changes; its ticks are dropped. The entry goes when the text is sent, and when the task leaves Doing. `unsavedWork` counts any draft with text.

**Alternatives:** `localStorage`: a text for an agent left on a shared device, for a case (closing the tab) that already loses every other form.

**Consequences:** Closing the browser tab loses the drafts.

### D13. «Nueva tarea» shares the launch fields, and the explorer takes its place

**Context:** `TaskForm.tsx` needs an origin with a board or a repository to remember its place.

**Decision:** `NewTask.tsx` is a form of its own over `LaunchFields.tsx` and `AgentPicker`, with the prompt first. It keeps its place in `prefs.taskLaunch.own` and its base branch in `prefs.worktreeBases`, by folder, as «Nuevo worktree». Editing an Inbox task written by hand uses the existing `TaskForm`, which for `own` shows no link. The link to the explorer replaces `taskLayer`, so the explorer's own steps and its closing do not change.

**Alternatives:** The explorer over the form: closing it would need one more press for whoever only wanted a card.

**Consequences:** Bringing a card takes one more press than today.

### D14. The mascots move only where something happens

**Context:** A board can hold tens of cards over an animated background, on a phone.

**Decision:** Only a task in Doing whose window shows an agent at something runs an animated mascot, on its card and in its detail; those of Inbox and Done draw a still frame, and so does a window with no agent state. `Mascot.tsx` gains an option for that frame, the one it already shows with reduced motion. What a board with 20 cards costs on a phone-sized screen is measured in the browser checks, not assumed.

**Alternatives:** Animating all of them: movement in Done would pull the eye to what needs nothing.

**Consequences:** Measured with 20 cards, 6 of them in Doing, at 390x844 with the processor slowed down 6 times: 50.0 ms per frame with the mascots and 16.7 ms without them. On their own, the mascots take 876 ms of the main thread per second and the background 62. So the mascots of the cards scrolled out of the columns stop, and so do all of them while the detail covers the board on a phone: 33.3 ms per frame. The scroll position tells which ones are out, since an `IntersectionObserver` makes Chrome run the main thread for every frame of the background too (from 18 to 253 ms per second, slowed down twice). While a mascot moves, Chrome also restyles the background's stars, which stays as it is.

### D15. The board has no maximum

**Context:** `MAX_TASKS` was 200 for the whole board. The owner asked for every limit but the queues' to go away.

**Decision:** Remove it. The Inbox, Doing and Done hold what gets there; Done still empties after 7 days.

**Consequences:** The hub broadcasts the whole list on each change, and a prompt is up to 10,000 characters. With one person adding tasks it stays far from being a problem, and a session has no prompt. `delegated-tasks`, where agents add them, has to send summaries.

### D16. Going through who waits keeps the place of a task that no longer waits

**Context:** «Te esperan» is ordered by urgency and changes under the owner: an answered task leaves it and others arrive. Its place is what tells which one is next.

**Decision:** A pure function in `shared/board.ts`, `stepWaiting(walked, waiting, from, step)`, gives the task an arrow opens. `walked` is the order as it was when the open detail was opened; it looks for the first task that still waits after `from` (or before it), then the ones that arrived since, then goes round. The panel keeps `walked` beside `taskDetail`. The place shown («2/5») is the one in the current order, so it changes when a more urgent task arrives. The two arrows go first in the bar and the text after them, since «1/5» and «Te esperan 4» differ in width and would move an arrow placed after them.

The snapshot takes up to some seconds to say that an answered agent works. So once the hub accepts an answer or a text, the panel leaves that task out of who waits, in this device, until its pane changes state, its question has another fingerprint or 10 s pass. The last one brings back an answer that the agent did not take.

A window can keep its mark after its question is gone: until a long command that was allowed ends, or for as long as an agent waits after a «No». The hub tells those tasks apart (D7), and the board gives them a state of their own, «Ya no pregunta nada», which does not wait and shows no time, since the mark's is when the agent asked. In Doing they go first among those that do not wait, since their agent may be idle. The panel keeps asking for their question by the window's mark, so the next one brings them back.

A press on an arrow keeps the focus on it, and the title and state of the task it opens are announced in a `role="status"`; a tap on a card moves the focus to the detail.

**Alternatives:** The index in the current list: after an answer everything moves up one place and the next arrow would skip a task. Going to the next one by itself after an answer: the owner would not see whether the agent took it, and asked for arrows. Leaving out a task once its detail was seen: a question would be lost by looking at it.

**Consequences:** For up to 10 s another device can still count a task answered on this one.

### D17. One icon per action, from the panel's own set

**Context:** `icons.tsx` has the panel's icons, drawn on a 24 px grid in the text's colour. Several actions of the board have none.

**Decision:** The board's actions take their icon from one table in `web/src/components/taskActions.tsx`, which holds the text and the icon of each action, and the missing ones (run, queue, send, edit, undo, open outside, previous, next, pause) are added to `icons.tsx`. Its `IconReload`, `IconCheck`, `IconClose`, `IconTrash`, `IconTerminal` and `IconBell` are reused.

**Alternatives:** An icon written in each button: the same action would end up with two. Icons on an agent's options: the hub does not know what each option means, and its number is the one of the terminal.

**Consequences:** `delegated-tasks` adds its approval actions to that table.

### D18. A question is read in a tall window, and the window is put back

**Context:** The owner tried the board on a phone: its keyboard had left the agent's window at some 15 rows, tmux keeps that size once the phone is gone, and Claude Code draws there one option of four. Measured with real agents at 48 columns: Claude Code marks what is missing as «+4 more options» or «↓ 3 more» depending on the height, and between 24 and 28 rows the hub took the last option in sight for the row to write in; Copilot CLI shows one option of five and marks nothing. With every option in sight, a question of 32 rows was not read either, since the parser looks at the last 24.

**Decision:** The reading of a question (`readQuestion`), the typing of its answer and the choice of a notice's button run inside a hold that gives the pane rows enough. When `window_active_clients` is 0, the pane is lower than 80 rows and the window has no `window-size` of its own, the hold sends, as one tmux command, `resize-window -y 200` and `set-option -wu window-size`, waits until the agent has drawn the screen again (at least 500 ms, since tmux may hold the new size back for 250 ms, then two equal looks, 2 s at most), runs what it was given, and puts the height and the layout back with another such command, unless a client came meanwhile. One hold per window at a time: a second one joins it. The hub keeps, per pane, the low screen a question was read from, taken right before its window was made taller, and does not make it taller again while that screen and the pane's mark are the same. What moves on the screen by itself while the agent waits is left out of that comparison by the provider's `steady`: Copilot CLI counts the seconds of its wait, Claude Code blinks the bullet of the tool a permission is for and, in some versions, counts its seconds beside it, and Antigravity turns the spinner of what runs.

A reading can fail, and only a good one is kept for good. «Drawn again» means that the screen is no longer the one tmux left right after the resize: two equal looks of that one say nothing, and are waited out up to the 2 s. After the reading the hold looks at the window again, and a terminal that came meanwhile makes the reading count as one of a window that is shown. A reading with no question in it, or one the agent was not seen to draw again for, is tried again after 2 s, and each further one that gives the same after twice the last wait, 30 s at most; one that gives the same question three times is taken as good. The same waits hold back a screen that keeps changing around the same question, so whatever `steady` misses costs one resize every 30 s and not one per poll. A low screen that shows the agent's input box and no menu asks nothing, as after a refused permission or while an allowed command runs with the pane still marked: its window is not made taller, and it counts for no wait, so the next question is read as soon as it is drawn. A pane of some 7 rows or fewer has no room for that box. There the hub goes by movement: when the last reading in a tall window found no question, a low screen that is another one and has stayed the same from one poll to the next, `steady` applied, is read at once. The waits go on from where they were when that reading saw the agent's input box in the tall window, since it then asks nothing for sure, and start over otherwise. A screen that moves and stops every few seconds costs one reading per stop. Measured with a real Claude Code at 3 to 8 rows: while it works its last rows count the seconds, so two polls hardly ever show the same (a fixed tip takes the place of that count now and then, which costs one reading more each time), and a question stays still. Two permissions in a row can leave the same low screen there, with what they ask for out of sight, so a reading is not kept for a pane no board has asked about for 10 s: it is read again. Before that, tmux's `window_activity` tells them apart. The hub takes it once the window is back at its size and its programs have had their 500 ms to draw themselves again, without waiting for a board to ask, so that a second permission that is there at the next poll is told apart too: when the window has written something since then and stops, the question is read again even if the low screen is the same, by the same growing waits while it comes out the same, since the program of another pane of the window moves that time too. Measured with a real Claude Code: at 15 rows or fewer that time stands still while it asks, and at 30 the bullet that blinks moves it every second, so it never stops and nothing is read again. Copilot CLI writes nothing at all while a permission waits, so the signal serves it too. When a reading gives the same question again, that time is left to the next poll instead: a program that takes about a second to draw itself in the size its window is back at would otherwise pass, each time, for one that asked something else. One that takes longer than the 2 s between two polls still does, by the growing waits, so once every 30 s in the end; holding the time back until those waits have passed would stop it, at the price of missing a second permission that comes meanwhile, and no agent measured is that slow. The signal has two limits, where two permissions with the same low screen and mark are told apart only by the 10 s with no board: a window something writes in all the time, as the program of another pane may, and a second permission drawn before the hub has taken that time, less than a second after the window is put back, or before the next poll when the reading gave the same question again. The latter needs the first one allowed that soon with no terminal on the window, and not from the board, whose answers drop the reading. An answer to the earlier one is refused in any case, since the question is compared before anything is typed. The previews skip a window in a hold and keep its last screen.

The parser changes too: `↓ N more` under the options counts as hidden options, a question of Claude Code or Antigravity is looked for in the whole screen instead of its last 24 rows when its footer closes the screen, and a Copilot CLI question whose box fills the pane is not taken as whole without its row to write in, or with the cursor past the first option in sight. The field a Copilot CLI question opens is told from the input box by the rule that closes the question right over it, since a low pane leaves the question's footer out of sight.

**Alternatives:** Reading the options from the hook's payload (`tool_input`): it has all of them, but every machine would need a new kit, Antigravity and permissions would still be read from the screen, and the answer has to be checked on it anyway. Walking the options with the arrow keys: it moves the owner's cursor and takes one capture per row. Zooming or detaching nothing and only fixing the parser: it cannot show what is not drawn.

**Consequences:** `resize-window` sets the window's `window-size` to `manual`; taking that back in the same command means that a hub that stops in the middle leaves a tall window which the next client puts at its own size. The programs in the other panes of that window draw themselves twice per question. A window somebody looks at is never touched, so a question cut there is still answered there, and an answer sent to it is refused saying so. Reading a question for the first time takes one second more. Antigravity in a low pane was checked only with a made-up screen.

### D19. A session is a task the hub writes by itself

**Context:** Trying the branch, the owner missed the sessions no task launched. The card, the detail, the questions, the answers and «Te esperan» all read a `BoardTask`.

**Decision:** `TaskOrigin` gains `{ kind: 'session'; title: string }`. `WorkItemKind`, the kinds a route may send, does not. On each poll of a machine that answers with a known tmux server, `machineChanged` gives a task in Doing to every window that has an agent's pane (`agentOf`) and whose tmux server and window are in no task of the board. The windows are those the panel lists, so a window in two spaces has one card. The task holds the pane's folder as its target, an empty prompt, its agent and its window, already seen. The title, the folder and the agent are the window's, and the hub saves them when they change, so that a closed window leaves the last ones.

A launch opens its window before the hub knows its id, so a poll in between would take that window for a session. No session is created on a machine while a task launches there, and the end of a launch drops any session on its window.

The sessions are saved in `task-sessions.json`, apart from `tasks.json`, written only when they change. A hub of an earlier version has no case for the kind, and with one file every return to it would find such tasks.

**Alternatives:** Cards drawn by the panel from the snapshot, with nothing saved: no Done, no time kept over a restart, and a second path for each action. One card per pane: the owner thinks in windows, and «Ver ventana» opens one.

**Consequences:** «En curso», the header, the `tasks` of `GET /api/status` and the Stream Deck's «Tareas» key count them too, since all of them say what the board shows.

### D20. When a session ends, and when a task comes back

**Context:** A launched task waits in Doing when its window is lost, since the work asked for may be undone. Nothing was asked for in a session. And a task in Done can go on in its open window, where the board would not show it.

**Decision:** A session goes to Done when its window or its tmux server is gone, when no pane of it has had an agent for 30 s, or when its machine leaves the panel. The 30 s cover an agent that restarts; they are counted in memory, so a hub that restarts counts them again.

For the way back, a task in Done keeps what its window has shown since it got there: `underway`, the panes whose agent has been at work, or asking, in every look since, and whether no agent was seen for 30 s. An agent that works or asks and is not among those under way brings the task back; after the 30 s, any agent does. The panes are followed one by one, since two agents of a window rest at different times. For a session every agent of the window counts. For a launched task only its own does, while its pane has one; without it, any agent of the window, which is whose state the card shows then. The work of an agent that does not count goes among what is under way as it starts, so a neighbour in the middle of a turn does not bring a task back by the task's own agent quitting. The first look takes all the work it sees, and a look with no agent in the window changes nothing. An agent runs the command that marks its task done in the middle of its turn, and a permission for that very command sets the pane to work again afterwards, so a comparison of times would bring that task back at once. When the last poll is from before that turn, its pane counts as under way until a look sees it at work.

A task that comes back by itself is marked, and its next Done tells nothing to Trello or GitHub: the owner may have moved the card or opened the issue again since. The owner's own «Volver a Doing» takes the mark away, as today. A session whose window is gone does not offer that button.

A task in Done whose window is open with an agent is neither removed nor expired, or the next poll would make a session of it. Nor does it expire while its machine does not answer.

**Alternatives:** A new session card for the later work: two cards for one window, one of them in Done. Leaving launched tasks out of the way back: their agent could ask with nothing on the board saying so.

**Consequences:** One more message to the agent of a finished task brings its card back to Doing and takes a slot until it is done again. If an agent rests for less time than there is between two polls, its card stays in Done until its next rest.

### D21. Which agent a session's card speaks for

**Context:** A launched task has its pane. The window of a session can have several agents, and the one that matters changes.

**Decision:** A pure function in `shared/board.ts` gives the pane of a task from the snapshot: a launched task's is its own, and a session's is its most urgent agent pane, by the order the windows' state already uses, the first one on a tie. The hub and the panel use the same one. `POST /api/tasks/:id/answer` and `/message` carry the pane the panel showed, and the hub refuses it with 409 unless it is that launched task's pane or, for a session, a pane of its window with an agent. The questions' route reads every asking pane of a session's window, not only the one its card shows, and answers them by task and pane, since the detail may be on another one. The panel keeps a draft per task and pane, and the detail stays on the pane whose draft has text while that pane has an agent. With no draft, it stays on the pane whose finished turn it shows (D24).

**Alternatives:** Letting the hub choose when the text arrives: a text for one agent would reach the other one when it starts to ask in between.

**Consequences:** The pane is part of both bodies, which only the panel sends.

### D22. A limit per machine and no global one

**Context:** The queue had a global limit of 3 and one of 2 for every machine alike. The owner wants a queue per machine, of 10.

**Decision:** `TaskSettings` becomes `{ limits: Record<string, number>; paused: boolean }`. A machine with no entry has `DEFAULT_TASK_LIMIT`, 10. A patch names only the machines it changes and is merged into what the hub keeps, so two devices do not undo each other. A limit is a whole number from 1; anything else is refused. `planQueue` drops the global check and looks at each machine's limit; it still launches one task at a time, and each machine keeps its order. The old two numbers are not read: they do not say anything about a queue of 10.

The place in the queue is counted per machine, in `shared/board.ts`, for the notice, the card and the extension.

«Ejecutar ya» does not go through `planQueue`, so no limit stops it. The limits only hold back what the hub launches on its own.

**Alternatives:** A limit in each machine's own settings: it would be far from the board and the pause.

**Consequences:** The machine's limit survives if the machine is taken out of the panel and added again with the same id.

### D23. The load of a machine is shown where one is chosen

**Context:** `LaunchPlaceFields` draws the machine field of «Nueva tarea», the explorer's form, the scheduled messages and the automations; `MachineStep` asks for one in «Nuevo espacio» and «Nueva ventana»; the extension draws its own from `GET /api/ext/targets`.

**Decision:** One function in `shared/board.ts` gives a machine's tasks in course and its limit, and another its text («3/10 en curso»). The panel reads the first from the tasks and the settings it already has, and the hub adds `running` and `limit` to each machine of `ExtTargets`. At the limit or over it, the count goes in red with «al límite» or «por encima de su límite». The options of a `<select>` cannot be coloured in every browser, so the chosen machine's count goes in a line under the field, and the options carry only the text. Nothing is disabled and nothing asks for a confirmation: the owner said that the limit is advice when they launch by hand.

**Alternatives:** A list of buttons in place of the field: the next change redraws these forms to ask for the folder first, and can take it from there.

**Consequences:** The extension's numbers are those of when its dialog opened.

### D24. The detail of a finished turn marks it as seen

**Context:** The hub takes a finished turn (✅) as seen once a connection's `view` stays on its pane for a second and a half (`markSeen` of `index.ts`, which has the kit turn it into 🤖). Only `WindowView` sent a `view`, so the detail, which shows that pane's screen, left the task waiting until its window was opened.

**Decision:** While the detail of a task in Doing shows a pane, the panel sends the same `view` a window sends, with the pane of the agent the detail is on (D21), and clears it when it closes. It sends it again when that pane's turn finishes, since the hub looks at the state only when a `view` arrives. The pane to send comes from a pure function in `shared/board.ts`. The hub does not change.

A seen turn makes its agent the least urgent of a session's window, so the detail would go to the next one that finished, and mark that one too with nobody having looked at it. The detail therefore keeps the pane whose finished turn it shows, until that agent works or goes, another one asks, or the detail closes or changes task. Meanwhile it says that another agent has finished, as it says that another one asks.

**Alternatives:** A message of its own to mark a pane as seen: a second path for the same thing, without the wait that tells looking from passing by with the arrows.

**Consequences:** As with a window open in the panel, the connections list says what that device is looking at, and the hub sends no push for that window while its detail is on screen, whose question can be answered there. A finished task leaves «Te esperan» while its detail is open, so the bar goes from «2/5» to «Te esperan 4», and the arrows go on from its place (D16).

### D25. Each column is its own scroll, and on a phone the three are side by side

**Context:** One box, `.tb-columns`, scrolled the three columns together. On a phone only the tab's column was drawn.

**Decision:** The board's height is that of the screen, and each column scrolls its own list under its name. On a phone the three columns are drawn side by side in a strip as wide as three screens that the browser scrolls sideways with `scroll-snap`, one column at a time, as the columns of the explorer already do. The tab follows the strip and a tap on a tab scrolls it. The browser tells a sideways swipe from a vertical one and moves the column with the finger, and each column keeps its own place. The columns out of view are `inert`, and their mascots are still.

**Alternatives:** A touch listener that changes the tab at the end of the gesture, as the header of a window does: nothing would follow the finger, and it would have to tell the two directions apart by itself.

**Consequences:** A phone draws the cards of the three columns, at a cost measured as in D14 with 20 cards: with the mascots, the mean goes from 24.9 to 26.8 ms per frame at rest and from 26.4 to 28.0 while scrolling, and without them it does not change. A card is out of view when it is out of its column or its column is out of the strip.

## Risks / Trade-offs

- [Making a window taller disturbs what runs in it] → Only with no client on it, once per question while nothing is written in that window and ever less often otherwise, and the layout is compared and put back. Tests use a real tmux with a split window, a client that arrives in the middle and a hold cut short.

- [The hub types an answer into something that is not the question] → The fingerprint is compared on a capture taken right before; every step of the free text is confirmed on the screen; Enter goes only with the text in the field; the lock keeps others out. Tests drive each provider with real screens of a permission replacing the question at each step.
- [Between the last capture and the key, the screen can still change] → The window is one tmux command long. The same limit already exists in the answer buttons of the notices.
- [The three agents' free fields are undocumented and may change] → D5: what is not recognised is not offered.
- [Tapping a task no longer opens its window, and the owner is used to it] → The detail shows the window's screen with «Ver ventana» under it, and the changelog says it.
- [A session is taken for a task's window, or gets two cards] → No session is created on a machine that is launching, and the end of the launch drops one on its window. Tests make a poll arrive in the middle of a launch.
- [An agent that is not detected for a moment ends its session] → 30 s of grace, tested with an agent that goes and comes back.
- [Hub restarts and machines that sleep] → A machine that does not answer changes nothing, and expiry waits for it.
- [Polling questions over SSH] → Only waiting tasks, sessions included now, only with the board visible, one capture shared by every device.
- [A test tmux that reaches the owner's real server] → Every `tmux` of the probes and the tests names its socket with `-S`, with `-f /dev/null`, and runs under a memory limit, as the host-kit standards say.
- [The probes start real agents on this machine's accounts] → Short prompts in a temporary folder, one agent at a time, closed at the end.

## Migration Plan

Nothing to migrate: old tasks load as they are, and the kit does not change. The first poll of each machine gives a card to the agents already open. The queue's two old limits are dropped, and each machine starts with 10. The change goes to the hub with a release, or before it as a branch trial on the owner's yes.

Going back to a version without this change: the sessions are in a file it does not read, and the limits go back to its own defaults. Tasks written by hand stay in `tasks.json`, shown with no origin, and the queue would launch them with their prompt alone, without the instructions to rename the window and to mark the task done. Before going back, remove the ones in the Inbox or let them run.
