# Design

## Context

See proposal.md for the motivation. What the code has today:

- The right column is `.pads-side` in `App.tsx` on a wide screen (`Scratchpads` unfolded, `ScratchpadsRail` folded, with `ColumnEdge` first) and `ScratchpadsDrawer` (`Drawer.tsx`) on a phone, on every screen. `Scratchpads` renders «Programados» (`ScheduledList`), the colour tabs (`role="tablist"`), the notes and the field that adds one; the fold button sits in `.pads-head`.
- A folder is listed by `GET /api/dir` → `listHostDir()` (`server/src/files.ts`): one shell script over SSH that `cd`s into the first candidate folder, prints `D\t` and `F\t` lines for the first 2000 folders and files and an `N` line with the counts, returning a `DirListing` (`shared/types.ts`). Hidden entries are listed; the explorer hides them in the panel.
- A file opens with `openFile(origin, path)` (`Files.tsx`), whose sheets (z 50 and up) cover the phone drawer (z 40); `closeTop()` (`backButton.ts`) closes the file viewer before `scratchpadsOpen`.
- The pane folder the tree follows is `paneOf(window, routePane).path` (`state.ts`), which is Claude's folder while Claude runs (`pane-folder`).
- «Ficheros cambiados» is `ChangesView` in `Files.tsx`: a flat `<ul class="menu">` of `GitChange` rows, filtered by `changesQuery`, kept mounted under a diff.

## Goals / Non-Goals

**Goals:**

- One listing request per folder unfolded, with the ignored entries answered in the same SSH script, so the tree costs no extra round trip.
- The tree logic (which rows show, how the changed files nest) as pure code in `shared/`, tested from `server/src/`, since `web` has no test runner.

**Non-Goals:**

- A keyboard-driven ARIA tree widget (`role="tree"` with arrow keys): the rows are buttons reached with Tab.
- Persisting what was unfolded across reloads.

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

`ScratchpadsRail` gains an «Archivos» button below the colours that sets `padsTab` to `'files'` and unfolds; its colours (`show(n)`) set `padsTab` to `'notes'` too. The fold shortcut keeps the tab. The quick note does not change the tab.

### D5. Tree rows are disclosure buttons

Decision: each folder is a `<button aria-expanded>` with a chevron and the folder icon; its contents are a nested `<ul>` indented by depth through a CSS variable (`--depth`). Each file is a button with `FileTypeIcon` that calls `openFile({ host, window, pane }, absolutePath)`. A hidden or ignored row carries the class `dim`. Long names cut with «…» and show whole through `useHoverTip`, as the list's rows do. A folder's «Cargando…», its error and its «N entradas más sin mostrar» are rows of its nested list. The header shows the root path (cut at the start, so its end shows), «Volver a mirar» and the «Mostrar ocultos» switch (`prefs.treeHidden`, default `false`).

The web standards forbid «a second folder or file browser»: the explorer (`Explorer.tsx`) is the one browser of a machine's folders, as a screen of the file viewer and in the pickers. The project tree is no second explorer: it lives in the right column, never moves above the project folder, and has no path field, filter or preview; it reads the same `/api/dir` and opens files in the same viewer. The standards name it as the one exception, so a later browser still goes through the explorer.

A folder that is there but cannot be opened answered `/api/dir` as missing («No existe la carpeta»), because the script's `cd` failed the same way. The script now tells the two apart and answers 403 «No tienes permiso para abrir la carpeta …», which the tree shows under the folder and the explorer as its error; «Volver a mirar» drops only the folders that answer 404. The panel's `api()` gives the HTTP status of a failed call as `status`, so the tree tells them apart without a copy of `api()`. A folder is asked for under the project folder as the hub wrote it (`~/shop/src`), so its error and the viewer's title read short.

### D6. On a phone the drawer stays under the file viewer

Decision: opening a file from the drawer leaves `scratchpadsOpen` set. The viewer's sheets already sit above the drawer, and `closeTop()` already closes the viewer before the drawer, so the back button goes viewer, then drawer. The task checks it on a phone-sized viewport.

### D7. «Ficheros cambiados» switches between the list and the tree

Decision: an icon button with `aria-pressed` («Ver como árbol»), next to «Volver a mirar», sets the per-device preference `changesTree` (default `false`). The tree renders `changesTree(files)` from the filtered files, so the search and the count «N de M ficheros» stay as they are. The folded folders are a module-level signal `changesFolded` of `Files.tsx`, reset in `openChanges()` as `changesQuery` is, so a diff and back keeps them. File rows keep the status badge, `FileTypeIcon`, the name, and «antes …» for a rename; the folder row shows its joined path and its count.

## Risks / Trade-offs

- [A folder with thousands of entries makes `git check-ignore` read every name] → it reads at most the 4000 listed names, in one process, inside the script's existing 15 s timeout.
- [A machine without git, or a git older than `check-ignore -z --stdin` (1.8.2)] → the script skips the step when `git` is missing and discards its errors; the tree then hides only the dot entries.
- [The fold button moves from the scratchpads' header to the tab row] → its shortcut stays the same; its label and title, and the strip's unfold button's, name «la columna derecha» instead of the scratchpads, since the column now holds the files too; the scratchpads' header keeps only the colours.
- [A `.pads-side` 240 px wide must fit two tabs and the fold button] → icon-only tabs at `--tap` size fit in about 140 px.
- [Hub and panel versions differ during a deploy] → an older hub sends no `ignored`, and the tree then hides only the dot entries until the hub is updated.

## Migration Plan

No data to migrate. The three new preferences take their defaults on a device that has none. Rolling back is reverting the change; a device keeps the unknown preference keys, which `prefs.ts` ignores.
