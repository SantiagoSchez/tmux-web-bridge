# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/172-vista-de-arbol-del-proyecto-y-ficheros-cambiados` from `master` in its own worktree with `/ka:git-worktree create` (the issue's slug cut to fit 64 characters); verify with `git branch --show-current` in the worktree.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the `listHostDir` cases of `server/src/files.test.ts` and confirm they still describe the listing (folders, files with sizes, the 2000 cap, a missing folder, the candidates in order); write one line saying "tests up to date" or "tests updated/added in this change".
- [x] 2.2 Look for tests of the modules the panel changes (`web/src/components/Scratchpads.tsx`, `Drawer.tsx`, `Files.tsx`, `App.tsx`, `web/src/prefs.ts`): `web` has no test runner, so record that none exists and which checks by hand cover them (groups 5 to 7).
  - `server/src/files.test.ts` (`listHostDir`): tests up to date; the ignored entries get cases of their own in 4.1 (tests updated/added in this change).
  - `server/src/file-tree.test.ts`: new in this change (3.1, 3.2).
  - `web/src/components/Scratchpads.tsx`, `Drawer.tsx`, `Files.tsx`, `App.tsx`, `web/src/prefs.ts`: no tests exist (`web` has no test runner); the checks by hand of 5.6, 6.4 and 7.2 cover them.
- [x] 2.3 After the scope change (design D8 to D15), read the tests of `GET /api/files` and of the file functions of `server/src/files.ts` (`server/src/files.test.ts`, `server/src/content-types.test.ts`, `server/src/pages.test.ts`) and confirm they still describe the reading of a file; record one line per module. `web/src/fileViewer.ts`, `backButton.ts`, `WindowView.tsx`, `Explorer.tsx`, `menus.ts` have no tests (`web` has no test runner): the checks by hand of 9.4, 10.4, 11.3 and 12.5 cover them.
  - `server/src/files.test.ts` (`streamHostFile`, `statHostFile`, `parseRange`, the read of a file whole, its beginning or a piece): tests up to date; the version, the save, the creation and the trash get their own cases in `server/src/files-write.test.ts` and `server/src/files-edit.test.ts` (tests added in this change).
  - `server/src/content-types.test.ts`, `server/src/pages.test.ts`: tests up to date (no change to the types served or to the pages).
  - `web/src/fileViewer.ts`, `backButton.ts`, `WindowView.tsx`, `Explorer.tsx`, `menus.ts`: no tests (`web` has no test runner); the checks by hand cover them.

## 3. Shared: the tree logic

- [x] 3.1 Write the failing tests in `server/src/file-tree.test.ts` for `listingRows` (design D2): with `showHidden` off, a listing of `.git`, `dist`, `node_modules`, `src`, `.env`, `package.json` with `ignored: ['dist', 'node_modules']` gives `src` and `package.json`; with it on, all six in the listing's order, `.git` and `.env` marked hidden and `dist`, `node_modules` ignored; a listing without `ignored` drops only the dot names. Run `pnpm --filter server test` and see them fail.
- [x] 3.2 Write the failing tests for `changesTree` in the same file: `web/src/app.ts`, `web/src/styles.css`, `README.md` give the joined folder `web/src` (count 2) before `README.md`; `web/src/components/Files.tsx` and `web/src/components/Tree.tsx` alone give one row `web/src/components` with 2; `web/a.ts` and `web/src/b.ts` give `web` holding `src` (not joined, since `web` also holds a file); folders sort before files and by name ignoring case; a renamed file keeps its `GitChange` (`from`). See them fail.
- [x] 3.3 Implement `shared/file-tree.ts` (plain TypeScript, `import type` from `shared/types.ts`, JSDoc on each export) until 3.1 and 3.2 pass; break each function once (drop the ignored filter, skip the join) and watch the named test fail, then restore it.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit also carries the change's OpenSpec artifacts.

## 4. Hub: the ignored entries of a listing

- [x] 4.1 Write the failing cases in `server/src/files.test.ts`, through the existing `/bin/sh` fake host on a temporary `HOME` and a real `git init` run with an explicit `{ PATH, HOME }` environment (no inherited `GIT_*` variable): a repository whose `.gitignore` holds `node_modules/`, `dist` and `*.log`, with a link `lib` to its folder `src`, lists `ignored` as `['dist', 'node_modules']` at its top and `['debug.log']` in its `server` folder; a folder outside any repository has no `ignored` field; a machine whose `PATH` has no `git` (a `bin` folder without it, as the existing `shHost(home, bin)` case does) lists as before, with no `ignored`. Run `pnpm --filter server test` and see them fail.
- [x] 4.2 Implement design D1 in `listHostDir` (`server/src/files.ts`): the `check-ignore -z --stdin` step guarded by `rev-parse --is-inside-work-tree`, the names fed bare, the `G` and `I\t` lines parsed; the documented optional field `ignored` of `DirListing` in `shared/types.ts` came with 3.3, which `listingRows` reads. Verify 4.1 passes, then feed the folders with a trailing `/` and watch the case of the link to a folder fail; restore it.
  - Found while implementing: the design first fed folders with a trailing `/`; git matches a bare existing folder against `node_modules/` on its own, and the `/` made `check-ignore` stop on a link to a folder (`fatal: … está detrás de un enlace simbólico`), losing every answer of the folder. D1 and the case in 4.1 (a link `lib` to `src`) now say so; the `command -v git` guard was dropped, since `rev-parse` already fails without git and breaking the guard failed no test.
- [x] 4.3 Audit the producers and consumers of `DirListing` (`grep -rn DirListing server web shared browser-extension`): record each here and whether it reads `ignored` (only the project tree does; the explorer and the pickers ignore it).
  - Producer: `listHostDir` (`server/src/files.ts`), the only one, returned by the route `GET /api/dir` (`server/src/index.ts`, `satisfies DirListing`); it fills `ignored`.
  - Consumers: `useExplorer` and `Explorer` (`web/src/components/Explorer.tsx`), which serve the explorer screen and the pickers of Ajustes › Carpetas and «Nueva carpeta»: they do not read `ignored`. `listingRows` (`shared/file-tree.ts`) reads it, for the project tree of group 6. `browser-extension` does not use the type.
- [x] 4.4 Add to «Conventions» of `docs/dev-standards/server-standards.md` that a listing says which entries git ignores in the same script, with `check-ignore` fed bare names (a trailing `/` stops it on a link to a folder); verify with `ka docs-check`.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Panel: the right column's tabs

- [x] 5.1 Add the per-device preferences `padsTab: 'notes' | 'files'` (default `'notes'`), `treeHidden: boolean` (default `false`) and `changesTree: boolean` (default `false`) to `Prefs` and `DEFAULTS` in `web/src/prefs.ts`, each documented.
- [x] 5.2 Add `IconNotes` (three circles filled with the blue, green and orange of `PADS`, `aria-hidden`) and `IconFileTree` to `web/src/components/icons.tsx` on the 24 px grid.
- [x] 5.3 Create `RightColumn` in `web/src/components/SideTabs.tsx` (design D4): the tab row with the «Notas» tab (icon and the total of notes, hidden at 0; `aria-label` «Notas: N notas») and the «Archivos» tab, the fold button moved from `.pads-head` at its right on a wide screen, and the `tabpanel` with `Scratchpads` or `ProjectTree` (a placeholder until group 6). Mount it in `App.tsx` and `ScratchpadsDrawer`.
- [x] 5.4 In `ScratchpadsRail`, add the «Archivos» button below the colours (sets `padsTab` to `'files'` and unfolds), and make the colours set `padsTab` to `'notes'`; leave `toggleScratchpads` and the quick note's tab alone.
- [x] 5.5 Style the tab row in `web/src/styles.css` with the theme's custom properties and `--tap`, checking it fits a 240 px column.
- [x] 5.6 Check by hand with the `vite` dev server against an isolated hub (own `TMUX_TMPDIR`, no `TMUX`/`TMUX_PANE`, tmux with `-f /dev/null`), at 1280×800 and 390×844: each scenario of «The right column has a «Notas» tab and an «Archivos» tab», «The «Notas» tab shows the total of notes» (a note added from a second browser), «The folded column opens on the files», and the modified scenarios of `scratchpads` (unfolding from a colour while on «Archivos», ⌘. on the last tab, the drawer on its last tab); record the result here.
  - Checked on 2026-12-08 with headless Chrome (`agent-browser`) against an isolated hub (fake `HOME`, its own tmux server through a wrapper with `-f /dev/null` and a socket of its own, `TMUX`/`TMUX_PANE` unset) and `vite`, at 1280×800 and 390×844. «Archivos» shows its tab content instead of the notes; the tab survives a reload; with `padsTab` removed from the stored preferences the column opens on «Notas». Five notes added through `POST /api/scratchpads/notes` (as a second device would; the hub's broadcast reaches this one) turned the tab into «5», read as «Notas: 5 notas», with no reload; with none it shows the circles alone. Folded on «Archivos», Ctrl+Shift+. unfolds on «Archivos»; the orange dot of the strip unfolds on «Notas» with orange; the strip's «Archivos» unfolds on «Archivos». On the phone the drawer holds the same tabs without the fold button and opens on the tab it showed last. The tabs take 52 px and 48 px; with the fold button they fit a 240 px column. The vite origin had to be in the hub's `allowedOrigins` for the panel's POSTs.
- [x] 5.7 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 6. Panel: the project tree

- [x] 6.1 Create `web/src/projectTree.ts` (design D3): the signal of per-project state keyed by `<host id>:<root path>`, `unfold`/`fold`, the first read of a folder through `api<DirListing>('/api/dir?…')`, «Volver a mirar» reading every unfolded folder again and dropping those that answer 404, and the scroll position.
- [x] 6.2 Create `ProjectTree` in `web/src/components/ProjectTree.tsx` (design D5): the root from `paneOf(window, routePane).path` of the open window, the message with no window open, the header (the path cut at its start, «Volver a mirar», the «Mostrar ocultos» switch on `prefs.treeHidden`), the rows from `listingRows` (folders as `aria-expanded` buttons, files with `FileTypeIcon` opening `openFile({ host, window, pane }, path)`, dimmed hidden and ignored rows, hover tips on cut names), and the «Cargando…», error and «N entradas más sin mostrar» rows.
- [x] 6.3 Style the tree in `web/src/styles.css` (indent by `--depth`, chevrons, dimmed rows) with the theme's custom properties.
- [x] 6.4 Check by hand as in 5.6, in a test repository of the isolated machine with `node_modules`, `dist`, `.env`, a `*.log` rule and a folder the user cannot read: each scenario of «The tree shows the open window's project», «Folders unfold in place», «A folder is read when it first unfolds», «The tree keeps what was unfolded for each project», «The tree hides ignored and hidden entries until asked» and «A file of the tree opens in the file viewer» (on the phone width: the back button closes the viewer and then the drawer, design D6); record the result here.
  - Found while implementing: a folder the user cannot open answered as missing (404 «No existe la carpeta»); `listHostDir` now answers 403 «No tienes permiso para abrir la carpeta …», with its case in `server/src/files.test.ts` (seen failing with 404 first), and `api()` gives the status of a failed call (design D5).
  - Checked on 2026-12-08 as in 5.6, on `~/shop` of the isolated machine (a repository ignoring `node_modules/`, `dist` and `*.log`, with `.env`, `.gitignore`, a folder `private` with mode 000 and a folder `frames` of 2100 files). The tree lists `docs`, `frames`, `private`, `server`, `src`, `web`, then `NOTES.md`, `package.json`, `README.md`, with `~/shop` above; «Mostrar ocultos» adds `.git`, `dist`, `node_modules`, `.env`, `.gitignore` dimmed, and `server` shows `debug.log` dimmed only then. With `/api/dir` slowed in the page, `docs` shows «Cargando…» until `diagram.png` takes its place. `frames` lists 2000 files and «100 entradas más sin mostrar»; `private` shows «No tienes permiso para abrir la carpeta ~/shop/private en Prueba». Tapping `src` again folds it. Window 1 shows `~/shop/src` (its selected pane), its other pane `~/blog`; back on window 0, `src` and `src/components` are still unfolded with no «Cargando…», and the scroll is where it was left (5000 px). With no window, the tab says «Abre una ventana para ver los archivos de su proyecto.». After `src/new.ts` was created and `docs` moved away on the machine, «Volver a mirar» shows `new.ts`, drops `docs` and keeps `src` unfolded. `README.md` opens rendered in the viewer, with «Abrir aparte». At 390×844 the drawer on «Archivos» opens `docs/diagram.png` in the viewer over it; the first back closes the viewer, leaving the drawer with `docs` unfolded, and the second closes the drawer.
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 7. Panel: the tree of «Ficheros cambiados»

- [x] 7.1 In `ChangesView` (`web/src/components/Files.tsx`), add the «Ver como árbol» button with `aria-pressed` on `prefs.changesTree` next to «Volver a mirar», the `changesFolded` signal reset in `openChanges()`, and the tree rendered from `changesTree(files)` of the filtered files (design D7), keeping the badge, the icon and «antes …» on file rows and the joined path and count on folder rows; style it in `web/src/styles.css`.
- [x] 7.2 Check by hand as in 5.6 on a branch of the test repository with changes in nested folders: each scenario of «The changed files show as a tree on demand» and «The tree of changed files joins single folders and folds», at both widths; record the result here.
  - Checked on 2026-12-08 as in 5.6, on the branch `feature/tree` of `~/shop` (changes in `src`, `src/components`, `web`, `web/src/components`, a rename in `server`, a new `NOTES.md`). «Ver como árbol» (pressed) turns the list into `private`, `server`, `src` (2, holding `components` and `app.ts`), `web` (2, holding the joined `src/components` and `a.ts`), then `NOTES.md`; `main.ts` keeps «R» and «antes server/server.ts». Searching «grid» leaves `web/src/components` with `Grid.tsx` and «1 de 7 ficheros». Tapping `src` folds it, still reading «2»; opening the diff of `NOTES.md` and going back keeps `src` folded; closing and opening «Ficheros cambiados» again from the window header shows every folder unfolded. After a reload the tree is still on. At 390×844 the tree fits the sheet with no page wider than the screen.
- [x] 7.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 8. Hub: saving, creating and trashing files

- [x] 8.1 Write the failing tests: `newFileName` in `server/src/files-edit.test.ts` (an empty name, an absolute path and a `..` part refused; `./a//b.md` normalised to `a/b.md`), and in `server/src/files.test.ts`, through the `/bin/sh` fake host on a temporary `HOME`: `saveHostFile` writes the text and keeps a `0755` mode and the target of a link, answers a change when the version is not the file's hash and writes with a `null` version, and fails on a file without write permission (skipped as root with `t.skip`); `createHostFile` creates `docs/notes/ideas.md` empty with its folders, refuses `README.md` that exists and leaves it untouched; `trashHostFile` on a `PATH` without `gio` moves `notes.txt` to `~/.local/share/Trash/files` with its `info/notes.txt.trashinfo` (`Path=` and `DeletionDate=`), gives a second `notes.txt` another name, and refuses a folder. Run `pnpm --filter server test` and see them fail.
  - Written in `server/src/files-write.test.ts` (a file of its own, with a fake host that passes stdin) and `server/src/files-edit.test.ts`; seen failing on the missing modules.
- [x] 8.2 Implement design D13 to D15 on the hub: `shared/files-edit.ts` (`newFileName`, JSDoc), the payload types `FileSave`, `FileNew` and their answers in `shared/types.ts`, `saveHostFile`, `createHostFile` and `trashHostFile` in `server/src/files.ts`, `X-File-Version` in `GET /api/files` when the file is sent whole, and the routes `POST /api/files/save`, `/api/files/new` and `/api/files/trash` in `server/src/index.ts` with their status codes (400, 403, 404, 409). Verify 8.1 passes, then break each function once (skip the version check, drop `set -C`, overwrite in the trash) and watch its test fail; restore it.
  - The four breaks (no version check, no `set -C`, a trash name taken, a folder to the trash) each failed their test, and `server/src/files.ts` was restored.
- [x] 8.3 Audit the producers and consumers of the new payloads and of `X-File-Version`: list each here (the routes and the panel's callers of groups 11 and 12).
  - Producers: `saveHostFile`, `createHostFile`, `trashHostFile` and `hashHostFile` (`server/src/files.ts`), answered by `POST /api/files/save` (`FileSave` → `FileSaved`), `POST /api/files/new` (`FileNew` → `FileCreated`), `POST /api/files/trash` (`FileRef` → `FileTrashed`) and the `X-File-Version` header of `GET /api/files` with `version=1` (`server/src/index.ts`).
  - Consumers: only the panel, written in 12.1 to 12.3 (`useFile` reads `X-File-Version`; the file tab posts `FileSave` and `FileRef` to trash; «Nuevo fichero» posts `FileNew`); no other reader of these types (`browser-extension` does not use them).
- [x] 8.4 Boot smoke test: start the hub on an isolated config (own `TMUX_TMPDIR`, no `TMUX`/`TMUX_PANE`), wait for its ready log line, stop it; record the result here.
  - 2026-12-08: the hub started on the isolated config (`TMUX_TMPDIR` and `HOME` of its own, `TMUX`/`TMUX_PANE` unset) printed «tmux-web-bridge escuchando en http://127.0.0.1:7692 (1 máquinas, …)»; it keeps running for the checks by hand of groups 9 to 12, and is stopped at their end.
- [x] 8.5 Try the new routes with `curl` against the isolated hub: each success, and 400 (no file), 403 (a file the user cannot write), 404 (a missing file), 409 (a changed version, a name that exists); restore the files after each call; record the result here.
  - 2026-12-08 against the isolated hub, with the allowed `Origin` (without it every POST answers 403 «origen no permitido»): `X-File-Version` equals `sha256sum` of the file; save with that version 200 and a new version; save with the old version 409 «Ha cambiado en Prueba desde que lo abriste»; save with `version: null` 200; no path 400; a missing file 404; a read-only file 403 «No tienes permiso para escribir …»; new `README.md` 409 «Ya existe README.md»; new `tmp-curl/notes/idea.md` 200 with its folders; new `../x.md` 400; new in a missing folder 404; trash of the new file 200, in `~/.local/share/Trash/files` with its `.trashinfo`; trash of a folder 409 «Es una carpeta» (the lookup refuses it before the trash does); trash of a missing file 404. `README.md`, the new folder and the trash were restored.
- [x] 8.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 9. Panel: the header, the tree's path and the folded strip

- [x] 9.1 Remove `FolderButton` from `Files.tsx` and its use in `WindowView.tsx` (design D11); check with `grep` that nothing else names it.
  - `grep -rn FolderButton web/src` finds nothing left; `README.md` and `docs/FEATURES.md` still name the button until 14.1 and 16.1 rewrite them.
- [x] 9.2 Make the tree's root path wrap (design D11): no `dir="rtl"`, `overflow-wrap: anywhere` and a `<wbr>` after each `/` and `-`.
- [x] 9.3 Turn `ScratchpadsRail` into the two buttons of design D4 («Notas» with `IconNotes` and the total, «Archivos» with `IconFileTree`), dropping the five colours and their counts.
- [x] 9.4 Check by hand as in 5.6, at 1280×800 and 390×844: the header without the folder button and the scenarios of «The open window's header fits its width»; the scenario «A path longer than the column» with a worktree path in a 300 px column; the strip's scenarios of «The folded column opens on the files» and of «Scratchpads sidebar on wide screens»; record the result here.
  - Checked on 2026-12-08 with headless Chrome against the isolated hub (as in 5.6). At 1280×800 a window in `~/worktrees/tmux-web-bridge/feature-172-vista-de-arbol-del-proyecto-y-ficheros-cambiados` shows that path whole above the tree on three lines in a 319 px column, broken after `/` and `-` (no overflow); the header of a window outside a repository holds only «⋯». Folded, the strip shows «Mostrar la columna derecha», «Notas: 5 notas» with «5» and «Archivos», and no colour of a scratchpad; «Notas» unfolds on «Notas» with the scratchpad shown last, «Archivos» on «Archivos». At 390×844 the header of a window with changes holds back, «Ficheros cambiados (desde master): 7, +5 −4 líneas» and «⋯», fits its width and the page does not scroll sideways.
- [x] 9.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 10. Panel: the window's tabs

- [x] 10.1 Create `web/src/windowTabs.ts` in place of `web/src/fileViewer.ts` (design D8): the tabs per window, `openTab` with its identities, `closeTab`, the effect that drops the tabs of windows gone; make `openFile`, `openExplorer` and `openChanges` open tabs, the window's menu route to its window (`menus.ts`), the drawer close on opening one (design D6), and the folded folders kept in `ChangesView`'s state, so a new «Ficheros cambiados» tab starts unfolded.
- [x] 10.2 Create `WindowTabs` and `TabPanels` in `web/src/components/WindowTabs.tsx` (design D8, D9): the tab row between the header and the pane tabs, the panels laid over the window's body, `TabPage` in place of `Sheet` in `FileView`, `DiffView`, `ChangesView` and `ExplorerView`; remove `FileViewerSheet` and `overDialog`; drop «Abrir» from the pickers' preview; the back button and Escape of design D10 in `backButton.ts`.
- [x] 10.3 Style the tab row and the panels in `web/src/styles.css` with the theme's custom properties and `--tap`.
- [x] 10.4 Check by hand as in 5.6, at both widths, each scenario of `window-tabs`, the modified scenarios of `file-explorer` («Abrir» opens the whole file in a tab, the pickers' preview without «Abrir»), `worktree-base` (the picked branch while the tab stays open) and `file-viewer` (the folds kept going into a diff and back), and «A file of the tree opens in a tab» (the drawer on the phone); that the terminal keeps its scroll and its socket under a tab; record the result here.
  - Checked on an isolated hub at 1280×800 and 390×844: the row shows only with a tab besides the window's own; «Ficheros cambiados», a diff, the explorer and files open as tabs and the panel lies exactly over the window's body; the same file asked for by a relative and a `~/` path, and a second folder link, add no tab; back on «Ficheros cambiados» the search, «Toda la rama» and a folded folder stay, with no «Cargando…»; the back button closes the explorer's preview first and then shows the terminal, with the tabs kept; Escape closes the preview only; the arrow keys, Home and the middle click work; a tap on the window's tab gives the terminal the keyboard, and the terminal is the same element (not remounted); a file of the tree opened from the phone's drawer closes the drawer; ten tabs on the phone scroll the row, the shown tab whole in view, with no sideways scroll of the page; «Abrir» in the explorer's preview opens the file as a tab; Ajustes › Carpetas' preview has only its ✕. The branch choice of «Toda la rama» could not be shown: the test repo has no other branch on its remote.
- [x] 10.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 11. Panel: highlighted text

- [x] 11.1 Add CodeMirror 6 to `web` (`pnpm --filter web add @codemirror/state @codemirror/view @codemirror/commands @codemirror/language @codemirror/language-data @codemirror/search @lezer/highlight`), write `web/src/codemirror.ts` and `CodeView` (design D12) with the theme from the panel's custom properties, the `prefs.wrapLines` preference (default `false`) and «Ajustar líneas», the line of a link marked and in view, and replace `CodeLines` in `FileBody`.
- [x] 11.2 Check with `pnpm --filter web build` that CodeMirror lands in chunks of its own, not in the entry chunk; record the sizes here.
  - `pnpm --filter web build`: CodeMirror goes to `codemirror-*.js`, 359 kB (115 kB gzip), each language to a chunk of its own (the biggest 104 kB, 35 kB gzip); the entry chunk holds none of it (no `cm-gutter` in `index-*.js`).
- [x] 11.3 Check by hand as in 5.6, at both widths and in the light and the dark theme, each scenario of «Text files show highlighted, with their lines wrapped on demand», in a file's tab, a Markdown file's text view and the explorer's preview; record the result here.
  - Checked on an isolated hub at 1280×800 in the dark theme and 390×844 in the light one: a TypeScript file shows keywords, strings, comments, numbers and types in seven colours of the theme, with its line numbers; `LICENSE` shows plain with its numbers; «Ajustar líneas» wraps line 5 under its one number, and off, only the code scrolls sideways (the page stays 390 px wide); the switch is still on after a reload; a file opened at line 120 shows it marked and in view; Markdown's text view and the explorer's preview use the same view, the preview with its own «Ajustar líneas».
- [x] 11.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 12. Panel: editing, new files and the trash

- [x] 12.1 Implement design D13 in the file's tab: «Editar» for a text file read whole and valid UTF-8, «Guardar» and `Mod-s`, the 409 with «Recargar» and «Sobrescribir», the question before closing a tab with edits, and `beforeunload` while any tab has them.
- [x] 12.2 Implement design D14: «Nuevo fichero» in the tree's header and the explorer's bar through the `prompt` dialog and `newFileName`, opening the file in a tab ready to edit and reading the folder again.
- [x] 12.3 Implement design D15: «Borrar» in the file's tab bar with the `confirm` dialog, closing the tab, reading the folder again and the toast.
- [x] 12.4 Style the new buttons in `web/src/styles.css`.
- [x] 12.5 Check by hand as in 5.6, at both widths, each scenario of `file-editing` on the isolated Linux machine (the trash without `gio`); a Mac's trash cannot be tried here: record it for the owner's trial; record the result here.
  - Checked on an isolated hub (a Linux machine without `gio`) at 1280×800 and 390×844: «Editar» shows for a script and for `NOTES.md` only in its text view, never for a 2.9 MB log cut at 2 MB; typing marks the tab with ●, its × asks «¿Cerrar deploy.sh?» with «Seguir editando» and «Descartar los cambios», and Ctrl+S saves (the file keeps its mode 755, the mark goes, the toast says it saved); a write by another client meanwhile makes «Guardar» show «Ha cambiado en … desde que lo abriste» and leaves the other version on disk, «Sobrescribir» writes the tab's text, «Recargar» drops the edits and shows the file's text; `/etc/hostname` answers «No tienes permiso para escribir…» and keeps the edits; «Nuevo fichero» in the tree with `docs/notes/ideas.md` creates the empty file and its folders, closes the drawer, opens it ready to edit and the tree lists `docs`; `../secret.txt` is refused, and `README.md` in the explorer answers «Ya existe README.md»; «Borrar» asks «¿Mover notes.txt a la papelera de …?», cancelling keeps the tab, confirming closes it, the file goes to `~/.local/share/Trash/files` with its `.trashinfo` (`Path=` and `DeletionDate=`) and the explorer no longer lists it. A Mac's `~/.Trash` and a Linux desktop's `gio trash` could not be tried here: left for the owner's trial.
- [x] 12.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 13. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 13.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
  - 1050 tests pass, 0 fail; the typecheck passes.
- [x] 13.2 web: `pnpm --filter web typecheck` passes.
- [x] 13.3 Project checks from `ka scope`: `ka features-check` and `ka docs-check` pass, and `pnpm boundaries` passes (the branch changes `server/**`, `web/**` and `shared/**`).
  - `pnpm boundaries`: no violations (265 modules). `ka docs-check` passed once group 14 fixed the reference to `web/src/fileViewer.ts`, and `ka features-check --strict` once group 16 renamed the tree's anchor and wrote the new sections.

## 14. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 14.1 Update `README.md` where it describes the scratchpads' column, «Ficheros cambiados», the file viewer (now the window's tabs), the header's folder button, the text view and the editing of files; verify the names it gives against the code.
- [x] 14.2 Run `/ka:update-docs` for what groups 3 to 12 left out of the standards documents (the right column's tabs and the project tree in `web-standards.md`, `file-tree.ts` and `files-edit.ts` in its list of shared modules tested from `server`; the window's tabs in place of the viewer's sheets, and CodeMirror loaded with `import()`, in `web-standards.md`; the routes that write on a machine, with their version check and stdin, in `server-standards.md`); verify with `ka docs-check`.
- [x] 14.3 Update the branch's changelog entries with `/ka:changelog`: the window's tabs, the highlighted text with «Ajustar líneas», editing, creating and trashing files, the folded strip, and the header's folder button removed.
- [x] 14.4 Commit the group with `/ka:commit`.

## 15. Review loop
<!-- ka-step: 6 -->

- [x] 15.1 Run `/opsx:verify` and fix what it reports through the artifacts (again after the scope change).
  - Run again on 2026-12-08 after groups 10 to 16: `openspec validate --strict` passes; every ADDED and MODIFIED requirement maps to code (`windowTabs.ts`, `WindowTabs.tsx`, `TabPage.tsx`, `codemirror.ts`, `CodeView.tsx`, the save, new and trash routes of `files.ts`); the 7 REMOVED requirements have no code left (`FolderButton`, `FileViewerSheet`, `overDialog`, the stacked sheets); the rename keeps its behaviour in a tab; D8 to D15 are followed. No CRITICAL. Two warnings, no artifact change: the panel's scenarios are checked by hand (the web layer has no test runner), and the Mac's `~/.Trash` and Linux `gio trash` wait for the owner's trial (12.5).
- [x] 15.2 Run `/ka:adversarial-review project-file-tree`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - It ran before the pull request, on the first scope; the scope change goes through `ka review-rounds reset` and a full round of `/ka:review-pr` on a new budget (15.4).
  - Recorded with `ka review-rounds record … --source pre-pr` (round on e8e9f04): no QUESTION; two REQUIRED, fixed through the artifacts in 15.2.1 to 15.2.3; three SUGGESTION and one NITPICK wait for the evaluator with the pull request review's own.
- [x] 15.2.1 Fix «the explorer's new 403 has no spec scenario»: the `file-explorer` delta (MODIFIED «The explorer lists a folder's contents», scenario «A folder the machine's user cannot open»), the THEN of «A folder that cannot be read» in `project-tree`, and `file-explorer` in the proposal's «Modified Capabilities». The code of 6.4 already does it; verify with `openspec validate project-file-tree --strict`.
- [x] 15.2.2 Fix «Volver a mirar keeps the cached reads of folded folders» (design D3): `rereadProject` in `web/src/projectTree.ts` forgets the reads of the folders not unfolded, and `readFolder` reads again a folder whose read failed. Check by hand as in 6.4: `src` read and folded, `src/new.ts` created, «Volver a mirar», unfold `src` shows `new.ts`; `private` unfolded with its error, folded and unfolded again, is read again (with `/api/dir` slowed: «Cargando…» shows); record the result here.
  - Checked on 2026-12-08 as in 6.4: `src` read (`app.ts`) and folded; `src/new.ts` created on the machine; «Volver a mirar», then unfolding `src` shows `app.ts` and `new.ts`. `private` unfolded shows «No tienes permiso para abrir la carpeta ~/shop/private en Prueba»; folded and unfolded again with `/api/dir` slowed in the page, it shows «Cargando…» and then the error again, read anew.
- [x] 15.2.3 Run `/opsx:verify` again and commit the fix with `/ka:commit` once `pnpm --filter web typecheck` passes.
- [x] 15.3 Open the pull request with `/ka:commit --pr`.
- [ ] 15.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - After the scope change (reset on 2026-12-08): rounds on a new budget, the first one full.
  - Round 1 (full, on 7854324) opened R2-01 (REQUIRED, process: task 11.1 left out `file-explorer`), fixed in 3cae052; round 2 (incremental, on 3cae052) resolved it with nothing new, and the gate passed on 3cae052. `ka-evaluator` scored R1-03 3, R2-02 4, R1-04 5 and R1-05 3: none reaches 8, so no follow-up was offered; R1-04 is listed in the pull request's final review comment, the rest and the nitpicks are dropped.
- [x] 15.4.1 Fix R4-01 (design D13, the requirement «Saving keeps the file's line endings» of `file-editing`): first the failing tests of `textForm` and `withForm` in `server/src/files-edit.test.ts` (`\n`, `\r\n`, `\r`, no line ending, mixed, a byte order mark kept and put back), then the functions in `shared/files-edit.ts`; `fetchText` decodes with `ignoreBOM: true` and the rendered Markdown drops the mark; `FileView` offers «Editar» only when `textForm` gives an ending; `createEditor` (`web/src/codemirror.ts`) reads each text given, also in `setText`, with `textForm`, holds its body with the ending as `EditorState.lineSeparator`, and returns `withForm` of `state.sliceDoc()` from `text()`.
- [x] 15.4.2 Fix R4-02: D7 and D13 of `design.md` now say what the code does (the folded folders in `ChangesView`'s state; `version` `null` overwrites); tasks 8.1 and 10.1 too; check that no artifact still names `changesFolded` or a `force` field (task 7.1 keeps the signal it added, which group 10 replaced).
- [x] 15.4.3 Check by hand on the test hub: a file with `\r\n` endings and a byte order mark, edited with a line added and saved, keeps `\r\n` on every line and the mark (`od -c` on the file); a file with mixed endings shows no «Editar»; record the result here.
  - Checked on 2026-12-08: `crlf.txt` (a byte order mark, `uno\r\ndos\r\n`) edited with «Editar», `tres`, Enter and `cuatro` typed, and «Guardar»: `od -c` shows the mark and `\r\n` after `uno`, `dos` and `tres`. A first try showed every line saved with `\n`, since `doc.toString()` ignores the line separator; `text()` now uses `state.sliceDoc()`. `mixed.txt` (`\r\n` and `\n`) shows its lines with their numbers and no «Editar».
- [x] 15.4.4 Run `/opsx:verify`, then `pnpm --filter server test` and `pnpm --filter web typecheck`, and commit the fix with `/ka:commit`.
  - `openspec validate --strict` passes; the new requirement «Saving keeps the file's line endings» maps to `textForm`, `withForm` and `createEditor`, with its catalogue section; D7 and D13 match the code. `pnpm --filter server test`: 1051 pass; both typechecks pass.

## 16. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 16.1 Run `/ka:update-features project-file-tree` to write the sections of the `project-tree`, `window-tabs`, `file-editing`, `scratchpads`, `file-viewer`, `file-explorer`, `change-progress` and `worktree-base` capabilities in `docs/FEATURES.md`: the new requirements, the renamed ««Abrir» opens the whole file in a tab», the removed ones, and the modified ones `ka features-check` does not flag since they keep their name (the permission error, the preview without «Abrir» in the pickers, the header without the folder button, the branch picked while the tab stays open, the folded strip, the tree's path).
- [x] 16.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 16.3 Commit the catalogue with `/ka:commit`.

## 17. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 17.1 The project has no E2E suite; this step does not apply.

## 18. Human review
<!-- ka-step: 9 -->

- [ ] 18.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at c933eb0: deployed on the hub with the owner's yes (`deploy` run 48127008590, success); before the trial the hub ran the release v1.40.0.
- [ ] 18.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.
  - Asked on 2026-12-08: the owner reviews it on the hub; waiting for the approval.

## 19. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 19.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial», then offer the comment and closing of Issue #172 and the removal of the worktree.
