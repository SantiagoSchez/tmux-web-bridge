# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/230-push-topic-apple` in its own worktree with `/ka:git-worktree create`, from the head of the contributor's branch (`pr/push-topic`, PR 230) instead of `master`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/push.test.ts` and output one line per module («tests up to date» or «tests updated/added in this change»)
- [x] 2.2 Run `ka review-rounds escape --path server/src/push.ts --line 92 --at master --reason "the Topic header is the tag stripped to the base64url alphabet, which for some lengths is no base64, and Apple refuses the push"` and verify what it records
- [x] 2.3 Write into the server standards, with `/ka:update-docs`, the question a reviewer needed to catch the bug (is a value built from a name the owner chose valid for the outside service whatever that name is?), or name the section that already asks it

## 3. The topic of a push

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 and 3.3, `design.md` (D1) and the spec delta
- [x] 3.2 Rewrite the contributor's topic test in `server/src/push.test.ts` so it checks what `PushService.send()` hands to the push service (the `topic` of the recorded `sendNotification` call), without the assertion that calls a pure function twice: the topic of each kind of tag has 32 characters at most and decodes as base64url; two pushes of one tag share it; two windows of a machine with a name of more than 32 characters do not. Verify it fails with the old line of `master` put back, naming the behaviour, and passes with the fix
- [x] 3.3 Keep `pushTopic()` private to `server/src/push.ts` once no test imports it, and verify `pnpm --filter server test` and `pnpm --filter server typecheck` pass
- [x] 3.4 Commit the group with `/ka:commit` once both pass; the commit carries the change's OpenSpec artifacts

## 4. Fix of the review before the pull request

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, task 4.2, `design.md` (D1) and the spec delta; finding R1-01 of the adversarial review
- [x] 4.2 R1-01: in `server/src/worktree-remove.test.ts`, the test «a deletion goes to «Actividad», and only a failed one is notified» checks that the two failed deletions carry different tags, instead of recomputing the topic with the rule `send()` no longer has (distinct tags giving distinct topics is what `push.test.ts` checks). Verify it fails with a fixed tag in `reportRemoval()` and passes with the code as it is
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 5. Fix of round 2

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, task 5.2 and `design.md` (D1); finding R1-02
- [x] 5.2 R1-02: in `reportRemoval()` of `server/src/worktree-remove.ts`, correct the comment that says the push service reads only 32 letters and digits of a tag: since D1 its topic is a hash of the whole tag. Only the comment changes, so it carries no test nor scenario
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass
- [x] 6.2 Run `ka pr-check --before-review` and fix every failure

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Check the changelog entry the contributor wrote (`changelogs/unreleased/20261222T150000000-bugfix-push-topic-apple.json`) against `/ka:changelog` and verify it says what the change does for the owner
- [x] 7.2 Commit with `/ka:commit` what tasks 2.3 and 7.1 changed, once `pnpm --filter server test` passes

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 8.2 Run `/ka:adversarial-review valid-web-push-topic`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
  - Round recorded (`pre-pr`) at fa72623: R1-01 REQUIRED, fixed in group 4; R1-02 SUGGESTION routed to `follow-up` by the triage and offered once the gate passed: the owner asked for its fix here, in group 5; no QUESTION. The first round on the pull request verifies the fix
- [x] 8.3 Push the branch to the contributor's pull request (PR 230), already open, in place of opening one with `/ka:commit --pr`
- [x] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features valid-web-push-topic` and verify `ka features-check --strict` exits 0
- [x] 9.2 Run `pnpm --filter server test` and commit with `/ka:commit` once it passes

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite; this step does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 9b01fc1: the owner declined it; the hub stays on v1.53.0
- [x] 11.2 Ask the owner who reviews the pull request and record the answer
  - The owner took the pull request as good without a manual review. Not tried: Apple's real service on an iPhone

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive valid-web-push-topic -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
