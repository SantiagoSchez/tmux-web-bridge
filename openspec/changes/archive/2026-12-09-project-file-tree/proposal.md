# Proposal

GitHub issue: [#172 Vista de árbol del proyecto y de los ficheros cambiados](https://github.com/SantiagoSchez/tmux-web-bridge/issues/172)

## Why

To look at the files of a window's project, the owner opens the explorer from the window header: a sheet that covers the terminal and shows one folder at a time. «Ficheros cambiados» is a flat list, so on a branch with many changes it is hard to see which parts of the project it touches.

Trying the tree on the hub, the owner asked for more in the same change. Every file screen is a sheet over the terminal, so a file read beside the terminal, or several at once, is not possible: they should open as tabs of the window, the terminal being one of them. A text file shows plain, without highlighting, and long lines cannot wrap. A small fix to a file needs Claude or an SSH session, since the panel cannot edit, create or delete one. And the header's folder button repeats what the «Archivos» tab now shows.

## What Changes

- The right column (the scratchpads' sidebar on a wide screen, their drawer on a phone) gains two tabs at its top: «Notas», the scratchpads as they are today with «Programados» above them, and «Archivos», a tree of the open window's project. Each device remembers the tab it showed last.
- The «Notas» tab's icon is three coloured circles with the total number of notes of all the scratchpads. The «Archivos» tab's icon is a folder tree.
- The «Archivos» tab shows the folder of the open window's selected pane (Claude Code's folder while it runs in the pane, as `pane-folder` says) as a tree whose folders unfold in place, each read from the machine when it first unfolds. Its whole path shows above it, on as many lines as it needs. Tapping a file opens it in a tab of the window.
- The tree hides the entries the repository ignores (`node_modules`, `dist`…) and the hidden ones (a name starting with `.`), with a switch that shows them, the ignored ones dimmed.
- The folded strip of the right column shows two buttons, the «Notas» icon with its total and the «Archivos» icon, instead of the five scratchpads' colours.
- «Ficheros cambiados» gains a switch between the flat list and a tree of folders. Each device remembers the choice; the list stays the default.
- The file viewer's sheets give way to tabs. An open window shows a row of tabs above its terminal: its own tab with the terminal, then each file, diff, «Ficheros cambiados» and explorer opened from it. Each tab keeps its state; each window keeps its tabs while the panel stays open; the phone's back button goes back to the terminal.
- The window header loses its folder button. The explorer still opens from a folder link, a folder opened as a file and the folder pickers, whose preview loses «Abrir».
- Text files (a file's tab, the text view of Markdown and HTML, the explorer's preview) show with syntax highlighting by their type and line numbers, with an «Ajustar líneas» switch remembered per device.
- A text file shown whole can be edited in its tab and saved to its machine; saving refuses a file changed on the machine meanwhile, offering to reload it or overwrite it. «Nuevo fichero» in the project tree and the explorer creates a file. «Borrar» in a file's tab moves the file to its machine's trash, after a confirmation.
- After the owner's trial: the window's own tab is named «tmux»; each folder of the project tree has a «+» for «Nuevo fichero» inside it; Ctrl+Tab and Ctrl+Shift+Tab move between a window's tabs, changeable in Ajustes › Atajos; the rows of «Ficheros cambiados» are as compact as the project tree's; both trees draw a line per level under an unfolded folder.
- The hub's folder listing (`GET /api/dir`, `DirListing`) says which of the entries it lists the folder's git repository ignores, in a new optional field. The explorer keeps listing them as it does.

## Capabilities

### New Capabilities

- `project-tree`: the right column's tabs and the «Archivos» tree of the open window's project: its root, how folders unfold, what it hides, how a file opens, how it follows the window and the pane, and the folded strip.
- `window-tabs`: the row of tabs of an open window, what opens in it, how a tab keeps its state and closes, the phone's back button, and how each window keeps its tabs.
- `file-editing`: editing and saving a text file, the check against a file changed meanwhile, creating a file and moving one to the trash.

### Modified Capabilities

- `scratchpads`: «Scratchpads sidebar on wide screens» and «Scratchpads drawer on phones» now hold the scratchpads under the «Notas» tab of the right column, and the folded strip unfolds it from its «Notas» button.
- `file-viewer`: a requirement for the tree view of «Ficheros cambiados» and its switch, one for the highlighted text and «Ajustar líneas», and the requirements of the stacked sheets removed, since the screens open as tabs.
- `file-explorer`: «The explorer lists a folder's contents» says that a folder the machine's user cannot open shows that error; the preview's «Abrir» opens a tab and the pickers' preview has none; the header's folder button and the back-one-screen requirement are removed.
- `change-progress`: «The open window's header fits its width» no longer has a folder button, and «Ficheros cambiados» on a phone is a tab.
- `worktree-base`: the branch picked in «Ficheros cambiados» lasts while its tab stays open.
- `keyboard-shortcuts`: «The panel's shortcuts and their defaults» gains the next and previous tab of the window (Ctrl+Tab and Ctrl+Shift+Tab), and loses the file viewer from the layers the board's shortcut waits for.

## Impact

- Layers: `web` (the right column, the drawer, the tree, the window's tabs replacing the file viewer's sheets, the code view and editor, «Ficheros cambiados», preferences, icons, styles) and `server` (the folder listing script and three new file operations in `server/src/files.ts`, three new routes in `server/src/index.ts`, `shared/types.ts`, and pure modules in `shared/`, tested from `server/src/`). No `host-kit` or `browser-extension` change.
- Contract:
  - `DirListing` gains an optional `ignored: string[]`, absent outside a git repository; additive.
  - `GET /api/dir` answers 403 for a folder that is there but cannot be opened, which it answered as missing (404).
  - `GET /api/files` sends the SHA-256 of a file it sends whole in a new `X-File-Version` header.
  - New routes: `POST /api/files/save` (a file's new text, with the version it was read at, 409 when it changed), `POST /api/files/new` (an empty file, 409 when it exists) and `POST /api/files/trash` (a file to the machine's trash). They write on the machines the hub reaches, behind the same session and origin checks as every route.
  - Only the panel consumes these; no environment variable, no data migration.
- Dependencies: CodeMirror 6 (`@codemirror/state`, `view`, `commands`, `language`, `language-data`, `search` and `@lezer/highlight`) in `web`, loaded with a dynamic `import()` the first time a text file shows, so the first page load does not grow.
- Per-device preferences (`prefs.ts`): the right column's tab, whether the tree shows hidden and ignored entries, whether «Ficheros cambiados» shows a tree, and whether text wraps.
- External services: none. Every machine runs one more `git check-ignore` per folder the tree or the explorer lists, inside the same SSH script.

## Non-goals

- Searching or filtering the project tree by name (the ⌘K palette of Issue #142 covers finding a file).
- Refreshing the tree on its own when files change on the machine: it reads a folder when it unfolds, when the owner asks it to read again, and after the panel creates or trashes a file in it.
- Renaming or moving files, creating folders on their own, and trashing folders.
- Editing a file the viewer does not show whole (over 2 MB, binary, not valid UTF-8), and highlighting the diffs.
- Restoring a file from the trash from the panel: the machine's trash keeps it.
- Keeping the window's tabs across reloads, and dragging tabs to reorder them.
- Dragging a file from the tree into the terminal or the composer.
- Showing git status (changed, new) on the project tree's entries; «Ficheros cambiados» keeps that role.
- Changing what the explorer lists.
