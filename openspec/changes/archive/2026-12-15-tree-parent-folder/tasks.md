# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/197-navegar-a-la-carpeta-superior-en-el-arbol-archivos` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec delta and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `server/src/file-tree.test.ts` (`listingRows` and `changesTree` reused as they are; `climbTree` added in 3.1), `web/src/projectTree.ts` and `web/src/components/ProjectTree.tsx` (no test; checked by hand in 4.4).
  - `server/src/file-tree.test.ts`: tests up to date for `listingRows` and `changesTree`; `climbTree` tests added in this change (3.1).
  - `web/src/projectTree.ts`, `web/src/components/ProjectTree.tsx`: no test (the layer has no runner); checked by hand in 4.4.

## 3. Going up carries the child tree into the parent's

- [x] 3.1 Write the failing tests of `climbTree` in `server/src/file-tree.test.ts` (design D2): the child folder unfolded under its name with its own unfolded folders and reads moved under `name/`, its listing as the read of `name`; a parent kept before keeps its other folders and its scroll, and the child's reads win under `name`; a child with nothing unfolded leaves only `name` unfolded. Verify they fail for the missing function.
- [x] 3.2 Implement `climbTree` in `shared/file-tree.ts`, generic over the read type; verify `pnpm --filter server test` passes, and see each test fail when its clause is broken.
- [x] 3.3 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts, once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 4. «..» and the button back in the tree

- [x] 4.1 In `web/src/projectTree.ts`, add the per-project pointer `treeTops` and the pane folder to `TreeProject` (design D1), and `climbProject(p)` and `backToProject(p)`, which move the pointer and, when climbing, write the parent's state with `climbTree`; verify `pnpm --filter web typecheck` passes.
- [x] 4.2 In `web/src/components/ProjectTree.tsx`, build the `TreeProject` of the folder shown from the pointer, add the «..» row from `listing.parent` (design D3), the row of the folder it came from scrolled into view (D4), the «Volver a la carpeta del proyecto» button with a new `IconLocate` in `icons.tsx` (D5), and the header's «Nuevo fichero» on the folder shown; styles in `web/src/styles.css`. Verify `pnpm --filter web typecheck` passes.
- [x] 4.3 Update the project tree line of `docs/dev-standards/web-standards.md` (it no longer says the tree never goes above the pane folder; it names `treeTops` and `climbTree`), and add `climbTree` to the list of `file-tree.ts` in its Testing section; verify `ka docs-check` passes.
- [x] 4.4 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, a tmux with `-f /dev/null`), wide and phone-sized: each scenario of the spec delta (going up with `src` unfolded, up to `/`, out of a repository, back to the project folder, another window and back, «Nuevo fichero» above the project).
  - Wide (1400 px): «..» from `~/projects/shop` with `src/components` unfolded shows `~/projects` with `shop/src/components` unfolded and no «Cargando…»; up to `/` with the chain unfolded and no «..» there; the button back shows the project folder as it was and hides; no button at the project folder; «Nuevo fichero» says «En ~» above the project; another window (`~/projects/blog`) and back shows `~` again.
  - Phone (390 px, the right drawer): «..» and the button back fit the header; going up into a home of 80 folders first left the row out of view (the parent was still being read when the tree mounted); fixed so the scroll waits for the row (design D4), checked again.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.

## 4b. Fixes of the adversarial review

- [x] 4b.1 Write the failing tests of `listingRows` with `keep` in `server/src/file-tree.test.ts` (design D6): a kept hidden folder and a kept ignored folder stay, marked, with «Mostrar ocultos» off; a kept name the listing does not hold adds no row; nothing else hidden or ignored shows. Verify they fail for the missing parameter.
- [x] 4b.2 Implement `keep` in `listingRows`; verify `pnpm --filter server test` passes and see each new test fail when its clause is broken.
- [x] 4b.3 In `web/src/projectTree.ts` and `ProjectTree.tsx`: `treeTops` keeps `chain` and `TreeProject` carries it (D1, D6), `FolderBody` keeps the chain's next folder; `climbProject` drops the reads on their way and the tree reads, on mount, every unfolded folder with no read (D2); «..» shows while the folder shown loads or failed, its parent from the path (D3). Verify `pnpm --filter web typecheck` passes.
- [x] 4b.4 Check by hand against the isolated hub the scenarios «Going up out of an ignored folder», «Going up out of a hidden folder», «Going up while a folder is loading» (a slowed `/api/dir`) and «A folder that no longer exists», and that the earlier ones still hold.
  - Ignored: from a real git worktree under `.claude/worktrees/` (ignored by the repository), «..» shows `worktrees` with `feature-12-login` dimmed and unfolded, and the ignored `old` left out. Hidden: two levels up, `~/projects/shop` shows `.claude` and `worktrees` dimmed and unfolded, with `.git`, `.gitignore` and `node_modules` left out.
  - Loading: with `/api/dir` of `src` delayed 3 s in the page, «..» right after unfolding `src` shows it unfolded with «Cargando…» in the tree above, and its contents arrive there.
  - Deleted: a window whose folder was deleted shows its error and «..», which shows `worktrees`; a pane left in a deleted folder (`… (deleted)`) adds no row above.
- [x] 4b.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.

## 4c. Fix of the first pull request review round

- [x] 4c.1 Write the failing tests in `server/src/file-tree.test.ts` (design D2): a parent's own listing that lacks the child's name is dropped while one that holds it stays; a child's read on its way is not carried. Verify they fail.
- [x] 4c.2 Move `FolderRead` to `shared/file-tree.ts`, type `climbTree` with it, and make it drop the child's reads on their way and a parent's own listing without `name`; `climbProject` no longer filters. Verify `pnpm --filter server test` passes, each new test fails when its clause is broken, and `pnpm --filter web typecheck` passes.
- [x] 4c.3 Check by hand against the isolated hub the scenario «Going up into a folder shown before, from a folder made since», and that «..» from a folder shown before still keeps what it kept.
  - A window in `~/worktrees/repo/feature-1` went up to `~/worktrees/repo`; `feature-2` was made afterwards and its window went up: the tree listed `feature-1` (still unfolded with `a.md`, its kept read) and `feature-2` unfolded with `b.md`.
- [x] 4c.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
- [x] 5.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - All three apply and pass (features-check with the 3 pending sections of step 7). `pnpm boundaries` exits 0 with a warning that predates this change: dependency-cruiser cannot read TypeScript 7.0.

## 6. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` to confirm the standards match the branch (the project tree line was updated in 4.3).
  - No other standard names the tree's behaviour; no stale line left (grep of «never goes above»). Only the web standards change.
- [x] 6.2 Add the changelog entry with `/ka:changelog` (a flow visible to the owner), referring to Issue #197.
- [x] 6.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning; two suggestions (no «..» when the project folder cannot be read; the project's kept tree not refreshed by a file made from the folder above), left for the review.
- [x] 7.2 Run `/ka:adversarial-review tree-parent-folder`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round recorded (pre-pr): 3 REQUIRED, no QUESTION, 3 SUGGESTION. The three blockers (the way down hidden when ignored or hidden, reads on their way carried as «Cargando…», no «..» when the folder fails) were fixed through the artifacts (spec scenarios, design D2, D3, D6, group 4b), re-implemented, re-verified and committed in `daefd3d`. The suggestions wait for the evaluator.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, `b13e404`): R2-01 REQUIRED, fixed in group 4c (`9540961`). Round 2 (incremental, `9540961`): R2-01 resolved, no new blocker; the gate passed on `9540961`. Scores: R1-04 6, R1-06 5, R2-02 5 (listed in the final comment), R1-05 4 (dropped); none reached 8.

## 8. Feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features tree-parent-folder`: the `project-tree` sections of the two modified and three added requirements.
  - Rewrote «El proyecto de la ventana abierta» (line 519) and «El árbol recuerda cada proyecto» (534); added «Subir a la carpeta superior» (539), «Volver a la carpeta del proyecto» (544) and «"Nuevo fichero" en la carpeta mostrada» (549) under the project-tree area.
- [x] 8.2 Run `ka features-check --strict`; verify the exit code is 0.
- [x] 8.3 Commit it with `/ka:commit`.

## 9. E2E pipeline
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at c6027b2: deployed on the owner's yes (run 49559086254, green); the hub ran `v1.44.0` before the trial.
- [x] 10.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner takes it as good, without a manual review (asked at c6027b2, with the branch deployed on the hub).

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #197 and the worktree removal.
