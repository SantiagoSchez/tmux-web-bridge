# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/stale-permission-button` in its own worktree with `/ka:git-worktree create`, from `master` (no issue exists), and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/choices.test.ts`, `server/src/agent-agy.test.ts`, `server/src/agent-copilot.test.ts` and `server/src/notifications.test.ts`, and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `choices.test.ts`, `agent-agy.test.ts`, `agent-copilot.test.ts`, `notifications.test.ts`: tests updated/added in this change
- [x] 2.2 Run `ka review-rounds escape --path <file> --line <n> --reason "<the bug>"` on the lines of `master` that make the fingerprint, in `shared/choices.ts` and in `shared/agent-copilot.ts`, and verify what it records
- [x] 2.3 Write into the server standards, with `/ka:update-docs`, the question a reviewer needed (what tells this thing on screen from another that looks alike, and is that part of what is compared before a key is typed?), or name the section that already asks it

## 3. The identity of a request

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.6, `design.md` and the spec deltas
- [x] 3.2 Add the fixture of a real pair of permissions of Claude Code 2.1.357 (two commands, same question and options; one of them in two moments, with its clock and rows above changed), with invented paths, and tests in `server/src/notifications.test.ts` that see each scenario of the delta fail first: another command (the three agents), spaces, a row of `─` in the command, options that differ past 90 characters, the conversation above, the cursor, the cut box
- [x] 3.3 Make `parseChoices` of `shared/choices.ts` return `identity` in place of `fingerprint`, as D1 to D3 say, and replace the pinned hashes of `choices.test.ts` with assertions on what the identity holds
- [x] 3.4 Make `parseQuestion` of `shared/agent-copilot.ts` return `identity` as D5 says, and remove both copies of `hash`
- [x] 3.5 Hash the identity with SHA-256 in one function of `server/src/notifications.ts`, used for the payload and for the comparison, and update the comments of `shared/types.ts` that describe the fingerprint
- [x] 3.6 Audit the payload: list every producer and consumer of `respond.fingerprint` and of `ChoicePrompt.fingerprint` (`git grep`), and confirm each is updated or passes it through untouched
  - Makes the text: `shared/choices.ts`, `shared/agent-copilot.ts`. Hashes, sends and compares it: `server/src/notifications.ts`. Types: `shared/choices.ts`, `shared/types.ts`. Passes it through: `web/public/sw.js`, `server/src/index.ts` (`/api/respond`). `browser-extension` and `stream-deck-plugin` do not use it
- [x] 3.7 Check by hand on real permissions, in an isolated tmux: the identity of one Claude Code permission does not change while it waits, two commands give two, and `respondToChoice` refuses the first one's button on the second and answers the right one; the same with `agy` if it can be started
  - Claude Code 2.1.357, the hub's own notifier and answer path: the fingerprint is the same 4 s later and with the cursor moved; the first permission's button is refused on the second with no key typed and the second still waiting; the second's own button types `1` and its command runs. `agy` could not be started (its login on the test machine is no longer valid): covered by its captured screens only, like Copilot CLI
- [x] 3.8 Commit the group with `/ka:commit`

## 4. Fix of the review before the pull request

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, finding of the pre-pr round on `shared/agent-copilot.ts` (task 4.2), `design.md` D5 and the scenario «The cursor moves to an option that starts with the cursor's sign»
- [x] 4.2 Replace the cursor in `parseQuestion` only on the option that has it, with the scenario's test in `server/src/notifications.test.ts` seen failing first
- [x] 4.3 Commit the group with `/ka:commit`

## 5. Fix of round 2

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, finding R2-01 (tasks 5.2 and 5.3), `design.md` D2 and D3, and the scenarios «A question whose text draws a line», «A command that draws a line» and «A box that does not fit in the pane»
- [x] 5.2 Find the box's top in `shared/choices.ts` as D2 and D3 say, with tests in `server/src/notifications.test.ts` seen failing first: a Claude Code question whose text has a row of `─` at column 0, shorter than the pane and as long as it; an `agy` command whose second row is a line at column 0
- [x] 5.3 Verify that the identity of every captured menu is the same as before the fix, except where D3 changes it
- [x] 5.4 Commit the group with `/ka:commit`

## 6. Fix of round 3

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, finding R3-01 (tasks 6.2 and 6.3), `design.md` D2 and the scenario «The conversation goes on in a narrow pane»
- [x] 6.2 Leave the rules that open a turn of `agy` out of `boxStart` in `shared/choices.ts`, with tests in `server/src/notifications.test.ts` seen failing first: the `agy` permission at 60 and at 45 columns, with the turn's rule whole and cut in two, answers after the conversation above it changes
- [x] 6.3 Verify that the tests of a line in a request's text still refuse the button, in those narrow panes too, and that no captured menu changes its identity
- [x] 6.4 Commit the group with `/ka:commit`

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, and the tests and typechecks of `browser-extension` and `stream-deck-plugin`, which import `shared/`, and verify all pass
- [x] 7.2 Run `ka pr-check --before-review` and fix every failure

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Update the server standards with `/ka:update-docs` (how a menu is identified before a key is typed), and the line of `docs/dev-standards/host-kit-standards.md` on `scripts/test-window-title.sh`, which does not say it needs bash or zsh as the user's shell
- [x] 8.2 Add a `security` entry with `/ka:changelog` and verify the file
- [x] 8.3 Commit with `/ka:commit` once the tests of the layers whose files changed pass

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 9.2 Run `/ka:adversarial-review stale-permission-button`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 9.3 Open the pull request with `/ka:commit --pr`
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features stale-permission-button` and verify `ka features-check --strict` exits 0
- [x] 10.2 Run `pnpm --filter server test` and commit with `/ka:commit` once it passes

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at e7563be: the owner declined it; the hub stays on v1.53.0
- [x] 12.2 Ask the owner who reviews the pull request and record the answer
  - The owner took it as good without a manual review (2026-12-23)

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive stale-permission-button -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- The release 1.54.0 waits for this change and for the owner's yes.
