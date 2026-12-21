# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/225-tareas-en-una-carpeta-temporal` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/temp.test.ts`, `server/src/actions.test.ts`, `server/src/board.test.ts`, `server/src/board-rules.test.ts`, `server/src/ext.test.ts`, `server/src/agent-agy.test.ts`, `server/src/agent-claude.test.ts`, `server/src/agents.test.ts`, `server/src/launch-agents.test.ts` and `browser-extension/src/logic.test.ts`, and write one line per module saying «tests up to date» or «tests updated/added in this change»

  - `server/src/temp.test.ts`: tests updated/added in this change (they expect `…/twb-tmp-xxxx` directly in the temp dir; groups 3 and 4).
  - `server/src/actions.test.ts`: tests up to date (only the refusal of an unknown agent touches `tempSpace`).
  - `server/src/board.test.ts`: tests updated/added in this change (the request and the edit take only a folder; group 5).
  - `server/src/board-rules.test.ts`: tests updated/added in this change (a task's folder check; group 5).
  - `server/src/ext.test.ts`: tests updated/added in this change (`launchTask` and `hostTargets` of a temporary target; group 5).
  - `server/src/agent-agy.test.ts`: tests updated/added in this change (`--settings` with `trust`; group 4).
  - `server/src/agent-claude.test.ts`: tests updated/added in this change (Claude Code ignores `trust`; group 4).
  - `server/src/agents.test.ts`: tests up to date.
  - `server/src/launch-agents.test.ts`: tests up to date (a temporary task remembers its agent per machine, which they already cover).
  - `browser-extension/src/logic.test.ts`: tests updated/added in this change (the temporary choice in the folders, the memory and the request; group 7).

## 3. Server: temporary folders in `twb-tmp/` and one way to open them

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.4, `design.md` (D2, D3) and the delta of `temp-folders`
- [x] 3.2 Test first in `server/src/temp.test.ts`: `TEMP_DIR` accepts `/tmp/twb-tmp/k3f9` and `/tmp/twb-tmp-k3f9` and refuses `/tmp/twb-tmp`, `/tmp/other/k3f9` and a path with `..`; the sweep script, run against a throwaway `TMPDIR`, lists old folders of both layouts and none younger than 2 minutes; `makeTempDir` run on a throwaway `TMPDIR` makes `twb-tmp/` and `twb-tmp/<suffix>` with mode 700, answers both real paths, and fails with a message when `twb-tmp` is a symbolic link; see them fail, then implement D2 in `server/src/temp.ts`, and verify they pass
- [x] 3.3 Test first in `server/src/temp.test.ts` (where the tests of «Temporal» live): «Temporal» (new space and new window) still opens `tmp-xxxx` in the new folder, marks it with `@twb_temp` and types the machine's command; then move the folder, space and mark into `openTempSpace` (D3) and make `tempSpace` call it, and verify they pass
- [x] 3.4 Verify with `pnpm --filter server test` that the removal of a closed window's folder (scenarios «Closing the window» and «A folder of the old layout») is covered, adding the case of the new layout to `temp.test.ts` if it is not
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. Server: the agents trust a temporary folder

- [x] 4.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), tasks 4.2 to 4.5, `design.md` (D4, D5) and the delta of `temp-folders`
- [x] 4.2 Test first in `server/src/agent-agy.test.ts` and `server/src/agent-claude.test.ts`: Antigravity's `launch` with `trust: '/tmp/twb-tmp/k3f9'` adds `--settings '{"trustedWorkspaces":["/tmp/twb-tmp/k3f9"]}'` and without it adds nothing; Claude Code's ignores `trust`; see them fail, then add `trust?` to `LaunchOptions` (`shared/agents.ts`) and to both providers, pass it through `projectCommand` and `taskCommand`, and verify they pass
- [x] 4.3 Test first in a new `server/src/claude-trust.test.ts`, running the real scripts with `sh` on a throwaway `HOME` and a fake `t` that answers `show-environment -g CLAUDE_CONFIG_DIR`: a missing entry is added and every other key and project of the file is kept; the file's mode is kept; an entry already true writes nothing; `CLAUDE_CONFIG_DIR` set makes it write `<folder>/.claude.json`; an unparsable file is left untouched; a file changed between the read and the write (the test changes it in between) is not overwritten and the hub reads it again; a second launch on the same connection runs no script; see them fail, then implement `ClaudeTrust` (D4) in `server/src/claude-trust.ts`, and verify they pass
- [x] 4.4 Call the trust before typing the line, only when the launch starts Claude Code, from `tempSpace` and from the task path, and pass `trust: dir` to the line for Antigravity; one `ClaudeTrust` per host, in a `WeakMap` keyed by its monitor and reset when it disconnects; a failure is logged and the launch goes on; verify with a test in `temp.test.ts` that «Temporal» with Claude Code trusts before typing, with Antigravity types `--settings`, and with a command that starts no agent does neither
- [x] 4.5 Boot smoke test: does not apply, since the trust lives in a `WeakMap` per host and `index.ts` wires nothing new
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 5. Server: tasks in a temporary folder

- [x] 5.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), tasks 5.2 to 5.6, `design.md` (D1, D3, D6) and the delta of `task-board`
- [x] 5.2 Test first in `server/src/board.test.ts`: a request with `target: { temp: true }` is added and kept as such; with `worktree` or `base` it answers 400 «Una tarea en una carpeta temporal no va en un worktree» and the board is unchanged; `temp` with any value but `true` is refused; an edit moves an Inbox task from a folder to `{ temp: true }` and back; see them fail, then change the types in `shared/types.ts` (with `isTempTarget` in `shared/`) and `parseFields` in `server/src/board.ts`, and verify they pass
- [x] 5.3 Test first in `server/src/board-rules.test.ts`: `taskError` gives no error for a temporary task on a machine in the panel with no folders, and «La máquina … ya no está en el panel» once it is removed; then change `shared/board.ts`, and verify they pass
- [x] 5.4 Test first in `server/src/ext.test.ts`: `launchTask` with `{ temp: true }` opens a new temporary space, marks it, and types the task's command with its prompt, its instructions and, for Antigravity, `--settings`; `hostTargets` and the targets routes answer `tempTasks: true`; see them fail, then implement it in `server/src/tasks.ts` and `server/src/index.ts`, and verify they pass
- [x] 5.5 Narrow every reader of `target.folder` the union breaks (the compiler lists them): the automations' and scheduled messages' checks keep refusing anything but a folder; verify with `pnpm --filter server typecheck`
- [x] 5.6 Payload audit of `TaskRequest`, `TaskEdit`, `BoardTask.target`, `ExtLaunchTarget` and `ExtTargets`: list every producer and consumer (`server/src/board.ts`, `server/src/tasks.ts`, `server/src/index.ts`, `shared/board.ts`, `web/src/components/TaskForm.tsx`, `Tasks.tsx`, `LaunchFields.tsx`, `web/src/prefs.ts`, `browser-extension/src/background.ts`, `content.ts`, `logic.ts`, the API table of `README.md`) and confirm each is handled here or in groups 6 and 7
- [x] 5.7 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. Web: the task form and the board

- [x] 6.1 Delegate this group to `ka-developer`: layer `web`, tasks 6.2 to 6.4, `design.md` (D6) and the delta of `task-board`
- [x] 6.2 Add the `temp` option to the shared launch fields (`web/src/components/LaunchFields.tsx`), set only by `TaskForm.tsx`: «Carpeta temporal» first among the folder choices of any connected machine, `finalTarget` `{ temp: true }`, the worktree box, its name and its base hidden while it is chosen; editing an Inbox task switches between a folder and the temporary folder; verify with `pnpm --filter web typecheck`
- [x] 6.3 Keep the choice in `taskLaunch` (`web/src/prefs.ts`) and remember the agent of a temporary task per machine; show «Carpeta temporal» on the board's card (`web/src/components/Tasks.tsx`); verify with `pnpm --filter web typecheck`
- [x] 6.4 Try it in a dev panel against an isolated hub (a throwaway `dataDir`, its own `TMUX_TMPDIR`, a `tmux` wrapper with `-f /dev/null`): add a task to «Carpeta temporal», see the worktree box hide, the card say «Carpeta temporal», the form propose it again for the same origin, and the edit move it to a folder and back
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 7. Browser extension: the dialog offers the temporary folder

- [x] 7.1 Delegate this group to `ka-developer`: layer `browser-extension`, tasks 7.2 and 7.3, `design.md` (D6) and the delta of `browser-extension`
- [x] 7.2 Test first in `browser-extension/src/logic.test.ts`: `rememberPlace` keeps a temporary choice and proposes it again for the same board or repository; the choices offered for a machine include «Carpeta temporal» only when the targets carry `tempTasks`; the request built for a temporary choice has `target: { temp: true }` and no worktree or base; see them fail, then implement them in `logic.ts`, and verify they pass
- [x] 7.3 Offer «Carpeta temporal» in `fillFolders` of `browser-extension/src/content.ts` and hide the worktree fields while it is chosen; verify with `pnpm --filter browser-extension typecheck`
- [x] 7.4 Commit the group with `/ka:commit` once `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` pass

## 8. Check the trust with the real agents

- [x] 8.1 In an isolated tmux (`env -u TMUX -u TMUX_PANE tmux -S <socket> -f /dev/null`), with a scratch copy of Claude Code's account file through `CLAUDE_CONFIG_DIR`, run the hub's trust script and start `claude` in a new `twb-tmp/xxxx`: it shows no trust prompt; then start `agy` with the line the hub builds for a temporary folder: it shows no trust prompt and `~/.gemini/antigravity-cli/settings.json` is unchanged (compared with a copy taken before); kill the socket's server and remove the scratch folders

  - Claude Code 2.1.353 started in `twb-tmp/c1aa` after the hub's `trustTempFolder` wrote the `twb-tmp` entry: no trust prompt; the scratch account file kept every other key unchanged. Antigravity 1.6.1 with the hub's line (`agy --mode auto --settings '{"trustedWorkspaces":["…/twb-tmp/a9yy"]}'`): no trust prompt, its settings file unchanged.

## 9. Fix of the review before the pull request

- [x] 9.1 Delegate this group to `ka-developer`: layers `server` (with `shared`), `web` and `browser-extension`, findings R1-01 and R1-02, tasks 9.2 and 9.3, `design.md` (D4, D6) and the deltas of `temp-folders`, `task-board` and `browser-extension`
- [x] 9.2 R1-01: one rule for the folder choices of a launch form in `shared/launch-choices.ts`, built on `folderGroups` of `shared/launch.ts` with its keys (`folder:…`, `sub:…`), which the extension already stores, and `TEMP_KEY`, the temporary folder offered first only when asked for and on a connected machine; the target of a key from the same module. The panel's `LaunchFields.tsx` and the extension's `logic.ts` (re-exported, as the extension standards ask) both use it, and the extension keeps no copy of `TEMP_KEY` nor of the choice rule. Tests first in `server/src/launch-choices.test.ts` and `browser-extension/src/logic.test.ts`; see them fail where the behaviour changes, then implement, and verify the stored choices of the panel and of the extension still read back
- [x] 9.3 R1-02: the write script of `server/src/claude-trust.ts` takes the account file's lock (`<file>.lock`, as `take` of `host-creds.ts`) from its hash check to its write and releases it on exit; a lock left over a minute is taken over, and one that stays held makes the write give up for this launch. Tests first in `server/src/claude-trust.test.ts` (a held lock holds the write back until it is released; a stale lock is taken over; the lock is gone after the write); see them fail, then implement, and verify they pass
- [x] 9.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter browser-extension test` and the typechecks of the three layers pass

## 10. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 10.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify they pass
- [x] 10.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 10.3 Run `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`, and verify they pass
- [x] 10.4 Run `ka pr-check --before-review` and fix every failure it reports

## 11. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 11.1 Run `/ka:update-docs` for the new task target, `tempTasks` of the targets routes, the new place of temporary folders and the write into Claude Code's account file (server standards), and the API table of `README.md`; list the sections it changed

  - `docs/dev-standards/server-standards.md`: two bullets after the one on Claude Code's folder, on the trust write (`ClaudeTrust`, agy's `--settings`) and on `makeTempDir`/`openTempSpace`. `docs/dev-standards/web-standards.md`: the `LaunchFields` bullet gains `temp` and `finalTarget`. `docs/dev-standards/browser-extension-standards.md`: the targets bullet gains `tempTasks`. `README.md`: its API table was already updated in group 5.
- [x] 11.2 Add the changelog entry with `/ka:changelog` (an API contract and a flow visible to the end user)
- [x] 11.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter browser-extension test` pass

## 12. Review loop
<!-- ka-step: 6 -->

- [x] 12.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 12.2 Run `/ka:adversarial-review temp-folder-tasks`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers in the group «Fix of the review before the pull request»
- [x] 12.3 Open the pull request with `/ka:commit --pr`
- [x] 12.4 Run `/ka:review-pr` in rounds as the bounded review loop says, and tick this task once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered

## 13. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 13.1 Run `/ka:update-features temp-folder-tasks`
- [x] 13.2 Run `ka features-check --strict` and verify it exits 0
- [x] 13.3 Run `pnpm --filter server test` and `pnpm --filter browser-extension test`, and commit with `/ka:commit` once they pass

## 14. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 14.1 The project has no E2E suite; this step does not apply

## 15. Human review
<!-- ka-step: 9 -->

- [x] 15.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at a24de05: deployed on the owner's yes (deploy run 50875843432, success); the hub ran v1.51.0 before the trial
- [x] 15.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner reviewed it on the hub trial and approved it ("todo ok")

## 16. features-check before the archive
<!-- ka-step: 10 -->

- [x] 16.1 Run `ka features-check --strict` and verify it exits 0, as the last task before `openspec archive`

## Workflow follow-up

- After the approval: `openspec archive temp-folder-tasks -y`, `ka pr-check --archived`, commit the archive moves, merge with `gh pr merge --squash`, the harness feedback and the post-merge actions.
