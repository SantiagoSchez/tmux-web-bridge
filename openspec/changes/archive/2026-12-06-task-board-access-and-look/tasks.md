# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/153-acceso-y-aspecto-de-la-vista-de-tareas` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/shortcut.test.ts` (the panel shortcuts and their defaults) and the new `server/src/dropdown.test.ts`. `web` has no tests. Done:
  - `server/src/shortcut.test.ts`: tests updated in this change (3.1). Its test «the defaults of each kind of device are valid and clash neither with each other nor with the dictation's» already runs over every id of `PANEL_SHORTCUT_IDS`, so it covers `tasks`; its test «each panel shortcut defaults to its Mac or other computer's combination» restates the default values (a refused pattern) and goes in 3.1
  - `server/src/dropdown.test.ts`: tests added in this change (5.2)

## 3. The board shortcut (D1)

- [x] 3.1 In `server/src/shortcut.test.ts`, the test over every id of `PANEL_SHORTCUT_IDS` (on each kind of device, every default passes `parseShortcut`, and no two defaults clash with each other or with the dictation's default) already covers `tasks` once added. Add `tasks` to the ids with a deliberately clashing default first and see that test fail. Delete the test that restates each default's value (the testing standards refuse restated constants; the clash test and the typecheck cover the defaults)
- [x] 3.2 Give `tasks` its entry in `PANEL_SHORTCUTS` («Abrir el tablero de tareas», `ctrl+alt+KeyT`, `ctrl+shift+KeyL`); verify the test of 3.1 passes
- [x] 3.3 In `bindShortcuts` of `web/src/shortcuts.ts`, check the board shortcut after the others: claim the key, close the search, and call `closeTasks()` when the route is `tasks`, else `openTasks()`; update the function's comment. In `ShortcutSettings.tsx`, give the board's row the note «En este dispositivo coincide con «…», que es el que actúa» when another panel shortcut uses its combination. Verify with `pnpm --filter web typecheck`
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. The «Tareas» button and the bar's buttons of one width (D2)

- [x] 4.1 In `web/src/components/Header.tsx`, add the `IconBoard` button (`aria-label="Tareas"`, `title` «Tareas (<shortcut>)» with `shortcutLabel('tasks')`, `onClick` `openTasks`) between the chevron and the bell, and take «Tareas» out of `viewsMenu()`; update the comments of `Header` and `viewsMenu`
- [x] 4.2 In `web/src/styles.css`, give the five buttons of `.topbar-actions` one width through `--topbar-btn` (44, 38, 32 px at the existing steps, 28 px at a new `@container (max-width: 300px)` step): drop the chevron's own width, and give `.conn-btn` that width with its icon and count side by side, smaller at the narrow steps
- [x] 4.3 Check by hand against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a `tmux -f /dev/null` wrapper, `TMUX` unset) in Chrome under `agent-browser`: the bar at 360 px (phone, with a pending count), and on a computer with the list at 240 px and at 340 px, with 1 and with 12 connections, shows every button whole and the five of the same width (measured with `getBoundingClientRect`); the button opens the board; «Más vistas» lists «Vista de ventanas» and «Actividad» only, and «Cerrar la vista de ventanas» and «Actividad» while the windows view is open; Ctrl+Shift+L (and ⌃⌥T with a Mac platform) opens and closes the board from a window with the terminal focused, closes the search over it, and types nothing; «Atajos» lists «Abrir el tablero de tareas» and changes it. Write what each check showed in this task. Done (isolated hub with no tmux of the user's: its own port, `dataDir`, `TMUX_TMPDIR` and socket, a `tmux -f /dev/null` wrapper, `TMUX` unset):
  - Phone, 360 px, with a pending count (the Header's pill markup added to the bar) and with 1 and 12 connections: the five buttons measure 32 px each, every one whole, the icon and «12» inside the connections button, the count whole beside «twb»
  - Computer, list at 340 px, with 1 and 12 connections: the five buttons measure 32 px, whole, the count whole
  - Computer, list at 240 px: the five buttons measure 28 px, whole, «12» inside its button. The pending count covered the chevron (as it already did on `master`, where the buttons took 146 px): fixed in the new 300 px step, which hides «twb» while something is pending (added to D2 and to the spec delta). After the fix the count shows whole and, with nothing pending, «twb» fits
  - The «Tareas» button opens the board; «Más vistas» lists «Vista de ventanas» and «Actividad», and «Cerrar la vista de ventanas» and «Actividad» while the windows view is open; the button's title reads «Tareas (Ctrl+Shift+L)», and «Tareas (⌃⌥T)» with a Mac platform
  - From a window with the terminal focused, Ctrl+Shift+L opens the board and closes it back to the window with the terminal focused again; over the open search it closes the search and opens the board; the pane got no character. With a Mac platform ⌃⌥T opens and closes it
  - «Atajos» lists «Abrir el tablero de tareas: Ctrl+Shift+L» after «Nota rápida»; «Cambiar» to Ctrl+Shift+Y saves it; Ctrl+Shift+K is refused with «ya es «Buscar una ventana»»; «Restablecer» brings Ctrl+Shift+L back; with the quick note saved on Ctrl+Shift+L, the board's row says «En este dispositivo coincide con «Nota rápida», que es el que actúa»
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 5. The drop-down's pure logic in `shared/` (D7, D8)

- [x] 5.1 Move `fold` from `web/src/text.ts` to `shared/text.ts`, update its four importers in `web/` and delete `web/src/text.ts`; verify with `pnpm --filter web typecheck`
- [x] 5.2 Write failing tests in `server/src/dropdown.test.ts` for `shared/dropdown.ts`: `dropdownPlacement` opens below when the list fits, above when it does not and there is more room above, below with a `maxHeight` of the room when neither fits and below has more, keeps the list inside the viewport with an 8 px margin and at least as wide as the trigger; `stepOption` skips disabled options and stops at the ends; `edgeOption` gives the first and last enabled options; `typeAhead` goes to the next enabled option starting with the letter after the current one, wrapping, with accents and case ignored («c» reaches «Camión»), and stays when none does; `filterOptions` keeps the options whose folded label contains the folded query («camion» finds «Camión» and not «camino»), keeps only the groups with a match, and gives an empty list for no match; `showsSearch` says where the search starts (10 options none, 11 one). See them fail, then implement `shared/dropdown.ts` until they pass
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 6. The `Select` component and its call sites (D4, D5, D6, D7)

- [x] 6.1 Add the `finePointer` signal to `web/src/prefs.ts` from `matchMedia('(hover: hover) and (pointer: fine)')`, following its `change` event
- [x] 6.2 Write `web/src/components/Select.tsx`: the native `<select>` (with `<optgroup>` per group) while `finePointer` is false; otherwise the `combobox` trigger and the `listbox` rendered with `createPortal` on `document.body`, placed with `dropdownPlacement`, with the keyboard model of D7 (keys handled with `preventDefault` and `stopPropagation`), the search field when `showsSearch` says so, with `filterOptions` and the «Ninguna opción coincide» line, the closing on an outside `pointerdown`, `resize` and an outside `scroll`, and the focus back to the trigger except after Tab. Add its styles to `web/src/styles.css` (the list like `.menu`, mouse-sized rows, the chosen option marked, dimmed disabled options, group headers, a z-index above sheets and the file viewer), and make `.kb-field` style its trigger like its old `select`
- [x] 6.3 Replace the nine `<select>`s with `Select`, keeping each one's class, label and behaviour: `LaunchFields.tsx` (machine, disabled machines when `connectedOnly`; folder, with the disabled placeholder, the kept target and the groups), `BaseBranch.tsx` (the disabled loading one and the branches), `Folders.tsx`, `Machines.tsx` (`HubUrlPicker`), `KeybarSettings.tsx`, `Automations.tsx` (hours, converting to a number) and `Files.tsx` (changes base). Verify `grep -rn "<select" web/src` finds only the one inside `Select.tsx`, and `pnpm --filter web typecheck` passes
- [x] 6.4 Check by hand against the isolated hub, with a mouse in a wide Chrome window: every drop-down above opens the panel's list, in the «⋯» menus' style, with the chosen option marked; a click chooses and a click outside closes without change; ↓/↑/Home/End/a letter/Enter/Escape/Tab behave as the spec says, Escape inside the task form closes only the list, and the focus goes back to the trigger; a machine with more than 10 folders shows the search field, «camion» finds «Camión», groups follow the search, and a search with no match says so; a disabled machine is skipped and cannot be clicked; a drop-down near the bottom of a dialog opens above it, and the changes base in the window header is not cut; scrolling the dialog or resizing closes the list. Then with touch emulated at a phone's width (`hover: none`, `pointer: coarse`), the same drop-downs are native `<select>`s with the same options. Write what each check showed in this task. Done (the isolated hub with a local test machine, folders «api», «web», «docs» and a folder «proyectos» with 9 subfolders, «Camión» and «camino» among them, and a repository with three branches on its origin; a headless Chrome started with a mouse's pointer and hover settings, since plain headless Chrome reports neither):
  - The folder drop-down of a new automation (13 options) opens the panel's list with the search field focused, the groups «Carpetas» and «proyectos (carpetas)», the disabled placeholder dimmed and marked as chosen; with no room below it opens above the trigger, inside the screen
  - «camion» leaves «Camión» only, under its group, and the list stays above; «a» keeps both groups; «xyz» says «Ninguna opción coincide»
  - End highlights «zeta»; Home then ↓↓ highlights «docs» (Home skips the disabled placeholder); Enter chooses «docs», closes the list and gives the focus back to the trigger
  - Escape with the list open inside the settings dialog closes the list only; the dialog stays
  - A click outside, over the dialog's backdrop, closes the list without a change, and the dialog stays
  - A click on the disabled placeholder leaves the list open and chooses nothing; a click on an option chooses it. Hovering an option highlights it. Found and fixed: hovering an option the list's edge cut scrolled the list, so the click landed on another option; now only the keys scroll the list (added to D6), and a click on a half-hidden option chooses that one
  - Tab from the search field closes the list and moves the focus to the next field (the prompt)
  - Resizing the window closes the list; scrolling the settings panel closes it (the wheel scrolls nothing in headless Chrome, so the panel was scrolled by script)
  - The hours drop-down (7 options, no search): ↓ opens it on the chosen «6 h»; «1» goes to «12 h», «1» again to «1 h», wrapping; Enter chooses «1 h» with the focus back on the trigger; Space opens it; Escape closes it
  - The changes base in «Ficheros cambiados» opens whole below its trigger, on top of the sheet, and choosing «origin/release» compares with it («desde origin/release»). The tick of the chosen option showed as a box in that Chrome's font: it is drawn with CSS now
  - On a phone-sized screen with no mouse (`hover: none`), the same form has native `<select>`s with the same options, the folders inside their `<optgroup>`s, and no panel trigger
  - Not exercised by hand: a disabled machine (it needs a task form from a Trello card or a GitHub issue); the disabled path is the same one, checked with the folder placeholder
  - Also fixed: the «Atajos» entry of the settings menu now names the board in its hint («Búsqueda, plegar, nota rápida, tablero y dictado»)
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 7. The board's starfield (D3)

- [x] 7.1 Build a self-contained HTML page (no network, its own CSS) with several background proposals over a mock of the board, a switch between them, the dark and light themes, and a reduced-motion switch; publish it for the owner and record here the proposal the owner picks. Done: six proposals, then 3D variants of the two the owner liked; the owner chose «C2 · Viaje entre estrellas» with its origin lower (below the columns), more stars and curved paths; the adjusted version is on the same page for the owner to see
- [x] 7.2 Complete D3 of `design.md` with the chosen proposal, and update the requirement «The board has an animated background» of the spec delta. Done
- [x] 7.3 Write `web/src/components/Starfield.tsx` as D3 says (the nebula, the perspective container, `STAR_COUNT` stars with their values drawn once in `useMemo` and passed as CSS variables, 160 under 600 px) and mount it first inside `.tb` in `Tasks.tsx`; add its styles to `web/src/styles.css` (the `fly` keyframes on `transform`, the fade-in, the reduced-motion rule with each star's still point `--p`), make `.tb` the stacking context, keep the cards opaque, make the column panels translucent and keep the header, limits and tabs on their own surface
- [x] 7.4 Check by hand against the isolated hub, in the dark and the light theme, on a computer and at a phone's width: stars come from below the columns along curves and every text reads; with reduced motion emulated (CDP `Emulation.setEmulatedMedia` `prefers-reduced-motion: reduce`) the stars stay still and spread over the board; a CDP trace while the board is open shows no layout or paint per frame from the field; the phone width has 160 stars. Write what each check showed in this task. Done (the isolated hub with three tasks in Inbox, the queue paused, and two in Done):
  - Computer, dark theme: 400 stars come from below the columns, around the nebula, along curves; the cards stay opaque and every title, line and button reads; the Doing column's empty line reads on its faint panel
  - Computer, light theme: the same, with the theme's darker accents; every text reads
  - Phone width (390 px): 160 stars; the tabs and the limits sit on their own surface, the cards read
  - Reduced motion emulated: the stars' animation is `none`, each one still at its own point of its flight (a `matrix3d` transform), spread over the board around the origin, not gathered at it
  - A 4 s CDP trace of the open board: no `Layout` and no `Paint` event; 16 `UpdateLayoutTree`/`PrePaint`/`Commit` (about 4 a second, not one a frame), which go away with the stars still (only one `Commit` then)
- [x] 7.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 8. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 8.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass
- [x] 8.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: `ka scope` lists all three. `ka features-check` passes, with the change's new requirements pending for step 11; `pnpm boundaries` finds no violation; `ka docs-check` first failed on `docs/dev-standards/web-standards.md:62`, which still named `web/src/text.ts`, moved by 5.1: fixed by 9.1, and it passes

## 9. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: the web standards (every drop-down is `Select` of `web/src/components/Select.tsx`, with the bare `<select>` among the forbidden patterns; `fold` now in `shared/text.ts`; `dropdown.ts` in the list of shared logic tested from `server`; the top bar's buttons of one width), and the text of `browser-extension/README.md` that says the board is in «Más vistas»
- [x] 9.2 Add a changelog entry with `/ka:changelog` (the board's button and shortcut, the bar's buttons of one width, the board's starfield and the panel's own drop-downs)
- [x] 9.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 10. Review loop

<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: every requirement of the four spec deltas has its code, and the remaining tasks are the later steps'. One divergence: «The focus goes back to the drop-down» asks for the focus back after a click outside, and the list left it on the page. D6 now says the press outside moves no focus and clicks nothing, and `Select` gives the focus back to the trigger; checked by hand with a click on the dialog's backdrop and on its «Nombre» field (the field gets no focus, the trigger has it)
- [x] 10.2 Run `/ka:adversarial-review task-board-access-and-look`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Done: one REQUIRED (R1-01, Escape with an explorer preview open closes the preview and not the list), one QUESTION (R1-03, the board shortcut with a form or a sheet open), escalated on the owner's answer that it must do nothing then, one SUGGESTION and one NITPICK. The spec deltas, D1 and D7 now describe the fix, done by 10.3 to 10.6
- [x] 10.3 Fix R1-01: export `dropdownOpen()` from `web/src/components/Select.tsx` (true while any panel list is open, counted by an effect of `ListSelect`), and make the explorer's capture-phase Escape listener in `Explorer.tsx` return without acting while it is true; verify with `pnpm --filter web typecheck`
- [x] 10.4 Fix R1-03: in `bindShortcuts`, after claiming the board shortcut, do nothing while `dialog`, `sheet`, `fileViewer` or `taskLayer` is set; update the function's comment; verify with `pnpm --filter web typecheck`
- [x] 10.5 Check both by hand against the isolated hub: in Ajustes › Carpetas with two machines and a file in preview, Escape with the machine list open closes the list and keeps the preview, and a second Escape closes the preview; on the board with the explorer open, and over a window with Ajustes open, the board shortcut does nothing; with nothing open it still opens and closes the board. Write what each check showed in this task. Done (the isolated hub with a second, offline machine, so Ajustes › Carpetas shows its machine drop-down; the preview was of a test file of the hub's test folder):
  - Ajustes › Carpetas, «Añadir carpeta» with `LEEME.txt` in preview and the machine list open: the first Escape closes the list (the focus back on the drop-down) and the preview stays; the second Escape closes the preview and the settings stay
  - On the board with its explorer open, Ctrl+Shift+L leaves the board and the explorer as they are; Escape closes the explorer, and Ctrl+Shift+L then closes the board back to the window
  - Over a window with Ajustes open, Ctrl+Shift+L does nothing: the window and Ajustes stay
- [x] 10.6 Commit the fix with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass
- [x] 10.7 Open the pull request with `/ka:commit --pr`. Done: PR #159
- [x] 10.8 Fix R2-01 of the first round on the pull request: write a failing test in `server/src/dropdown.test.ts` for `chosenOption` of `shared/dropdown.ts` (the option whose value is the drop-down's, a disabled one included, and none for a value that matches no option), see it fail, then implement it until it passes. Done: against a stub returning the first option the test failed (`expected: 'linux-box'`, `actual: 'Elige una carpeta'`); it passes with the implementation
- [x] 10.9 Make `ListSelect` in `web/src/components/Select.tsx` take its chosen option from `chosenOption`, with no fallback to the first option, and keep the empty trigger as tall as a filled one; verify with `pnpm --filter web typecheck`
- [x] 10.10 Check by hand against the isolated hub, with a mouse: a drop-down whose value matches none of its options shows an empty trigger of the usual height and its list marks no option, and choosing an option then sets it. Write what the check showed in this task. Done (a task of the board saved for the machine «viejo», which the isolated hub does not have, edited from its card): the machine drop-down is empty, 38 px tall like the folder one beside it, which shows the kept folder; its list offers «prueba» and «otra (sin conexión)» with neither marked; clicking «prueba» sets it, the folder goes back to «Elige una carpeta…», and the list then marks «prueba»
- [x] 10.11 Commit the fix with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass
- [x] 10.12 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: round 1 (full) found R2-01, fixed by 10.8 to 10.11; round 2 (incremental, at c2fa527) found it fixed and approved, with no blocker open, and the gate passed. `ka-evaluator` scored R1-02 4 and R2-02 3, so both are dropped

## 11. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features task-board-access-and-look` for the new `panel-dropdowns` capability and the modified `top-bar-views`, `keyboard-shortcuts` and `task-board`. Done: the new area «Desplegables del panel» with its nine sections and its index line; the new «Un fondo de estrellas detrás de las columnas»; rewritten «Las vistas, en el menú «Más vistas»», «Se ve cuándo está abierta la vista de ventanas», «El modo «Tareas»», «Los atajos del panel», «La sección «Atajos» de Ajustes» and «Dónde se guarda cada atajo», and the index lines of the board and the bar
- [x] 11.2 Run `ka features-check --strict` and verify that it exits 0. Done: 291 sections verified, exit 0
- [x] 11.3 Commit the catalogue with `/ka:commit`

## 12. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite, so this step does not apply. Recorded: no E2E run is needed before the human review

## 13. Human review

<!-- ka-step: 9 -->

- [x] 13.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. Done: the owner takes it as good, with no manual review

## 14. features-check before the archive

<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #153, and to remove the worktree.
