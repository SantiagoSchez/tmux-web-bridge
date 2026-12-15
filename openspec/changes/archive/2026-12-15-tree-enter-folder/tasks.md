# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/200-entrar-en-una-carpeta-del-arbol-archivos-con-un-clic` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec delta and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `server/src/file-tree.test.ts` gains the tests of `pathUp`, `pathInto`, `keptNames` and `enterTree`; `web/` has no tests.
  - `server/src/file-tree.test.ts`: tests updated/added in this change (its `listingRows` and `climbTree` tests still describe the behaviour). `web/`: no tests.

## 3. The relative path and the tree carried into a folder entered

- [x] 3.1 Write the failing tests in `server/src/file-tree.test.ts` (design D1): `pathUp` drops a leading `..` (`../x` → `x`, `..` → `''`, `../..` → `..`) and otherwise puts the name in front (`''` → `shop`, `src` → `shop/src`); `pathInto` drops a leading matching segment (`shop/src` → `src`, `shop` → `''`) and otherwise puts `..` in front (`''` → `..`, `src` → `../src`, `../x` → `../../x`), a name that only starts like the segment (`shop` against `shopping/x`) included; both keep null; `keptNames` gives the next segment under a folder of the way down and nothing for a path that starts with `..`, for a folder off the way, or at the pane's folder.
- [x] 3.2 Write the failing tests of `enterTree` (design D2): with a listing of `rel`, its unfolded folders and reads re-based under it and nothing outside it kept, reads on their way dropped, the target's scroll or 0; without a listing of `rel` (never read, failed, on its way), the target's kept state, or an empty tree.
- [x] 3.3 Implement `pathUp`, `pathInto`, `keptNames` and `enterTree` in `shared/file-tree.ts`; verify `pnpm --filter server test` passes, and see each new test fail when its clause is broken.
  - 1052 pass; each of the 11 clauses broken in turn fails 1 or 2 tests.
- [x] 3.4 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts, once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 4. Entering a folder and the two zones of a folder row

- [x] 4.1 In `web/src/projectTree.ts` (design D1, D2, D4): `treeTops` keeps `{ folder, toPane }` and `TreeProject` carries `toPane` in place of `chain`; `climbProject` uses `pathUp`, and `enterFolder(p, rel)` uses `pathInto` and `enterTree`; a result of `''` deletes the project's `treeTops` entry and writes the carried tree under the pane folder's key; `isAbove` becomes `isElsewhere` (`toPane !== ''`); `keptNames` comes from `shared/file-tree.ts`.
- [x] 4.2 In `web/src/components/ProjectTree.tsx` (design D3): the folder row holds the `.ptree-toggle` button (indent, arrow, icon, `aria-expanded`, «Desplegar»/«Plegar <nombre>») that unfolds or folds, and the name's `.ptree-row` button, with the hover tip, that enters; the button back shows with `isElsewhere`. In `web/src/styles.css`, the toggle's width and indent, at least `var(--tap)` past the indent to a finger, and each button's own hover background, so the two zones show.
- [x] 4.3 Update the project tree line of `docs/dev-standards/web-standards.md` (any folder reached with «..» or by entering one, `toPane` in place of the way down, `enterTree`, the two buttons of a folder row) and the `file-tree.ts` entry of its Testing list (the relative path steps and what a folder entered keeps).
- [x] 4.4 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, a tmux with `-f /dev/null` and its own socket), wide and phone-sized: each scenario of the spec delta (unfolding from the arrow and from the icon, the finger's zone on a phone, entering a folder, what was unfolded inside comes along, back down into the project folder, into `src` and up again, into a hidden folder on the way, the button back from a folder beside, «Nuevo fichero» in a folder entered), and that a file row still opens the file.
  - Wide (1400 px) and phone-sized with a coarse-pointer Chrome (`--blink-settings` primaryPointerType=2): unfolding and folding from the arrow and icon button; on the phone, the toggle spans 44 px from the arrow (x 64 to 108) and a tap at x 104, right of the icon, unfolds `src` with the tree still on `~/projects/shop`; entering `src` and «..» back (no button back); up to `~/projects`, `blog/posts` unfolded, tapping `blog` shows `~/projects/blog` with `posts` unfolded at once; the button back from `blog`; tapping `shop` from `~/projects` shows it with `src` unfolded and no button back; from the worktree window gone up to `~/projects/shop`, tapping `.claude` shows `worktrees` and `feature-12-login` dimmed and unfolded (the repository ignoring `.claude/worktrees/`); «Nuevo fichero» in `~/projects/blog` asks «En ~/projects/blog» and creates `todo.md` there; tapping `README.md` opens its tab.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.

## 4b. Fixes of the adversarial review

- [x] 4b.1 Write the failing tests in `server/src/file-tree.test.ts` (design D1, D2): `pathInto` with a nested path (`('shop', 'blog/src')` → `'../../shop'`, `('shop/src/x', 'shop/src')` → `'x'`, `('', 'a/b')` → `'../..'`, `('shop/src', 'shop/lib')` → `'../src'`); `enterTree` of a nested folder (`blog/src`); `enterTree` of a folder kept before: the unfolded folders of both, and for a folder read in both the read with the larger `at`, whichever side it is on.
- [x] 4b.2 Add `at` to the listing read of `FolderRead` in `shared/file-tree.ts`, set by `list` in `web/src/projectTree.ts`, and make `enterTree` merge as D2 says; verify `pnpm --filter server test` passes and see each new test fail when its clause is broken (the per-segment loop of `pathInto` included).
  - 1056 pass. Broken in turn: `pathInto` taking `rel` as one name, `newer` always taking either side, its error clause and its listing clause, the kept reads and the kept unfolded folders dropped, the folder's own read: each fails 1 to 3 tests. An older test that expected the kept reads to be dropped was rewritten to what still holds (the kept scroll, reads on their way dropped).
- [x] 4b.3 Say in the `.ptree-row` sentence of `docs/dev-standards/web-standards.md` that a project tree folder's indent sits on `.ptree-toggle`, and wrap the header comment of `web/src/components/ProjectTree.tsx`.
- [x] 4b.4 Check by hand against the isolated hub the scenarios «Entering a folder shown before» and «Entering a folder nested in the tree».
  - `blog` entered from `~/projects`, `posts` unfolded and `todo.md` created there, then the button back and «..»: tapping `blog` shows `posts` unfolded and `todo.md`. From `~/projects`, tapping `posts` under `blog` shows `~/projects/blog/posts`; «..» twice gives `~/projects/blog` and `~/projects`; tapping `shop` shows it with no button back.
- [x] 4b.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.

## 4c. Fixes of the first pull request review round

- [x] 4c.1 Rewrite the `climbTree` tests in `server/src/file-tree.test.ts` that expected the child's reads to replace the parent's copy and the parent's unfolded child folders to go (design D2), and write the failing tests: a parent's copy read later than the child's stays, a child's read later replaces it, the parent's folders unfolded inside the child stay unfolded; and a test of `enterTree` dropping a kept read on its way.
- [x] 4c.2 Make `climbTree` merge as D2 says, with the `newer` rule of `enterTree`; verify `pnpm --filter server test` passes and see each new test fail when its clause is broken.
  - Broken in turn: the child always winning, the parent always winning, the parent's folders unfolded inside the child dropped, a stale parent listing kept, a kept read on its way kept: each fails 1 or 2 tests.
- [x] 4c.3 Add `toggled` to `TreeView` in `shared/file-tree.ts` (design D2): `toggleFolder` records the time of each fold or unfold, `climbTree` takes the time of the climb for the folder it comes from, and both merges decide a folder's unfolding by the later time, the union only for folders neither tree timed. Write the failing tests first: a folder folded in the tree left later than the target unfolded it shows folded, after entering and after going up; a folder unfolded later in the target stays unfolded; untimed folders unfolded in either stay unfolded; see each fail when its clause is broken.
  - 1062 pass. Broken in turn: untimed folders taking one side only (either), timed folders taking one side always (either), the kept time or the carried time always winning, the climbed folder untimed, the child's or the entered tree's times dropped: each fails 1 to 9 tests. Found while checking 4c.4: with a plain union, `worktrees` folded before entering `.claude` showed unfolded.
- [x] 4c.4 Check by hand against the isolated hub the scenarios «Up again after entering a nested folder» and «A folder of the way down folded before entering».
  - `~/projects/blog` shown once with `posts` folded; from `~/projects`, `blog/posts` and `blog/src` unfolded and `posts/new.md` made; tapping `src` and «..» twice: `~/projects` with `blog/posts` unfolded and `new.md` listed. From a window in `.claude/worktrees/feature-12-login` gone up to `~/projects/shop`, `worktrees` folded, tapping `.claude`: `worktrees` dimmed and folded; unfolding it there and «..»: unfolded in `~/projects/shop`.
- [x] 4c.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.

## 4d. Fixes of the second pull request review round

- [x] 4d.1 Write the failing tests in `server/src/file-tree.test.ts` (design D2, `forgot`): going up drops a parent's listing read inside the folder it comes from older than the child's last «Volver a mirar», and keeps the ones outside it; entering drops a kept listing read older than the last «Volver a mirar» of the tree entered from, and a carried one older than the kept tree's; the tree after entering keeps the later time, after going up the parent's.
- [x] 4d.2 Add `forgot` to `TreeView` in `shared/file-tree.ts`, set by `rereadProject` in `web/src/projectTree.ts` when it starts, and make `climbTree` and `enterTree` drop the reads as D2 says; verify `pnpm --filter server test` passes and see each new test fail when its clause is broken.
  - 1065 pass; both typechecks with 0 errors. Broken in turn: the parent's reads inside the child never forgotten, or forgotten outside it too, the child's reads never forgotten, the child's time kept after going up, the kept or the carried reads never forgotten when entering, one of the two times only after entering, a read in the same ms as the reread dropped: each fails 1 test.
- [x] 4d.3 Check by hand against the isolated hub the scenario «A folder «Volver a mirar» forgot is read again after moving».
  - From `~/projects` with `blog/posts` read, tapping `blog`, folding `posts`, making `posts/new.md`, «Volver a mirar», «..» and unfolding `blog/posts`: it is read again and lists `new.md`.
- [x] 4d.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 4e. Fixes of the third pull request review round (one more round granted)

- [x] 4e.1 Rewrite the `forgot` tests in `server/src/file-tree.test.ts` to the map of design D2 and write the failing ones: going up twice still drops what a «Volver a mirar» two folders down forgot; entering moves the tree's times inside the folder entered and above it, drops the others, and keeps the later time of each path; entering a folder the tree above has no listing of drops what was kept of it older than the tree's time.
- [x] 4e.2 Make `forgot` a map by folder path in `shared/file-tree.ts` and `web/src/projectTree.ts` (`rereadProject` sets `''`), moved and merged by `climbTree` and `enterTree`, the early return of `enterTree` included, as D2 says; verify `pnpm --filter server test` passes and see each new test fail when its clause is broken.
  - 1068 pass; both typechecks with 0 errors. Broken in turn, 18 clauses: what a time covers (deeper paths, the folder itself, '' over all), the same ms, which of two merged times wins, two times landing on one path, the top time dropped when moving, either tree's times dropped going up, the times above or beside the folder entered, the early return of `enterTree` unfiltered or without the times, either tree's reads never forgotten, entering or going up: each fails 1 to 3 tests.
- [x] 4e.3 Check by hand against the isolated hub the scenario «Up twice after «Volver a mirar»».
  - From `~` with `projects/blog/posts` read, tapping `blog`, folding `posts`, making `posts/new.md`, «Volver a mirar», «..» twice and unfolding `projects/blog/posts`: it is read again and lists `new.md`.
- [x] 4e.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
  - 1052 pass, 0 fail; both typechecks with 0 errors. After group 4b: 1056 pass. After group 4c: 1062 pass, both typechecks with 0 errors.
- [x] 5.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - All three apply and pass; features-check lists the added requirement as pending until step 7.

## 6. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` to confirm the standards match the branch (the project tree line was updated in 4.3).
  - No other document describes the tree's rows or the folder shown; no stale reference to `chain` or `isAbove` left.
- [x] 6.2 Add the changelog entry with `/ka:changelog` (a flow visible to the owner), referring to Issue #200.
- [x] 6.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning; the one suggestion (a header comment line left long) was rewrapped. D3 already records the two changes made while implementing (no native title on the name, a hover background per button).
- [x] 7.2 Run `/ka:adversarial-review tree-enter-folder`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
  - Round at `caec68e`: R1-01 and R1-02 REQUIRED, fixed in group 4b; three nitpicks fixed with it. No QUESTION findings.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Four rounds on the pull request (one granted after the budget ran out, for R3-01); the gate passed on `3c8fac7`. R2-03 (focus after entering from the keyboard) scored 5: listed in the final review comment.

## 8. Feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features tree-enter-folder`: the `project-tree` sections of the five modified requirements and the added one.
- [x] 8.2 Run `ka features-check --strict`; verify the exit code is 0.
  - Exit code 0, 370 sections verified.
- [x] 8.3 Commit it with `/ka:commit`.

## 9. E2E pipeline
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply.
  - Does not apply: the project has no E2E suite.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 49a18ff: deployed on the hub with the owner's yes (run 49582612067, success); before the trial the hub ran the branch of PR #199.
- [x] 10.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner takes the pull request as good without a manual review (2026-12-15).

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #200 and the worktree removal.
