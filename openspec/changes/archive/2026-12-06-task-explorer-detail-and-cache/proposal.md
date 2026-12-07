# Proposal

GitHub issue: [#157 Detalle, caché y tamaños del explorador de tareas](https://github.com/SantiagoSchez/tmux-web-bridge/issues/157).

## Why

Trying the explorer of «Tareas» (#154, PR #155) showed four problems. Tile names break inside a word ("…/t mux-web-bridge"), and the task form takes the whole width of a computer's screen. Every opening asks Trello and GitHub for everything again and makes the owner wait. And there is no way to read a card or an issue whole before turning it into a task: only the first line of its description shows.

## What Changes

- The grid's tiles are wider, and a name breaks only between words or after `/`, `-`, `.` or `_`. The line under it («Privado · Actualizado hace 26 d») breaks only between its parts.
- The task form (from the explorer and when editing an Inbox task) and the new detail step get the grid's width on a computer, instead of the whole screen.
- Each device keeps in the browser what the explorer read: the boards, the repositories, and each board's or repository's cards or issues. What is kept shows at once. When it is more than an hour old, it still shows, and the explorer reads it again in the background. A «Volver a leer» button reads it again by hand, in the grid as in the columns, and the sheet says how old what it shows is. Something read with another Trello or GitHub account is not shown.
- Each card or issue gets a button that opens it whole, as a step of the explorer's sheet (the phone's back button returns to the columns): its description in Markdown, the comments with their author and date, the attachments as links, and a Trello card's checklists. From there the owner creates the task or opens the item in Trello or GitHub. Images in the description and the comments show as links: the panel does not download them (the owner's decision).
- Two new hub routes give a card's or an issue's detail. They read Trello and GitHub with the hub's accounts, as the explorer's other routes do.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `work-item-explorer`: tile names break only between words; the form keeps the grid's width; the explorer keeps what it read on the device and reads it again after an hour or by hand; a card or an issue can be read whole.

## Impact

- Layers: `server` (`server/src/trello.ts`, `server/src/github.ts`, two routes in `server/src/index.ts`, `shared/types.ts`, `shared/task-explorer.ts`) and `web` (`web/src/components/TaskExplorer.tsx`, `TaskForm.tsx`, a new `web/src/explorerCache.ts`, the Markdown rendering moved out of `Files.tsx` into its own component, `web/src/state.ts`, `web/src/backButton.ts`, `web/src/styles.css`, an icon). The `browser-extension` and `host-kit` layers are not touched.
- External services: the Trello API (`GET /1/cards/{id}` with its comments, attachments and checklists) and the GitHub API (`GET /repos/{repo}/issues/{n}` and its `/comments`), both read only.
- Contract changes: two new REST endpoints, `GET /api/trello/cards/:id/detail` and `GET /api/github/repos/:owner/:repo/issues/:number/detail`, both answering the new shared type `WorkItemDetail`. No existing payload, message, stored hub file or environment variable changes.
- Data on the device: a new `localStorage` key, `tmux-web-bridge:explorer`, apart from the preferences, with a version number so a later panel can drop it.

## Non-goals

- Downloading images or attachments through the hub, or showing them inside the panel.
- Editing a card or an issue (commenting, ticking a checklist item, moving it) from the panel.
- A cache in the hub, or shared between devices.
- Reading closed issues or archived cards.
- More than 100 comments of an item.
