# Proposal

## Why

The «Tareas» board, which this change renames to «Agentes», has three columns, and Doing mixes an agent at work, one that asks and one that finished an hour ago. The owner has to read each card to tell them apart. The columns do not say what the board is for: who is working and who waits for the owner.

The button «Hecha» is not used. The owner closes the window when the work is over, and that already ends the task. The kit's command with which an agent marks its own task done adds a paragraph to every prompt for the same purpose.

A card does not lead to what the task is about either. Its issue or Trello card is a link only in the detail, and its pull request is nowhere.

## What Changes

- **Five columns by what the agent is doing**: «En cola», «En reposo», «Trabajando», «Te esperan» and «Hechas». «Te esperan» holds the questions, the permissions, the finished turns nobody has looked at, the launches that failed and the windows that were lost: the same tasks the header counts. The hub keeps its three stages (Inbox, Doing, Done), which rule the queue, the limits and what is told to Trello and GitHub.
- **The last card that moved goes on top** in every column, and the old ones go down. The order is the same on every device. The queue launches in the same order as before, and the «Te esperan» button and the arrows of the detail still start with the most urgent task.
- **The mascot jumps between columns.** When a task changes column, its mascot leaps in an arc to the new one with a trail of pixels in its own colours behind it, and the card opens where it lands. On a phone it jumps to the tab of the other column. With reduced motion there is no jump and no trail. Six mascots jump at once at most, a number the owner can change on each device.
- **A card says each thing once, in one line**: the machine and the space, the branch and the progress of its change. Where the task comes from and its folder are in the detail.
- **«Marcar como leída» on the card** of a turn that finished and nobody has looked at: the task goes to «En reposo» without opening it. It is a green double tick.
- **«Ver ventana» in the corner of the terminal** of the detail, with only its icon, in place of the button with text under it.
- **A permission that counts down can be answered.** Claude Code writes in some permissions how long is left before it blocks them. The hub took each second for another question and refused every answer from the board and from the notices.
- **The view is called «Agentes»**, since its columns say what each agent does and it also holds the sessions no task launched. A card is still a task. The address, the routes and the stored data do not change.
- **The top bar of the list has four buttons**: «Agentes», which stands out, the search, the bell and a chevron with the rest, the connections and the settings included. With the mouse over them, each icon takes a colour and a tip gives its name and shortcut.
- **The cards of a machine that does not answer are dimmed**, in the column where they were.
- **The card says who else is in its window.** A window keeps one card, that of its most urgent agent. When other panes have an agent, the card ends with «También en la ventana» and one line for each: its mascot, its name and its state.
- **«Hecha» leaves the card and the detail.** A task is done when its window closes, or, for a session, when its agent leaves too. «Marcar como hecha», in the new «⋯» menu of the card, does it earlier.
- **BREAKING: an agent no longer marks its own task done.** The kit loses its command `task-done` and the launches lose the instruction that asks for it. The hub still answers the notice of an older kit, and changes nothing.
- **Links on every card**: its GitHub issue, its Trello card, its email and its pull requests, whatever it has. The hub finds the pull request by the task's branch. A session opened by hand on a branch with a number links that issue or card too.
- **The words that named the old columns change** in the panel, in the hub's refusals and on the Stream Deck key: «en cola» and «en marcha» in place of Inbox and Doing.

## Non-goals

- Moving a card by dragging it: the column says what the agent does, and nobody chooses it.
- Reordering the queue by hand, or hiding, renaming or adding columns.
- Changing the stored stages, the queue, its limits or what is moved in Trello and GitHub.
- The state of a pull request's checks or reviews on the card, or creating one from it.
- Looking for pull requests on Bitbucket, where only the number a change's review records is linked, or for those opened from a fork.
- Showing every page of a question at once: it is the change `question-pages`.
- An agent ordering tasks from another one: it is the later change `delegated-tasks`.

## Capabilities

### New Capabilities

- `board-jumps`: how a card changes column on the screen: the mascot's jump, its trail, when it waits and what replaces it with reduced motion.
- `task-links`: the links of a task to its issue, card, email and pull requests: where each one comes from, when it is looked for and what shows when it cannot be read.

### Modified Capabilities

- `task-board`: five columns, their order and their phone tabs; no «Hecha» button; the «⋯» menu; the links on the card.
- `task-queue`: a task reaches Done when its window closes or the owner marks it; the kit's command and its notice go.
- `board-sessions`: a session ends without «Hecha», and nothing about an agent's own mark is left; the card of a window lists its other agents.
- `github-issue-launch`, `trello-card-launch` and `mail-task-launch`: the prompt no longer asks the agent to mark the task done; the email's refusal uses the new words.
- `browser-extension`: the same instruction and the refusal's words.
- `work-item-explorer`: the words on an item already on the board.
- `change-progress`: the line of a change on a card leaves out the pull request the card already links.
- `task-agent-reply` and `push-notifications`: the time left that a permission counts down does not make it another one.
- `stream-deck-plugin`: the words on the key of the board, which is now called «Agentes».
- `top-bar-views`: four buttons in another order, the «Más» menu, the tips and the colours.
- `settings-screen`: where the settings open from.
- `agent-mascots`, `agent-messaging`, `app-launch`, `keyboard-shortcuts`, `launch-agent` and `palette`: only the new name of the view.
- `status-api`: what the two numbers count, now that no column has their names. The payload does not change.

## Impact

- **Layers**: `server` (with `shared/`), `web`, `host-kit` and `stream-deck-plugin`. In `browser-extension` only its README and the texts of its tests change.
- **Contracts**:
  - A task of the board gains `links`, optional, which the hub fills, saves and sends with the board. It also gains `moved`, optional: the column its card is in and since when, for the order of the cards.
  - `POST /api/tasks/:id/seen` is new, for the panel only: it marks as read the finished turns a card waits for.
  - `GitHubInfo` gains, optional, the repositories whose pull requests the token may not read.
  - `POST /api/notify` with `state: "task-done"` keeps its answer `{ done }`, now always `false`.
  - `PaneGit` of a linked worktree also carries its branch.
  - `GET /api/status`, `POST /api/tasks/:id/move` and the stored stages do not change.
- **Kit**: `tmux-window-title.sh task-done` goes. A machine with the older kit keeps working: its command says that there was no task to mark.
- **External services**: GitHub's API is also asked for the pull requests of a branch, and Trello's for a card by its number. A fine-grained GitHub token may need the permission «Pull requests» (read) on private repositories; without it the card shows no pull request and Ajustes says which permission is missing.
- **Stored data**: no migration. An older hub ignores the links and the times of the cards in its files.
- **Parallel work**: `question-pages` changes the same card and detail. The second of the two to merge resolves the conflict.
- **GitHub issue**: none; the owner asked for it in the chat and validated an HTML mock-up kept outside the repository.
