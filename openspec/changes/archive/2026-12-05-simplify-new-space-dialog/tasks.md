# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/131-simplificar-dialogo-nuevo-espacio-y-nueva-ventana` (the issue's title, shortened to fit 64 characters) in its own worktree with `/ka:git-worktree create`, from `origin/master`; verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests that cover `shared/folders.ts` (from `server/src/*.test.ts`) and note that `web/src/components/Dialogs.tsx`, `Sheet.tsx` and `Folders.tsx` have none (the web layer has no test runner); write one line per inspected module saying whether its tests are up to date or which ones this change adds.
  - `shared/folders.ts`: no direct test (`server/src/settings.test.ts` covers its list sanitising through `SettingsStore`, up to date); tests added in this change in `server/src/folders.test.ts`.
  - `web/src/components/Dialogs.tsx`, `Sheet.tsx`, `Folders.tsx`: no tests, the web layer has no test runner; checked by hand in 4.5.

## 3. Which entry a removal takes out

- [x] 3.1 Write the failing tests of `withoutFolder(list, path, subfolders)` (design D2) in the `server/src/` test file that covers `shared/folders.ts` (a new `server/src/folders.test.ts` if none does): it drops the entry with that path and subfolders setting and keeps the others in order; with the same path added twice, once with subfolders and once without, it drops only the matching one; it returns null when no entry matches. Run `pnpm --filter server test` and see them fail because the function does not exist.
- [x] 3.2 Add `withoutFolder` to `shared/folders.ts`, built on `sameFolder`, with its doc comment; `pnpm --filter server test` passes. Break it once (match by path alone) and see the twin test fail, then restore it.
- [x] 3.3 Commit the group, with the change's OpenSpec artifacts, with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 4. The reorganised dialog

- [x] 4.1 Add the optional `action` to `Sheet` (design D4): an `icon-btn` at the right of `.sheet-head`, `aria-label` and `title` from its `label`, the title block taking the room left; styles in `web/src/styles.css`. `pnpm --filter web typecheck` passes.
- [x] 4.2 Export `removeFolder(hostId, path, subfolders)` from `web/src/components/Folders.tsx` (design D2): the `wsStatus` check with the «Sin conexión con el servidor» error toast, `withoutFolder` on the machine's list in `hubSettings`, an error toast when the folder is no longer there, the settings message, and a boolean result. Make the ✕ of Ajustes › Carpetas call it. `pnpm --filter web typecheck` passes.
- [x] 4.3 In `ProjectDialog`, move «Nueva carpeta…», «Carpeta temporal» and «Espacio vacío» / «Ventana vacía» to the `.project-ways` row under the search (design D5), with the labels and accessible names of `specs/new-space-dialog/spec.md`; take them out of the list and the footer, so the first screen's footer holds only `SkipPermissions`; pass the «Gestionar carpetas» header action (design D4); show «Esta máquina no tiene carpetas.» for an empty loaded list with no search (design D6). `pnpm --filter web typecheck` passes.
- [x] 4.4 Add the `folder` step (design D1, D3): a «⋯» (`IconMore`, `aria-label` «Opciones de <nombre>») in the header of each folder with subfolders, beside its ＋, and in the row of each loose folder, enabled also when the folder is missing; none on subfolders. The step shows the folder's name, its path and the machine, «Quitar de la lista», a line saying the folder stays on the disk, and «Atrás» with `SkipPermissions` absent (nothing launches from it). A successful removal drops the entry from the local list and goes back to the `list` step with the search kept. `pnpm --filter web typecheck` passes.
- [x] 4.5 Check every scenario of `specs/new-space-dialog/spec.md` by hand against an isolated hub (own port, data dir and `TMUX_TMPDIR`, a `local: true` machine whose `tmux` runs `tmux -f /dev/null`, `TMUX` and `TMUX_PANE` unset; never a bare `tmux`), seeded with a folder with subfolders, a loose folder and a missing one, through the Vite dev server in a headless browser at 390×844 and at 1280×800; include «Nueva ventana», the offline case (hub stopped) and that the removed folders are still on the disk. Record each result in this task.
  - Row in «Nuevo espacio»: search, then «Nueva carpeta», «Temporal», «Vacío», then «proyectos» and «Sueltas»; no special row in the list. Pass.
  - Row in «Nueva ventana» on «shop»: «Vacía», subtitle «En shop · linux-box». Pass.
  - Each button: «Nueva carpeta» opens «Nueva carpeta · ¿Dónde?», «Vacía» opens the plain new window prompt, «Temporal» opened a window in a temporary folder in «shop». Pass.
  - Accessible names read «Nueva carpeta», «Carpeta temporal», «Espacio vacío» («Ventana vacía»). Pass.
  - «Gestionar carpetas» closes the dialog and opens Ajustes › Carpetas on the machine. Pass (one machine in the test hub; the machine choice goes through the unchanged `openFolderSettings`).
  - Footer of the first screen: only «Saltarse los permisos». Pass.
  - Removing «dotfiles», «old-app» (missing) and «proyectos»: each leaves the list and `settings.json`; `dotfiles`, `proyectos/shop` and `proyectos/api` stay on the disk. Pass.
  - Subfolders «api» and «shop» carry no «⋯». Pass.
  - «Atrás» from the step of «dotfiles» with «dot» typed: the list shows again with «dot» and «dotfiles». Pass.
  - Hub stopped: «Quitar de la lista» shows «Sin conexión con el servidor», the step stays, `settings.json` unchanged. Pass.
  - Last folder removed: the dialog stays with the row and «Esta máquina no tiene carpetas.». Pass.
  - Layout: one row of buttons at 360, 390 and 1280 px, page width equal to the viewport. The ✕ of Ajustes › Carpetas still removes through `removeFolder`. Pass.
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 4.7 Make Escape, a tap outside and dragging the folder step down go back to the list (adversarial review R1-01, design D1): `FolderStep` passes `back` as its `Sheet`'s `onClose`. In the same step, the hint of a folder with subfolders says they stop showing here, not in Ajustes › Carpetas, where subfolders never show (R1-06). `pnpm --filter web typecheck` passes.
- [x] 4.8 Check by hand, against the isolated hub of 4.5, the scenario «Escape or a tap outside goes back to the list» (Escape, a tap on the backdrop, and a drag down at 390×844) and that «Atrás» still does; record the results here.
  - From the step of «dotfiles» with «dot» typed, at 390×844: Escape, a tap on the backdrop, a drag of the step's top down by 300 px and «Atrás» each show the folder list again with «dot» in the search and «dotfiles» listed; the dialog stays open, and the list's sheet shows in full after the drag. Pass.
- [x] 4.9 Commit the fix with `/ka:commit` once `pnpm --filter web typecheck` passes.
- [x] 4.10 Make the phone's back button on the folder step go back to the list (review round 1, R2-01; design D7): add the `dialogStep` signal to `web/src/state.ts`, set it to `back` while `FolderStep` is mounted and clear it on unmount; count it in `layers()` of `web/src/backButton.ts` while a dialog is open, and in `closeTop()` take it before the dialog, setting it to null before calling it. Write the pattern into `docs/dev-standards/web-standards.md` with `/ka:update-docs`. `pnpm --filter web typecheck` passes.
- [x] 4.11 Check by hand, against the isolated hub of 4.5 at 390×844, the scenario «The phone's back button goes back to the list» with the browser's back (one press back to the list with «dot», a second press closes the dialog), that Escape and «Atrás» still go back, and that the back button on the first screen and on the repo step still closes the dialog; record the results here.
  - From the step of «dotfiles» with «dot» typed: the first back shows the list with «dot» and «dotfiles», the second closes the dialog; the URL stays on the panel. Pass.
  - Escape and «Atrás» from the step go back to the list with «dot»; a back press after each closes the dialog (the step's entry left behind is skipped). Pass.
  - Back on the first screen closes the dialog; back on the repo step («¿Dónde arranca Claude?», a git repo made in the fake home) closes the dialog, as before. Pass.
- [x] 4.12 Commit the fix with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - server (`shared/folders.ts`, `server/src/folders.test.ts`): `pnpm --filter server test` 723 passed, 0 failed; `pnpm --filter server typecheck` exits 0.
  - web: `pnpm --filter web typecheck` exits 0.
  - trello-extension, host-kit: not applicable, the branch changes none of their paths.
- [x] 5.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: exits 0, with the four requirements of `new-space-dialog` pending for step 7.
  - `ka docs-check`: exits 0, no dead reference.
  - `pnpm boundaries`: no dependency violations (214 modules). It also prints a warning that dependency-cruiser does not support the repository's TypeScript 7.0; that warning is not from this change.

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` (the web standards gain the `Sheet` header action and `removeFolder` as the one way to remove a folder; `README.md` if it describes the dialog's buttons) and record what it changed.
  - `docs/dev-standards/web-standards.md`: «Structure» (the `action` prop of `Sheet`), «Conventions» (a choice inside a dialog is a step of it, not a `menu` dialog; `removeFolder` as the one way to remove an added folder), «Testing» (`folders.ts` among the shared modules tested from `server`).
  - `README.md`: the «Carpetas por máquina» bullet says a folder can also be removed from «Nuevo espacio» and that its gear leads to Ajustes › Carpetas. The README did not describe the dialog's buttons, so nothing else was stale.
- [x] 6.2 Add a changelog entry with `/ka:changelog`: the simpler «Nuevo espacio» and «Nueva ventana» dialog, and removing a folder from it (a flow visible to the end user).
- [x] 6.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 7.2 Run `/ka:adversarial-review simplify-new-space-dialog`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features simplify-new-space-dialog` to add the sections of the requirements of `new-space-dialog` to `docs/FEATURES.md`.
- [x] 8.2 Run `ka features-check --strict`; it exits 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 Record that the project has no E2E suite, so this step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - The owner takes PR #132 as good, without a manual review (2026-12-05). Not tried on a real phone: the back button was checked with the headless browser's history.

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, and push the archive moves with `/ka:commit`.
- Merge the pull request with `--squash` once the platform shows the last commit, follow the `deploy` run, and offer the issue comment and the worktree removal.
