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

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, tasks 4.2 to 4.8, `design.md` and the spec deltas
- [x] 4.2 Test-first, add the rule that says whether a pane's notice is resolved (D3): answered, working again, seen, closed, question turned into permission request, finished with 🤖 from the start, host without a good reading, answered while the notice was prepared
- [x] 4.3 Test-first, pass `about` from `Notifier` and `AgentMessenger`, and from the producers of «Actividad»; none from the Copilot threshold, the test notification and a pane not in the tree (D2)
- [x] 4.4 Test-first, rewrite the text and the buttons of `pushOf()` (D8): short, 1200 characters, 2000 emojis, a text of quotes and backslashes that JSON lengthens, long names of windows, both buttons always
- [x] 4.5 Wire `server/src/index.ts`: `settle` on each host change, on a removed machine, on the messages' change and at start; `openNotices` in the broadcast and in the snapshot; `activitySeen`; `POST /api/push/gone`
- [x] 4.6 Boot smoke test: start the hub with a temporary data folder and an isolated tmux socket, wait for its ready line, call `POST /api/push/gone` without a session (401) and with a malformed body (400), read `openNotices` in the snapshot of `/ws`, and stop it
- [x] 4.7 Audit the payloads: list every producer and consumer of the table «Payloads», the browser extension and the Stream Deck plugin included, and confirm each one was updated or needs nothing
- [x] 4.8 Check that every producer of an «Actividad» notice adds its event before it sends the push (D7)
- [x] 4.9 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 5. The service worker and the panel (web)

- [x] 5.1 Delegate this group to `ka-developer`: layers `web` and `server` (the test of `sw.js`), tasks 5.2 to 5.5, `design.md` and the spec deltas
- [x] 5.2 Test-first in `server/src/service-worker.test.ts`, with the real `web/public/sw.js` (D5, D6): a notice keeps its tag and `at`; a closing push closes that tag's and older ones, not a newer one, and shows nothing; a tap, a button and a swipe report the notice gone; a failed report does not stop the button's action
- [x] 5.3 Add `web/src/notices.ts` (D4): close what `openNotices` leaves out and report it, on a page visible or not; make the effect of `App.tsx` report what it closes
- [x] 5.4 Send `activitySeen` as D7 says
- [x] 5.5 Check in a real Chrome against an isolated hub, with notifications allowed: a question answered in tmux, a message accepted in the panel, «Actividad» opened in a second tab, the hub restarted with a question still waiting, and the test notification that stays
- [x] 5.6 Commit the group with `/ka:commit` once the tests of `server` and the typechecks of `server` and `web` pass

## 6. Fix of the review before the pull request

- [x] 6.1 Delegate this group to `ka-developer`: layers `server` and `web`, findings R1-01 to R1-05, tasks 6.2 to 6.6, `design.md` and the spec deltas
- [x] 6.2 Test-first, keep the notice of a permission request open while its menu is on the pane's screen and the pane shows 🔨, look again every 5 seconds and close it once the menu is gone (D3, R1-01): the menu still there, the menu gone, a screen that cannot be read, a pane that asks again meanwhile, one answered while the notice was prepared, a machine removed while in doubt
- [x] 6.3 Test-first, keep the tmux server's pid in a pane's notice and resolve it when both pids are known and differ (D2, D3, R1-02)
- [x] 6.4 Test-first, send the closing push to both of Google's hosts, compared whole (D5, R1-03)
- [x] 6.5 Test-first, try a closing push again after 1 and 10 minutes when its failure may pass (D5, R1-05): 503 then accepted, no answer, three failures, 403 not tried again, 410 unsubscribes, a newer notice or word that it is gone before the retry
- [x] 6.6 Send `activitySeen` for an event that arrives with the sheet open only at the first sign of the owner on that page (D7, R1-04)
- [x] 6.7 Check in a real Chrome against an isolated hub: 6.2 with a real menu text on the pane, and 6.6 with an event that arrives with «Actividad» open, before and after moving the mouse
- [x] 6.8 Update `server-standards.md` with what the fix changed, and commit the group with `/ka:commit` once the tests of `server` and the typechecks of `server` and `web` pass

## 7. Fix of round 2

- [x] 7.1 Delegate this group to `ka-developer`: layers `server` and `web`, findings R2-01 and R2-02, tasks 7.2 and 7.3, `design.md` and the spec deltas
- [x] 7.2 Test-first in `service-worker.test.ts`, tell the panel's windows when a notice with a time shows, after it shows, and make the panel apply the last list again (D4, R2-01)
- [x] 7.3 Test-first, leave out of `push-notices.json` the entries without the shape of a notice, with a warning, and keep the others (D1, R2-02)
- [x] 7.4 Check 7.2 in a real Chrome against an isolated hub: a notification shown after the list that leaves it out closes before the closing push
- [x] 7.5 Commit the group with `/ka:commit` once the tests of `server` and the typechecks of `server` and `web` pass

## 8. Fix of round 3

- [x] 8.1 Delegate this group to `ka-developer`: layer `server`, finding R1-06, task 8.2
- [x] 8.2 Move the helper `reporting()` that `automations.test.ts`, `rotation.test.ts` and `scheduled.test.ts` repeat to one module of `server/src/fixtures/`, with the same tests passing
- [x] 8.3 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 9. A pane that waits for a permission stays in «Pendientes» (server)

- [x] 9.1 Delegate this group to `ka-developer`: layer `server`, tasks 9.2 to 9.4, `design.md` and the spec deltas
- [x] 9.2 Test-first, keep 💬 in `HostMonitor` while the menu is on screen (D9): menu up, menu gone, screen that cannot be read, first reading after a start with and without a menu, a tmux server that restarted, a pane never published 💬, a pane in two spaces, the window's and the space's state, no transition nor notice of its own, a request told by the kit before the reading, and a menu missing from one reading only
- [x] 9.3 Take the reading of the screen out of `pane-notice.ts` (`PaneNoticeWatch`): the notices follow the published state. Every case of its tests that still applies has its test in `host` or `pane-notice`
- [x] 9.4 Audit who reads a pane's state (`shared/`, `server/`, the panel, the Stream Deck plugin, the browser extension) and confirm each one is right with 💬 where it had 🔨
- [x] 9.5 Check in a real Chrome against an isolated hub, with a real menu text on the pane and the kit's mark at 🔨: «Pendientes» lists it, also after the hub restarts, its notice stays, and both go once the menu is gone
- [x] 9.6 Update `server-standards.md` with `/ka:update-docs` and add the changelog entry with `/ka:changelog`
- [x] 9.7 Commit the group with `/ka:commit` once the tests of `server` and the typechecks of `server` and `web` pass

## 10. Fix of round 4

- [x] 10.1 Delegate this group to `ka-developer`: layer `server`, finding R4-01, task 10.2, `design.md` and the spec deltas
- [x] 10.2 Test-first, keep the permission of a pane across a restart of the hub when its first reading fails or catches the screen without the menu (D9, R4-01): with its notice open, with none, with the notice of another tmux server
- [x] 10.3 Commit the group with `/ka:commit` once the tests and the typecheck of `server` pass

## 11. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 11.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 11.2 Run `pnpm --filter web typecheck` and verify it passes
- [x] 11.3 Run `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`, since both import `shared/`, and verify they pass
- [x] 11.4 Run `ka pr-check --before-review` and fix every failure

## 12. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 12.1 With `/ka:update-docs`, update `docs/dev-standards/server-standards.md` (every push goes through `PushService`, a new notice says what it is `about`, the closing push and why the mute does not hold it back) and `web-standards.md` (the service worker, its test, and `shared/notices.ts` among the shared logic)
- [x] 12.2 Add the changelog entries with `/ka:changelog`, saying that each device needs to open the panel once after the update
- [x] 12.3 Commit the group with `/ka:commit` once the tests of the layers it touched pass

## 13. Review loop
<!-- ka-step: 6 -->

- [x] 13.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 13.2 Run `/ka:adversarial-review push-notices-close-when-resolved`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 13.3 Open the pull request with `/ka:commit --pr`
- [x] 13.4 Verify the scope the owner widened (groups 9 and 10) with `/opsx:verify` and fix what it reports through the artifacts
- [x] 13.5 Rewrite the pull request's description to the new scope with `gh pr edit --body-file`
- [x] 13.6 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 14. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 14.1 Run `/ka:update-features push-notices-close-when-resolved` and verify `ka features-check --strict` exits 0
- [x] 14.2 Run the test commands of the layers the change touches and commit with `/ka:commit` once they pass

## 15. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 15.1 The project has no E2E suite; this step does not apply

## 16. Human review
<!-- ka-step: 9 -->

- [x] 16.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at fbe7f82: deployed on the hub with the owner's yes; the hub answers with that commit
- [x] 16.2 Ask the owner who reviews the pull request and record the answer. What only a real phone shows: both buttons on Android, a notice that closes with the panel closed, and one that closes on an iPhone when the panel opens
  - The owner took it as good after trying it on the hub: on their Android phone, the two buttons and the notice that closes by itself work. Not tried: an iPhone, Firefox, and a real permission with a subagent at work

## 17. features-check before the archive
<!-- ka-step: 10 -->

- [x] 17.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive push-notices-close-when-resolved -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
