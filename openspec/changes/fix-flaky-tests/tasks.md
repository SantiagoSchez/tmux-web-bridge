# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/fix-flaky-tests` from `master` in its own worktree
  - Created with `/ka:git-worktree`, from `master` at 83de1c13

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [ ] 2.1 Read the tests of `actions.ts`, `gemini-accounts.ts`, `files.ts`, the browser tests of the board, of what goes back and of the vocabulary, and `test-spaces.sh` and `test-window-title.sh`, and write one line per module: up to date, or updated in this change
- [x] 2.2 Reproduce each failure before any change, with and without load, and write the counts in `design.md`
  - The table of `design.md`: two not reproduced (`files.test.ts` and `board-back.spec.ts`), three only by forcing the moment they need

## 3. Server: marks, logins and files

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.6, `design.md` (D1 to D4) and the spec deltas of `gemini-accounts` and `task-board`
- [x] 3.2 Test first, in `task-seen.test.ts`: with a kit that takes more than a second to turn the mark, the card goes to «En reposo» after the press and the machine is read once the mark is turned. Verify it fails, then run `focus` in the foreground and remove `FOCUS_MS` (D1), and verify the whole file passes
  - red: with a slow kit the mark was still ✅ when the hub read the machine; with a kit that fails, 200 instead of 502. 20 of 20 with load, 10 of 10 without
- [x] 3.3 Test first, in `gemini-accounts.test.ts`: a reading that began before the switch's write and ends after it; a pane that changes while the switch is being written; the old agy writing its login within the first minute after such a switch. Verify they fail, then write D2, and verify they pass
  - red: the login written twice instead of once (three times with two switches that overlap), and the old account taken from the older reading
- [x] 3.4 Test first, in `gemini-accounts.test.ts`: the last agy closes while the rewrite is held back by the minute, and the next look completes the switch; a login that cannot be read leaves nothing pending. Verify they fail, or see them fail with a mutation when they already pass, then write D3, and verify they pass
  - red: the switch ended with the rewrite held back; the login that cannot be read already passed, and fails when only the account read counts
- [x] 3.5 In `gemini-accounts.test.ts`, replace the fixed waits by the end of the job they stand for, and see each rewritten test fail with its behaviour removed
  - each rewritten test seen failing with its behaviour removed. 20 of 20 with load, 10 of 10 without; after the last changes of `gemini-accounts.ts` (a failed write has the machine read again, seen red), 10 of 10 with load and 5 of 5 without
- [x] 3.6 In `files.test.ts`, slow the fake tool between the creation of its log and its writing and see the test fail as the issue says; then move the whole log into place (D4), and verify it passes with the same delay
  - red: 0.3 s between the creation of the log and its writing fail 4 tests with an empty input, as in the issue; with the fix and the same delay, 54 of 54. 20 of 20 with load, 10 of 10 without
- [x] 3.7 Commit the group with `/ka:commit` once its test files pass

## 4. Web: the focus and the Escape of what opens

- [x] 4.1 Delegate this group to `ka-developer`: layer `web`, tasks 4.2 to 4.5, `design.md` (D5) and the spec delta of `keyboard-shortcuts`
- [x] 4.2 Test first, in a browser test with the effects that wait for the paint held back: Escape right after the search and after the «Más» menu show, a word typed right after the search shows, a text written in the detail of a task right after it shows, and one Escape with a dialog over the settings. Verify they fail in the three engines, or see them fail with a mutation when they already pass
  - 14 tests in `overlays-keyboard.spec.ts` and one in `talk.spec.ts`; each seen red in the three engines, on the code before the change or with a mutation, but the one of `talk.spec.ts`, seen in Chromium
- [x] 4.3 Move the listeners and the focuses of D5 to layout effects, and verify the tests of 4.2 pass in the three engines
  - 20 repetitions of each test in each engine: 900 of 900 without load. With load (250 % of CPU, 3 loops), 898 of 900: one failure was the test pressing while the list of folders arrived, fixed in the test; the other, in WebKit, ran out of time on the press that opens the card and was not seen again in 80 more with load
- [x] 4.4 Look for a layer that an Escape handled below the window opens, and test that the same Escape does not close it (D5)
  - None exists, so there is no guard and no test. The search found another bug, fixed here: one Escape closed a dialog and the settings under it once the screen had turned
- [x] 4.5 Verify the existing browser tests of the board, of what goes back, of the vocabulary and of the menus pass in the three engines
- [x] 4.6 Commit the group with `/ka:commit` once its test files pass

## 5. Web: tests that measure too early

- [x] 5.1 Delegate this group to `ka-developer`: layer `web`, tasks 5.2 to 5.4 and `design.md` (D6 and D7)
- [ ] 5.2 In `board-messages.spec.ts`, force the card to move to its column during the measure of the rows and see the test fail as it did in Firefox; then locate the card in «Te esperan», and do the same in every test of the file with that race
- [ ] 5.3 In `board-messages.spec.ts`, see the envelope's tests fail with the page held past the product's times; then move the clock from every test of the envelope (D6), and see them fail with the behaviour each one checks removed from the product
- [ ] 5.4 In the helper that opens the drawer, wait for the end of the slide (D7), and verify `board-back.spec.ts` passes
- [ ] 5.5 Commit the group with `/ka:commit` once its test files pass

## 6. Host kit: the scripts that test the spaces

- [x] 6.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 6.2 to 6.6 and `design.md` (D8 and D11)
- [ ] 6.2 Force the folder that vanishes while `find` walks and see the script stop; then count the marks without depending on it, in `test-spaces.sh` and `test-window-title.sh`, and see the checks of «nothing ran» fail with a mark left on purpose
- [ ] 6.3 Put fakes of `claude` and `agy` first in the `PATH` of every pane of `test-spaces.sh`, and verify no real agent starts
- [ ] 6.4 Replace each fixed wait that stands for a condition by the wait for it, and verify the script passes with load
- [ ] 6.5 In `test-window-title.sh`, check that the hook returns before the hub answers with a fake hub that holds its answer until the hook is back, count the watchers of a pane without the subshells of each one, and give the input of a hook that may leave without reading it in a way that cannot end in SIGPIPE, in every script of the kit's tests with that pattern; see each check fail with its behaviour broken
- [ ] 6.6 Test first, in `test-window-title.sh` with the slow `mkdir` of the lock's spy, that the lock of a dead process is taken before the wait ends; then write D11
- [ ] 6.7 Commit the group with `/ka:commit` once its test files pass

## 7. Repeat every test, with and without load

- [ ] 7.1 Run each test of the table of `design.md` many times, without load and with the load that made it fail, and write the counts under this task
- [ ] 7.2 Run the whole suites of `server`, `web` and `host-kit` with load, and fix in this change any other flaky test that shows up, with its cause in `design.md`
- [x] 7.3 Delegate to `ka-developer`, layer `server`, D9 and the spec delta of `space-list`: test first, in `host-refresh.test.ts`, `host-permission.test.ts` and `host-offline.test.ts`, that a list cut short changes nothing, keeps the permission notices, and counts as a failed poll after a minute; then write D9. In `task-replies.test.ts`, start once the hub has its reading, and make the tests that count readings of a pane hold whatever the machine takes; share a reading of a question while it runs, test first in `answers.test.ts` (D10). In `host-refresh.test.ts`, move the clock in the test of the reads asked for soon
  - Seen failing: a cut line («up to some field», «empty», the first and the last one) ended the window; `['ok', undefined]` instead of the error after a minute; two line breaks in a folder's name, and the shell's text before the list, stopped the readings; `task-replies` read 5 and 4 times instead of 3; a running question was read twice
  - `host-offline`, `host-refresh` and `host-permission`: 5/5 with load and 3/3 without, before the shell's text was left out. `task-replies`: 5/5 without load. With `answers` and `host`, 266 pass on the final code
  - Left as it was: a machine whose shell prints only empty lines reads as one that cuts its lists, since nothing tells them apart
- [ ] 7.4 Commit what 7.2 and 7.3 change with `/ka:commit` once its test files pass

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [ ] 8.2 Run `pnpm --filter web test` and `pnpm --filter web typecheck` and verify they pass
- [ ] 8.3 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [ ] 8.4 Run `ka pr-check --before-review` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [ ] 9.1 With `/ka:update-docs`, write the rule of D5 in `web-standards.md` and, where no document asks it yet, the waits that a test may not use, and bring up to date whatever the change made stale
- [ ] 9.2 Add the changelog entry with `/ka:changelog`
- [ ] 9.3 Commit the group with `/ka:commit`

## 10. Review loop
<!-- ka-step: 6 -->

- [ ] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [ ] 10.2 Run `/ka:adversarial-review fix-flaky-tests`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [ ] 10.3 Open the pull request with `/ka:commit --pr`
- [ ] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 11.1 Run `/ka:update-features fix-flaky-tests` and verify `ka features-check --strict` exits 0
- [ ] 11.2 Run the test commands of the touched layers and commit with `/ka:commit` once they pass

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [ ] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 13.2 Ask the owner who reviews the pull request and record the answer

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive fix-flaky-tests -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
