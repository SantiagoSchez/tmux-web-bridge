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

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 8.2 web: `pnpm --filter web typecheck` passes.
- [x] 8.3 Project checks from `ka scope`: `ka features-check` and `ka docs-check` pass, and `pnpm boundaries` passes (the branch changes `server/**`, `web/**` and `shared/**`).

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Update `README.md` where it describes the scratchpads' column and «Ficheros cambiados»; verify the names it gives against the code.
- [x] 9.2 Run `/ka:update-docs` for what groups 3 to 7 left out of the standards documents (the right column's tabs and the project tree in `web-standards.md`, `file-tree.ts` in its list of shared modules tested from `server`); verify with `ka docs-check`.
- [x] 9.3 Add the changelog entry with `/ka:changelog` (a flow visible to the end user and an additive field of `DirListing`).
- [x] 9.4 Commit the group with `/ka:commit`.

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 10.2 Run `/ka:adversarial-review project-file-tree`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Recorded with `ka review-rounds record … --source pre-pr` (round on e8e9f04): no QUESTION; two REQUIRED, fixed through the artifacts in 10.2.1 to 10.2.3; three SUGGESTION and one NITPICK wait for the evaluator with the pull request review's own.
- [x] 10.2.1 Fix «the explorer's new 403 has no spec scenario»: the `file-explorer` delta (MODIFIED «The explorer lists a folder's contents», scenario «A folder the machine's user cannot open»), the THEN of «A folder that cannot be read» in `project-tree`, and `file-explorer` in the proposal's «Modified Capabilities». The code of 6.4 already does it; verify with `openspec validate project-file-tree --strict`.
- [x] 10.2.2 Fix «Volver a mirar keeps the cached reads of folded folders» (design D3): `rereadProject` in `web/src/projectTree.ts` forgets the reads of the folders not unfolded, and `readFolder` reads again a folder whose read failed. Check by hand as in 6.4: `src` read and folded, `src/new.ts` created, «Volver a mirar», unfold `src` shows `new.ts`; `private` unfolded with its error, folded and unfolded again, is read again (with `/api/dir` slowed: «Cargando…» shows); record the result here.
  - Checked on 2026-12-08 as in 6.4: `src` read (`app.ts`) and folded; `src/new.ts` created on the machine; «Volver a mirar», then unfolding `src` shows `app.ts` and `new.ts`. `private` unfolded shows «No tienes permiso para abrir la carpeta ~/shop/private en Prueba»; folded and unfolded again with `/api/dir` slowed in the page, it shows «Cargando…» and then the error again, read anew.
- [x] 10.2.3 Run `/opsx:verify` again and commit the fix with `/ka:commit` once `pnpm --filter web typecheck` passes.
- [x] 10.3 Open the pull request with `/ka:commit --pr`.
- [x] 10.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, on 7854324) opened R2-01 (REQUIRED, process: task 11.1 left out `file-explorer`), fixed in 3cae052; round 2 (incremental, on 3cae052) resolved it with nothing new, and the gate passed on 3cae052. `ka-evaluator` scored R1-03 3, R2-02 4, R1-04 5 and R1-05 3: none reaches 8, so no follow-up was offered; R1-04 is listed in the pull request's final review comment, the rest and the nitpicks are dropped.

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features project-file-tree` to write the sections of the `project-tree`, `scratchpads`, `file-viewer` and `file-explorer` capabilities in `docs/FEATURES.md`, the last one for the permission error of «The explorer lists a folder's contents», which `ka features-check` does not flag since the requirement keeps its name.
- [x] 11.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 338 sections verified.
- [x] 11.3 Commit the catalogue with `/ka:commit`.

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply.

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at c933eb0: deployed on the hub with the owner's yes (`deploy` run 48127008590, success); before the trial the hub ran the release v1.40.0.
- [ ] 13.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.
  - Asked on 2026-12-08: the owner reviews it on the hub; waiting for the approval.

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 14.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial», then offer the comment and closing of Issue #172 and the removal of the worktree.
