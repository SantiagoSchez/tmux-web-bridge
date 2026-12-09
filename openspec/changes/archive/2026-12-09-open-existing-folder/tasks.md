# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/174-abrir-una-carpeta-que-ya-existe-desde-nuevo-espacio` from `master` in its own worktree with `/ka:git-worktree create`; verify with `git branch --show-current` in the worktree.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the `listProjects`, `openProject`, `createFolder` and `newWindow` cases of `server/src/actions.test.ts` and confirm they still describe the behaviour this change keeps (`createFolder` is unchanged: «Nueva aquí…» and the ＋ of a folder with subfolders still send it); write one line per module saying "tests up to date" or "tests updated/added in this change".
- [x] 2.2 Record that `web/src/components/Dialogs.tsx` has no tests (`web` has no test runner) and that the check by hand of 4.4 covers it.
  - `server/src/actions.test.ts` (`listProjects`, `openProject`, `createFolder`, `newWindow` with a folder): tests up to date; `addFolder` gets cases of its own in 3.1 (tests updated/added in this change).
  - `web/src/components/Dialogs.tsx`: no tests exist (`web` has no test runner); the check by hand of 4.4 covers it.

## 3. Hub: the `addFolder` action

- [x] 3.1 Write the failing tests in `server/src/actions.test.ts`, through the fake host on a temporary home, of `runAction` with `addFolder` (design D2): a folder not in the list is saved as a loose entry named after it and answered as `{ name, folder }`; a loose entry with the same path is answered with nothing saved; a folder inside a folder with subfolders is answered as `{ name, folder: <parent>, sub }` with nothing saved; with `subfolders`, a new folder is saved with subfolders and an entry with subfolders at the same path is answered with nothing saved; a trailing `/` is dropped; refused with nothing saved: a name another entry has, a full list (`MAX_FOLDERS`), a folder not on the disk, `/`, and a relative path. Run `pnpm --filter server test` and see them fail.
- [x] 3.2 Add to `shared/types.ts` the `addFolder` variant of `ActionOp` and `AddedFolderTarget`, with their JSDoc (design D1), and implement `addFolder` in `server/src/actions.ts` with its `case` in `runAction`, outside `READ_ONLY_OPS` (design D4); the tests of 3.1 pass.
- [x] 3.3 Audit the producers and consumers of `ActionOp` for the new variant: list here every place that switches on `op` or sends it (`runAction`, the `action` handler of `server/src/index.ts`, `READ_ONLY_OPS`, the panel's `hub.action` callers, the browser extension) and confirm each needs no change or was updated.
  - `shared/types.ts`: the `addFolder` variant and `AddedFolderTarget` (updated).
  - `server/src/actions.ts` `runAction`: a `case 'addFolder'` (updated); its `default` still refuses unknown ops. `READ_ONLY_OPS`: left out on purpose (design D4).
  - `server/src/index.ts`, the `action` handler: passes every op but `launchTask` and `listBranches` to `runAction` and refreshes the tree after it; no change needed.
  - `web/src/ws.ts` `hub.action` and `web/src/menus.ts` `reorder`: take any `ActionOp`, no change needed; `web/src/components/Dialogs.tsx` sends it in group 4.
  - `browser-extension/src`: sends no tree action (no `ActionOp` or `t: 'action'`); no change needed.
  - Each refusal of `addFolder` was disabled in turn and the refusal test failed each time.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 4. Panel: the «Otra carpeta» step

- [x] 4.1 In `web/src/components/Dialogs.tsx`, rename the row's button to «Otra carpeta» (its title: a folder of the machine that is not in the list, or a new one), give `ProjectStep`'s `where` an optional `at` and `name` a `from`, and replace `NewFolderWhere` with `OtherFolderStep` (design D3): the explorer starting at `at`, «Incluir todas sus subcarpetas» hidden inside a folder with subfolders, and «Atrás», «Nueva aquí…» and «Abrir esta» in its footer with «Saltarse los permisos».
- [x] 4.2 Make «Nueva aquí…» open the `name` step on the folder shown (after `here()`), with «Atrás» back to `OtherFolderStep` on that folder; the ＋ of a folder with subfolders keeps going back to the list.
- [x] 4.3 Make «Abrir esta» call `here()`, send `addFolder` with the folder shown and the checkbox, and then: with subfolders, empty the search, reload the list and show it; otherwise reload the list and call `open()` with the answer, so a repo shows `RepoStep` and anything else opens with `openHere`. An error stays on the step (the toast already says why).
- [x] 4.4 Check by hand on an isolated hub (own `TMUX_TMPDIR`, no `TMUX`/`TMUX_PANE`, `-L` and `-f /dev/null` for its tmux) with the `vite` dev server, at 390×844 with a coarse pointer and at 1280×800, every scenario of the `new-space-dialog` delta and the modified scenarios of `file-explorer`, from «Nuevo espacio» and from «Nueva ventana»; record the result here.
  - Isolated hub (own `HOME`, `TMUX_TMPDIR`, a socket of its own, its tmux through a `-f /dev/null` wrapper) with `vite`, driven with agent-browser at 390×844 and 1280×800. The machine's list held «p» (`~/Proyectos`, with subfolders), «shop» (`~/old/shop`) and «dotfiles».
  - The row shows «Otra carpeta», «Carpeta temporal», «Espacio vacío»; «Otra carpeta» opens the step on `~` with «Atrás», «Nueva aquí…» and «Abrir esta».
  - `~/work/shop` typed and not opened, «Abrir esta»: the explorer opens it, then the toast «Ya hay una carpeta llamada «shop» en linux-box»; nothing saved, the step stays on `~/work/shop`.
  - `~/work/blogs` with `notes.md` selected and previewed, «Abrir esta»: the space «blogs» opens in `~/work/blogs` and «blogs» is saved as a loose folder.
  - `~/work/repo` (a git repo), «Abrir esta»: «repo» is saved and «¿Dónde arranca Claude?» shows.
  - `~/clients` with «Incluir todas sus subcarpetas»: no space opens, the list shows the group «clients» with «acme» and «globex», saved with subfolders; the footer drops «Saltarse los permisos» and the hint says nothing opens.
  - `~/Proyectos/shop2`: no subfolders checkbox; the space «shop2» opens; the list is unchanged.
  - «Nueva ventana» on «api», `~/dotfiles` (already loose): a new window of «api» in `~/dotfiles`, no new space, the list unchanged; the subtitle reads «En api · linux-box».
  - «Nueva aquí…» on `~/work`: the name step «Nueva carpeta», «en ~/work · linux-box»; «Atrás» shows «Otra carpeta» on `~/work` again; «nuevo» + «Crear y abrir» makes `~/work/nuevo`, opens its space and saves it.
  - Escape with `notes.md` previewed closes the preview and keeps the step; a second Escape closes the dialog.
  - Not tried by hand, covered by the hub's tests of 3.1: a folder deleted meanwhile, the root `/`, a full list. The ＋ of a folder with subfolders keeps its back to the list (`from: 'list'`), unchanged code.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 4b. Fixes of the adversarial review

- [x] 4b.1 Write the failing tests in `server/src/actions.test.ts` (findings R1-01 and R1-02, design D2): `~/.claude` is added as «claude» and answered so, with nothing else saved; `~/.dotfiles` with a loose «dotfiles» in the list is refused as a name taken; a name over 100 characters is refused; `~/Proyectos`, the folder of the group «Proyectos», without `subfolders`, is answered with `group` and nothing saved; a folder added with `subfolders`, and one with subfolders already, are answered with `group`. Run `pnpm --filter server test` and see them fail.
  - The hidden-folder test and the group answers failed before the fix; the refusal of a name over 100 characters passed at once (`projectName` already refused it), so its assertion pins that behaviour.
- [x] 4b.2 Implement them in `addFolder` (`server/src/actions.ts`) and add `group?: true` to `AddedFolderTarget` (`shared/types.ts`, its JSDoc); the tests of 4b.1 pass.
- [x] 4b.3 In `addExisting` (`web/src/components/Dialogs.tsx`), show the list when the answer has `group`, instead of reading the checkbox (design D1).
- [x] 4b.4 Check by hand on the isolated hub of 4.4, at 390×844: «Abrir esta» on `~/Proyectos` without the checkbox goes back to the list with the group «Proyectos» and saves nothing; on `~/.hidden` (made for the check) opens the space «hidden» and saves «hidden»; record the result here.
  - «Abrir esta» on `~/Proyectos` (the group «p») without the checkbox: the list shows again with «p», «shop2» and «twb», no error, the machine's 7 folders unchanged. On `~/.hidden`: the space «hidden» opens in `~/.hidden` and `{ name: 'hidden', path: '~/.hidden' }` is saved.
- [x] 4b.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.
  - `pnpm --filter server test`: 1065 pass, 0 fail; both typechecks pass.

## 4c. Fixes of the first review round

- [x] 4c.1 Write the failing test in `server/src/actions.test.ts` (finding R2-01, design D2): with the group «p» of `~/Proyectos`, `~/Proyectos/.config` is added as the loose folder «config» and answered as `{ name: 'config', folder: '~/Proyectos/.config' }`. Run `pnpm --filter server test` and see it fail.
  - It failed before the fix: the answer was `{ sub: '.config' }` inside «p».
- [x] 4c.2 Implement it in `addFolder` (`server/src/actions.ts`): a hidden base name skips the inside-a-group answer; the test of 4c.1 passes.
- [x] 4c.3 Check by hand on the isolated hub of 4.4: «Abrir esta» on `~/Proyectos/.config` opens the space «config» and saves «config»; record the result here.
  - «Abrir esta» on `~/Proyectos/.config`: the space «config» opens in `~/Proyectos/.config` and `{ name: 'config', path: '~/Proyectos/.config' }` is saved. The panel hides the subfolders checkbox there, as for any folder inside a group.
- [x] 4c.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass, and correct the test count of 5.1.
  - `pnpm --filter server test`: 1066 pass, 0 fail; the typecheck passes.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
  - 1064 tests pass, 0 fail; the typecheck passes. After groups 4b and 4c: 1066 pass, 0 fail.
- [x] 5.2 web: `pnpm --filter web typecheck` passes.
- [x] 5.3 Project checks from `ka scope`: `ka features-check` and `ka docs-check` pass, and `pnpm boundaries` passes (the branch changes `server/**`, `web/**` and `shared/**`).
  - `ka features-check` passes with the five requirements of this change pending (step 7 writes them); `ka docs-check` finds no dead reference; `pnpm boundaries` finds no violation (267 modules), with dependency-cruiser's warning that TypeScript 7.0 is not one it supports, which `master` gives too.

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` for the new tree action and the renamed picker (`docs/dev-standards/web-standards.md` names «Nueva carpeta» as a picker of the explorer); verify with `ka docs-check`.
  - `docs/dev-standards/web-standards.md`: the explorer's pickers are «Ajustes › Carpetas» and «Otra carpeta» of «Nuevo espacio». `README.md`: «Carpetas por máquina» names «Otra carpeta» with «Abrir esta» and «Nueva aquí…». The server's standards already hold the recipe of a new tree action. `ka docs-check` passes.
- [x] 6.2 Add the changelog entry with `/ka:changelog` (a flow visible to the end user).
- [x] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning: the 9 requirements of the deltas are implemented (the hub's by the tests of 3.1, the panel's by the check of 4.4) and D1 to D4 are followed. Suggestion fixed: the hint of «Otra carpeta» says the folder is added only when it is not one already. Suggestion left: when reading the list again fails after `addFolder`, the dialog closes and the folder still opens.
- [x] 7.2 Run `/ka:adversarial-review open-existing-folder`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Recorded as round pre-pr on `dad6712`: one REQUIRED (R1-01, a hidden folder refused although the delta adds it), one QUESTION (R1-02, a group's own folder refused as a name taken), three suggestions and a nitpick.
  - The owner answered: a hidden folder goes in without its leading dots (R1-01), and a group's own folder goes back to the list that shows it; R1-02 escalated with that answer.
  - Fixed through the artifacts (the `new-space-dialog` delta gained «A hidden folder» and «The folder of a folder with subfolders» and the 100-character refusal; design D1 and D2; group 4b), re-implemented with `/opsx:apply`, re-verified with `/opsx:verify` (no issue) and committed in `1c62173`. The suggestions wait for the evaluator.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
  - PR #175.
- [x] 7.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, `90a73ec`): one REQUIRED (R2-01, a hidden folder inside a group could not open), fixed in group 4c. Round 2 (incremental, `162513c`): approved, no new finding. `ka review-rounds gate` passed on `162513c`.
  - `ka-evaluator`: none reaches 8; R1-03 and R2-02 (5) listed in the PR's final review comment; R1-04, R1-05, R2-03 dropped.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features open-existing-folder` to write the sections of the `new-space-dialog` and `file-explorer` capabilities in `docs/FEATURES.md`.
  - Updated «Las otras formas de abrir, bajo el buscador», «Un pie solo con los permisos», «La vista previa del fichero elegido» and «Los selectores de carpeta usan el explorador»; added five sections under «Diálogo de «Nuevo espacio»», from «Abrir una carpeta que no está en la lista» to «Crear una carpeta nueva desde el explorador».
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 357 sections verified with the change's deltas.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 162513c: the owner said yes; deploy run 48298109608 succeeded, so the hub runs the branch. Before the trial it ran `v1.41.0`.
- [x] 10.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.
  - The owner takes it as good without a manual review (2026-12-09).

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 357 sections verified.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial», then offer the comment and closing of Issue #174 and the removal of the worktree.
