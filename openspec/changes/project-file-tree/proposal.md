# Proposal

GitHub issue: [#172 Vista de árbol del proyecto y de los ficheros cambiados](https://github.com/SantiagoSchez/tmux-web-bridge/issues/172)

## Why

To look at the files of a window's project, the owner opens the explorer from the window header: a sheet that covers the terminal and shows one folder at a time. «Ficheros cambiados» is a flat list, so on a branch with many changes it is hard to see which parts of the project it touches.

## What Changes

- The right column (the scratchpads' sidebar on a wide screen, their drawer on a phone) gains two tabs at its top: «Notas», the scratchpads as they are today with «Programados» above them, and «Archivos», a tree of the open window's project. Each device remembers the tab it showed last.
- The «Notas» tab's icon is three coloured circles with the total number of notes of all the scratchpads. The «Archivos» tab's icon is a folder tree.
- The «Archivos» tab shows the folder of the open window's selected pane (Claude Code's folder while it runs in the pane, as `pane-folder` says) as a tree whose folders unfold in place, each read from the machine when it first unfolds. Tapping a file opens it in the panel's file viewer, which already renders Markdown, HTML, images, PDF, video, audio and text, and offers «Abrir aparte» to take it to a browser tab.
- The tree hides the entries the repository ignores (`node_modules`, `dist`…) and the hidden ones (a name starting with `.`), with a switch that shows them, the ignored ones dimmed.
- The folded strip of the right column gains a button that unfolds it on «Archivos»; a colour of the strip still unfolds it on that scratchpad, now on «Notas».
- «Ficheros cambiados» gains a switch between the flat list and a tree of folders. Each device remembers the choice; the list stays the default.
- The hub's folder listing (`GET /api/dir`, `DirListing`) says which of the entries it lists the folder's git repository ignores, in a new optional field. The explorer keeps listing them as it does.

## Capabilities

### New Capabilities

- `project-tree`: the right column's tabs and the «Archivos» tree of the open window's project: its root, how folders unfold, what it hides, how a file opens, and how it follows the window and the pane.

### Modified Capabilities

- `scratchpads`: «Scratchpads sidebar on wide screens» and «Scratchpads drawer on phones» now hold the scratchpads under the «Notas» tab of the right column, and the strip's colours unfold it on that tab.
- `file-viewer`: a new requirement for the tree view of «Ficheros cambiados» and its switch.
- `file-explorer`: «The explorer lists a folder's contents» says that a folder the machine's user cannot open shows that error, not that it is missing.

## Impact

- Layers: `web` (the right column, the drawer, the new tree, «Ficheros cambiados», preferences, icons, styles) and `server` (the folder listing script in `server/src/files.ts`, `shared/types.ts`, and a new pure module in `shared/` for the trees, tested from `server/src/`). No `host-kit` or `browser-extension` change.
- Contract: `DirListing` gains an optional `ignored: string[]`, the names of the listed folders and files the repository ignores, absent outside a git repository. Additive: the explorer and every other reader of `DirListing` (only the panel) keep working without reading it. `GET /api/dir` answers 403 «No tienes permiso para abrir la carpeta …» for a folder that is there but cannot be opened, which it answered as missing (404) until now. No new endpoint, no new environment variable, no data migration.
- Per-device preferences (`prefs.ts`): the right column's tab, whether the tree shows hidden and ignored entries, and whether «Ficheros cambiados» shows a tree.
- External services: none. Every machine runs one more `git check-ignore` per folder the tree or the explorer lists, inside the same SSH script.

## Non-goals

- Searching or filtering the project tree by name (the ⌘K palette of Issue #142 covers finding a file).
- Refreshing the tree on its own when files change on the machine: it reads a folder when it unfolds and when the owner asks it to read again.
- Creating, renaming, moving or deleting files from the tree.
- Dragging a file from the tree into the terminal or the composer.
- Showing git status (changed, new) on the project tree's entries; «Ficheros cambiados» keeps that role.
- Changing what the explorer lists.
