# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the worktree and the branch `feature/machines-pinned-at-the-foot` from `master` with `/ka:git-worktree create`. Verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/list-order.test.ts` and `server/src/space-list.test.ts`, and write one line per module: «tests up to date» or «tests updated/added in this change».
  - `shared/list-order.ts`: tests added in this change (the geometry of the drag); the existing ones are up to date.
  - `shared/space-list.ts`: tests up to date.

## 3. The geometry of the drag

- [x] 3.1 Delegate this group to `ka-developer`: layers server (with `shared/`) and web, tasks 3.2 and 3.3, `design.md` (D3, D4) and the delta of `list-order`.
- [x] 3.2 Test first, then `dropIndex` and `edgeStep` in `shared/list-order.ts`. Verify in `server/src/list-order.test.ts`, failing first: a place between rows, last, above and below the visible part with rows hidden there, no rows; and the scroll at each edge, in the middle, beyond the box, and in a box shorter than two edges.
- [x] 3.3 `startListDrag` uses both on the scrolling box of the pressed row (`closest('.scroll')`). Verify with `pnpm --filter web typecheck` and with the drag of a space, a window and a machine in 4.4.
- [x] 3.4 Commit the group with `/ka:commit` once `server/src/list-order.test.ts` passes. This commit carries the change's artifacts.

## 4. Three lists in the side list

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 and 4.3, `design.md` (D1, D2) and the deltas of `machine-head` and `space-list`.
- [x] 4.2 `Tree.tsx`: `.tree` without `.scroll`; the banner; «Pendientes» with its `.cards` as `.scroll`; `.tree-list.scroll` with the notices and the spaces; the `ul` of «Máquinas» as `.scroll`; and the footer last. Verify that a new pending card scrolls into view without moving the spaces, and that pressing the notice of a machine out of reach unfolds the block and brings its row into view inside it.
- [x] 4.3 `styles.css`: the padding of each box, the five rows, the third for «Pendientes», the minimum of the spaces with and without it, the safe area, the pulse of a new card uncut, and the compact list. Verify with `pnpm --filter web typecheck` and 4.4.
- [x] 4.4 On an isolated hub (its own `TMUX_TMPDIR` and tmux wrapper) with fake machines, check in the browser every scenario of the three deltas: 1, 3, 5 and 8 machines, few and many spaces, none, one and ten pending cards (one of them a long message between agents), detailed and compact, both themes; on a wide screen with the mouse at 240 px and at the default width; and by touch at a phone's size, upright and on its side, on the home and in the drawer. Include a machine with the four load values, one with a long name and one with an error.
- [x] 4.5 Commit the group with `/ka:commit`.

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: layer web (with the pure logic of `shared/list-order.ts` and its test, layer server), findings R1-01 and R1-02, tasks F.2 and F.3, `design.md` (D2, D3, D4) and the deltas of `list-order` and `machine-head`.
- [x] F.2 R1-01: `edgeStep(y, box, from)` scrolls towards an edge only once the pointer has moved more than 8 px towards it from `from`; tests first (still near each edge, moved away from the edge, moved towards it, beyond the box), then `startListDrag` passes the place of the press.
- [x] F.3 R1-02: `styles.css`: at least one whole machine row while the block is unfolded, no version footer in a window up to 400 px high, and `.tree` scrolls when not even the minimums fit.
- [x] F.4 Check both in the browser on the isolated hub, by touch: long presses without moving on the fifth of eight machines, on the first in view with the block scrolled, and on the last space in view; the fifth machine dragged up; 740x300 and 740x360 with something pending, and pressing the notice there; 740x340 with the hub's banner.
- [x] F.5 `/ka:update-docs`: the web standards ask the review's three questions about gestures at the edges of a box and about the height of each box.
- [x] F.6 Run the full test commands, `ka pr-check --before-review` and `/opsx:verify`, and commit the group with `/ka:commit`.

## Fix of round 2

- [x] G.1 Delegate this group to `ka-developer`: layer web, findings R2-01 and R2-02, task G.3, `design.md` (D2) and the deltas of `space-list` and `hub-version`.
- [x] G.2 R2-01: the delta of `hub-version` and the proposal say that a window up to 400 px high shows no footer. The code already does it, and Ajustes tells the version and the branch.
- [x] G.3 R2-02: `styles.css`: in a window up to 400 px high, a pane's pending card takes one line, as in the compact list, and shows whole.
- [x] G.4 Check it in the browser at 740x300, 740x360 and 844x390, detailed and compact, with a card with an OpenSpec change and a message between agents.
- [x] G.5 Run the full test commands, `ka pr-check --before-review` and `/opsx:verify`, and commit the group with `/ka:commit`.

## Fix of round 3

- [x] H.1 Delegate this group to `ka-developer`: layer web, finding R3-01, task H.2, `design.md` (D2) and the delta of `space-list`.
- [x] H.2 R3-01: `styles.css`: the title of a card that wraps for its change lines leaves room for the state, in a short window and in the compact list, so both share one line whatever the title's length.
- [x] H.3 Check it in the browser: the drawer at 740x300 and 844x390, detailed and compact, and the compact list on an upright phone, with titles from 4 to 60 characters and an OpenSpec change.
- [x] H.4 Run the full test commands, `ka pr-check --before-review` and `/opsx:verify`, and commit the group with `/ka:commit`.

## Folding, and the palettes of the mascots (new scope)

- [x] I.1 Delegate this group to `ka-developer`: layer web, tasks I.2 to I.4, `design.md` (D2, D5, D6) and the deltas of `space-list` and `agent-mascots`.
- [x] I.2 `Tree.tsx` and `prefs.ts`: one title component for «Pendientes», «Espacios» and «Máquinas», the two new folds and the two numbers.
- [x] I.3 `styles.css`: the shared title, the heights with «Espacios» folded, and the title of «Pendientes» in a short window.
- [x] I.4 `menus.ts` and `styles.css`: `IconPalette` in both menus, and a palette grid whose mascots stay in their box.
- [x] I.5 Check on the isolated hub every new scenario of both deltas: each fold alone and all together, with none, one and ten pending cards and with a machine out of reach; a wide screen, an upright phone, 740x300 and the drawer; detailed and compact; and the palette dialog at 320, 390, 700 and 1280 px, in both themes.
  - The checks led to two changes in the heights. The title of «Pendientes» is as tall as a line in windows up to 450 px high, where the first detailed card was cut. With «Espacios» folded, its box scrolls its notices once the other two are at their minimums, where the list overflowed by 45 px at 740x300 with a notice.
- [x] I.6 Update `README.md`, the web standards (`/ka:update-docs`) and the changelog (`/ka:changelog`).
- [x] I.7 Run the full test commands and `ka pr-check --before-review`, and commit the group with `/ka:commit`.

## Fix of round 5

- [x] J.1 Delegate this group to `ka-developer`: layer web, findings R5-01 and R5-02, task J.3, `design.md` (D5) and the deltas of `space-list` and `agent-messaging`.
- [x] J.2 R5-01: the delta of `agent-messaging` and the proposal say what a device with «Pendientes» folded shows of a message that waits, and what a tap on its notification opens. The code already does it.
- [x] J.3 R5-02: `styles.css`: the button of «Espacios» takes the padding above it, so the load line of a single machine leaves it 34 px (30 px in the compact list).
- [x] J.4 Check in the browser, with a single machine and by touch, where a tap folds and where it shows the load, and that nothing in the head moves, detailed and compact.
- [x] J.5 Run the full test commands, `ka pr-check --before-review` and `/opsx:verify`, and commit the group with `/ka:commit`.

## Fix of round 6

- [x] K.1 R6-01: the delta of `agent-messaging` says that the scenario of a long text has «Pendientes» unfolded, and that the card cuts the text until «Ver todo», as the code already does.
- [x] K.2 Run the full test commands, `ka pr-check --before-review` and `/opsx:verify`, and commit the group with `/ka:commit`.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 5.2 Run `pnpm --filter web typecheck`.
- [x] 5.3 Run `ka pr-check --before-review`, fix every failure and commit the fix with `/ka:commit`.

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs`: the web standards say that the side list has three scrolling boxes, that `guardTouch` stays on `.tree`, and that a drag works on the box of its row.
- [x] 6.2 Update `README.md` where it describes the side list («Control completo»): «Pendientes» stays in view at the top and the machines at the bottom, five at most, and each list scrolls on its own.
- [x] 6.3 Add the changelog entry with `/ka:changelog`.
- [x] 6.4 Commit the group with `/ka:commit`.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts. When a file changed after group 5, run the test commands again and commit with `/ka:commit`.
- [x] 7.2 Run `/ka:adversarial-review machines-pinned-at-the-foot`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions and fix what blocks.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.4 Run `/opsx:verify` on the new scope (folding and palettes) and fix what it reports through the artifacts.
- [x] 7.5 Rewrite the pull request's description to the new scope with `gh pr edit <number> --body-file <file>`.
- [x] 7.6 Run `/ka:review-pr` in rounds, each recorded with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features machines-pinned-at-the-foot`.
- [x] 8.2 Run `ka features-check --strict`, which must exit 0.
- [x] 8.3 Run the test commands of group 5 and, if a spec delta changed, `ka pr-check --before-review`; commit with `/ka:commit` once they pass.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 Record that the project has no E2E suite, so this step does not apply. Recorded: `ka scope` says «the project has no E2E suite».

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 09fc009: the owner agreed to it, and the hub answers that it runs that commit. It ran 59f9f64 (1.55.1) before.
  - at 48706cd: the owner agreed to it, and the hub answers that it runs that commit. It ran 59f9f64 (1.55.1) before: another branch's trial had replaced the first one and put it back.
- [x] 10.2 Ask the user with `AskUserQuestion` who reviews the pull request, and wait for the approval or record that the user takes it as good.
  - The owner took it as good, with 48706cd on the hub.
- [x] 10.3 Record how the review ended with `ka review-rounds human-review`.

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict`, which must exit 0.

## Workflow follow-up

- Archive the change with `openspec archive machines-pinned-at-the-foot -y`, run `ka pr-check --archived` and the test commands, and push the archive to the same pull request.
- Merge with the `squash` strategy after the owner's yes, checking the head commit first.
- Run `/ka:harness-feedback` and the after-merge action `Restore the hub after a branch trial`.
- Propose removing the worktree and its branch, and a release.
