# Design

## Context

The hub keeps each task with a stage, `TaskColumn` (`inbox`, `doing`, `done`), and the board draws one column per stage. What the agent is doing is worked out in the browser, by `taskState` of `shared/board.ts`, from the task and the last snapshot of its machine. So the five columns need nothing new from the hub: the state is already there, and today it only orders the cards of Doing.

What exists and is reused:

- `taskState`, `withAnswered`, `waitsForOwner` and `boardOrder` (`shared/board.ts`), tested in `server/src/board-rules.test.ts`.
- `held` and `holdAnswered` (`web/src/taskBoard.ts`): a task just answered stops waiting at once, for 10 seconds.
- `GitScanner` (`server/src/git.ts`), which already asks for the branch of every folder and drops it in a linked worktree.
- `contextScript` and `parseContext` (`server/src/project-refs.ts`): the repository and the Trello board of a folder.
- `GitHubService.issue`, `TrelloService.cardUrl` and `refUrl` (`shared/refs.ts`).
- `Mascot.tsx` and `MASCOT_PALETTES`, for the colours of the trail.

The owner validated the columns, the jump, the trail and the links on an HTML mock-up kept outside the repository. This document records what it settled; the specs hold the behaviour.

## Goals / Non-Goals

**Goals:**

- The owner knows from the column alone what each agent is doing.
- A change of state is seen when it happens, and its direction says what changed.
- Nothing asks the owner to file a task that is over.
- A card leads to everything its task is about.

**Non-Goals:**

- Any change in the stored stages, the queue, its limits or what is told to Trello and GitHub.
- A general animation layer for the panel: the jump belongs to the board.

## The flow of a change of column

```
kit      -> tmux options of the pane            the agent's state, as today
hub      -> { t: 'host' } / { t: 'tasks' }      as today
web         taskState -> boardColumn -> settle (1 s, or while the card is in use)
              the settled column changed, board in view, motion allowed?
                yes: measure the card -> render the new column -> measure its place
                     -> jump and trail -> open the card
                no:  fade
```

## The flow of a link

```
GitScanner        branch of the pane's folder, linked worktrees included
TaskLinks (new)   on a new branch, at the end of a turn, every 2 min with a panel connected
  -> machine      contextScript(folder)                     repository, Trello board (kept 10 min)
  -> GitHub       GET /repos/{o}/{r}/pulls?head={o}:{branch}&state=all
                  GET /repos/{o}/{r}/issues/{n}             only for a branch with a number
  -> Trello       GET /boards/{board}/cards/{n}             only for a branch with a number
  -> TaskBoard    task.links, saved and broadcast when they change
```

## Decisions

### D1. The visible column is worked out, and the stored stage stays

**Context**: the queue, the limits, the load of a machine, `/api/status` and the moves in Trello and GitHub all read `inbox`, `doing` and `done`. The state of an agent changes many times an hour.

**Decision**: a pure function `boardColumn(task, status, last)` in `shared/board.ts` gives the visible column, `last` being the last one known, and `boardOrder` returns five lists, each one in the order of D18.

| Stage | State | Column |
|---|---|---|
| Inbox | queued, launching | En cola |
| Inbox | failed | Te esperan |
| Doing | working, answered | Trabajando |
| Doing | question, permission, finished, lost | Te esperan |
| Doing | seen or none, in the first 20 s after its launch (D16) | Trabajando |
| Doing | seen, or none («Abierta») | En reposo |
| Doing | offline | the last one known (here, else by the hub, D18), else En reposo |
| Done | none | Hechas |

**Consequences**: no migration. The hub stores no column to decide by; it keeps only when each card got to its own, for the order (D18). «Te esperan» holds what the header counts, since both use `waitsForOwner`, plus the dimmed cards that were there when their machine stopped answering (D13), which the header does not count. A device that opens the board with a machine down takes the last column of its tasks from what the hub remembers (D18), so it shows them where the other devices do.

The specs keep «in the Inbox», «in Doing» and «in Done» for the stage, and name the columns in quotes.

### D2. The old names leave every text the owner reads

The board no longer has a column called Inbox or Doing, so a text that sends the owner to one is wrong. The stage is said «en cola», «en marcha» and «hecha». It changes in `duplicateError`, `moveProblem`, `addedNotices`, the refusals of `server/src/board.ts` and `task-replies.ts`, the forms, the explorer and the Stream Deck key. A launch that failed says «Te espera en el tablero» in place of «Sigue en el Inbox», since its card is in «Te esperan». The templates that said «en Inbox» take the whole phrase, never «en» twice. «Volver a Doing» becomes «Reabrir». Trello's own lists called Doing and Done keep their names, in the texts and in the code that finds them.

### D3. «Marcar como hecha» lives only in the «⋯» menu

The menu is the panel's own (`web/src/menus.ts`), so it already closes with Escape, with the back button and with a press outside. The button is 44 px on a touch screen, in the top right corner of the card, over the layer that opens the detail. `POST /api/tasks/:id/move` does not change.

### D4. The agent's own mark goes, and the hub still answers it

**Decision**: `doneInstruction`, `TASK_DONE_KIT`, `doneByPane`, the `marking` set and the kit's `task-done` are deleted. `POST /api/notify` with `task-done` keeps its checks and answers `{ done: false }`.

**Consequences**: the kit updates apart from the hub, so both mixes were checked by reading the code. An older kit with a new hub says that there was no task to mark. A new kit with an older hub is asked by the prompt for a command it does not have: it prints its usage and changes nothing. The branch of the notice in the hub can go once no machine has the older kit.

### D5. A change waits one second before it moves the card

The state goes through short steps: an answered agent works for an instant and asks again, and a turn may end and start within a poll. A pure function in `shared/board.ts` takes the settled columns, the ones worked out now, the cards in use and the time, and returns the new settled ones and when to look again. A card in use is one that shows something not sent (the text of «Otra respuesta…», options ticked or a page answered of the questions it still asks, from `taskDrafts.ts`), or with an open menu or a press under way. The browser's own menu can keep the `pointerup` of a press of the mouse, so it ends the press too, as in `Select.tsx`. A text left in the box of the detail does not hold it: the card shows nothing of it, so it would stay in a column its state denies with no reason in sight. While a held card waits for the owner, «Te esperan» does not say that nobody does. A task that reaches Done or leaves it moves at once, since no passing state does that and the owner has just asked for it, or closed its window. The state in words, the header's count and the notices do not wait.

### D6. The mascot jumps on a layer over the board

- The jump is a parabola from the mascot's place to its new one, as 31 keyframes of `transform` for the Web Animations API, with the squash of the mascot at both ends. Its peak is 46 px plus 14 % of the distance, 130 px at most, and never leaves the board.
- The target card opens with a `clip-path` circle around the mascot. The other cards slide from their old places (measured before and after the render).
- The layer takes no presses, is hidden from screen readers, and exists only while something jumps. `will-change: transform` is set on what moves: without it Chrome on a phone remakes the layers at the end of an animation, which was seen as a flicker in the phone sheets.
- Every place is measured before anything is written: measuring and writing card by card lays the page out once per card, and took twice as long with 50 cards.
- A card that slid or opened keeps its layer, and on a phone the tabs are painted over the strip of the columns: a layer that comes and goes is what flickers.
- Nothing moves during the first second after the board opens, the browser's tab comes back or the hub answers again: those changes happened unseen. A swipe of the strip or a change of width ends the jumps under way, whose places are no longer true.
- The columns take `overflow-anchor: none`, and the focus goes back without scrolling. On a phone, when the card ends out of view, the focus goes to the tab of its column.
- The arc and the points of the trail are pure functions in `shared/board-jump.ts`, tested from `server/src/board-jump.test.ts`, since the web layer has no test runner.

### D7. The trail is one canvas, drawn on a pixel grid

One `<canvas>` in the same layer, with squares of 2.6 px, the size of the mascot's pixels. Points snap to the grid, or the trail shows gaps of 1 px. Each point lives 420 ms: its height goes from 7 pixels to 1, and the last ones drop at random. The colour is `claude.body` of the space's palette, or the five stops of `agy` side by side; Copilot CLI uses its body colour. The canvas is removed when its last point goes out. It holds one pixel per square and the stylesheet scales it up, so there is little to paint.

### D8. On a phone the tabs are the other columns

Only one column is in view, so the jump goes to the tab, or comes from it. The names of the five tabs are 11 px, which fits 360 px of width in the mock-up. The board never changes tab by itself: the owner may be reading.

### D9. The links live on the task

**Context**: a pull request matters most once the window is closed, when nothing can be asked to the machine any more.

**Decision**: `BoardTask` gains `links?: TaskLink[]`, with what the hub has found: a pull request, an issue or a card, each with its number, its place and its state. The hub saves them with the task. The link of the origin is not copied there: `shared/task-links.ts` joins both into what the card shows, without repeating one.

**Consequences**: no new route, and every device gets them with the board. An older hub ignores the field.

### D10. The hub looks for a pull request by its branch

**Decision**: a new `TaskLinks` (`server/src/task-links.ts`) asks GitHub for the pull requests whose head is the branch, once per repository and branch however many tasks share it. It asks when the branch is new, when a turn ends, and every 2 minutes while a panel is connected. Open ones count always. Merged and closed ones count when they ended after the task was added, so a long-lived branch does not bring its old ones. At most five are kept.

**Alternatives**: reading them with `gh` on each machine needs it installed and signed in there. Reading the numbers an agent writes on its screen (`shared/refs.ts`) would link any pull request it mentions.

**Consequences**: with 20 branches it is about 600 requests an hour, and a token has 5,000. A merged one is not asked about again. A pull request opened from a fork is not found, since it lives in another repository.

An open pull request that no branch brings again (its task is in Done, its machine is down or its agent changed branch) is read by its number every 2 minutes, with `GET /repos/{o}/{r}/pulls/{n}`, until it ends: its card has to say that it was merged. The answers are filtered by `head.ref`, since GitHub lists every pull request when it cannot read `head`.

A review tells of its pull request and never that a branch has none, so an archived change does not take the link away. What a number is, and the project of a folder, are kept 10 minutes, and a failure is not kept. With «Cambios de OpenSpec» off the hub reads no review, so a task on Bitbucket gets no link.

### D11. The branch of a linked worktree stays in `PaneGit`

`parseGit` reads it and drops it today. It becomes `{ worktree, branch? }`. Every reader tells the two kinds apart by `worktree`, never by `branch`; the audit of the tasks checks each one, since a reader that asks for `branch` first, as `TaskCard.tsx` does today, would show it in place of the worktree.

### D12. The missing permission shows in Ajustes, not on the card

**Context**: a public repository answers without any permission: it was checked with GitHub's API. For the rest, GitHub's documentation was read (REST API, «Permissions required for fine-grained personal access tokens» and «Troubleshooting the REST API»). `GET /repos/{owner}/{repo}/pulls` needs the repository permission «Pull requests» (read), and `GET /repos/{owner}/{repo}/issues/{n}` needs «Issues» (read). A token that lacks a permission gets the error «Resource not accessible by personal access token», and the header `X-Accepted-GitHub-Permissions` names what is needed (`pull_requests=read`). The documentation does not tie that error to one code: it says that insufficient permissions give a 404 or a 403, and that a private repository out of the token's reach gives a 404. It was not tried with a token of that kind.

**Decision**: only a 403 whose message says that the resource is not accessible («Resource not accessible by…») counts as the missing permission, and Ajustes names «Pull requests» (read) and the repository. It stops being said once GitHub answers for that repository, and when the token changes.

**Consequences**: a 404 may be a token that does not reach the repository, or a repository that is gone. It is not told apart, so it is written in the hub's log and not in Ajustes, like a failure of the network or GitHub's limit of requests, which also answers 403 with another message.

### D13. A card is dimmed by its machine, not by its state

`taskState` says `offline` only for a task in Doing; a queued one stays `queued`. So the card asks for the status of its machine, which `taskView` already finds, and dims in both stages. The mascot and the surface are dimmed, never the whole card with `opacity`: the line that says «linux-box no está conectada» has to keep its contrast, and an `opacity` on the card would take it too. A dimmed card moves nothing, so it costs nothing while the machine is down.

### D14. The number of jumps at once belongs to the device

**Context**: the six of the mock-up was a guess, for the cost of the animation on a slow phone and because more arcs at once are hard to follow. Nothing was measured.

**Decision**: a preference of the device, `mascotJumps` (`web/src/prefs.ts`), from 0 to 50 and 6 by default, beside «Mascotas de los agentes» in `Settings.tsx`. It is of the device, not of the hub, because a computer can take more than a phone, and the switch of the mascots is of the device too. The check of the value is a pure function in `shared/board-jump.ts`, also applied to what is read from the storage, where anything else counts as 6.

**Consequences**: a high number may drop frames on a slow device, by the owner's choice. Measured in Chrome with software painting and the processor slowed down six times, on a phone's width, with 50 cards changing column at once: the median frame takes 17 ms with no jump, 33 ms with 6 and 83 ms with 50, so 6 stays.

### D15. The other agents of a window are lines of its card

**Context**: a window has one card, which shows its most urgent agent. The others are known, since every pane of the snapshot carries its agent and its state, but the card says of them only that one waits, and only while a draft holds it on another agent.

**Decision**: a pure function in `shared/board.ts` gives the panes with an agent other than the one the card shows, in the order of the window. The one shown is the agent the card talks to (`talkPane`), so a card held by an answer half written lists the most urgent one below. When the pane of a launched task no longer has an agent, its card stands for its window, and the one shown is the most urgent of the window (`agentPane`). Each line takes its words from the same table as the card, in lower case after the name, and «abierta» for an agent with no state. Its mascot is an ornament for a screen reader, since the text already says it, and with the mascots turned off it is not drawn, not even as an emoji. It stays still when the card's own does: scrolled out, covered or dimmed.

The hub sends no window of a machine that does not answer, so the browser keeps the last lines it drew in memory, as it does with the last column (D1).

**Consequences**: nothing new in the hub nor in a payload. A panel opened while the machine is down shows no section until it answers. The detail does not change: it already says that another agent waits. The jump (D6) reads only the card's own mascot, so a change of agent inside a column moves nothing.

### D16. A task just launched is still launching until its agent starts

**Context**: the hub puts a task in Doing as soon as it has typed the command. Its pane shows no state then, and `idle` from the start of the agent's session to its first prompt. That is the state of a turn already seen, so the card went to «En reposo» for a few seconds, with «Turno terminado», and jumped twice.

**Decision**: in the 20 seconds after `doingAt`, a launched task whose agent shows no state or is idle keeps the state `launching`, «Lanzando», which `boardColumn` sends to «Trabajando» in Doing. Any other state ends it at once: the agent works, asks to trust the folder or loses its window. The rule is a pure function in `shared/board.ts` that takes the time, and the browser looks again when the 20 seconds are over. `doingAt` is the hub's time, and the browser reads it by the hub's clock (D18), so a device with a wrong clock shows the state as the others do. A time that is not within those 20 seconds, before or after, does not count. A session has no launch, and a task reopened keeps its old `doingAt`, so neither is concerned.

**Alternatives**: keeping `launching` in the hub until the first turn would change what the queue and the limits read, for something only the screen needs.

**Consequences**: a machine that takes longer to start an agent shows it in «En reposo» until it works, as before. A first turn that ends, and is seen, within 20 seconds of the launch says «Lanzando» for what is left of them, since a seen turn and an agent with none have the same state. The header's count of the ones at work leaves a launching one out until it works.

### D17. The cards look at where they are together

**Problem**: each card reads whether it is scrolled out of view (`useScrolledOut` of `TaskCard.tsx`) in a layout effect of its own, after every render, and sets up its listeners and its `ResizeObserver` again each time. When many cards change at once, a card's read comes after another card's write, so the browser lays the board out again for each one: with 50 cards changing in the same moment, one frame takes between 400 and 600 ms, and the jumps start late. The code was there before this change, but a machine that answers again now moves many cards at once.

**Decision**: the cards on screen share one watcher. A render only asks for a look; the looks asked for in the same moment are done together, once every card has rendered and before the browser paints: first every rectangle is read, then what changed is told to its cards. One scroll listener per box and one `ResizeObserver` serve all the cards, and are kept between renders. What a card shows does not change: a mascot out of view stands still, and moves again when it comes into view.

A card that slides (D6) is drawn elsewhere than it is until it arrives. So the look that is pending is done before the slides start, with every card where it is going, and a card on its way is not read until its slide ends or is cut. Read halfway, it could stand still in view until the next look.

Measured with 50 cards changing at once at 1440 px, the median of five runs: the longest frame goes from 583 to 283 ms, and from 3783 to 1333 ms with the processor six times slower. What is left is mostly the render and the first layout of 50 cards that mount again in another column.

**Alternative left out**: an `IntersectionObserver`, which makes Chrome run the main thread for every frame of any animation while it observes.

### D18. The last card that moved goes on top, and the hub remembers when

**Problem**: the owner asked, on trying the board, that in every column the last card that moved is on top and the old ones go down. The time is not known today. The times of the stages (`addedAt`, `doingAt`, `doneAt`) say nothing of a change between «Trabajando», «Te esperan» and «En reposo». `since` of a pane starts again at each change of state, also inside a column, and is lost when the hub starts again. A time kept by the browser would give the phone and the computer different orders.

**Decision**:
- The hub keeps on each task the column its card is in and since when (`moved`, optional, in `tasks.json` and `task-sessions.json`), worked out with the same pure functions as the browser: `taskState`, `withLaunching`, `boardColumn` and `settleColumns`, so that a state that passes does not count (D5). Only the order reads it, and the column of a task whose machine does not answer on a device that has just opened the board (D1). A task saved without it takes the time of its stage.
- On the screen, the place of a card is a time of the hub's clock, and the latest goes on top. It is the time the hub keeps for the column the card is shown in or, while the hub has said none, when the device first saw the state that took it there. So each device ends with the hub's order, however many cards changed and whatever it missed asleep, and no place depends on the other cards.
- The message with the tasks says the hub's time (`now`), and the device adds the difference to its own clock. It keeps the largest difference heard since it connected: a message that arrives late only makes it smaller. The time a task just launched has to start (`withLaunching`) is read by the same clock, or a device an hour ahead would show it in another column.
- A card the device sees for the first time takes the time the hub has of it, even when its state asks for another column already: the hub's next time follows within a second.
- A card in use keeps its place, and takes the hub's once it is left.
- The hub looks again as soon as a change has lasted its second (`lookAt` of `settleColumns`), and when the 20 seconds of a launch are over (D16), so its time reaches the devices about when the card moves there.
- A machine that does not answer changes no time, so a dimmed card stays where it was.

A card can land below others: it was in use when they got there, or the hub never saw it leave the column it goes back to. The other devices show it there too.

A task whose mark outlived its question gets to «Trabajando» for the hub too. The hub reads the questions for the browsers (`GET /api/tasks/questions`), so that route tells the board which agents ask nothing any more. The board keeps their panes on the task (`unasked`) while the window keeps its mark, also after the hub starts again, and sends them with the tasks. `withAnswered` reads them in the hub and in the browser alike, so no device works it out apart. A read that could not see a screen changes nothing. Without it the hub would record the change when the mark goes, maybe half an hour later, and the card would jump above others without changing column.

A task just answered moves on the device at once, with the device's time, and the hub's comes with its next look or its next read of the questions.

**Alternative left out**: to fix the place of a card as it lands, above or between those already there. Each case the device had not seen (a sleep, a card in use, a time of the hub that comes late, many cards at once) needed a rule of its own.

«En cola» follows the same rule, so the next one to launch is at the bottom. The order of the queue does not change, and each card says its place. «Te esperan», the header's button, and the arrows of the detail still go through who waits by urgency (`waiting` of `boardOrder`): the owner chose it, since an old question at the bottom of the column would be the last one otherwise.

A card that went and came back unseen changes its place with no slide: nothing crossed the board on that device.

**Consequences**: a change of column writes one of the two files and sends the tasks to the browsers, as a change of stage does.

**Alternative left out**: ordering by the later of `since` and the times of the stage. It needs nothing stored, but the order breaks each time the hub starts again.

### D19. A card says each thing once, in one line

A card said its folder, its branch and the progress of its change under the machine, beside the mascot. In a worktree the folder and the branch are the same text, the origin of a Trello card is the text of its link, and so is the pull request of the progress. Each line broke in two or three, with the room below the mascot empty.

The owner chose what stays: the title, the state, the machine, the space, the branch, the progress and the links. The origin goes to the detail, which keeps showing everything whole. The title and the state stay beside the mascot, and the other lines start below it and take the whole width: one line for the machine and the space, one for the branch, one for each change, each cut with «…».

Beside the machine goes the space, on every card. A first version put the origin there, which was a repository on one card, a space on the next and nothing on a Trello card, whose link already names its board: the same place said three things, and its absence read as a fault. A task that has not launched has no space yet, so it says the folder it will open in, which gives the space its name.

The number of a pull request leaves the progress only when the card has a link to that number. A task whose pull request the hub could not find (no permission, another host) keeps it there.

**Alternative left out**: to float the mascot so that the text goes round it. Each card would have its lines start at a different place, by the length of its title.

### D20. «Marcar como leída» is a route of the task, and marks what the card waits for

A finished turn counted as seen only by looking at it, in its window or in the detail, for a second and a half. With several cards in «Te esperan» the owner had to open each one.

The card's button calls `POST /api/tasks/:id/seen`. The hub works out the panes from the task, with a pure function of `shared/board.ts`: the task's own agent, every agent of the window for a session, and for a card that speaks for its window's state the panes in that state. It turns their mark with the same command of the kit as a look does (`focus`), at once, and reads the machine again. A pane that is no longer finished is left alone, so a second press or another device changes nothing.

It marks all the agents the card waits for, not only the one it shows: with only that one, the card would stay in «Te esperan» for the next one and ask for a press each. The detail still marks only the agent it shows, since the others have not been looked at.

The button sits in the row of the links, as «Ejecutar ya» and «Reintentar» do, so that it adds no row when both fit.

**Alternative left out**: sending the message `view` that a look sends. The hub would then take the device as looking at that window, which decides the notices it gets.

On the card it is a green double tick with no text, the sign of what is read in a chat. With its text it was the widest thing of the card and took a row for itself. Its name is in the tip and for a screen reader. It shares the row of the links; a card without links gives it no row of its own.

### D21. The time left of a permission is not part of what it asks

Claude Code adds to some permissions «⚠ Claude Code will automatically block this request in 0:46, to avoid holding up an unattended session», and draws the time again each second. The hub ties an answer to its question by a hash of the whole box, so that it never types into another one. With the time in the hash, the question on the card was never the one on the screen a second later: the board and the buttons of the notices refused every answer with «La pregunta ya no está».

The hash leaves out that sentence's time, and how the sentence wraps, which changes with the length of the time. Only a time is left out, in that sentence and nowhere else: a command that differs still makes another question. What wording an agent counts down with is the agent's (`shared/agent-claude.ts`), as what moves by itself on its screen already is.

The card keeps showing the sentence, since it tells the owner how long is left to answer. A reading the hub keeps takes the sentence from the screen of each poll, so the card does not show an old time.

What tells whether a screen still shows the same (`steady`) leaves the time out too, and the row «auto-continue in 39s» under a question: with them, a low pane was made tall again every few seconds.

**Alternative left out**: to compare only the command and the options. What a box shows besides them (the folder, the warning of a dangerous command) is also what the owner answers to.

### D22. «Ver ventana» is an icon over the terminal of the detail

The button with its text was under the terminal, out of sight until the detail was scrolled. It goes over the top right corner of the screen, outside of what scrolls, with a background of its own so that the text under it does not mix with the icon. The other places that offer «Ver ventana» (the «⋯» menu, a question to answer in the terminal, a task in «Hechas») show no terminal and keep the text.

### D23. The view is called «Agentes», and a card is still a task

Three of the five columns say what an agent does, and the board also holds the sessions the owner opened by hand, which were never launched as a task. So the view takes the name of what it shows. What is added, queued, run and marked as done is still «una tarea»: in «En cola» there is no agent yet.

Only the name on the screen changes, where it names the view: the button, the board's title, the search, the settings, the extension and the key of the Stream Deck, with the documents that name it. The address `#/tasks`, the routes, the stored data, the identifier of the Stream Deck's action and the names in the code stay: they are shared with programs and links outside of the repository, or say what they hold. The filter «Tareas» of «Actividad» and the node «Tareas» of the change graph name other things and stay.

### D24. The top bar keeps four buttons

The bar had six buttons in the order they were added, with icons of three sizes, and the chevron in the middle. It keeps what is used every day: «Agentes» first, the search and the bell, and the chevron last, as the end of a bar is where the rest is looked for. The connections and the settings go into its menu, which is called «Más» because it no longer holds only views.

- **«Agentes» stands out** with a robot's head in the accent colour over a soft background of the same colour. The board's icon said «Trello», where the panel still uses it.
- **Its robot blinks and lights its antenna** every few seconds and is still the rest of the time: it calls the eye without tiring it. With reduced motion it is still. It is CSS alone, over opacity and transform, so that an open panel does no more work than before.
- **The dot on the chevron** keeps the signal the connections button gave when another device had the panel open.
- **The colour on hover** is one of the palette for each button, with a contrast of 3:1 at least over its background in both themes.
- **The tip** is the panel's own (`HoverTip`), placed under its button instead of at its side, where it would cover the next ones.

**Alternative left out**: to group the six with gaps between them. At the usual width of the list on a computer there is no room for the gaps.

### D25. The button of the board goes to the list, and its shortcut goes back

The button that closes the board went back in the history: to the list, or to the window the board was opened over. The owner expects the list every time, as its name «Volver a la lista» says. It goes back when the page before is the list, so as not to pile up entries, and otherwise puts the list in the place of the board, so that going back does not open the board again.

The shortcut and the phone's own back button still return to where the board was opened: the shortcut is a look at the board from a window, and the back button follows the history on every page.

## The mock-up and the board

What the owner validated and what is built were compared at 1440, 1000 and 390 px, in both themes. The columns, the parts of a card and their order, the row of links, the tabs, «También en la ventana», the arc, the trail and the times of the jump are the same. These differ:

| Where | The mock-up | The board | Why |
|---|---|---|---|
| Every width | Its own bar at the foot, to play the changes | None | It belongs to the mock-up. |
| Header | Only the title, the count, the limits and «Añadir» | Also «cola en pausa» and the button that leaves the board; «Te esperan» opens the most urgent detail | The board had them, and the change does not touch them. |
| Order of the columns | «En cola», «Trabajando», «Te esperan», «En reposo», «Hechas» | «En cola», «En reposo», «Trabajando», «Te esperan», «Hechas» | The owner asked for it on trying the board. |
| Order of the cards | No rule | The last one that moved on top, in every column | D18. |
| 1440 and 1000 px | 12 px between columns and around them | 16 px between them and 20 px around | The board's own spacing. |
| 1440 px | «Te esperan» 8 px wider than the others | A quarter wider: 318 px, and 254 px the others | Its cards hold the question and its options. Below about 1260 px all have the same width, as in the mock-up. |
| Card | No origin when it has a link | The origin always | «A card says what its task is and where it runs» asks for it, and the link does not name the repository or the board on the screen. |
| Card written by hand | «Escrita a mano» | «Escrita por ti» | The board's own words, which the spec keeps. |
| Card in «En cola» | Its state and its time | Also its place in the queue and why it waits | The board had them. |
| Card in «En reposo» | «En reposo», in grey | «Turno terminado» in green, or «Abierta» | The words of a state do not change (`taskState`); the column already says that it rests. |
| Card with a question | Its options | Also «Otra respuesta…» | The board had it. |
| «⋯» menu | Three actions, in a box beside the button | All the actions the card does not show, in the panel's own menu | D3. |
| Links on a touch screen | 36 px high | 36 px drawn, 44 px to the touch | The web standards ask for 44 px. |
| A launch | From «En cola» to «Trabajando» when it works | «Lanzando», in «Trabajando», while its agent starts | D16. |
| Changes of column | All of them jump, at once | One second of wait, six jumps at most, none for a card in use or while the board was not seen | D5, D6 and D14. |
| Machine that does not answer | Not drawn | Dimmed card | D13. |

## Risks / Trade-offs

- [Five columns leave about 267 px for each one at 1440 px] → equal widths, «Te esperan» a little wider, and the links on a row of their own. Every column keeps at least 232 px, the minimum the board has today beside an open detail, so below about 1260 px the columns scroll sideways.
- [A finished turn moves by itself to «En reposo» when the owner looks at it] → it is what the header already does; the card moves with the detail open, which does not close.
- [Animations on a slow phone] → six jumps at once unless the owner chooses another number (D14), one canvas, and the cost measured with the processor slowed down before it ships, as the web standards ask.
- [`question-pages` changes `TaskReply.tsx`, `taskReplies.ts`, `taskDrafts.ts` and the card in another branch] → whatever merges second takes `master` in and runs all the checks again. The jump reads a card's draft only through `taskDrafts.ts`.
- [A branch such as «release/2026-01» looks like an item] → the number is linked only once GitHub or Trello confirms it.

## Migration Plan

The hub is released first and the machines take the new kit after it, as always. There is nothing to migrate. Going back to the previous version leaves the links and the times of D18 in the files of the tasks, which it ignores, and brings the instruction back for the kits that still have the command.

## Open Questions

- None. Whether GitHub answers 403 or 404 to a fine-grained token without «Pull requests» is not documented, and D12 says what the hub does with each.
