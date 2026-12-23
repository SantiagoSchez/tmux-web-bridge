# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/wide-tables-cannot-be-scrolled-sideways` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/tap.test.ts` and `server/src/scroll-back.test.ts` and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `shared/tap.ts` (`tap.test.ts`): tests up to date
  - `shared/scroll-back.ts` (`scroll-back.test.ts`): tests up to date; a sideways drag never reaches it
  - `shared/side-scroll.ts`: tests added in this change (group 3)
- [x] 2.2 No line holds the bug: the panel never read sideways gestures, and it became one when Claude Code 2.1.354 started cutting wide tables instead of wrapping them
- [x] 2.3 Write into the web standards, with `/ka:update-docs`, the question a reviewer needed to catch it (does every mouse input a terminal reports, sideways wheel included, reach the pane from a finger and from a computer?), or name the section that already asks it

## 3. Sideways scroll

- [x] 3.1 Delegate this group to `ka-developer`: layers `server` (`shared/**`) and `web`, tasks 3.2 to 3.5, `design.md` (D1 to D5) and the spec delta
- [x] 3.2 Write `server/src/side-scroll.test.ts` against `shared/side-scroll.ts`: `dragAxis` (nothing under 10px, the larger direction from there), `takeColumns` (whole columns both ways, and the rest that carries over so that many small moves add up to the distance), `sideReports` (pins the SGR reports 66 and 67, 1-based cell, one per column) and `sideDelta` (sideways, mostly vertical, Shift with the distance in `deltaY`, line and page units). Verify it fails before the module exists
- [x] 3.3 Implement `shared/side-scroll.ts` until `pnpm --filter server test` passes, and see each test fail once with its line broken
- [x] 3.4 In `bindTouch` of `web/src/components/TerminalView.tsx`, choose the direction with `dragAxis` and send the columns of a sideways drag to the cell where it started (D2 to D4). Verify `pnpm --filter web typecheck` passes
- [x] 3.5 In `createTerminal()`, attach the custom wheel handler of D5. Verify `pnpm --filter web typecheck` passes
- [x] 3.6 Check it in a real browser with touch emulation against an isolated hub and an isolated tmux (never the real server) running Claude Code with a wide table: dragging left reaches the last column and dragging right comes back; a vertical drag still scrolls; a drag that drifts keeps its direction; the keyboard stays up; an edge drag opens the drawer; `deltaX` and Shift with the wheel scroll the table. Note what was seen under this task
  - Phone (Chrome with touch emulation, 52 columns): a drag of 10 columns to the left sent 10 reports 67 and moved the table 10 columns; two long drags showed the whole last column, and dragging right came back with 66
  - A drag that starts sideways and drifts down sent only 67; one that starts down and drifts sideways sent only 64; a drag from the edge opened the drawer and sent nothing
  - With the keyboard up, a sideways drag kept the input focused and a vertical one hid it, as before; a sideways drag dropped the selection of a long press
  - In a plain shell the drags left the screen as it was; with tmux's mouse off nothing was sent there, while Claude Code, which asks for the mouse itself, still got the reports
  - Computer: `deltaX` of 10 columns sent 10 reports, and back; Shift with the wheel scrolled the table both ways; a mostly vertical wheel sent only 64
  - Not checked here: a real phone, a real trackpad, Safari and Firefox
- [x] 3.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass; the commit carries the change's OpenSpec artifacts

## 3b. Fix of the review before the pull request

- [x] 3b.1 Delegate this group to `ka-developer`: layers `server` (`shared/**`) and `web`, tasks 3b.2 to 3b.4, findings R1-01 and R1-02, `design.md` (D2, D5) and the spec delta
- [x] 3b.2 R1-01: in `server/src/side-scroll.test.ts`, first, pin `wheelStep`: a slow sideways gesture in events of 1 or 2 whole pixels with a drift of 10° to 30° gives as many columns as the gesture and hands xterm none of its events once its direction is known; a mostly vertical one gives none and reaches xterm; a pause and a change of Shift start another gesture; back and forth returns to 0. The tests of `sideDelta` and `carriedPx`, which `wheelStep` replaces, move to it or go. Verify they fail before the code
- [x] 3b.3 R1-01: implement `wheelStep` in `shared/side-scroll.ts` and use it in the wheel handler of `TerminalView.tsx`
- [x] 3b.4 R1-02: in `bindTouch`, a second finger ends the drag until every finger has lifted. Verify `pnpm --filter web typecheck` passes
- [x] 3b.5 Check both in the browser: a slow trackpad gesture with drift, a vertical one with drift, and a finger left after two. Note what was seen under this task
  - Whole-pixel gestures of 20 columns sideways at 0° and 10° (1px per event), 20° and 30° (2px per event) each sent 20 reports 67 and no 64 or 65; a vertical one at 10° sent only 65
  - With two fingers down and one lifted, moving the other sent nothing and left the screen as it was; the next one-finger drag sent its 20 columns, a vertical one only 64 and a tap its click
  - The events were dispatched by the test, not by a real trackpad
- [x] 3b.6 Commit the group with `/ka:commit` once the tests and typechecks of both layers pass

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass
- [x] 4.2 Run `ka pr-check --before-review` and fix every failure

## 5. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 5.1 Add to the web standards, with `/ka:update-docs`, how sideways gestures reach the pane (`shared/side-scroll.ts`, reports through `sendRaw`), and the module to the list of shared logic tested from `server`
- [x] 5.2 Add the changelog entry with `/ka:changelog` and verify it says what the owner can now do
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes

## 6. Review loop
<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 6.2 Run `/ka:adversarial-review fix-sideways-scroll-of-wide-tables`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 6.3 Open the pull request with `/ka:commit --pr`
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 7. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 7.1 Run `/ka:update-features fix-sideways-scroll-of-wide-tables` and verify `ka features-check --strict` exits 0
- [x] 7.2 Run `pnpm --filter server test` and commit with `/ka:commit` once it passes

## 8. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 8.1 The project has no E2E suite; this step does not apply

## 9. Human review
<!-- ka-step: 9 -->

- [x] 9.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 6c732b7: deployed on the hub, run 51371415545 succeeded
- [x] 9.2 Ask the owner who reviews the pull request and record the answer
  - The owner tried the branch on their phone and took it as good: the table and the code block scroll with the finger

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [x] 10.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive fix-sideways-scroll-of-wide-tables -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
