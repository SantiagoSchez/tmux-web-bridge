# Design

## Context

See proposal.md for the motivation; the decisions D8 to D15 come from the owner's trial on the hub, which widened the change (review rounds reset). What the code has today:

- The right column is `.pads-side` in `App.tsx` on a wide screen (`Scratchpads` unfolded, `ScratchpadsRail` folded, with `ColumnEdge` first) and `ScratchpadsDrawer` (`Drawer.tsx`) on a phone, on every screen. `Scratchpads` renders «Programados» (`ScheduledList`), the colour tabs (`role="tablist"`), the notes and the field that adds one; the fold button sits in `.pads-head`.
- A folder is listed by `GET /api/dir` → `listHostDir()` (`server/src/files.ts`): one shell script over SSH that `cd`s into the first candidate folder, prints `D\t` and `F\t` lines for the first 2000 folders and files and an `N` line with the counts, returning a `DirListing` (`shared/types.ts`). Hidden entries are listed; the explorer hides them in the panel.
- A file opens with `openFile(origin, path)` (`Files.tsx`), whose sheets (z 50 and up) cover the phone drawer (z 40); `closeTop()` (`backButton.ts`) closes the file viewer before `scratchpadsOpen`.
- The pane folder the tree follows is `paneOf(window, routePane).path` (`state.ts`), which is Claude's folder while Claude runs (`pane-folder`).
- «Ficheros cambiados» is `ChangesView` in `Files.tsx`: a flat `<ul class="menu">` of `GitChange` rows, filtered by `changesQuery`, kept mounted under a diff.
- The file viewer (`FileViewerSheet` in `Files.tsx`, its state in `web/src/fileViewer.ts`) is one stack of sheets per panel (`fileViewer`: an origin and `FileScreen[]`: file, dir, changes, diff), each screen a `Sheet` over the one below, each a layer of the back button (`backButton.ts`). The folder pickers open it `overDialog` (their preview's «Abrir»); every other caller passes a window.
- `WindowView.tsx` renders the header (with `FolderButton` and `ChangesButton` of `Files.tsx`), the pane tabs of a split window (`.pane-tabs`, `role="tablist"`) and `TerminalView`, keyed by session.
- Text shows through `CodeLines` (`Files.tsx`): one `div` per line with its number, `white-space: pre`, cut at 20 000 lines. Markdown loads `marked` with a dynamic `import()` the first time (`Markdown.tsx`).
- `host.exec.shell(script, timeout, stdin)` runs a script on a machine with a stdin; `/api/upload` already writes a file that way. `GET /api/files` streams a file, `max` cuts it, and `X-File-Size` gives its size.

## Goals / Non-Goals

**Goals:**

- One listing request per folder unfolded, with the ignored entries answered in the same SSH script, so the tree costs no extra round trip.
- The tree logic (which rows show, how the changed files nest) as pure code in `shared/`, tested from `server/src/`, since `web` has no test runner.

- The window's tabs keep each tab's state without each screen saving it on its own: the tab's content stays mounted.
- A text file's highlighting, wrap and editing come from one editor, loaded only when a text file shows.
- No write on a machine without a check that it is what the owner meant: the version for a save, a refusal for a name that exists, a confirmation and the trash for a delete.

**Non-Goals:**

- A keyboard-driven ARIA tree widget (`role="tree"` with arrow keys): the rows are buttons reached with Tab.
- Persisting what was unfolded, or the window's tabs, across reloads.

## Decisions

### D1. The listing asks git which entries are ignored, in the same script

Context: the tree must hide what the repository ignores, at every depth, including nested `.gitignore` files, `.git/info/exclude` and the global excludes.

Decision: `listHostDir()`'s script, after listing, runs `git check-ignore -z --stdin` in the folder when `git rev-parse --is-inside-work-tree` says the folder is in a work tree (on a machine without git that command fails, so no other guard is needed). It feeds the listed names bare and prints each ignored name as an `I\t` line, after a `G` line that says the folder is in a work tree. git reads the disk for a path that exists, so a pattern for folders only (`node_modules/`) matches a bare folder name; a trailing `/` would make `check-ignore` stop with a fatal error on a link to a folder (which the listing gives as a folder) and answer nothing for the whole folder. `DirListing` gains `ignored?: string[]`: the listed names git ignores, an empty list in a repository that ignores none of them, absent outside a repository or without git.

Alternatives: parsing `.gitignore` in the panel (misses nested files, negations, global excludes); `git ls-files --others --ignored --directory` over the whole project (slow on large repositories and needs its own request); a query flag so only the tree pays for it (one more process in a script that already runs `find` and `stat` costs little, and one code path is simpler).

Consequences: every listing, the explorer's included, runs one `git check-ignore` inside a repository. The explorer ignores the new field.

### D2. The trees are pure functions of `shared/file-tree.ts`

Decision: a new module `shared/file-tree.ts`, tested from `server/src/file-tree.test.ts`:

- `listingRows(listing, showHidden)`: the rows of one folder of the project tree, folders then files in the listing's order, each with `hidden` (dot name) and `ignored` flags; without `showHidden` the hidden and ignored ones are left out.
- `changesTree(files)`: the nested folders of a list of `GitChange`, folders before files, each group in name order ignoring case (`localeCompare` with `sensitivity: 'base'`, as the listing sorts), a folder whose only child is one folder joined to it (`web/src/components`), and each folder's count of files under it.

### D3. The project tree keeps its state in memory, per project

Decision: `web/src/projectTree.ts` holds a module-level signal keyed by `<host id>:<root path>`, each entry with the unfolded folders (relative paths), the folders read (`DirListing`, «loading» or an error text) and the scroll position. A folder is read through `api<DirListing>('/api/dir?…')` with its absolute path (the root plus the relative path) the first time it unfolds. «Volver a mirar» reads every unfolded folder again in parallel, drops the unfolded folders whose read answers 404, and forgets what the folded folders held, so each is read again when it next unfolds. A folder whose read failed is read again each time it unfolds, so a passing error does not stay. Nothing goes to `localStorage`: folder contents go stale, and the explorer does not keep them either.

Alternatives: keeping it in `prefs` (stale contents across reloads, and `prefs` is for preferences); one tree for every project (switching windows would lose the unfolded folders).

### D4. The right column's tabs wrap the scratchpads

Decision: a new component `RightColumn` in `web/src/components/SideTabs.tsx` renders the tab row (`role="tablist"`, two `role="tab"` buttons, the fold button at its right on a wide screen, moved out of `.pads-head`) and, as its `tabpanel`, either `Scratchpads` (with «Programados») or `ProjectTree` (`web/src/components/ProjectTree.tsx`). `App.tsx` and `ScratchpadsDrawer` mount `RightColumn` instead of `Scratchpads`. The tab is the per-device preference `padsTab: 'notes' | 'files'` (default `'notes'`). The tabs are icon-only with an `aria-label` and a `title`: «Notas: 5 notas» and «Archivos». The notes icon is a new `IconNotes` of three circles filled with the blue, green and orange of `PADS`, beside a count of every scratchpad's notes, hidden at 0 as each colour's count is.

`ScratchpadsRail` shows two buttons instead of the five colours: «Notas», with `IconNotes` and the total of notes as the tab shows them, which calls `show(selected())` (the scratchpad shown last, `prefs.scratchpad`, on `'notes'`), and «Archivos», with `IconFileTree`, which sets `padsTab` to `'files'` and unfolds. The per-colour counts of the strip go away. The fold shortcut keeps the tab. The quick note does not change the tab.

### D5. Tree rows are disclosure buttons

Decision: each folder is a `<button aria-expanded>` with a chevron and the folder icon; its contents are a nested `<ul>` indented by depth through a CSS variable (`--depth`). Each file is a button with `FileTypeIcon` that calls `openFile({ host, window, pane }, absolutePath)`, which opens it as a tab (D8). A hidden or ignored row carries the class `dim`. Long names cut with «…» and show whole through `useHoverTip`, as the list's rows do. A folder's «Cargando…», its error and its «N entradas más sin mostrar» are rows of its nested list. The header shows the root path, «Volver a mirar», «Nuevo fichero» (D14) and the «Mostrar ocultos» switch (`prefs.treeHidden`, default `false`). The path wraps (D11) instead of being cut at its start: in a worktree the folder's name alone is wider than the column.

The web standards forbid «a second folder or file browser»: the explorer (`Explorer.tsx`) is the one browser of a machine's folders, as a screen of the file viewer and in the pickers. The project tree is no second explorer: it lives in the right column, never moves above the project folder, and has no path field, filter or preview; it reads the same `/api/dir` and opens files in the same viewer. The standards name it as the one exception, so a later browser still goes through the explorer.

A folder that is there but cannot be opened answered `/api/dir` as missing («No existe la carpeta»), because the script's `cd` failed the same way. The script now tells the two apart and answers 403 «No tienes permiso para abrir la carpeta …», which the tree shows under the folder and the explorer as its error; «Volver a mirar» drops only the folders that answer 404. The panel's `api()` gives the HTTP status of a failed call as `status`, so the tree tells them apart without a copy of `api()`. A folder is asked for under the project folder as the hub wrote it (`~/shop/src`), so its error and the viewer's title read short.

### D6. On a phone a file from the drawer closes it

Decision: a file opens as a tab of the window (D8), under the drawer, so opening one from the drawer sets `scratchpadsOpen` to false and the tab shows. The drawer keeps the tree's state (D3), so opening it again shows the tree as it was. The back button then closes the tab and opens the drawer again (D17). It replaces the first decision, where the drawer stayed open under the viewer's sheets: tabs live under the drawer, not over it.

### D7. «Ficheros cambiados» switches between the list and the tree

Decision: an icon button with `aria-pressed` («Ver como árbol»), next to «Volver a mirar», sets the per-device preference `changesTree` (default `false`). The tree renders `changesTree(files)` from the filtered files, so the search and the count «N de M ficheros» stay as they are. The folded folders are `ChangesView`'s own state (`useState`), as its search and its choice are: its tab stays mounted (D9), so a diff and back keeps them, and a new «Ficheros cambiados» tab starts with every folder unfolded. File rows keep the status badge, `FileTypeIcon`, the name, and «antes …» for a rename; the folder row shows its joined path and its count.

### D8. The window's tabs replace the file viewer's sheets

Context: the owner wants files beside the terminal and several at once, and chose that every screen of the viewer opens as a tab (files, diffs, «Ficheros cambiados», the explorer), one row of tabs per window, also on the phone.

Decision: `web/src/fileViewer.ts` becomes `web/src/windowTabs.ts`: a signal `windowTabs` keyed by `<host id>:<window id>`, each entry `{ tabs: Tab[]; shown: string | null }` (`null`: the window's own tab), each `Tab` `{ id, origin, screen }` with the `FileScreen` kinds kept. `openTab(origin, screen)` adds a tab after the last one and shows it, or shows the tab that already holds the same thing: a file by its path as the hub resolved it (the tab's line changes and its content scrolls to it), a diff by its file's path and the comparison, and one «Ficheros cambiados» and one explorer per window (a new folder link moves that explorer). `openFile`, `openExplorer` and `openChanges` keep their names and call it; a call from a window's menu in the list (`menus.ts`) also routes to that window. `closeTab(key, id)` shows the tab to its left, or the window's own tab. An effect drops the entries of windows the hubs no longer list. Nothing goes to `localStorage`.

`WindowTabs` (`web/src/components/WindowTabs.tsx`) renders the row between the header and the pane tabs, only while the window has a tab: a `role="tablist"` of buttons with `aria-selected`, the window's tab first (its name, no ×), each other one with its kind's icon (`FileTypeIcon`, `IconFileDiff`, `IconFolder`, the ± of «Ficheros cambiados»), its name cut with «…», its path in its tooltip, and a × button; a middle click closes, the arrow keys move between tabs, the row scrolls sideways (`scroll-x`) and scrolls the tab shown into view. The pane tabs show only on the window's own tab.

The folder pickers (Ajustes › Carpetas, «Nueva carpeta») have no window to hold a tab: their preview loses «Abrir», and `Explorer` takes `open` as optional. `overDialog` and `FileViewerSheet` go away.

Alternatives: keeping sheets and adding tabs for files only (the owner chose everything); one row shared by every window (the owner chose a row per window).

### D9. Tab panels live in the window's body, all of them mounted

Context: a tab must come back as it was (scroll, search, selected file, the explorer's folder, the editor's text and undo), for each window's tabs, and `TerminalView` must not remount (its socket and scroll).

Decision: `TabPanels` (`WindowTabs.tsx`) renders every tab of every window, mounted while it exists, in one layer laid over the open window's body (everything under the tab row: the terminal, the key bar, the composer and the floating buttons), which `WindowView` marks with a slot element whose box a `ResizeObserver` keeps in a signal. Only the shown tab of the open window is visible; the others stay mounted with `visibility: hidden` and `inert` (not `display: none`, which loses their scroll). The window's own tab shows no panel, so the terminal underneath is seen and used as now. The screens' components (`FileView`, `DiffView`, `ChangesView`, `ExplorerView`) drop `Sheet` for `TabPage`, a bar with the tab's title, subtitle and actions over a scrolled body. While a panel shows, the terminal does not take the focus or the keys (the composer and the key bar are under the panel).

Alternatives: saving each screen's state in a module and remounting (every screen would need its own save, and the editor's undo would be lost); keeping a `WindowView` per window mounted (a terminal per window).

### D10. The back button and Escape

Decision: `backButton.ts` counts the shown tab's way back as layers, and going back closes the tab and shows where it was opened from (D17, which replaced showing the window's own tab); the explorer's preview stays a layer before it. Escape in a tab closes the explorer's preview and nothing else: closing a tab is its ×. The focus goes to the tab row's selected tab when a tab is shown by the keyboard, and to the terminal when the window's own tab is shown, as opening a window does.

### D11. Small changes of the header and the right column

Decision: `FolderButton` and its use in `WindowView` go; nothing else used it. The tree's root path drops `dir="rtl"` and wraps with `overflow-wrap: anywhere`, a `<wbr>` after each `/` and `-` so the lines break there first. The folded strip is D4's.

### D12. CodeMirror 6 shows and edits text

Context: the owner chose CodeMirror 6 for highlighting, wrapping and editing; `CodeLines` cuts at 20 000 lines and only shows.

Decision: `web/src/codemirror.ts` gathers `@codemirror/state`, `view` (`EditorView`, `lineNumbers`, `highlightSpecialChars`, `drawSelection`, `keymap`), `commands` (history, the default keymap), `language` (`syntaxHighlighting`, `HighlightStyle`, `bracketMatching`), `search` and `language-data` (`languages`, whose `LanguageDescription.matchFilename` loads each language on its own), and is imported with a dynamic `import()` by `CodeView` (`web/src/components/CodeView.tsx`), as `Markdown.tsx` loads `marked`; until it loads, the text shows plain in a `pre`. `CodeView` replaces `CodeLines` in `FileBody` (a file's tab, the text view of Markdown and HTML, the explorer's preview). Read only, it has `EditorState.readOnly` and `EditorView.editable` false in a `Compartment`; wrapping is a second `Compartment` with `EditorView.lineWrapping`, on `prefs.wrapLines` (default `false`, as the `white-space: pre` of today), switched by «Ajustar líneas» in the tab's bar and the preview. The theme is an `EditorView.theme` and a `HighlightStyle` written with the panel's custom properties (`--text`, `--crust`, `--mauve`, `--green`, `--peach`, `--blue`, `--overlay1`…), so the light and the dark theme follow. A file opened at a line gets a line decoration and `EditorView.scrollIntoView` on it. The 2 MB the viewer reads stay; the 20 000-line cut goes, since CodeMirror draws only what is in view.

Alternatives: highlight.js and a `textarea` (no highlighting while editing, the owner chose CodeMirror); Shiki (heavier, no editing).

### D13. Saving checks the version the tab read

Decision: `GET /api/files` with `version=1` sends `X-File-Version`, the SHA-256 of the file (`sha256sum`, or `shasum -a 256` on macOS) taken by `hashHostFile()` just before it streams the file, when it sends the file whole; `useFile` asks for it for a file's tab and keeps it. «Editar» shows only for text kinds read whole, not binary, whose UTF-8 decoding (`TextDecoder` with `fatal: true` and `ignoreBOM: true`, so a byte order mark stays in the text) succeeds, and whose lines end in one way; it switches the read-only `Compartment`. `textForm(text)` of `shared/files-edit.ts` (pure, tested from `server/src/`) tells the text's line ending (`\n`, `\r\n` or `\r`, or none for a mixed file, which cannot be edited) and its byte order mark, and gives the body without the mark; `createEditor` reads each text it is given with it and holds its body, split on any ending as CodeMirror does by default, so a line typed, pasted or dropped is a line whatever its ending; its `text()` returns `withForm(doc.toString(), form)`, which ends every line with the file's ending and puts the mark back. Setting `EditorState.lineSeparator` instead would keep a pasted text's other endings inside a line, and they would be saved. `FileView` offers «Editar» only when `textForm` finds one ending. Without that, CodeMirror would split on any ending and join with `\n`, rewriting a Windows file whole. The tab tracks whether the text differs from what was read; «Guardar» and the `Mod-s` key send `POST /api/files/save` (`FileSave`: the file reference, the text and `version`, which is `null` to write whatever the file holds now). `saveHostFile()` (`server/src/files.ts`) runs one script with the text on stdin: it hashes the file, answers `CHANGED` when `version` is not `null` and the hash differs from it, and otherwise writes with `cat > "$f"`, which keeps the file's mode, owner, hard links and the target of a link, then prints the new hash. The route answers 409 «Ha cambiado en <máquina> desde que lo abriste» for `CHANGED`, 403 for a file it cannot write, and `{ version }` on success. On 409 the tab shows «Recargar» (read again, dropping the edits) and «Sobrescribir» (save with `version` `null`). Closing a tab with edits asks through the panel's `confirm` dialog («Descartar los cambios» / «Seguir editando»), and a `beforeunload` handler asks while any tab has edits.

Alternatives: comparing the modification time (a second's resolution on some machines misses a quick second write); a temporary file and `mv` (atomic, but it loses the mode, the owner, hard links and a link's target).

### D14. «Nuevo fichero» refuses a name that exists

Decision: «Nuevo fichero» in the tree's header, in each folder row of the tree (a «+» after the folder's name, D16) and in the explorer's bar opens the panel's `prompt` dialog, the folder named in its text. `newFileName(name)` in `shared/files-edit.ts` (pure, tested from `server/src/`) refuses an empty name, an absolute path and a `..` part, and normalises `./` and repeated `/`. `POST /api/files/new` (`FileNew`: the machine, the folder and the name) runs `createHostFile()`: `mkdir -p` of the name's folders inside the folder, then `set -C; : > "$name"`, which fails when the name exists; the route answers 409 «Ya existe …» for it and the new path otherwise. The panel opens the file as a tab in edit mode, and reads the folder again: `readFolder` of its folder in the tree (and of each new folder unfolded), the explorer's `reload` when it shows that folder.

### D15. «Borrar» moves the file to the machine's trash

Decision: «Borrar» in a file's tab bar asks through the panel's `confirm` dialog («¿Mover <nombre> a la papelera de <máquina>?», danger). `POST /api/files/trash` (the file reference) runs `trashHostFile()`: it refuses anything that is not a file (`[ -f ]` without following a link to a folder), then on macOS (`uname` is `Darwin`) moves it into `~/.Trash`; on Linux it runs `gio trash` when `gio` is there and succeeds, and otherwise follows the freedesktop trash layout by hand: `${XDG_DATA_HOME:-~/.local/share}/Trash/files` and `info`, and an `info/<name>.trashinfo` with `Path=` (the absolute path, percent-encoded) and `DeletionDate=` before the `mv`. A name the trash already holds gets « 2», « 3»… before its extension, as Finder names copies. The tab closes; the tree's folder and the explorer are read again as in D14; a toast says where it went.

Alternatives: `rm` (the owner chose the trash); Finder through `osascript` on macOS (asks for an automation permission over SSH).

### D16. Changes after the owner's trial on the hub

Decision: five changes the owner asked for after trying the branch.

- The window's own tab is named «tmux», with `IconTerminal`, and the window's name in its `title`.
- Each folder row of the project tree gets a «+» button (`IconNewFile`), a sibling of the row's button, never inside it (a button in a button): it calls `askNewFile` with that folder. With a fine pointer it shows while the row is hovered or focused within, at 28 px; on a coarse pointer it is always shown, at `--tap` (44 px), so a folder row with its «+» is 44 px tall on a touch screen.
- Two panel shortcuts, `nextTab` («Pestaña siguiente», `ctrl+Tab`) and `prevTab` («Pestaña anterior», `ctrl+shift+Tab`), the same on every system, join `PANEL_SHORTCUTS` in `shared/shortcuts.ts`, so Ajustes › Atajos lists them and refuses clashes as for the others. `stepTab(ids, shown, step)` of a new `shared/window-tabs.ts` (pure, tested from `server/src/`) gives the tab to show, `null` being the window's own, going round both ways. `web/src/shortcuts.ts` handles them like the others, before the terminal: nothing while a dialog or a sheet is open or the window has no other tab; otherwise `showTab` of the open window. Chrome, Firefox and Safari keep Ctrl+Tab for their own tabs in a browser tab and never hand it to the page; an installed app's window may hand it over. The default stays the owner's choice, and Ajustes › Atajos changes it where it does not arrive.
- The rows of «Ficheros cambiados», list and tree, drop the `menu-item` look for the project tree's row: the project tree's `.ptree-row` itself (30 px, 40 px on a coarse pointer), with `changes-row` for a smaller status badge, and the folder or former path dimmed on the same line instead of a second line.
- The indent guides: replaced by the lines of D17 after the second trial.

Alternatives: a dialog with a folder picker for «Nuevo fichero» (more steps than a «+» on the folder); ⌃⌥→ / ⌃⌥← by default (they arrive everywhere, but the owner chose Ctrl+Tab).

### D17. Changes after the owner's second trial

Decision: two changes the owner asked for after trying the branch on a phone.

- **Back closes the tab.** A `Tab` keeps `from`, where it was opened: `{ tab: id }` (the tab shown in its window then), `{ drawer: 'pads' | 'list' }` (the right drawer or the window list on the phone, open then; `openInTab` reads them before closing them), or nothing (the terminal). Opening again a tab that exists updates its `from`, unless the tab it would point to leads back to it through the `from` of others, so the links never make a loop. `backButton.ts` counts for the shown tab the length of its chain of `from` (each open tab it leads to, and a drawer at its end), so each step back has the history entry pushed by the tap that opened it; `closeTop` calls `leaveTab` (`windowTabs.ts`), which closes the shown tab, or only leaves it when `editedTabs` holds it, and shows its `from`: that tab while open, else the terminal, opening the drawer for a drawer. A tab whose `from` was closed by its × goes back to the terminal. Desktop browsers' back does the same; there are no drawers there. Every page change drops the `from` of every tab (`forgetOpeners`, called by the router's `effect` on `route`, which also sets `openWindowKey`, only when the route's page differs from the last one: `popstate` sets `route` again on each step back over a layer, with an equal route, and that is no page change): a page entry starts the back button's count again, so landing on a window would push its shown tab's whole chain of entries in one tap, and Chrome on Android skips on back the entries added without a tap of their own, so one press would close several tabs; with the chain gone, the tab shown is one entry and back shows the terminal. For the same reason a tab `openInTab` opens in another window (from a window's menu in the list) gets no `from`, not the list's drawer. A file's tab that turns out to be a folder and moves into the existing explorer hands it its own `from`.
- **Tree lines.** The `repeating-linear-gradient` of D16 drew a segment per row, broken wherever a row was taller than its button (a folder with its 44 px «+») and with nothing joining a folder's arrow to its rows. The lines are now drawn per node of the tree: each `li.tree-node` of a nested `ul.tree-branch` (the project tree's and the changes tree's) has a `::before`, the vertical line at its parent's arrow (`11px + (depth − 1) × 14px`), from its top to its bottom, so it runs through the node's own subtree on to the next sibling, and only to its row's middle in the last child; and an `::after`, the horizontal line from there to the row's arrow, badge or icon (across the empty arrow slot of a project tree's file). The row's middle is a custom property (`--tree-mid`: 15 px, 20 px on a coarse pointer, 22 px for a folder row with its «+»). Plain CSS on the markup that exists, no per-row flags passed down.

Alternatives: closing on back only the tabs of files (the owner named them, but a diff opened from «Ficheros cambiados» is the same case, and a single rule is easier to predict); asking before discarding a file's changes on back (a dialog opened from a history step pushes its entry without a tap, which Chrome on Android skips, so the next back would leave the app); the rows passing their ancestors' «last child» flags down to draw `│`, `├` and `└` in spans (more markup for what the nested lists already say).

## Risks / Trade-offs

- [A folder with thousands of entries makes `git check-ignore` read every name] → it reads at most the 4000 listed names, in one process, inside the script's existing 15 s timeout.
- [A machine without git, or a git older than `check-ignore -z --stdin` (1.8.2)] → the script skips the step when `git` is missing and discards its errors; the tree then hides only the dot entries.
- [The fold button moves from the scratchpads' header to the tab row] → its shortcut stays the same; its label and title, and the strip's unfold button's, name «la columna derecha» instead of the scratchpads, since the column now holds the files too; the scratchpads' header keeps only the colours.
- [A `.pads-side` 240 px wide must fit two tabs and the fold button] → icon-only tabs at `--tap` size fit in about 140 px.
- [Hub and panel versions differ during a deploy] → an older hub sends no `ignored`, and the tree then hides only the dot entries until the hub is updated.

- [Every tab of every window stays mounted while the panel is open] → a tab holds one file of at most 2 MB, a diff or a listing; the owner closes tabs with their ×, and a reload empties them all.
- [Writing in place is not atomic: a dropped SSH connection while `cat` writes leaves the file cut] → files are at most 2 MB and the write takes one call; the version check happens in the same script, just before.
- [A save between the hash and the write by another process is still overwritten] → the window is the few milliseconds of one script; the check covers the edits made while the owner typed.
- [The hub can now change files on every machine it reaches] → the routes sit behind the same session and origin checks as the terminal, which already runs any command there; names go through `shPath()`, text through stdin.
- [CodeMirror adds weight] → it loads only with the first text file, each language on its own.
- [Owner habits: Escape no longer closes a file] → a tab closes with its ×, and the back button and the window's tab go back to the terminal.

## Migration Plan

No data to migrate. The four new preferences take their defaults on a device that has none. Rolling back is reverting the change; a device keeps the unknown preference keys, which `prefs.ts` ignores.
