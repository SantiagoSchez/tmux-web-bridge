# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/215-mascota-de-la-stream-deck-se-mueve-a-saltos` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `stream-deck-plugin/src/actions.test.ts` and `stream-deck-plugin/src/keys.test.ts` for the agent key's animation and confirm what they describe of the redraw timing; output one line per module («tests up to date» or «tests updated/added in this change»)
  - `actions.test.ts`: tests updated/added in this change (its two animation tests mock `setInterval` and only count images, so they cannot see uneven frames)
  - `keys.test.ts`: tests updated/added in this change (the frame per moment is covered; the moment of the next frame is new)
- [x] 2.2 Run `ka review-rounds escape --path stream-deck-plugin/src/actions/status-action.ts --line 62 --reason "animated keys redrawn on a fixed 120 ms interval, not at each frame boundary of their pose, so frames last 120 or 240 ms unevenly"` and verify it records the pull request that let the bug through
  - E01 recorded: PR #194, commit 40398f1
- [x] 2.3 Write into the stream-deck-plugin standards, with `/ka:update-docs`, the question a reviewer needed to catch the bug (does an animation driven by a timer draw at the moments its frames change, for every tempo it shows?), or name the section that already asks it
  - Added «A frame lasts its pose's tempo» to Conventions and the frame-length check to Testing

## 3. Draw each animated key when its frame changes

- [x] 3.1 Delegate this group to `ka-developer`: layer stream-deck-plugin, tasks 3.2 to 3.4, `design.md` (D1, D2) and the spec delta `specs/stream-deck-plugin/spec.md`
- [x] 3.2 Write the failing tests first: in `actions.test.ts`, with `mock.timers` on `setTimeout` and `Date`, an «Agente esperando» key showing a busy pane calls `setImage` at the start of each 160 ms frame for a few cycles, none skipped or repeated; two keys in the question and busy poses each change at their own frame boundaries; no timer is left once the last animated key disappears. In `keys.test.ts`, `agentView` gives the moment its frame changes next. Verify each fails against the current code
- [x] 3.3 Implement D1 and D2: `KeyView.nextFrameAt` from `agentView`; the base action schedules one `setTimeout` to the earliest next frame of its keys (plus the margin), draws and reschedules, reschedules on a hub change, and clears it when no key is left; remove `FASTEST_FRAME_MS` and the fixed interval. Verify the tests of 3.2 pass and `pnpm --filter stream-deck-plugin test` passes
- [x] 3.4 Update the stream-deck-plugin standards where they describe the agent key's redraw (Animation), and verify no stale mention of a fixed interval or `FASTEST_FRAME_MS` is left (`grep -rn FASTEST_FRAME_MS`)
- [x] 3.5 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts

## 4. Fix of the review before the pull request

- [x] 4.1 Delegate this group to `ka-developer`: layer stream-deck-plugin, finding R1-01, `design.md` and the spec delta
- [x] 4.2 In `stream-deck-plugin/src/actions.test.ts`, check that no action timeout is pending right after the last key's `onWillDisappear`, before time passes, keeping the final check; verify the test fails when `this.schedule()` is removed from `onWillDisappear` and passes with it
- [x] 4.3 Commit the group with `/ka:commit`

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` and verify both pass
- [x] 5.2 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Add a changelog entry with `/ka:changelog` (fixed, stream-deck-plugin, es-ES, `--issue 215`) saying the mascot of the «Agente esperando» key now moves at the panel's pace, without jumps
- [x] 6.2 Commit with `/ka:commit` if the step changed files

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 7.2 Run `/ka:adversarial-review stream-deck-mascot-frame-timing`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features stream-deck-mascot-frame-timing` and verify `ka features-check --strict` exits 0
- [x] 8.2 Run `pnpm --filter stream-deck-plugin test` and commit with `/ka:commit`

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply (recorded)

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 1fc8042: does not apply: no changed path matches its paths (the change touches only the Stream Deck plugin, docs and OpenSpec)
- [x] 10.2 Ask the owner who reviews the pull request and record the answer
  - The owner takes it as good without a manual review (2026-12-20)

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- Archive the change with `openspec archive stream-deck-mascot-frame-timing -y`, run `ka pr-check --archived`, merge the pull request with squash and run the post-merge actions.
