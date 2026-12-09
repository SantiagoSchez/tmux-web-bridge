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

- [ ] 4.1 In `web/src/components/Dialogs.tsx`, rename the row's button to «Otra carpeta» (its title: a folder of the machine that is not in the list, or a new one), give `ProjectStep`'s `where` an optional `at` and `name` a `from`, and replace `NewFolderWhere` with `OtherFolderStep` (design D3): the explorer starting at `at`, «Incluir todas sus subcarpetas» hidden inside a folder with subfolders, and «Atrás», «Nueva aquí…» and «Abrir esta» in its footer with «Saltarse los permisos».
- [ ] 4.2 Make «Nueva aquí…» open the `name` step on the folder shown (after `here()`), with «Atrás» back to `OtherFolderStep` on that folder; the ＋ of a folder with subfolders keeps going back to the list.
- [ ] 4.3 Make «Abrir esta» call `here()`, send `addFolder` with the folder shown and the checkbox, and then: with subfolders, empty the search, reload the list and show it; otherwise reload the list and call `open()` with the answer, so a repo shows `RepoStep` and anything else opens with `openHere`. An error stays on the step (the toast already says why).
- [ ] 4.4 Check by hand on an isolated hub (own `TMUX_TMPDIR`, no `TMUX`/`TMUX_PANE`, `-L` and `-f /dev/null` for its tmux) with the `vite` dev server, at 390×844 with a coarse pointer and at 1280×800, every scenario of the `new-space-dialog` delta and the modified scenarios of `file-explorer`, from «Nuevo espacio» and from «Nueva ventana»; record the result here.
- [ ] 4.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 5.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [ ] 5.2 web: `pnpm --filter web typecheck` passes.
- [ ] 5.3 Project checks from `ka scope`: `ka features-check` and `ka docs-check` pass, and `pnpm boundaries` passes (the branch changes `server/**`, `web/**` and `shared/**`).

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [ ] 6.1 Run `/ka:update-docs` for the new tree action and the renamed picker (`docs/dev-standards/web-standards.md` names «Nueva carpeta» as a picker of the explorer); verify with `ka docs-check`.
- [ ] 6.2 Add the changelog entry with `/ka:changelog` (a flow visible to the end user).
- [ ] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop
<!-- ka-step: 6 -->

- [ ] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [ ] 7.2 Run `/ka:adversarial-review open-existing-folder`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
- [ ] 7.3 Open the pull request with `/ka:commit --pr`.
- [ ] 7.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 8.1 Run `/ka:update-features open-existing-folder` to write the sections of the `new-space-dialog` and `file-explorer` capabilities in `docs/FEATURES.md`.
- [ ] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [ ] 8.3 Commit the catalogue with `/ka:commit`.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 9.1 The project has no E2E suite; this step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [ ] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
- [ ] 10.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial», then offer the comment and closing of Issue #174 and the removal of the worktree.
