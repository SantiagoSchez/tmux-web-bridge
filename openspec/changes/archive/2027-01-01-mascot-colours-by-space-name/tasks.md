# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/mascot-colours-by-space-name` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `mascot-palettes.test.ts`, `mascot-palette-renames.test.ts`, the palette tests of `settings.test.ts` and `status.test.ts`, and `side-list-menu.spec.ts`, and note here, one line per module, «tests up to date» or «tests updated/added in this change»
  - `mascot-palettes.test.ts`: tests updated in this change (the lookup takes a machine today)
  - `mascot-palette-renames.test.ts`: tests updated and added in this change (the choice carries a machine; nothing says what other machines have)
  - `settings.test.ts`: tests updated and added in this change (the map by machine, and its loss when a machine leaves)
  - `status.test.ts`: tests updated in this change (one palette per machine)
  - `side-list-menu.spec.ts`: tests up to date; no browser test covers the palette dialog, so group 4 adds them
- [x] 2.2 Run `ka review-rounds escape --pr 220 --reason "The palette of a space is kept by machine and name, so an agent launched in the same project on another machine loses its colours"`
- [x] 2.3 Write the question a reviewer would have needed into the server standards with `/ka:update-docs`: whether a setting kept by machine should hold for the same space on another machine; or name here the section that already asks it
  - Added to the conventions of the server standards: «What the hub keeps about a space says what it is kept by»

## 3. The hub keeps the palettes by name

- [x] 3.1 Delegate this group to `ka-developer`: layers server and web, tasks 3.2 to 3.7, `design.md` and the spec deltas
- [x] 3.2 Test-first in `mascot-palettes.test.ts`: `spacePalette(palettes, name)` gives the number of a name, and 1 for one the map lacks, for «constructor» and «__proto__», and for a number that is no palette (D1)
- [x] 3.3 Test-first in `settings.test.ts`: `setSpacePalette(name, palette)`; palette 1 drops the entry; a settings patch cannot change `spacePalettes`; what is no palette is dropped on loading; «__proto__» survives a choice, a rename and a reload; `forgetHost` leaves the palettes (D1, D5)
- [x] 3.4 Test-first there, the migration: one machine with a palette; two that disagree, where the last of the file stays; a saved `spacePalettes` over the old key; the invalid entries of the old form dropped; the old key out of the file after the next save (D2, D3)
- [x] 3.5 Test-first, the renames: in `settings.test.ts`, `renameSpacePalettes(pairs, elsewhere)` with the new name free, with a palette left over, and held by another machine with and without a palette; the old name kept; a chain and a swap in both orders; no save when nothing changes. In `mascot-palette-renames.test.ts`, the names of the other machines, also of one that is disconnected, and without those of one that left the hub (D4)
- [x] 3.6 Test-first in `mascot-palette-renames.test.ts` and `status.test.ts`: `spacePaletteChoice` takes a name and a palette and no machine; two machines with the same space give the same `palette` in the status. Wire `index.ts`: the message, the renames and the status (D1, D4)
- [x] 3.7 In the same group, so the typecheck passes: `spacePaletteOf(name)` in `web/src/state.ts` and every caller, and the `spacePalette` message and `mascotPalette` dialog without `host`
- [x] 3.8 Audit the producers and consumers of `mascotPalettes`, `spacePalettes` and the `spacePalette` message with `rg`, and note here that each was updated
  - Setting: made by `settings.ts`, sent by `index.ts` (`settings` message and status route), read by `web/src/state.ts` and `status.ts`. Updated
  - `spacePalette` message: sent by `Dialogs.tsx`, received by `index.ts` through `spacePaletteChoice`. Updated
  - `palette` of each pane in `GET /api/status`: same field and numbers, so `stream-deck-plugin` needs no change
  - `mascotPalettes` remains only in the migration of `settings.ts` with its tests, and as the function of `menus.ts` that opens the dialog
- [x] 3.9 Boot smoke test: start the hub with a temporary data folder whose `settings.json` has the old form, and no machine of the owner's; wait for its ready line, check that the settings it serves have the new form, and stop it
  - With «shop» at 7 on one machine and 9 on a later one, it served `{shop: 9, web: 3}` without the old key; a choice for «blog» reached the browser and the file, which lost the old key; an empty name was ignored
- [x] 3.10 Commit the group with `/ka:commit` once the test files it touched pass

## 4. The panel

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 and 4.3, `design.md` and the spec deltas
- [x] 4.2 Test-first in a browser test: with «shop» on two machines and palette 7, the mascots of both in the side list, and those of a team on the board spread over both, wear it; an agent of the team in «blog» wears that of «blog»
- [x] 4.3 Test-first there: the dialog says «shop · en todas las máquinas» with two machines and «shop» with one, and a choice sends the name and the palette alone (D6)
- [x] 4.4 Look at the dialog at 1400 and 320 px in both themes, and note here what was seen
  - At 1400 px, four columns; at 320 px, two columns in the bottom sheet. The subtitle fits on one line and the chosen palette is marked, in both themes
- [x] 4.5 Commit the group with `/ka:commit` once the browser tests it touched pass

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layer server, findings 1 and 2 of the round before the pull request, tasks 5.2 to 5.4, `design.md` (D4, D5) and the spec deltas
- [x] 5.2 Test-first in `space-order.test.ts`: `namesElsewhere(id)` gives the names of the other machines' spaces, also of one that is off since before the hub restarted and of one whose tmux has not restored them, without those of `id` nor of a machine that left the hub
- [x] 5.3 Use it in `index.ts` for `renameSpacePalettes`, and remove `SpaceRenames.elsewhere` with its tests
  - The two scenarios are proved in two halves: `space-order.test.ts` (the name counts when its machine is off or restoring) and `settings.test.ts` (a name that counts keeps its palette)
- [x] 5.4 Name the scenario of the status route for the same space on two machines in `status.test.ts`, if its test does not say it yet
  - Its test already said it: no change
- [x] 5.5 The artifacts: D4, D5, the goal and the risk of `design.md`; the two scenarios and the exception of the migration in the `agent-mascots` delta; the `status-api` delta; the README's «Ruta de estado»
- [x] 5.6 Commit the group with `/ka:commit` once the full test commands of group 6 pass
  - server 3705 pass; web 1174 pass, 14 skipped; the four typechecks exit 0; `pr-check` passes

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
- [x] 6.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
- [x] 6.3 `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`: both compile files of `shared/`
- [x] 6.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass
  - server 3704 pass; web 1174 pass, 14 skipped; the four typechecks exit 0. `pr-check` failed only because the escape E01 had no class: classified as `setting-kept-by-the-wrong-key`

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: the server standards, where they describe the setting and its method, and the web standards, where they name `spacePaletteOf` with a machine
- [x] 7.2 Record the changelog entry with `/ka:changelog`
- [x] 7.3 Commit the group with `/ka:commit`

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 6 again when a file changed, and commit with `/ka:commit` once they pass
  - No issues: the four requirements and their scenarios map to code and tests, and D1 to D6 are followed. No file changed, so the tests did not run again
- [x] 8.2 Run `/ka:adversarial-review mascot-colours-by-space-name`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - Two REQUIRED and two NITPICK, all fixed in group 5 and checked again against the specs and D4 and D5; no suggestion and no question
- [x] 8.3 Open the pull request with `/ka:commit --pr`
- [x] 8.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - Round 1 of PR #283 approves it with no findings; the gate passes and there is no follow-up to offer

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features mascot-colours-by-space-name`
- [x] 9.2 `ka features-check --strict` exits 0
- [x] 9.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 6, and commit with `/ka:commit` once they pass
  - server 3705 pass; web 1174 pass, 14 skipped; the four typechecks exit 0; `pr-check` passes

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite: this step does not apply. Record it here
  - Recorded: no E2E suite, it does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 9d430dce: deployed on the owner's yes; the hub answers with that commit
- [x] 11.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner took it as good after the deploy of the branch, with no manual review
- [x] 11.3 Handle the reviewer's findings until the approval
  - No findings

## 12. Features check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 `ka features-check --strict` exits 0
