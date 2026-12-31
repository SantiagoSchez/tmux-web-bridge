# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/space-shortcut-rotates-windows` from `master` in its own worktree with `/ka:git-worktree create`. Verify: `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/shortcut.test.ts`, `server/src/space-order.test.ts`, `server/src/space-teams.test.ts` and the `side-list*.spec.ts` files of `web/browser-tests/`, and confirm that they describe the intended behaviour. Output: one line per file.
  - `server/src/shortcut.test.ts`: tests up to date; it covers combinations, not what a number opens.
  - `server/src/space-order.test.ts`, `server/src/space-teams.test.ts`: tests up to date.
  - `web/browser-tests/side-list.spec.ts`, `side-list-fold.spec.ts`, `side-list-sections.spec.ts`, `side-list-menu.spec.ts`, `side-list-move.spec.ts`, `side-list-badge.spec.ts`: tests up to date; none covers the number shortcuts nor the scroll to the open window, whose tests this change adds (3.2 to 3.4, 4.2 and 4.3).

## 3. The shortcut goes round the windows

- [x] 3.1 Delegate this group to `ka-developer`: layers server (`shared/`) and web, tasks 3.2 to 3.4, `design.md` (D1, D2, D3) and the delta of `keyboard-shortcuts`.
- [x] 3.2 Test first, in `server/src/space-windows.test.ts`: the first agent from outside, the next one with and without an agent, round after the last, a space with no agent, one window, windows given out of order, and an agent known only by the kit's mark. Then `spaceStop` in `shared/space-windows.ts`. Verify: the file passes, seen failing first.
- [x] 3.3 Browser tests first, in `web/browser-tests/space-shortcut.spec.ts`: the scenarios of the two added requirements of `keyboard-shortcuts`. Then `bindShortcuts` and its comment. Verify: the file passes in the three browsers, seen failing first.
- [x] 3.4 The row of «Ajustes › Atajos» says that repeating the shortcut goes round the windows. Verify: a browser test reads it, and the row has no «Cambiar» button.
- [x] 3.5 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts, once the test files it touched pass.

## 4. The list follows the open window

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 and 4.3, `design.md` (D4, D5) and the delta of `space-list`.
- [x] 4.2 Browser tests first, in `web/browser-tests/side-list-follow.spec.ts`: the scenarios of the two added requirements of `space-list`, and reduced motion. Then the effect in `Tree` and the mark on the line of a folded team. Verify: the file passes in the three browsers, seen failing first.
- [x] 4.3 Browser test first, on a touch screen: opening a window with the drawer closed scrolls neither the page nor `.tree`, and the drawer, once opened, shows the row. Verify: it fails with `scrollIntoView` in place of D4, or this task says why it does not.
  - It fails with the default `scrollIntoView()` in the three browsers, which scrolls `.tree`. With `{ block: 'nearest' }` it passes: at those sizes `.tree` never clips the list, so there is nothing else to scroll.
- [x] 4.4 Commit the group with `/ka:commit` once `side-list-follow.spec.ts` and the `side-list*.spec.ts` files pass.

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: layer web, findings R1-01 and R1-02, task F.2, `design.md` (D4, D5) and the delta of `space-list`.
- [x] F.2 Browser tests first, in `side-list-follow.spec.ts`: the scenarios «Another window opened while the list moves», at several intervals between the presses, and «Back from a window that is gone». Then the effect of `Tree.tsx`. Verify: the first is seen failing in Firefox and the second in the three browsers, and the file passes in the three.
  - The first is skipped in WebKit, whose glide can be over by the first frame that sees it.
- [x] F.3 Commit the group with `/ka:commit` once the full test commands pass.
  - Run together with the next group, since the browser tests share `web/dist`.

## Back from the board on a phone

- [x] B.1 Delegate this group to `ka-developer`: layer web, task B.2, `design.md` (D6) and the delta of `task-board`.
- [x] B.2 Browser tests first, in `web/browser-tests/board-back.spec.ts`: the scenario «The phone's own back button» and those of the added requirement of `task-board`, with the board opened from the list's drawer, and the board's shortcut on a phone. Then `router.ts`. Verify: the file passes in the three browsers, and what changes is seen failing first.
- [x] B.3 Record the changelog entry with `/ka:changelog`, and update the standards when they say otherwise.
- [x] B.4 Commit the group with `/ka:commit` once `board-back.spec.ts` and `keys.spec.ts` pass.

## Fix of round 2

- [x] R2.1 Delegate this group to `ka-developer`: layer web, finding R2-01, task R2.2, `design.md` (D6) and the delta of `task-board`.
- [x] R2.2 Browser test first, in `board-back.spec.ts`: the scenario «A window's address opened over the board». Then `router.ts`. Verify: seen failing first, and the file passes in the three browsers.
- [x] R2.3 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 3

- [x] R3.1 Delegate this group to `ka-developer`: layer web, finding R3-01, task R3.2, `design.md` (D6) and the delta of `task-board`.
- [x] R3.2 Browser test first, in `board-back.spec.ts`: the scenario «The open window's own address opened again». Then `backButton.ts` and `router.ts`. Verify: seen failing first in Firefox, and the file passes in the three browsers.
- [x] R3.3 Commit the group with `/ka:commit` once the full test commands pass.

## Unfolding and modifiers of the number shortcuts

- [x] U.1 Delegate this group to `ka-developer`: layers server (`shared/`) and web, tasks U.2 to U.5, `design.md` (D7, D8) and the deltas of `keyboard-shortcuts` and `space-list`.
- [x] U.2 Review the tests the group touches: `server/src/shortcut.test.ts`, `web/browser-tests/space-shortcut.spec.ts` (it reads the fixed row of «Atajos») and `side-list-follow.spec.ts`. Output: one line per file.
  - `server/src/shortcut.test.ts`: tests added in this change (families, refusals, clashes both ways).
  - `server/src/space-teams.test.ts`: tests added in this change (what holds a window's row).
  - `web/browser-tests/space-shortcut.spec.ts`: updated in this change, its row of «Atajos» is no longer fixed.
  - `web/browser-tests/side-list-follow.spec.ts`: tests up to date, the ones of the number shortcuts added.
- [x] U.3 Tests first, in `server/src/`: the modifiers of a family (kept, invalid, refused, shown on a Mac and elsewhere, clashes in both directions) and what holds a window's row (its space, the space and the teams it hangs from). Then the functions of `shared/`. Verify: seen failing first, and the files pass.
- [x] U.4 Browser tests first, in `side-list-follow.spec.ts`: the scenarios of «A number shortcut unfolds what holds the window», and that the search still unfolds nothing. Then `bindShortcuts` and `Tree`. Verify: seen failing first, and the file passes in the three browsers.
- [x] U.5 Browser tests first: the scenarios of «The modifiers of a number shortcut change, not its numbers», «The number shortcuts» and those added to the modified requirements. Then `prefs.ts`, `shortcuts.ts` and `ShortcutSettings.tsx`. Verify: seen failing first, and the files pass in the three browsers.
- [x] U.6 Update the shortcuts line of `README.md`, `web-standards.md` with `/ka:update-docs`, and the changelog with `/ka:changelog`.
- [x] U.7 Commit the group with `/ka:commit` once the full test commands and `ka pr-check --before-review` pass.
  - `pnpm --filter server test`: 3513 passed; `pnpm --filter web test`: 612 passed, 12 skipped; both typechecks and `ka pr-check --before-review` pass.

## Fix of round 5

- [x] R5.1 Delegate this group to `ka-developer`: layer web, finding R5-01, task R5.2, `design.md` (D8) and the delta of `keyboard-shortcuts`.
- [x] R5.2 Browser tests first, in `number-shortcuts.spec.ts`: the scenarios of «The dictation gives way to another shortcut with its combination». Then `dictationKeyDown` of `dictation.ts`. Verify: seen failing first, and the file passes in the three browsers.
- [x] R5.3 Record the changelog entry with `/ka:changelog`: the fix also reaches the shortcuts already released.
- [x] R5.4 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 6

- [x] R6.1 Browser tests first, in `number-shortcuts.spec.ts`: the scenario «Folding with the dictation's combination in a narrow window», and the same notice for the board. Then `ShortcutSettings.tsx`. Finding R6-01, which the session fixes itself: its path lies in no layer. Verify: the notices seen failing first, and the file passes in the three browsers.
- [x] R6.2 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 9

- [x] F9.1 Delegate this group to `ka-developer`: layers server, tasks F9.2, `design.md` (D2) and the spec delta of `keyboard-shortcuts`. Finding R9-01.
- [x] F9.2 `spaceStop` of `shared/space-windows.ts` tells a window with an agent by `holdsAgent` of `shared/vocabulary.ts`. Verify: a case in `server/src/space-windows.test.ts` for the scenario «An agent known only by its state», with one for a pane whose state is `ssh`, which is no agent, the first seen failing before the change.
- [x] F9.3 Commit the group with `/ka:commit`, once the full test commands pass.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
  - The first full run failed one test of `gemini-accounts.test.ts`, the intermittent one of issue 237, which this change does not touch; the second passed whole.
- [x] 5.2 `pnpm --filter web test` and `pnpm --filter web typecheck` pass.
- [x] 5.3 `ka pr-check --before-review` passes; commit the fixes with `/ka:commit` once the commands pass.

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Update the shortcuts line of `README.md`, and run `/ka:update-docs`. Verify: `ka docs-check` passes.
- [x] 6.2 Record the changelog entry with `/ka:changelog`. Verify: its file is under `changelogs/unreleased/`.
- [x] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.0 Fix of the verification, delegated to `ka-developer` (layer web): the same window opened again is followed again (D5), and browser tests for the scenarios «A space of another machine» and «The number of a space out of reach», whose branch of `bindShortcuts` this change rewrote. Verify: each test is seen failing first.
- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 5 again when a file changed since, and commit with `/ka:commit` once they pass.
- [x] 7.2 Run `/ka:adversarial-review space-shortcut-rotates-windows`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says.
- [x] 7.2b Verify the scope added after the review (D6) with `/opsx:verify`, and run the full test commands on it.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.3b Verify the scope the owner added on trying the branch (D7, D8) with `/opsx:verify`, and run the full test commands on it.
- [x] 7.3c Rewrite the pull request's description to the new scope.
- [x] 7.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`.
  - First budget, three rounds: the first and the second left one required finding each (R2-01, R3-01), fixed; the third approved `a68549f5` with none. No suggestion to offer.
  - Second budget: its first round (R5) left one required finding, R5-01, fixed; the second another, R6-01, fixed; the third approved `764e9b5c` with none. No suggestion to offer.
  - After merging `master` (PR #271 and PR #272): server 3624 of 3624, web 798 passed and 12 skipped; the round on the conflict approved `c096d7db` with no finding.
  - After merging `master` (PR #274, the vocabulary): server 3631 of 3631, web 835 passed and 14 skipped; the round on the conflict left one required finding, R9-01, fixed. PR #275 was merged with the fix: server 3676 of 3676, web 1120 passed and 14 skipped; the round on both approved `b749c63c` with no finding.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features space-shortcut-rotates-windows`.
- [x] 8.2 `ka features-check --strict` exits 0.
- [x] 8.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 5, and commit with `/ka:commit` once they pass.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite: this step does not apply. Record it here.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at fc89bbca: deployed on the owner's yes; the hub answered with that commit. It ran 722d2a11 (1.58.0) before.
  - at e8e749a7: deployed on the owner's yes; the hub answered with that commit. It ran 722d2a11 (1.58.0) before.
  - The owner tried e8e749a7 on 2026-12-31 and says everything works. The hub runs another pull request since 12:12 UTC that day.
  - at b749c63c: the owner declined it. The hub runs 722d2a11 (1.58.0).
- [x] 10.2 Ask who reviews the pull request, and record the answer here.
  - Taken as good by the owner on 2026-12-31, without a manual review of the code, after trying e8e749a7.
- [x] 10.3 Handle the reviewer's findings until the approval.
  - On trying fc89bbca, the owner asked for two more behaviours instead of naming a reviewer: a change of scope (D7, D8), with a new budget of rounds.

## 11. Features check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 `ka features-check --strict` exits 0.

## Workflow follow-up

- Archive, merge on the owner's yes, and the cleanup.
