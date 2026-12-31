# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/unify-spaces-agents-vocabulary` from `master` in its own worktree

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests of each layer that compare an old text, read them with those of the modules the change touches, and write one line per module: up to date, or updated in this change
  - `shared/agent-messages.ts`, `agent-messenger.ts`, `agent-launcher.ts`, `family-notices.ts` (their `*.test.ts`): updated in this change. They pin the header, the notices and the errors
  - `actions.ts`, `agent-start.ts`, `agent-window.ts`, `answers.ts`, `automations.ts`, `board.ts`, `shared/board.ts`, `shared/board-teams.ts`, `github.ts`, `trello.ts`, `machines.ts`, `notifications.ts`, `push.ts`, `scheduled.ts`, `scratchpads.ts`, `task-replies.ts`, `terminal.ts`, `worktree-remove.ts`, `ext.ts` (their `*.test.ts`): updated in this change where they compare a text; the behaviour they describe stays
  - `gemini-*`, `rotation` and `files` tests: up to date. Their «ventana» and «sesión» are a usage limit's window and a sign-in
  - `twb-agent.sh` (`test-agent.sh`), `tmux-window-title.sh` (`test-window-title.sh`): updated in this change
  - `test-spaces.sh`: updated in this change (three checks more, one corrected). `test-statusline.sh`, `test-kit-update.sh`, `test-native-host.sh`: up to date. They name tmux's own sessions and windows
  - `browser-extension/src/logic.test.ts`: updated in this change (the comment on the card and on the issue)
  - `web/browser-tests` (`side-list-menu`, `side-list-move`, `side-list-badge`, `board-teams`, `launch-runs`, `compat`): updated in this change. `conversations/v1.json` stays as it was. `launch-dialog` and `talk`: up to date, their «ventana» is another browser window

## 3. The shared words and what agents read

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.5, `design.md` (D1, D2, D3) and the spec deltas of `vocabulary`, `agent-messaging` and `agent-launch`
- [x] 3.2 Test first: `shared/vocabulary.ts` gives the noun of a window (agent, shell, `ssh`, split, a kit that only publishes the state) and the counts (both kinds, one kind, singular and plural)
- [x] 3.3 Test first: the `[twb]` header, the first lines of a launch, the notice of a finished turn and every failure of `shared/agent-messages.ts` say space, agent and terminal
- [x] 3.4 Test first: the errors of `agent-messenger.ts` and `agent-launcher.ts` do too, a message to a window with no agent says it is a terminal, and `{ machine, session, window }` is still taken
- [x] 3.5 Verify the touched test files and `pnpm --filter server typecheck` pass
- [x] 3.6 Commit the group with `/ka:commit` once its test files pass

## 4. What the hub, the extension and the Stream Deck tell the owner

- [x] 4.1 Delegate this group to `ka-developer`: layers `server`, `browser-extension` and `stream-deck-plugin`, tasks 4.2 to 4.4, `design.md` (D1, D2, D5) and the spec deltas of `vocabulary`, `github-issue-launch`, `board-sessions` and `task-board`
- [x] 4.2 Test first: the errors and notices of the hub (`index.ts`, `actions.ts`, `board.ts`, `answers.ts`, `agent-start.ts`, `task-replies.ts`, `terminal.ts`, `worktree-remove.ts` and the others with an old text) use the new words
- [x] 4.3 Test first: the comments on a card and an issue, `addedNotices` and the origin of a card say «agente»; the extension's tests follow
- [x] 4.4 Change the literals of the extension and of the Stream Deck plugin, and verify the touched test files and the three typechecks pass
- [x] 4.5 Commit the group with `/ka:commit` once its test files pass

## 5. The kit

- [x] 5.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 5.2 to 5.4, `design.md` (D2, D3) and the spec deltas of `vocabulary`, `agent-messaging` and `agent-providers`
- [x] 5.2 Test first: the help, `list`, `send`, `reply`, `launch` and `status` of `twb-agent.sh` print space, agent and terminal, and read the same JSON fields
- [x] 5.3 Test first: the prompts of `tmux.conf` and `tmux-window-title.sh` for renaming and closing, and the sentence at the start of a session
- [x] 5.4 Rewrite the texts of `skills/twb-orchestrate/SKILL.md`, and verify the six scripts of the layer pass
- [x] 5.5 Commit the group with `/ka:commit` once its test files pass

## 6. The panel

- [x] 6.1 Delegate this group to `ka-developer`: layer `web`, tasks 6.2 to 6.6, `design.md` (D1, D4, D5) and the spec deltas of `vocabulary`, `new-space-dialog`, `launch-agent`, `palette`, `top-bar-views`, `window-title`, `pane-folder`, `settings-screen`, `space-list`, `board-sessions`, `task-board` and `task-agent-reply`
- [x] 6.2 Test first (`web/browser-tests`): the menu and the closing of a window with an agent and with a shell, and the counts of a space
- [x] 6.3 Menus, confirmations, tooltips, accessible names and the dialogs «Nuevo espacio» and «Nuevo agente», with their «Terminal» button; the window's icon uses the shared rule
- [x] 6.4 «Cuadrícula», «Abiertos», the shortcuts and the settings
- [x] 6.5 The board: «Ver agente» or «Ver terminal», «En otros paneles», the origin «Agente» and its messages
- [x] 6.6 «Actividad», scratchpads, messages between agents, automations, scheduled messages, accounts and the empty screens; verify the browser tests with an old label and `pnpm --filter web typecheck` pass
- [x] 6.7 Commit the group with `/ka:commit` once its test files pass

## 7. No text is left behind

- [x] 7.1 List every remaining «ventana», «sesión», `window` and `session` in the texts of the five layers and judge each one; write under this task those kept and why
  - Kept, the login «sesión»: accounts and Gemini accounts, the hub's login and two-factor screens, Settings › sesiones abiertas, host credentials.
  - Kept, a conversation of the agent («sesión de Claude Code», session id): worktree removal, reload, status-line and title scripts, and the recorded `conversations/v1.json`.
  - Kept, «sesión gráfica» of the operating system (opening a folder).
  - Kept, a browser or app window: dialogs that open one, «ventana privada» in Gemini accounts, the README of the extension and of the Stream Deck plugin.
  - Kept, the window of a usage limit (Gemini accounts, usage).
  - Kept, tmux itself: the `tmux rename-window` order in `server/src/tasks.ts`, the messages about tmux's own options and failures, comments and identifiers of the kit, jq argument names.
  - Kept, JSON fields `session` and `window`, routes, storage keys and recorded screens (`*.ansi`): the kit and the hub are updated separately.
- [x] 7.2 Boot smoke test: start a hub with its own data folder, port and tmux, wait for its ready line, open the panel at phone and computer width, look at the menus, the dialog, the grid and the board, and stop it. Write under this task what was seen
  - Hub of its own (own folder, port, HOME and tmux socket, 2026-12-30): ready line at the first try, no script error at 1280×800 and 390×844. Seen at both widths: the list, the menus of an agent («Recargar agente», «Cerrar agente»), of a terminal («Recargar terminal», «Cerrar terminal») and of a space («Nuevo agente», «Cerrar espacio»), «Nuevo agente» with its «Terminal» button, «Cuadrícula» («5 abiertos»), the search with «Abiertos», and the board. The card's detail («Claude Code · Agente · api») was opened at computer width only: the check's script did not reach a card on the phone. Hub and tmux stopped.
- [x] 7.3 With that hub, send a message with the kit of `master` and with this branch's, and verify both arrive
  - Both kits: `list` shows «space/agent» with this branch's and «session/window» with `master`'s; two messages sent with each, all four accepted and pasted into the receiver with the header «machine · space · agent».
- [x] 7.4 Commit what this group fixed with `/ka:commit` once the touched test files pass

## 8. Fix of the review before the pull request

- [x] 8.1 Delegate this group to `ka-developer`: layers `server` and `web`, findings R1-01 and R1-02, tasks 8.2 and 8.3, `design.md` and the `window-details` delta
- [x] 8.2 In `server/src/shortcut.test.ts`, remove the assertion on the labels of `PANEL_SHORTCUTS` (R1-02) and name the test by what it still checks. Verify the file passes
- [x] 8.3 In `web/browser-tests/vocabulary.spec.ts`, cover the tooltip of a space's header (R1-01): with agents and a shell it shows the space's name and how many agents and terminals it has, and with several machines its machine too. Verify the test fails with the old count and passes with the code as it is
- [x] 8.4 Add the `window-details` delta, name the capability in the proposal, and correct task 2.1 and the README's «Si alguna está trabajando»
- [x] 8.5 Commit the group with `/ka:commit` once the full test commands pass
  - server 3615/3615 (a first run, on a loaded machine, failed a `gemini` test of Issue #237 and one of `task-seen`), web 590, extension 42, Stream Deck 130, the four typechecks and the six kit scripts pass

## 9. Fix of round 2

- [x] 9.1 In the `vocabulary` delta, add what the standards already allow (R1-03, on the owner's answer): «agente» for windows in general, and a bare number for all the windows of a folded space, with a scenario each. No finding lies in a layer, so the session writes it
- [x] 9.2 Correct the README's «Un toque abre la que quieras»
- [x] 9.3 Commit the group with `/ka:commit` once the full test commands pass

## 10. «Terminal» is masculine everywhere

- [x] 10.1 Delegate this group to `ka-developer`: layers `web` and `server`, tasks 10.2 and 10.3, `design.md` and the `space-terminal` and `vocabulary` deltas
- [x] 10.2 In the panel, the terminal of twb is masculine: «Entrada del terminal» and «Terminal desconectado» (`TerminalView.tsx`), «La barra sale bajo el terminal…» (`KeybarSettings.tsx`) «…como se lo escribirías en el terminal» (`NewTask.tsx`) and «en un terminal u otro programa» (`Settings.tsx`). Verify the browser tests that open a terminal pass
- [x] 10.3 In `server/src/terminal.ts`, «No se pudo abrir el terminal» and «no se ha abierto el terminal». Verify the tests of the module pass
- [x] 10.4 Add the `space-terminal` delta («Terminal desconectado»), name the capability in the proposal, and bring the README, the README of the extension, the catalogue and the base standards to it. «Una terminal» stays for the owner's own terminal program (Ghostty, an ssh client), which is no window of a space
- [x] 10.5 Commit the group with `/ka:commit` once the full test commands pass

## 11. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 11.1 Run `test` and `typecheck` of `server`, `web`, `browser-extension` and `stream-deck-plugin`, and the tests of `host-kit`, and verify they pass
  - server 3615/3615, extension 42/42, Stream Deck 130/130, the four typechecks clean, web 583 passed and 1 failed, kit scripts 5 of 6. The two failures came with server and web suites running at once on a loaded machine, and both pass alone: `test-window-title.sh` 2 of 2, `destination.spec.ts` 75 of 75 (five repeats).
- [x] 11.2 Run `ka pr-check --before-review` and fix every failure

## 12. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 12.1 With `/ka:update-docs`, write the vocabulary table into the development standards, and bring `README.md`, `docs/launch-dialog.md` and the standards that quote a renamed text up to date
- [x] 12.2 Add the changelog entry with `/ka:changelog`
- [x] 12.3 Commit the group with `/ka:commit`

## 13. Review loop
<!-- ka-step: 6 -->

- [x] 13.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 13.2 Run `/ka:adversarial-review unify-spaces-agents-vocabulary`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 13.3 Merge `origin/master` if it moved, and check the texts that came in
- [x] 13.4 Open the pull request with `/ka:commit --pr`
- [x] 13.5 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 14. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 14.1 Run `/ka:update-features unify-spaces-agents-vocabulary` and verify `ka features-check --strict` exits 0
- [x] 14.2 Review one by one the other lines of `docs/FEATURES.md` with an old word, and verify `ka features-check --strict` still exits 0
- [x] 14.3 Run the test commands of the touched layers and commit with `/ka:commit` once they pass

## 15. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 15.1 The project has no E2E suite; this step does not apply

## 16. Human review
<!-- ka-step: 9 -->

- [x] 16.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at d6d18be2: the owner declined it, since the change only touches texts
- [x] 16.2 Ask the owner who reviews the pull request and record the answer
  - The owner takes it as good without a manual review (2026-12-31)

## 17. features-check before the archive
<!-- ka-step: 10 -->

- [x] 17.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive unify-spaces-agents-vocabulary -y`, `ka pr-check --archived`, commit the archive moves, merge with squash on the owner's yes, the harness feedback and the post-merge actions.
