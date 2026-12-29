# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/shared-launch-dialog` from `master` in its own worktree with `/ka:git-worktree create`. Verify: `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the extension's tests and mark which go with the form, which move to `shared/` with their functions (D3) and which stay. Output: one line per file.
  - `browser-extension/src/logic.test.ts`: tests updated in this change. Go with the form (task 6.5): the drop-downs' texts, the load notes, the older hubs' agents and loads, the hand-picked agent. Move to `shared/` (task 4.5): the memory of a place, its key, the memory of the agents and the request. Stay: the card and issue items, the hub's address, the hub's failures and the options page.
- [x] 2.2 Read the server's tests of what the page rests on (`launch-choices`, `dropdown`, `board-rules`, `worktree`, `launch-agents`, `web-cache`, `mascots`). Output: one line per file.
  - `launch-choices.test.ts`: tests up to date; the case of a hub that gives no loads stays, since a client may leave them out.
  - `dropdown.test.ts`, `board-rules.test.ts`, `worktree-base.test.ts`, `launch-agents.test.ts`, `mascots.test.ts`, `ext.test.ts`: tests up to date.
  - `web-cache.test.ts`: tests added in this change (task 3.2).

## 3. The page and its test bench

- [x] 3.1 Delegate this group to `ka-developer`: layers web and server, tasks 3.2 to 3.7, `design.md` (D1, D2, D6, D10) and the spec deltas.
- [x] 3.2 Test first, in the server: the page is never stored and carries its policy, and `index.html` does not. Then `web-cache.ts` and the static files of `index.ts`.
- [x] 3.3 The second entry in Vite, with a page that only posts `ready`. Verify: `pnpm build` leaves both pages, and the hub serves the new one with no session.
- [x] 3.4 Move the reading and writing of the device's settings to `prefsStore.ts`, and add the `.dependency-cruiser.cjs` rule of D2. Verify: an import of `api.ts` two modules away from the entry fails `pnpm boundaries`; it is then removed.
- [x] 3.5 Boot smoke test: start a hub of its own with settings stored in the browser from before, open the panel in Chrome and wait for the list of machines. Verify: theme, folds and widths are the stored ones, a change is kept after a reload, and the console has no error.
- [x] 3.6 The Playwright bench: the test client of another origin, the three browsers and a line for each one skipped. Add the `test` command to `web` in `.claude/ka.json` and run `ka sync`. Install the browsers and WebKit's system libraries on this machine.
- [x] 3.7 Check in the three browsers what rests on the browser: focus on `init`, Escape and one-letter keys that stay in the frame, and the transparent frame with the four combinations of themes. Write the result in the design's context. When one fails, change the decision that rests on it before going on.
- [x] 3.8 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts.

## 4. The launch fields take their data from a source

- [x] 4.1 Delegate this group to `ka-developer`: layers web, server and browser-extension (`logic.ts`), tasks 4.2 to 4.5, `design.md` (D3) and the spec deltas.
- [x] 4.2 Before changing anything, take screenshots of the panel's forms with a hub of its own and an isolated tmux: the task, the automation, the scheduled message and «Nuevo worktree», at 1440 and 390 px in both themes.
- [x] 4.3 Give `useLaunchFields`, `LaunchPlaceFields`, `BaseBranchSelect` and `MachineLoad` their source, and write the panel's. Verify: the screenshots taken again have no different pixel, or each difference is explained in this task.
- [x] 4.4 Add and edit a task, an automation and a scheduled message on that hub. Verify: each keeps its folder, machine, agent and base.
- [x] 4.5 Move the functions of the remembered choice and the request, with their tests, from the extension's `logic.ts` to `shared/launch-dialog.ts`, beside the types of the messages. Verify: the tests pass there, and the extension's pass without them.
- [x] 4.6 Commit the group with `/ka:commit`.

## 5. The dialog

- [x] 5.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), tasks 5.2 to 5.8, `design.md` (D4, D5, D6, D9) and the spec deltas.
- [x] 5.2 Browser tests first, then who may talk: another window, another origin after `init`, a tab of its own, and no request but for its own files.
- [x] 5.3 Browser tests first, then the form: the texts, the fields, what it proposes, the branches with an answer that arrives late, the request with no origin, what it gives to remember and damaged memory.
- [x] 5.4 Browser tests first, then what fails: a refusal keeps the form, an error with a button, and an answer that comes after closing.
- [x] 5.5 Browser tests first, then the look: the theme changed while open, the mascots off, a list near the edge, the sheet on a touch screen, and the panel's stored settings untouched.
- [x] 5.6 Browser tests first, then `list`, `closeList` and Escape once for the list and once for the dialog.
- [x] 5.7 Browser tests first, then the destination mode, with a saved machine that is gone.
- [x] 5.8 Record the conversation of this first version as a sample, and test the page against it, with fields and messages it does not know.
- [x] 5.9 Commit the group with `/ka:commit`.

## 6. The extension shows the page

- [x] 6.1 Delegate this group to `ka-developer`: layer browser-extension, tasks 6.2 to 6.7, `design.md` (D7, D8) and the spec deltas.
- [x] 6.2 Tests first, for what needs no page: the site's theme from its `data-color-mode`, the remembered choice built from `places` and `agents`, what is stored after a task with the data of an older version, and which card of D8 goes with each failure.
- [x] 6.3 Tests first, then the service worker: the openings by key, and the refusal of a key it does not know and of a sender that is not the extension's page.
- [x] 6.4 `shell.html` and `shell.ts`, with the manifest and the build.
- [x] 6.5 `content.ts` opens the shell and says the notices. Its form, its styles and the functions of the form in `logic.ts` go. Verify: the size of `content.js` before and after is written in this task: 120,881 bytes before, 57,804 after.
- [x] 6.6 Check in Chrome with the extension loaded, a hub of its own and a fake agent, on a public Trello board and on a GitHub issue: the scenarios of the `browser-extension` and `trello-launch-dialog` deltas, both themes, an `http://` hub on a private address, the memory of a board kept by the current release, the simulated keys, and `shell.html` shown by the page itself.
- [x] 6.7 Check that the panel's bridge (`panel.js`), the options page and the rest of the service worker still work: one press of «Abrir carpeta» and one saved option.
- [x] 6.8 Audit the messages between the content script, the shell and the service worker, and those of D4: every one has who sends it and who takes it, and none of the old ones is left.
- [x] 6.9 Delegate to `ka-developer`: layers web, server and browser-extension, task 6.10 and what is left of 6.6, `design.md` (D1, D2, D7) and the spec deltas. It comes from 6.6: with a hub on `http://`, the page's files did not load in GitHub.
- [x] 6.10 Tests first, then the page in one file: it asks for nothing but itself and its fonts, its policy is in it and refuses a script of other text, and the hub sends no policy of its own. Verify: `pnpm build` leaves the panel's files as they were, and the dialog opens and adds a task in GitHub with a real hub on `http://` and a private address.
- [x] 6.11 Commit the group with `/ka:commit`.

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: layers web and browser-extension, findings R1-02, R1-03, R1-05 and the nitpick on a title of `keys.spec.ts`, tasks F.3 to F.6, `design.md` (D6, D7) and the spec deltas.
- [x] F.2 R1-01, in the artifacts: the delta of `panel-build`. The code already does it, with its test in `server/src/web-cache.test.ts`. The nitpick on the list of `browser-extension/README.md`.
- [x] F.3 R1-02: the repeats of an Escape held down neither close the dialog nor its list twice, in the page and in `content.ts`. Verify in `web/browser-tests/keys.spec.ts`, failing first.
- [x] F.4 R1-03: the extension adds no entry to the tab's history. Verify in Chrome with the extension loaded: the scenario «The tab's history».
- [x] F.5 R1-05: the two tests that wait a fixed time wait for a later message of the client. Verify: each fails with what it guards taken out.
- [x] F.6 The standards and the README of the extension say nothing of the history entry.
- [x] F.7 Run the test commands of group 7 and commit with `/ka:commit`.

## Fix of round 2

- [x] G.1 Delegate this group to `ka-developer`: layers web and browser-extension, finding R2-01, task G.2, `design.md` (D6) and the delta of `shared-launch-dialog`.
- [x] G.2 R2-01: a press of Escape decides anew what its release does, in `useDialogKeys` and in `onKey` of `content.ts`. Verify in `web/browser-tests/keys.spec.ts`, failing first.
- [x] G.3 Run the test commands of group 7 and commit with `/ka:commit`.

## Fix of round 3

The owner asked on 2026-12-29 for R1-04 in this pull request, and for the presses that GitHub's page loses while it loads.

- [x] H.1 Delegate this group to `ka-developer`: layer browser-extension, finding R1-04, tasks H.2 to H.4, `design.md` (D8, D11) and the delta of `browser-extension`.
- [x] H.2 R1-04: `dialogCard` says that the hub does not admit the browser on a 401 or a 403, with «Abrir opciones». Verify in `logic.test.ts`, failing first.
- [x] H.3 The buttons of GitHub wait for the `react-app` that holds them, or a few seconds. Verify the rule in `logic.test.ts`, failing first, and on github.com in Chrome with the extension loaded: a press at the moment the button appears opens the dialog, in ten loads of ten; the list is built once; the button comes also after GitHub's navigation inside the page.
- [x] H.4 The standards of the extension say why the buttons wait.
- [x] H.5 Run the test commands of group 7 and commit with `/ka:commit`.

## Fix of round 4

- [x] I.1 R4-01: `docs/launch-dialog.md` says that the hub must admit the browser at the frame's address, and that a frame with no `ready` can be a refusal or an older hub too. No layer holds the file: the session writes it. It adds no behaviour, so the deltas do not change.
- [x] I.2 Run the test commands of group 7 and commit with `/ka:commit`.

## Fix of round 5

- [x] J.1 R5-01: with no `ready` in 8 seconds, the example client (`web/browser-tests/client.html`) names the three causes and links to the page, as the guide asks. Verify in `web/browser-tests/fail.spec.ts`, failing first. The session writes it. The example is a document for who writes a client, not a behaviour of twb: the deltas do not change.
- [x] J.2 Run the test commands of group 7 and commit with `/ka:commit`.

## Fix of the owner's trial

The owner tried the dialog on 2026-12-29, said that it works very well and asked for two changes of its look: in the folder and machine drop-downs, the name at the left and the rest at the right.

- [x] K.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), tasks K.2 and K.3, `design.md` (D12) and the delta of `panel-dropdowns`. The deltas of `launch-place`, `task-queue` and `browser-extension` quoted the joined text: the session corrects them.
- [x] K.2 `Select` draws the label and the `detail` apart in the closed drop-down and in the mouse's list too. Verify in `web/browser-tests/look.spec.ts` with the places of both on the screen, failing first, and fix the tests that read the joined text.
- [x] K.3 The web standards say how a `detail` shows.
- [x] K.4 The changelog entry of the dialog, or one of its own for the panel, says it.
- [x] K.5 Run `/ka:update-features shared-launch-dialog` and `ka features-check --strict`.
- [x] K.6 Run the test commands of group 7 and commit with `/ka:commit`.

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 7.2 `pnpm --filter web test`, in the three browsers, and `pnpm --filter web typecheck`.
- [x] 7.3 `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`.
- [x] 7.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass.

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Write `docs/launch-dialog.md` for who writes a client: the messages, the frame's rules, the conditions of the network and the test client as the example.
- [x] 8.2 Run `/ka:update-docs`: in the web standards, the second page, its limits and the source of the launch fields; in the extension's, the shell, and what they say of the form, its colours and the keys; in the server's, the page's policy; in the testing ones, the browser tests.
- [x] 8.3 Update `README.md` and `browser-extension/README.md`.
- [x] 8.4 Record the changelog entry with `/ka:changelog`, with what happens to an extension newer than its hub.
- [x] 8.5 Commit the group with `/ka:commit`.

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 7 again when a file changed, and commit with `/ka:commit` once they pass.
- [x] 9.2 Run `/ka:adversarial-review shared-launch-dialog`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says.
  - Round 1, at 99ef2b19: two REQUIRED (R1-01, R1-02), three suggestions (R1-03 and R1-05 routed to `fix`, R1-04 to `follow-up`) and two nitpicks. All but R1-04 are fixed in «Fix of the review before the pull request», and `/opsx:verify` found nothing to correct after it.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
- [x] 9.4 The scope the owner added on 2026-12-29: run `/opsx:verify` on it.
- [x] 9.5 Rewrite the description of the pull request to that scope.
- [x] 9.6 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`.
  - The fix of the owner's trial, at 30cfee67: approved in a round of `--source human`, with no findings.

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features shared-launch-dialog`.
- [x] 10.2 `ka features-check --strict` exits 0.
- [x] 10.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 7, and commit with `/ka:commit` once they pass.

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite: this step does not apply. The browser tests of `web` need no hub and run in group 7. Record it here.

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 2ba55e04: deployed with the owner's yes on 2026-12-29; the hub answers that it runs it, and serves `/launch-dialog.html` on `https://`.
  - at 4c380c40: deployed with the owner's yes on 2026-12-29, with the drop-downs of the owner's trial.
- [x] 12.2 Give the owner the extension built from the branch, to try it on Trello and GitHub, and the test client, for a phone. Ask who reviews the pull request, and record the answer here.
  - The owner reviews it. First pass on 2026-12-29, at 2ba55e04: it works, with the two changes of «Fix of the owner's trial».
- [x] 12.3 Handle the reviewer's findings until the approval.
  - The owner approved it on 2026-12-29, after trying 4c380c40 on the hub.

## 13. Features check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 `ka features-check --strict` exits 0.

## Workflow follow-up

- Archive, merge on the owner's yes, and the cleanup.
- After the release that has the page, on the owner's yes: tell the session that waits for it the version and the messages as they came out.
