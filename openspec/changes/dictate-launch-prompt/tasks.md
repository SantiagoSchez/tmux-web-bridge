# Tasks: dictate the prompt when launching an agent

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the worktree `feature/287-dictar-el-prompt-al-lanzar-un-agente` from `master` with `/ka:git-worktree create`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 server: read `live-dictation.test.ts`, `dictation.test.ts`, `ext.test.ts`, `auth.test.ts`, `access-tokens.test.ts` and `launch-dialog.test.ts`. Write one line per file here: up to date, or what this change updates.
  - `live-dictation.test.ts`: up to date for a pane, and stays as it is; the text target gets its tests in 3.3.
  - `dictation.test.ts`: up to date.
  - `ext.test.ts`: up to date; what the targets offer to dictate is added in 3.6.
  - `auth.test.ts`: up to date; the scope of `/ws/ext/dictate` is added in 3.5.
  - `access-tokens.test.ts`: up to date; the permit is added in 3.4.
  - `launch-dialog.test.ts`: up to date; no rule of the remembered choice changes.
- [x] 2.2 web: read `talk.spec.ts`, `one-file.spec.ts`, `form.spec.ts`, `keys.spec.ts`, `compat.spec.ts`, `fail.spec.ts` and `look.spec.ts` of `web/browser-tests/`. Write one line per file here. Two are known to change: `talk.spec.ts` («asks for nothing but itself and its fonts») and `one-file.spec.ts` (the policy). `conversations/v1.json` is not edited.
  - `talk.spec.ts`: «asks for nothing but itself and its fonts» stays for a dialog with no dictation; 6.2 adds what one with a dictation asks for.
  - `one-file.spec.ts`: two tests change in 6.2. «runs no script […] not even a file of the hub» takes `/dictation-worklet.js` as its refused file, and «connects to nothing, the hub it comes from included» is no longer true.
  - `form.spec.ts`, `fail.spec.ts` and `look.spec.ts`: up to date.
  - `keys.spec.ts`: up to date; Escape during a dictation is added in 6.5.
  - `compat.spec.ts`: up to date; a second sample is added in 6.6.
- [x] 2.3 browser-extension: read `logic.test.ts`. Write its line here.
  - `logic.test.ts`: up to date; that the dictation is passed on is added in 7.2.

## 3. The hub dictates to text

- [x] 3.1 Delegate this group to `ka-developer`: layers server, tasks 3.2 to 3.7, `design.md` (D1 to D6) and the spec deltas.
- [x] 3.2 Move the pane's part of `LiveDictation` behind its target (D1). Verify: `live-dictation.test.ts` passes with no change.
- [x] 3.3 Tests first in `live-dictation.test.ts`, then the text target: the phrases in order, the cleanup with the `context` of `stop`, fewer than four words, the cleanup that fails or takes too long, a discard during the cleanup, and «Enviar al terminar» on with nothing sent to any pane. `context` goes in `DictateClientMessage`.
- [x] 3.4 Tests first in `access-tokens.test.ts`, then the permit in `AccessTokenStore` (D3): the same one for a token after the store is loaded again from its file, another for another token, none for a read-only one, refused once its token is revoked and accepted years later with the injected clock. Then the sockets closed when the token is revoked.
- [x] 3.5 Tests first in `auth.test.ts`, then the scope of `/ws/ext/dictate` in `bearerScope` and the pure function that reads the permit from the subprotocol header, with the paths and the headers that matter. The `onRequest` hook, which has no test of its own, calls them. Task 3.7 checks it.
- [x] 3.6 Tests first in `ext.test.ts`, then what `GET /api/ext/targets` offers as `ExtTargets.dictation` (dictation on, off, and a read-only token), which `GET /api/targets` does not have. Then `to=text` in `/ws/dictate`, and `/ws/ext/dictate` with the subprotocol of D4.
- [x] 3.7 Boot smoke test: start a hub of its own with an isolated `TMUX_TMPDIR`, `TMUX` unset and `LOG_LEVEL=info`, and wait for its ready line. With the password and with the Tailscale method, open `/ws/ext/dictate` with a permit, with an invented one and from another origin, and present the permit to `/ws/dictate`, `/ws/term` and a route under `/api/`. Restart it and open the first again. Then stop it. Verify: only the first is accepted, before and after the restart, and the permit is not in the log.
- [x] 3.8 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts.

## 4. One recorder for panes and fields

- [x] 4.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), tasks 4.2 to 4.5, `design.md` (D9, D10) and the spec deltas.
- [x] 4.2 Before the split, write browser tests of today's dictation into a pane, which has none: hold and tap modes, the shortcut, Escape, the ring, a refusal of the hub and a lost connection. They use a fake microphone in the three browsers; the test of the sound frames says in its output that it is skipped in Firefox, which runs no audio graph without a sound device. Verify: each fails with what it guards taken out.
- [x] 4.3 Split `web/src/dictation.ts` into `recorder.ts` and the panel's part, and give `MicButton` its target. Verify: the tests of 4.2 pass with no change, and `pnpm boundaries` passes.
- [x] 4.4 Tests first in `server/src/prompt-dictation.test.ts`, then `shared/prompt-dictation.ts` (D10): begin, phrase, edit and finish, with the texts of the scenarios of `prompt-dictation`, an edit before, inside and after the range, and repeated characters at its edges.
- [x] 4.5 The field target and its hook, on a controlled `<textarea>`: the cursor, the text that the form changes by itself, and a press of the 🎤 that leaves the phone's keyboard as it was.
- [x] 4.6 Commit the group with `/ka:commit`.

## 5. The panel's forms

- [x] 5.1 Delegate this group to `ka-developer`: layers web, tasks 5.2 to 5.5, `design.md` (D11, D12, D13) and the spec deltas.
- [x] 5.2 Browser tests first, then the 🎤 beside the label of the prompt in `LaunchFields.tsx`, `NewTask.tsx` and `Dialogs.tsx` («Nuevo worktree»). Verify: it is there with dictation on and absent with it off in the five forms, and at 390 px it covers no text.
- [x] 5.3 Browser tests first, then the keys (D11): the shortcut with a form over a window, two forms, back to the window, and Escape that discards and leaves the sheet and the task's detail open.
- [x] 5.4 Browser tests first, then the wait (D12): the buttons and Ctrl+Enter while recording and while finishing, and the microphone released when the form closes.
- [x] 5.5 Browser tests first, then what fails: microphone blocked, connection lost, model downloading, cleanup failed, and the dictated text changed. The form keeps its text in all of them.
- [x] 5.6 Commit the group with `/ka:commit`.

## 6. The shared dialog

- [x] 6.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), tasks 6.2 to 6.7, `design.md` (D3, D4, D6, D7, D11 to D13) and the spec deltas.
- [x] 6.2 Browser tests first in `one-file.spec.ts` and `talk.spec.ts`, then the policy of `one-file.ts` (`script-src` with `'self'`, `connect-src 'self'`). Verify: an inline script of other text is still refused, and the dialog asks for nothing but itself and its fonts until the owner dictates.
- [x] 6.3 Browser tests first, then `init.microphone` in `shared/launch-dialog.ts` and the three conditions of D7: each one missing leaves no 🎤 and no shortcut, and so does the destination mode.
- [x] 6.4 Browser tests first, then dictating in the dialog: the phrase at the cursor and after the item's text, the cleaned text, the recording mode and the shortcut of `targets`, the task added through the client, and the permit sent only as subprotocol.
- [x] 6.5 Browser tests first in `keys.spec.ts` and `fail.spec.ts`, then Escape (recording, held down, then once more to close), Ctrl+Enter while it finishes, the frame removed while recording, and the notices under the prompt, with the revoked access token.
- [x] 6.6 The example client `client.html` lets the dialog use the microphone and says so. Record a conversation of this version as a new sample beside `v1.json`. Verify: `compat.spec.ts` passes with both.
- [x] 6.7 Correct the comment of the rule `launch-dialog-reaches-the-panel-session-or-storage`. Verify: `pnpm boundaries` passes, and fails with an import of `api.ts` from `recorder.ts`, which is then removed.
- [x] 6.8 Commit the group with `/ka:commit`.

## 7. The extension

- [x] 7.1 Delegate this group to `ka-developer`: layers browser-extension, tasks 7.2 to 7.4, `design.md` (D7, D8) and the spec deltas.
- [x] 7.2 Test first in `logic.test.ts`: `dialogContext` passes `targets.dictation` on as it came.
- [x] 7.3 `allow="microphone *"` in `content.ts`, `allow="microphone"` and `microphone: true` in `shell.ts`. Verify: the built manifest has the same permissions as before.
- [x] 7.4 Escape in `content.ts` and `shell.ts`: a press that the dialog used to discard a dictation does not close the frame around it.
  - It needed no code: a dictation is an open list for the client, so `content.ts` sends `closeList` and closes nothing, and `shell.ts` only gives the focus back to the hub's frame.
- [x] 7.5 Audit every producer and consumer of `ExtTargets`, of `init`, of `DictateClientMessage` and of `DictateServerMessage`, and write the list here with how each one was updated or why it needs nothing.
  - `ExtTargets`. Producer: `extTargets` and `dictationOffer` in `server/src/tasks.ts` (updated; `/api/ext/targets` carries `dictation`, `/api/targets` does not). Consumers: `web/src/panelLaunchSource.ts` and `web/src/launchSource.ts` need nothing, the panel dictates with its session; `background.ts`, `logic.ts` and `shell.ts` of the extension pass it on as it came; `web/src/launch-dialog/source.ts` reads it with `dialogDictation` (updated). Clients outside this repository pass it on too: the field is optional.
  - `init` (`LaunchDialogInit`). Producers: `browser-extension/src/shell.ts` and the example client `web/browser-tests/client.html` (both updated). A client outside this repository has no 🎤 until it adds `microphone`, and loses nothing. Consumers: `web/src/launch-dialog/client.ts` and `LaunchDialog.tsx` (updated).
  - `DictateClientMessage`. Producer: `web/src/recorder.ts`. Consumer: `server/src/live-dictation.ts`. Both updated, and the tests' stand-in `web/browser-tests/dictation-hub.ts`.
  - `DictateServerMessage`. Producers: `server/src/live-dictation.ts` and `server/src/dictation-routes.ts`. Consumer: `web/src/recorder.ts`. All updated, and the same stand-in. The extension uses neither message.
- [x] 7.6 Check in Chrome with the extension loaded, a hub of its own over HTTPS with the real voice model, a fake agent and a recorded voice as the microphone, on a public Trello board and on a GitHub issue: the scenarios of the `browser-extension` delta, both recording modes, and the same extension with the hub of the last release. Write here the name under which Chrome asks for the microphone, and what stays unchecked for lack of a signed-in account.
  - Chromium 161, the built extension, a hub of its own behind HTTPS with the real voice model, a stand-in for the cleanup model and a synthetic Spanish voice as the microphone.
  - Public Trello board, «Pulsar para empezar y parar»: the phrase went after the card's own text. The model heard «Bebisa los tests» for «Revisa los tests», a mistake of the synthetic voice and the model, not of the dialog. Three words are not cleaned, as before.
  - GitHub issue, holding Ctrl+Shift+Espacio: the phrase appeared, then its cleaned text replaced it. The dialog stayed open, and no key reached the site.
  - On both, Escape while recording discarded the dictation and left the dialog open. The task then reached the board's file with the dictated prompt.
  - The socket was `wss:` to the hub's own address, with no cookie and with the hub's `Origin`.
  - The same extension with the hub of v1.59.0: no 🎤, no dictation request, and the task was added on both sites.
  - Chrome asks for the microphone under the site's name: «github.com quiere usar micrófonos» and «trello.com quiere usar micrófonos». What the user allows is allowed to the site.
  - With Chrome's local network checks on and that permission granted, the dictation works too, with the hub at 127.0.0.1.
  - Not checked: pages with a signed-in account; the hub's own reading of the card and the issue, which a stand-in answered; an address of a private network other than 127.0.0.1. The task was filed under an email's origin, because the hub had no Trello or GitHub account.
- [x] 7.7 Commit the group with `/ka:commit`.

## Fix of the review before the pull request

- [x] F1.1 Delta of `trello-launch-dialog` and of `task-board` for the Escape that a dictation takes, and their names in the proposal (R1-01). `prompt-dictation` says too what Escape does while the hub finishes a dictation.
- [x] F1.2 Delegate this group to `ka-developer`: layers web, task F1.3, `design.md` (D11) and the spec deltas.
- [x] F1.3 Test first in `dictation-forms.spec.ts`: the form's 🎤 shows a dictation into the pane that was recording when it opened, and a press ends it, in both recording modes (R1-02).
- [x] F1.4 Commit the group with `/ka:commit`, once the full test commands pass.
  - web 1593 passed, browser-extension 42. server 3909 of 3910: the other, of `task-seen.test.ts` («every finished turn of a session's window counts as seen»), passes on its own and also fails now and then on the base of the branch under the same load (5 of 12 runs).

## Fix of round 2

- [x] F2.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), tasks F2.2 to F2.4, `design.md` (D10, D11) and the spec deltas.
- [x] F2.2 Test first in `dictation-forms.spec.ts`: a pane's dictation that ends with a form over its window leaves the focus in the form, and what is typed then stays out of the pane (R2-01).
- [x] F2.3 Test first in `prompt-dictation.test.ts` and `dictation-forms.spec.ts`: a selection keeps the text it had when a phrase or the clean text goes in (R2-02).
- [x] F2.4 Test first in `prompt-dictation.test.ts`: a change of the field before the first phrase does not count as a change of what was dictated (R2-03).
- [x] F2.5 Commit the group with `/ka:commit`, once the full test commands pass.
  - web 1599 passed, browser-extension 42, server 3913 of 3914: the other is the test of `task-seen.test.ts` that F1.4 names.

## Fix of round 3

- [x] F3.1 Delegate this group to `ka-developer`: layers server (`shared/`) and web, task F3.2, `design.md` (D10) and the spec deltas.
- [x] F3.2 Test first in `prompt-dictation.test.ts` and `dictation-forms.spec.ts`: a selection of the whole prompt stays whole when the clean text only adds to what was dictated, with whoever puts the text saying whether it is a phrase or the clean one (R3-01).
- [x] F3.3 Commit the group with `/ka:commit`, once the full test commands pass.
  - web 1602 passed, browser-extension 42, server 3913 of 3914: the other is the test of `task-seen.test.ts` that F1.4 names.

## Fix of round 4

- [x] F4.1 Delegate this group to `ka-developer`: layers server (`shared/` included) and web, task F4.2, `design.md` and the spec deltas.
- [x] F4.2 One `notReady`, in `shared/dictation.ts`, for the hub's refusal of a dictation, the 🎤 and Ajustes, with its test; no copy is left in `server/src/dictation.ts` or `web/src/dictation.ts` (R1-03, which the owner asks to fix here). What is said does not change.
- [x] F4.3 Commit the group with `/ka:commit`, once the full test commands pass.
  - web 1602 passed, browser-extension 42, server 3913 of 3914: the other is the test of `task-seen.test.ts` that F1.4 names.

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 8.2 `pnpm --filter web test` and `pnpm --filter web typecheck`.
- [x] 8.3 `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`.
- [x] 8.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass.

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 `docs/launch-dialog.md`: the microphone of the frame (with `microphone *` for a redirected address), `init.microphone`, the one connection the page opens, the HTTPS it needs, and what 7.6 found about the browser's question.
- [x] 9.2 Run `/ka:update-docs`: in the server standards, the permit and its route; in the web ones, the recorder, its targets and the stack of fields; in the extension's, the `allow` of its two frames.
- [x] 9.3 `README.md` (the dictation, and `dictation` in the API table of `GET /api/ext/targets`) and `browser-extension/README.md`.
- [x] 9.4 Record the changelog entry with `/ka:changelog`, which says that the extension has to be updated and that the hub has to be on HTTPS.
- [x] 9.5 Commit the group with `/ka:commit`.

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 8 again when a file changed, and commit with `/ka:commit` once they pass.
- [x] 10.2 Run `/ka:adversarial-review dictate-launch-prompt`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says.
- [x] 10.3 Open the pull request with `/ka:commit --pr`.
- [x] 10.4 Run `/ka:review-pr` in rounds, each recorded with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered.

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features dictate-launch-prompt`.
- [x] 11.2 Run `ka features-check --strict`, which must exit 0.
- [x] 11.3 Run `ka pr-check --before-review` if a delta was edited and the test commands of group 8, and commit with `/ka:commit` once they pass.

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 Record that it does not apply: the project has no E2E suite.

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at d51379d5: deployed with the owner's yes; the hub answers with that commit.
- [x] 13.2 Ask the owner who reviews the pull request, and record the answer here.
  - The owner tries it on their hub.
- [ ] 13.3 Handle the reviewer's findings as the rule says, until the approval.

## 14. Features check before the archive
<!-- ka-step: 10 -->

- [ ] 14.1 Run `ka features-check --strict`, which must exit 0.

## Workflow follow-up

- Archive the change, merge the pull request and clean up, as step 9 of the rule says.
- Tell the owner that the mail client needs its own change: the attribute of its frame and the field of `init`.
