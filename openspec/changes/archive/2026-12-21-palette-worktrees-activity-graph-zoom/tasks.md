# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/142-paleta-worktrees-actividad-y-zoom-del-grafo` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/worktree-base.test.ts`, `server/src/actions.test.ts`, `server/src/files.test.ts`, `server/src/activity.test.ts`, `server/src/scheduled.test.ts`, `server/src/shortcut.test.ts`, `server/src/settings-sections.test.ts` and `server/src/git.test.ts`, and write one line per module saying «tests up to date» or «tests updated/added in this change»

  - `server/src/worktree-base.test.ts`: tests updated/added in this change (the hook search by event; its `WorktreeCreate` tests stay as they are; group 6).
  - `server/src/actions.test.ts`: tests up to date (none covers `killWindow` nor `killSession`; closing with worktrees is tested in the new `worktree-remove.test.ts`; group 7).
  - `server/src/files.test.ts`: tests updated/added in this change (the list of files; group 5).
  - `server/src/activity.test.ts`: tests up to date (the log stores any kind as it comes).
  - `server/src/scheduled.test.ts`: tests up to date (the model for a deletion cut by a restart).
  - `server/src/shortcut.test.ts`: tests up to date (none names the search shortcut by its label).
  - `server/src/settings-sections.test.ts`: tests up to date.
  - `server/src/git.test.ts`: tests up to date.

## 3. Web: the zoom buttons above the graph

- [x] 3.1 Delegate this group to `ka-developer`: layer `web`, tasks 3.2 and 3.3, `design.md` (D1) and the delta of `change-graph`
- [x] 3.2 Move `.cg-zoom` to a row of its own above `.cg-scroll` in `web/src/components/ChangeGraph.tsx` and `web/src/styles.css`, with no absolute position; verify with `pnpm --filter web typecheck`
- [x] 3.3 Check it in a browser against an isolated hub, at 360 px with touch and at 1280 px, with a graph taller and wider than its box: at the bottom right end the last nodes show whole and can be tapped at 25 %, 100 % and 200 %; the box ends at the bottom of the tab and keeps its height at any zoom; the buttons stay in view with a node's details open on the phone; keep a screenshot of each width
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes; the commit carries the change's OpenSpec artifacts

## 4. «Actividad»: group the repeated events

- [x] 4.1 Delegate this group to `ka-developer`: layers `server` (`shared/` and its test) and `web`, tasks 4.2 to 4.4, `design.md` (D12) and the delta of `activity`
- [x] 4.2 Test first in a new `server/src/activity-groups.test.ts`: four permission requests of one pane give one group with its count and range; two panes, or the same pane id on two machines, give two; another event in the middle splits; finished turns with different times join and report that their texts differ; two automations with different names, or one name with two sources, stay apart; launches, account events, messages, worktree events and an event with no pane never join; the oldest event's id does not change when a newer one joins; see them fail, then implement `groupActivity` in `shared/activity-groups.ts`, and verify they pass
- [x] 4.3 Show the groups in `web/src/components/Activity.tsx` and `web/src/styles.css`: the row with `×N` and its range, its separate button with `aria-expanded`, and the events inside; verify with `pnpm --filter web typecheck`
- [x] 4.4 Check it against an isolated hub with a prepared `activity.json`, at 360 px and at 1280 px: every scenario of the delta, the new event that arrives with the group expanded included
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm boundaries` pass

## 5. Server: the list of files of a window

- [x] 5.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), tasks 5.2 to 5.4, `design.md` (D2, D5) and the delta of `palette`
- [x] 5.2 Test first in `server/src/files.test.ts`, with `/bin/sh` and real git in a throwaway `HOME`: from a subfolder of a repository, the tracked and the new files with their path from its top, without the ignored ones; names with spaces, accents and a line break come back whole; outside a repository, no hidden entries nor `node_modules`; one file over the limit (passed as a parameter) sets `truncated`; a file in conflict is listed once; a folder that is gone gives the error of `/api/dir`; see them fail, then add `FileList` to `shared/types.ts` and implement `listProjectFiles` in `server/src/files.ts`, and verify they pass
- [x] 5.3 Test first in a new `server/src/search.test.ts`: `rankFiles` puts a name that starts with the text before one that contains it, and that one before a path that contains it, ignores accents and case, needs every word, gives at most `max`, and gives the first entries for an empty text; `rankActions` finds «Ajustes › Atajos» with «atajos» and «ajustes ata»; see them fail, then implement them in `shared/search.ts`, and verify they pass
- [x] 5.4 Add `GET /api/files/list` to `server/src/index.ts` with `paneFolders()`, answering 400 for an unknown machine or a window with no known folder; boot smoke test: start the hub with a throwaway `dataDir` and its own `TMUX_TMPDIR`, wait for its ready line, and check with `curl` a list, both 400 answers and the 401 without a session
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm boundaries` pass

## 6. Server: read and delete a worktree

- [x] 6.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), tasks 6.2 to 6.5, `design.md` (D7, D8, D10) and the delta of `worktree-removal`
- [x] 6.2 Test first in `server/src/worktree-base.test.ts`: the hook search with `WorktreeRemove` finds it in the user's settings, the project's and an enabled plugin's, and does not take a `WorktreeCreate` one; `commandHooks` gives every `command` with its `timeout`, root and file, once each; see them fail, then give `hookScript`, `hookFile` and `PLUGIN_HOOKS` the event's name (D8), and verify they pass with every existing test of the module unchanged
- [x] 6.3 Test first in a new `server/src/worktree-remove.test.ts`, with `/bin/sh` and real git in a throwaway `HOME`: the read script and its parser on a clean worktree, one with changed and untracked files, one with commits outside `origin`, one with no branch, one locked by hand, one with the lock Claude Code leaves, one with only a hook of another type, the main folder and a folder outside a repository; see them fail, then implement the reading (D7), and verify they pass
- [x] 6.4 Test first in the same file: the delete script without a hook removes the folder and the branch that is whole in `origin`, keeps the branch with commits outside it and in a repository without `origin`, refuses changes without `force` and deletes them with it, unlocks a lock whose process ended, keeps the worktree while that process is alive (a real child process and a short wait as a parameter), and does not unlock a lock put by hand; see them fail, then implement it (D10), and verify they pass
- [x] 6.5 Test first in the same file, with fake hooks: the hook gets its JSON, its working folder, `CLAUDE_PROJECT_DIR` and `CLAUDE_PLUGIN_ROOT`, and the `PATH` of a fake tmux; a gone folder counts as deleted with exit code 1; a folder left gives the code and the start of the error output; a hook past its limit gives «tiempo agotado»; two hooks both run; git does not delete and the branch is untouched; without `force`, a new file stops it before any hook; see them fail, then implement it, and verify they pass
- [x] 6.6 Check the lock of an interactive session: in an isolated tmux (`env -u TMUX -u TMUX_PANE tmux -S <socket> -f /dev/null`) and a throwaway repository, start `claude --worktree`, read the lock's reason, close the window, and verify the delete script waits for the process, unlocks and deletes; correct D10 if the reason differs; kill the socket's server and remove the repository
- [x] 6.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm boundaries` pass

## 7. Server: close the window and report the deletion

- [x] 7.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), tasks 7.2 to 7.5, `design.md` (D7, D9, D11) and the delta of `worktree-removal`
- [x] 7.2 Test first in `server/src/worktree-remove.test.ts`, with the fake host of `actions.test.ts` and a throwaway `dataDir`: `close()` closes the window before it deletes and answers before the deletion ends; a path no pane of the window works in, one another window uses (`login-2` is not `login`) and a failed reading close the window and end as a failure; a refusal of tmux deletes nothing; `killSession` on a space with two windows deletes nothing; two worktrees are deleted one after another; a note left in `worktree-removals.json` ends as a failure on `start()`, once, and its script is not run; an unreadable file starts empty; without `commits`, a commit made on a worktree with no branch after the reading stops the deletion, before and after the wait for the lock, and with it the deletion goes on (D10); see them fail, then implement `WorktreeRemovals` (D9) and that check, and verify they pass
- [x] 7.3 Add `windowWorktrees`, the `worktrees` of `killWindow` and `killSession`, `WindowWorktree` and the kind `worktree` to `shared/types.ts`, and `windowWorktrees` to `READ_ONLY_OPS`; wire the class in `server/src/index.ts` with its activity event and, only on a failure, its notification; verify with `pnpm --filter server typecheck`
- [x] 7.4 Payload audit: list every sender and reader of `killWindow` and `killSession` (`web/src/menus.ts`, `server/src/actions.ts`, `server/src/index.ts`) and of `ActivityEvent` (`server/src/activity.ts`, `server/src/index.ts`, `web/src/components/Activity.tsx`, `web/src/state.ts`, and the routes the extension and the Stream Deck plugin read), and confirm each is handled here or in group 8
- [x] 7.5 Boot smoke test: start the hub with a throwaway `dataDir` that holds a note in `worktree-removals.json`, wait for its ready line, and verify that `activity.json` gets one failure and the note is gone; stop it and start it again, and verify there is no second one
- [x] 7.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm boundaries` pass

## 8. Web: the closing dialog and the entry in «Actividad»

- [x] 8.1 Delegate this group to `ka-developer`: layer `web`, tasks 8.2 to 8.4, `design.md` (D11, D13) and the delta of `worktree-removal`
- [x] 8.2 Add the worktree section to `ConfirmDialog` (`web/src/components/Dialogs.tsx`, `web/src/state.ts`) and use it from `killWindow` and, for a space with one window, `killSession` (`web/src/menus.ts`): the checkboxes, their warnings, the reasons in place of a checkbox, and a confirm button that works before the answer; verify with `pnpm --filter web typecheck`
- [x] 8.3 Show the kind `worktree` in `web/src/components/Activity.tsx`, under «Todo» and «Tareas»; verify with `pnpm --filter web typecheck`
- [x] 8.4 Check it against an isolated hub and real worktrees of a throwaway repository, at 360 px and at 1280 px: a clean one, one with changes, one used by another window, the main folder, a machine with a fake hook that fails (the notification included), and a close confirmed before the answer comes
- [x] 8.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 9. Web: the search with tabs

- [x] 9.1 Delegate this group to `ka-developer`: layer `web` (with `shared/shortcuts.ts`), tasks 9.2 to 9.6, `design.md` (D2, D3, D4, D5, D6, D14) and the deltas of `palette`, `worktree-base` and `top-bar-views`
- [x] 9.2 Carry a branch to «Ficheros cambiados»: `base` and `at` in the screen of `web/src/windowTabs.ts`, `openChanges(origin, mode, base)` and `ChangesView` in `web/src/components/Files.tsx`; verify with `pnpm --filter web typecheck`
- [x] 9.3 List the actions in `web/src/actions.ts`, with the code that runs an automation taken out of `web/src/components/Automations.tsx` and shared; verify with `pnpm --filter web typecheck`
- [x] 9.4 Give `web/src/components/Palette.tsx` its four tabs, its title «Buscar» and its messages, with the optional `AbortSignal` of `web/src/api.ts`; rename the shortcut to «Buscar» in `shared/shortcuts.ts`; verify with `pnpm --filter web typecheck` and `pnpm --filter server test`
- [x] 9.5 Add the magnifier to `web/src/components/Header.tsx`, the entry «Buscar» to the window's «⋯» menu (`web/src/menus.ts`), and the bar's step for six buttons to `web/src/styles.css`; verify with `pnpm --filter web typecheck`
- [x] 9.6 Check it against an isolated hub, at 360 px with touch and at 1280 px: every scenario of the three deltas; in the network log, no request on opening and one per tab entered; the bar at 360 px and in a 240 px column with a pending count, every button whole and of one width
- [x] 9.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm boundaries` pass

## 10. Fix of the review before the pull request

- [x] 10.1 Delegate this group to `ka-developer`: layers `server` (with `shared`) and `web`, tasks 10.2 to 10.5, findings R1-01 to R1-04, `design.md` (D9, D10) and the delta of `worktree-removal`
- [x] 10.2 R1-01: carry in `WorktreeRemoval` the numbers the dialog showed (`dirty`, `untracked`, `commits`) in place of the two booleans (`shared/types.ts`, `shared/worktree-removal.ts`), read them in `askedRemovals` as whole numbers from zero, and stop the deletion in `removeWorktreeScript` when it counts more, before the lock, after waiting on it and before any hook, with the new words of both failures; verify with the scenarios of «Only what the dialog showed is lost»
- [x] 10.3 R1-02: run the deletions of one repository in one queue across closes in `WorktreeRemovals`, a stop of the hub and a failed deletion included; read the worktree once more when a deletion that waited gets its turn, and keep one that another window uses by then; verify with two closes in a row, with two repositories and with a window opened during the wait
- [x] 10.4 R1-04: drop the outdated comment and the cast from `server/src/activity-groups.test.ts`
- [x] 10.5 Audit the producers and consumers of `WorktreeRemoval` (dialog, `menus.ts`, websocket action, `WorktreeRemovals`, script, tests, standards) and list them
- [x] 10.6 R1-01: update the rule of `WorktreeRemovals` in `docs/dev-standards/server-standards.md`; R1-03: the proposal and the task of the documentation no longer name an API table of `README.md`
- [x] 10.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm boundaries` pass

## 11. Fix of round 2

- [x] 11.1 Delegate this group to `ka-developer`: layer `server`, tasks 11.2 and 11.3, findings R2-01 and R2-02, `design.md` (D5, D10) and the deltas of `palette` and `worktree-removal`
- [x] 11.2 R2-01: keep the time limit of the hook that failed when another runs after it (`runHooks` and `hooked` in `server/src/worktree-remove.ts`); verify with the scenario «The first of two hooks takes too long»
- [x] 11.3 R2-02: leave out of `listProjectFiles` (`server/src/files.ts`) the tracked files that no longer exist, on the machine and before the cut; verify with the scenario «A file deleted or renamed without git» and with deleted files beyond the limit
- [x] 11.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm boundaries` pass

## 12. Server: deliver a message at once

- [x] 12.1 Delegate this group to `ka-developer`: layer `server` (with `shared`), tasks 12.2 to 12.7, `design.md` (D15 to D17) and the delta of `agent-messaging`
- [x] 12.2 Read `server/src/agent-messenger.test.ts`, `agent-messages.test.ts`, `agent-claude.test.ts`, `agent-agy.test.ts`, `paste.test.ts` and `dictation.test.ts`, and write one line per module; rewrite the tests that pin the old waiting

  - `server/src/agent-messenger.test.ts`: tests updated in this change (they pinned the wait for a working receiver or a held box, and the rest of 5 seconds).
  - `server/src/agent-messages.test.ts`: tests updated in this change (`delivering` back to `accepted`, and the words of the expiry).
  - `server/src/agent-claude.test.ts` and `server/src/agent-agy.test.ts`: tests updated in this change (`readBox` and `emptyBoxKeys`).
  - `server/src/paste.test.ts`: tests up to date; those of `pasteIntoBox` added in this change.
  - `server/src/dictation.test.ts`: tests up to date (only the name `inputBoxFree`).

- [x] 12.3 Replace `boxIsEmpty` with `readBox` in both providers and add their `emptyBoxKeys`; verify with the captures of `server/src/fixtures/` (empty, typed, shell mode, queued message, attachment, permission, question)
- [x] 12.4 Move `takesCleanText` to `shared/agents.ts` as `inputBoxFree`, used by the dictation and the messenger; verify the dictation's tests still pass
- [x] 12.5 Write the delivery over a held box in `server/src/paste.ts` (empty, verify, paste, look again before the Enter); verify on a real tmux with a fake box, a draft with the cursor in the middle and a long draft included
- [x] 12.6 Use it in `AgentMessenger` for messages, and with an empty box only for notices, with the rest of 2 seconds and the message back to `accepted` when the Enter was not sent; verify with every scenario of the delta
- [x] 12.7 Update the words of the expiry, of its notice, of the refusal for too many messages and of the comments that name a free receiver
- [x] 12.8 Try it with the real Claude Code and `agy` in an isolated tmux: a receiver that works, one with a draft and one with a permission

  - Tried with Claude Code 2.1.354 and `agy` 1.6.1: working with a draft of 3 and of 70 lines and the cursor in the middle, a message of 7000 characters in a pane of 22 rows, messages of 300 to 1500 characters in one of 14, the shell mode with a command and empty, a file attached in a waiting `agy`, and a permission of Claude Code. Each message arrived once and alone, no turn was interrupted, the command did not run and the permission stayed unanswered.

- [x] 12.9 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm boundaries` pass

## 13. Host kit: what `twb-agent.sh` says of the delivery

- [x] 13.1 Delegate this group to `ka-developer`: layer `host-kit`, task 13.2, `design.md` (D15) and the delta of `agent-messaging`
- [x] 13.2 Read `scripts/test-agent.sh` and say in one line whether it is up to date; change the words of `help`, `status` and the answer to a sent message in `host-kit/twb-agent.sh`: a message is delivered at once, even while the receiver works, and waits only while the receiver asks its owner something; verify with `scripts/test-agent.sh`

  - `scripts/test-agent.sh`: tests updated in this change (it checked nothing about when a message is delivered).

- [x] 13.3 Commit the group with `/ka:commit` once `scripts/test-agent.sh` passes

## 14. Fix of round 4

- [x] 14.1 Delegate this group to `ka-developer`: layers server, tasks 14.2-14.4, finding R4-01, `design.md` (D15) and the spec delta of `agent-messaging`
- [x] 14.2 Read, in `readBox` of `shared/agent-claude.ts`, a box taller than the pane as `text`, in both screen modes, on the real captures `2.1.354-low-pane-*.ansi`; the permission and the question of a low pane, also with only indented conversation above their rule, stay `null`, and `findInputBox` does not change
- [x] 14.3 Test `pasteIntoBox` with a box that shows a cut text: one paste and one Enter for a tall message, and a tall draft emptied first
- [x] 14.4 Test the delivery of a tall message in `agent-messenger.test.ts`: delivered once
- [x] 14.5 Try it with the real Claude Code and `agy` in low and narrow panes, in both screen modes, with single-paragraph messages and tall drafts

  - Tried with Claude Code 2.1.354 in its two screen modes (45x12, 45x16 and 60x20) and `agy` 1.6.1 (45x14): a message of one paragraph over an empty box and over a draft of 14 lines, each submitted once and alone. The menus `/help`, `/status`, `/config`, `/model` and `/permissions`, and a permission in 45x8, read as no box.

- [x] 14.6 Commit the group with `/ka:commit` once `pnpm --filter server test` passes

## 15. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 15.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify they pass
- [x] 15.2 Run `pnpm --filter web typecheck` and `pnpm boundaries`, and verify they pass
- [x] 15.3 Run the tests of the host kit (`scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`), and verify they pass
- [x] 15.4 Run `ka pr-check --before-review` and fix every failure it reports

## 16. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 16.1 Run `/ka:update-docs` for the new route, the new operation and the `worktrees` of the closing ones, `worktree-removals.json` and the hook search by event (server standards), the actions' list as the place for a new panel action and `activity-groups.ts` and `search.ts` among the pure modules (web standards), and the lines of `README.md` on the shortcuts, «Actividad» and closing a window; list the sections it changed
- [x] 16.2 Add the changelog entry with `/ka:changelog` (an API contract and flows visible to the end user)
- [x] 16.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes
- [x] 16.4 Run `/ka:update-docs` for the delivery of the agents' messages (server standards: the messenger, `readBox` and `inputBoxFree`; the paragraph «Mensajes entre agentes» of `README.md`), and list the sections it changed
- [x] 16.5 Add its changelog entry with `/ka:changelog`
- [x] 16.6 Commit the group with `/ka:commit` once `pnpm --filter server test` passes

## 17. Review loop
<!-- ka-step: 6 -->

- [x] 17.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 17.2 Run `/ka:adversarial-review palette-worktrees-activity-graph-zoom`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers in the group «Fix of the review before the pull request»
- [x] 17.3 Open the pull request with `/ka:commit --pr`
- [x] 17.4 Verify the new scope with `/opsx:verify`, rewrite the description of the pull request to it, and run `/ka:review-pr` in rounds as the bounded review loop says, and tick this task once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered

## 18. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 18.1 Run `/ka:update-features palette-worktrees-activity-graph-zoom`, the row «Buscar una ventana» of the shortcuts' table included
- [x] 18.2 Run `ka features-check --strict` and verify it exits 0
- [x] 18.3 Run `pnpm --filter server test`, and commit with `/ka:commit` once it passes

## 19. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 19.1 The project has no E2E suite; this step does not apply

## 20. Human review
<!-- ka-step: 9 -->

- [x] 20.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at cee08fe: deployed on the hub (run 50916719981, success), for the owner to try.
  - at 153464a: declined by the owner; what the hub runs already holds the whole change, and the merge with `master` only added another pull request.
- [x] 20.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner took it as good, without a manual review (2026-12-21).

## 21. features-check before the archive
<!-- ka-step: 10 -->

- [x] 21.1 Run `ka features-check --strict` and verify it exits 0, as the last task before `openspec archive`

## Workflow follow-up

- After the approval: `openspec archive palette-worktrees-activity-graph-zoom -y`, `ka pr-check --archived`, commit the archive moves, merge with `gh pr merge --squash`, the harness feedback and the post-merge actions.
- The pull request closes the issues #142, #143 and #144; comment on each with its link.
