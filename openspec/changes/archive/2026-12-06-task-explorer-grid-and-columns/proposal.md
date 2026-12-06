# Proposal

GitHub issue: [#154 «Explorador de tareas en rejilla y columnas»](https://github.com/SantiagoSchez/tmux-web-bridge/issues/154).

## Why

The «Tareas» explorer lists every Trello board and GitHub repository the accounts reach as one long menu, with no way to put aside the ones the owner never uses, and shows a board's cards one list at a time (a repository's issues as one flat list). Finding the right card means scrolling past boards that do not matter and switching lists by hand. A grid with hidden boards, and a board of columns like Trello's, show more at a glance on both the computer and the phone.

## What Changes

- The boards and repositories become a grid of tiles, still grouped by origin (Trello, GitHub), the most recently updated first.
- Each tile can be hidden. A hidden board or repository leaves its group and goes to a folded «Ocultos» section at the end of the explorer, where it can still be opened and «Mostrar» puts it back. Nothing is hidden by default.
- What is hidden is a new hub setting, `explorerHidden`, so hiding on one device hides on every device.
- A board's cards or a repository's issues become a board of columns that imitates Trello: a Trello board shows its open lists as columns, in order; a GitHub repository shows one column per label, alphabetically, an issue with several labels in each of their columns, and a last «Sin etiqueta» column for issues without labels.
- On the phone the board of columns scrolls sideways with the finger, one column at a time; on the computer it shows several columns side by side.
- The search keeps working over the whole board: while it has text, each column keeps only its matching cards or issues and the columns with none are left out.
- Every card or issue keeps what it shows today (number, title, labels, people, the start of its description, its last update, «Ya en …» when it already has a task) and choosing one still opens the task form.
- **BREAKING (per-device preference only)**: the per-board «list shown» preference of the phone (`trelloLists`) goes away, since every list shows at once. A device that had one simply ignores it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `work-item-explorer`: the boards and repositories as a grid with hiding shared through the hub, and a board's cards or a repository's issues as columns (lists or labels), swipeable on the phone.

## Impact

- Layers: `server` (`shared/types.ts` `HubSettings.explorerHidden`, its sanitising in a `shared/` module and in `server/src/settings.ts`, tests under `server/src/`), and `web` (`web/src/components/TaskExplorer.tsx`, `web/src/prefs.ts`, `web/src/styles.css`). No change to `browser-extension` or `host-kit`.
- Contract: one new field of `HubSettings`, sent in the settings snapshot and broadcast, and accepted in the `{ t: 'settings' }` patch of the app websocket. No new REST endpoint, no change to the Trello or GitHub payloads, no environment variable, no data migration (a hub without the field starts with an empty list).
- External services: none new. The explorer still reads Trello (`/api/trello/boards`, `/api/trello/boards/:id`) and GitHub (`/api/github/repos`, `/api/github/repos/:owner/:repo/issues`) as today.

## Non-goals

- Moving cards between lists or changing an issue's labels from the explorer (no drag and drop between columns).
- Colours of GitHub labels: the hub keeps only their names, so GitHub labels and columns stay without colour.
- Trello board backgrounds on the tiles.
- Hiding individual lists or labels inside a board.
- Changing the task form, the board of tasks or the browser extension.
