# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `bugfix/silence-every-notice-while-present` from `master` in its own worktree with `/ka:git-worktree`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of `push`, `connections`, `notifications`, `agent-messenger`, `agent-launcher`, `automations`, `scheduled`, `rotation`, `copilot-usage`, `gemini-watch` and `worktree-remove`, and their fixtures, and write one line per module under this task
  - `connections`: updated in this change (`pushRoute()` takes whether the app shows the notice)
  - `push`: updated in this change; the tests that pass recipients to `send()` choose them through the route source
  - `notifications`: updated in this change; what they check of the recipients moves to `push`, and the reasons of `/api/notify` and the order of the checks stay
  - `agent-messenger`, `automations`, `scheduled`, `rotation`, `gemini-watch`, `worktree-remove` and the fixture `activity-report`: up to date in what they check (the notice, its `about`, its entry first); only the signature of their recorded `send()` changes
  - `agent-launcher`: updated in this change; it asserts that `evenWhenQuiet` is not passed, an option that goes away
  - `copilot` (it holds the tests of `copilot-usage`): up to date; the case with the app in view is added in the table of origins
  - no test covered who gets a notice other than a pane's: that is the missing case
- [x] 2.2 Run `ka review-rounds escape` on a line that holds the bug, before the fix changes it
  - E01: `server/src/agent-messenger.ts:593`, let through by PR #247
- [x] 2.3 Write the question a reviewer would have needed into `docs/dev-standards/server-standards.md` with `/ka:update-docs`

## 3. One rule for every notice

- [x] 3.1 Delegate this group to `ka-developer`: layers `server` and `web`, tasks 3.2 to 3.7, `design.md` and the spec deltas
- [x] 3.2 Test first: `pushRoute()` takes whether the app shows the notice (D2): in view and shown, in view and not shown, hidden, with no subscription, several devices at once
- [x] 3.3 Test first: `PushService` applies the rule (D1, D4, D5): recipients, `held()`, the order of the reasons, the fallback under one record and none for a resolved notice, and the log lines; `test()` follows no rule (D3)
- [x] 3.4 `Notifier` loses its copy of the rule and asks `held()` before reading the pane and after waiting for its menu (D5), and `/api/notify` keeps its reasons
- [x] 3.5 Test first: a table of every origin (a pane's question, permission and finished turn, a pane not found, an agent's message, an agent's launch, an automation, a scheduled message, an account switch, a Copilot threshold, a Gemini limit, a pending `agy` restart, a worktree not deleted), run through its real sender with a real `PushService` and `ConnectionRegistry`, for each case: nobody present, present with the app in view, present with it hidden and notifications on, present with no notifications there. The Copilot threshold is sent once across later readings
- [x] 3.6 Say in the description of «Silenciar mientras lo uso» (`Settings.tsx`) that, with the app in view, only what the app does not show arrives
- [x] 3.7 Verify the touched test files, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass
- [x] 3.8 Boot smoke test: start a hub with its own data folder, port, HOME and tmux socket, wait for its ready line, call `POST /api/push/test`, and stop it. Write under this task what was seen
  - Hub of its own (own folder, port, HOME and tmux socket, no machines): ready line at the first try, `POST /api/push/test` answers `sent: 0` without subscriptions, and with one whose service refuses the connection it tries it and logs the failure. Hub stopped
- [x] 3.9 Commit the group with `/ka:commit` once its test files pass

## 4. The live presence

- [x] 4.1 Review `web/src/presence.ts`, the resending on reconnection in `web/src/ws.ts` and `visible` and `pushEndpoint` per connection in `server/src/connections.ts`, with several devices at once, and write under this task whether there is a bug. It is fixed in group 7
  - A bug, from reading the code: each tab runs its own detector and nothing tells the others that the setting changed (`presence.ts` acts on its own tab only, and no code listens to the browser's storage). Turned off in one tab, another tab of the same browser that had it on keeps reporting the owner, so notices stay silenced until that tab reloads. Turned on in one, the others do not report until they reload: with one of those in view and the first hidden, the notice goes to the computer instead of being held back
  - A limit, not new: a computer that is suspended without closing its connection counts as attended until the heartbeat cuts it, up to a minute. A notice of that minute is not sent to the phone when the app was in view, and stays in «Pendientes» or «Actividad»
  - Right: the view, the presence and the endpoint are sent again on each reconnection; a connection that closes takes its presence and its endpoint with it; several devices, two tabs of one browser included, are read together

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, tasks 5.2 to 5.4 (findings R1-01, R1-02 and the nitpick about the log), `design.md` and the spec deltas
- [x] 5.2 Test first (R1-01): `send()` asks `held()` again before the second sending: muted, quiet schedule or app in view meanwhile, nothing goes to the other devices
- [x] 5.3 Test first (R1-02): `held(title, about)` and `send()` work out from `about` whether the app shows the notice (D2), so a finished turn whose pane shows 🤖 goes to the owner's device with the app in view. Add that origin to the table of `push-presence.test.ts`
- [x] 5.4 Test first: the log line of a notice sent only where the owner is names every device chosen
- [x] 5.5 Modify the requirements of other capabilities that promise a push whatever the owner's presence (R1-03), and list the capabilities in `proposal.md`
- [x] 5.6 Bring the line about `about` of `docs/dev-standards/server-standards.md` to D2
- [x] 5.7 Commit the group with `/ka:commit` once the full test commands of `server` and `web` pass
  - `web`: 1120 pass, 14 skipped. `server`: 3746 of 3748 pass; the two others are intermittent and not of this change: the one of 9.1 and one of `gemini-accounts.test.ts` (Issue #237), which passes when run again

## 6. Fix of round 2

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, tasks 6.2 and 6.3 (finding R2-01), `design.md` and the spec deltas
- [x] 6.2 Test first (R2-01): `PushService` takes a required `machine(id)` with the machine's current reading (D2), and a pane whose machine has no good reading does not count as shown by the app. Add that origin to the table of `push-presence.test.ts`
- [x] 6.3 Replace `resolvedPane` with that reading, in `PushService`, `index.ts` and the tests
- [x] 6.4 Bring the line about `about` of `docs/dev-standards/server-standards.md` to D2
- [x] 6.5 Boot smoke test with an isolated hub: the constructor of `PushService` changes
  - Ready line printed; `POST /api/push/test` answers without subscriptions and with one whose service refuses the push
- [x] 6.6 Commit the group with `/ka:commit` once the full test commands of `server` and `web` pass
  - `server`: 3754 of 3755 pass; the other is the intermittent one of 9.1. `web`: 1119 of 1120 pass, 14 skipped; the other, a click of `fail.spec.ts` that timed out in Chromium with the machine loaded, passes 12 times out of 12 in each browser. This change does not touch what it tests

## 7. One setting for every tab of the browser

The owner widened the scope after the review of the rest: the bug of 4.1 is fixed here.

- [x] 7.1 Run `ka review-rounds escape` on the line that holds the bug, before the fix changes it
  - E02: `web/src/presence.ts:60`, from the first commit of the repository, with no pull request
- [x] 7.2 Write the question a reviewer would have needed into `docs/dev-standards/web-standards.md` with `/ka:update-docs`
- [x] 7.3 Delegate this group to `ka-developer`: layer `web`, tasks 7.4 to 7.7, `design.md` (D7, D8) and the spec deltas of `push-notifications` and `settings-screen`
- [x] 7.4 Test first, with two tabs of one browser context: turned off in one, the other tells the hub that nobody is there and shows the switch off; turned on in one, the other starts to tell the hub and shows the switch on, with no request for permission of its own (D8)
- [x] 7.5 Test first (D7): a tab writes only the settings it changed, over what the storage holds, and writes nothing when it takes in the change of another
  - Added while reviewing the group: a change the storage refused (full) goes with the next one, seen failing in the three browsers
- [x] 7.6 Test first: turned off, in the same tab or in another, while the detector is still starting, the tab stays off, tells the hub nothing and shows no error
- [x] 7.7 Test first: a tab with the setting on and no permission starts when the browser grants it, and stops when the browser takes it away
- [x] 7.8 Commit the group with `/ka:commit` once the test files it touched pass
  - `presence-tabs.spec.ts`, three times: 51 pass and 48 are skipped, those of the detector in Firefox and WebKit, which have no Idle Detection API. Chromium runs the real one

## 8. Fix of round 4

- [x] 8.1 Delegate this group to `ka-developer`: layer `web`, task 8.2 (finding R4-01), `design.md` (D7) and the spec delta of `settings-screen`
- [x] 8.2 Test first (R4-01): turned off in a tab whose storage refuses the change, the silence stays off in it when another tab changes another setting
- [x] 8.3 Commit the group with `/ka:commit` once the full test commands of `web` pass
  - 1138 pass, 32 skipped, typecheck clean. The new test failed three times out of three before the fix

## 9. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 9.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
  - Typecheck clean. 3737 of 3738 tests pass, in two runs. The other one, «every finished turn of a session's window counts as seen…» of `task-seen.test.ts`, is intermittent and not of this change: on a loaded machine it fails 12 of 20 times on the code of `master` too. `markTurnsSeen()` (`actions.ts`) waits a fixed 300 ms for the kit to turn the marks (Issue #278)
  - Again on the wider scope with `master` merged (PR #277): 3755 of 3755 pass, typecheck clean, and an isolated hub starts and answers `POST /api/push/test`
  - At `748a391d`, with `master` merged again (PR #276, PR #282 and PR #283): 3844 of 3844 pass, typecheck clean
- [x] 9.2 Run `pnpm --filter web test` and `pnpm --filter web typecheck` and verify they pass
  - 1120 browser tests pass, 14 skipped. Typecheck clean
  - Again on the wider scope with `master` merged: 1137 browser tests pass, typecheck clean
  - At `748a391d`, with `master` merged again: 1192 browser tests pass, typecheck clean
- [x] 9.3 Run `ka pr-check --before-review` and fix every failure

## 10. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 10.1 With `/ka:update-docs`, bring the two conventions about pushes in `docs/dev-standards/server-standards.md` to the new `send()`, `held()` and `test()`
- [x] 10.2 Add the changelog entry with `/ka:changelog`
- [x] 10.3 Commit the group with `/ka:commit` once the tests of the touched layers pass
- [x] 10.4 With `/ka:update-docs`, bring `docs/dev-standards/web-standards.md` to D7 and D8, and the changelog entry to the wider scope
- [x] 10.5 Commit the group with `/ka:commit` once the tests of the touched layers pass

## 11. Review loop
<!-- ka-step: 6 -->

- [x] 11.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 11.2 Run `/ka:adversarial-review silence-every-notice-while-present`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
  - Round 1, at `b5105df`: 3 REQUIRED and 1 NITPICK, all fixed in group 5
- [x] 11.3 Open the pull request with `/ka:commit --pr`
- [x] 11.4 Run `/opsx:verify` on the wider scope (group 7) and fix what it reports through the artifacts
  - No findings: each scenario of the two new requirements has its code and its browser test
- [x] 11.5 Rewrite the description of the pull request to the wider scope
- [x] 11.6 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - Round 1 on the pull request, at `39f72cf8`: 1 REQUIRED, fixed in group 6. Round 2, at `2b4eb7f4`: no findings, the gate passes. No suggestions, so there is no follow-up to offer from the rounds
  - Scope widened with `ka review-rounds reset`. Round 4, full, at `aaed73ca`: 1 REQUIRED, fixed in group 8
  - Round 5, incremental, at `9b73ffd8`: approved with no findings, R4-01 fixed. The gate passes and there are no follow-ups to offer

## 12. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 12.1 Run `/ka:update-features silence-every-notice-while-present` and verify `ka features-check --strict` exits 0
- [x] 12.2 Run the test commands of the touched layers and commit with `/ka:commit` once they pass

## 13. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 13.1 The project has no E2E suite; this step does not apply

## 14. Human review
<!-- ka-step: 9 -->

- [x] 14.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 9b73ffd8: declined by the owner, who will try this pull request together with PR #276 and PR #280 in a single deploy
- [x] 14.2 Ask the owner who reviews the pull request and record the answer
  - The owner tried it on the hub and took it as good, with no manual review of the code

## 15. features-check before the archive
<!-- ka-step: 10 -->

- [x] 15.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive silence-every-notice-while-present -y`, `ka pr-check --archived`, commit the archive moves, merge with squash on the owner's yes, the harness feedback and the post-merge actions.
