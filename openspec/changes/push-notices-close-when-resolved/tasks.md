# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/push-notices-close-when-resolved` from `master` in its own worktree with `/ka:git-worktree create`. There is no GitHub issue, so the name carries no number

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `push.test.ts`, `notifications.test.ts`, `agent-messenger.test.ts`, `gemini-watch.test.ts`, `worktree-remove.test.ts` and `copilot.test.ts` of `server/src/`, and write one line per module: up to date, or updated in this change. The test «the push offers «Aceptar» only when its body shows the whole text» is outdated by the delta
  - `push.test.ts`: up to date; the cases of the open notices and the closing push are added
  - `notifications.test.ts`: up to date; the state each notice depends on is added
  - `agent-messenger.test.ts`: updated in this change (the test above); the rest up to date
  - `gemini-watch.test.ts` and `worktree-remove.test.ts`: up to date; what each push depends on is added
  - `copilot.test.ts`: up to date

## 3. The open notices and the closing push (server, shared)

- [x] 3.1 Delegate this group to `ka-developer`: layer `server` (`shared/` included), tasks 3.2 to 3.7, `design.md` and the spec deltas
- [x] 3.2 Add the types of «Payloads» to `shared/types.ts`
- [x] 3.3 Test-first, add `resolvedNotices()` in `shared/notices.ts` (D4): resolved, still open, newer than the list, without `at`
- [x] 3.4 Test-first, add `OpenNotices` in `server/src/open-notices.ts` (D1): an `at` that always grows, an endpoint that moves to a newer notice of the tag and one that stays in the earlier, a record nobody accepted, a removed endpoint, the list after a restart, a file that cannot be read
- [x] 3.5 Test-first, make `PushService.send()` record what has `about` and send its `at`; one without `about`, or held back by the mute or the quiet schedule, leaves no record (D2)
- [x] 3.6 Test-first, add `settle()` and the closing push (D3, D5): only Google's endpoints that got the notice, the 2 seconds, a new notice inside them, the headers, the mute and the quiet schedule, and one tag's pushes to one endpoint in order when the first is slow, without holding the other endpoints
- [x] 3.7 Test-first, take out of a record the endpoint that says the notice is gone (D6), before and after it is resolved, and not when that endpoint got a newer one
- [x] 3.8 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 4. Producers, resolution and wiring (server)

- [ ] 4.1 Delegate this group to `ka-developer`: layer `server`, tasks 4.2 to 4.8, `design.md` and the spec deltas
- [ ] 4.2 Test-first, add the rule that says whether a pane's notice is resolved (D3): answered, working again, seen, closed, question turned into permission request, finished with 🤖 from the start, host without a good reading, answered while the notice was prepared
- [ ] 4.3 Test-first, pass `about` from `Notifier` and `AgentMessenger`, and from the producers of «Actividad»; none from the Copilot threshold, the test notification and a pane not in the tree (D2)
- [ ] 4.4 Test-first, rewrite the text and the buttons of `pushOf()` (D8): short, 1200 characters, 2000 emojis, a text of quotes and backslashes that JSON lengthens, long names of windows, both buttons always
- [ ] 4.5 Wire `server/src/index.ts`: `settle` on each host change, on a removed machine, on the messages' change and at start; `openNotices` in the broadcast and in the snapshot; `activitySeen`; `POST /api/push/gone`
- [ ] 4.6 Boot smoke test: start the hub with a temporary data folder and an isolated tmux socket, wait for its ready line, call `POST /api/push/gone` without a session (401) and with a malformed body (400), read `openNotices` in the snapshot of `/ws`, and stop it
- [ ] 4.7 Audit the payloads: list every producer and consumer of the table «Payloads», the browser extension and the Stream Deck plugin included, and confirm each one was updated or needs nothing
- [ ] 4.8 Check that every producer of an «Actividad» notice adds its event before it sends the push (D7)
- [ ] 4.9 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 5. The service worker and the panel (web)

- [ ] 5.1 Delegate this group to `ka-developer`: layers `web` and `server` (the test of `sw.js`), tasks 5.2 to 5.5, `design.md` and the spec deltas
- [ ] 5.2 Test-first in `server/src/service-worker.test.ts`, with the real `web/public/sw.js` (D5, D6): a notice keeps its tag and `at`; a closing push closes that tag's and older ones, not a newer one, and shows nothing; a tap, a button and a swipe report the notice gone; a failed report does not stop the button's action
- [ ] 5.3 Add `web/src/notices.ts` (D4): close what `openNotices` leaves out and report it, on a page visible or not; make the effect of `App.tsx` report what it closes
- [ ] 5.4 Send `activitySeen` as D7 says
- [ ] 5.5 Check in a real Chrome against an isolated hub, with notifications allowed: a question answered in tmux, a message accepted in the panel, «Actividad» opened in a second tab, the hub restarted with a question still waiting, and the test notification that stays
- [ ] 5.6 Commit the group with `/ka:commit` once the tests of `server` and the typechecks of `server` and `web` pass

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [ ] 6.2 Run `pnpm --filter web typecheck` and verify it passes
- [ ] 6.3 Run `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`, since both import `shared/`, and verify they pass
- [ ] 6.4 Run `ka pr-check --before-review` and fix every failure

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [ ] 7.1 With `/ka:update-docs`, update `docs/dev-standards/server-standards.md` (every push goes through `PushService`, a new notice says what it is `about`, the closing push and why the mute does not hold it back) and `web-standards.md` (the service worker, its test, and `shared/notices.ts` among the shared logic)
- [ ] 7.2 Add the changelog entries with `/ka:changelog`, saying that each device needs to open the panel once after the update
- [ ] 7.3 Commit the group with `/ka:commit` once the tests of the layers it touched pass

## 8. Review loop
<!-- ka-step: 6 -->

- [ ] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [ ] 8.2 Run `/ka:adversarial-review push-notices-close-when-resolved`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [ ] 8.3 Open the pull request with `/ka:commit --pr`
- [ ] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 9.1 Run `/ka:update-features push-notices-close-when-resolved` and verify `ka features-check --strict` exits 0
- [ ] 9.2 Run the test commands of the layers the change touches and commit with `/ka:commit` once they pass

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 10.1 The project has no E2E suite; this step does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [ ] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 11.2 Ask the owner who reviews the pull request and record the answer. What only a real phone shows: both buttons on Android, a notice that closes with the panel closed, and one that closes on an iPhone when the panel opens

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 12.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive push-notices-close-when-resolved -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
