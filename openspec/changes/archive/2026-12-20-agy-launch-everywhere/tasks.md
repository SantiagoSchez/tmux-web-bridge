# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/118-antigravity-agy-lanzar-desde-panel-trello-y-mas` from `origin/master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`server/src/agents.test.ts`, `server/src/agent-agy.test.ts`, the launch cases of `server/src/actions.test.ts` and `server/src/ext.test.ts` (which tests `tasks.ts`), `server/src/worktree-base.test.ts`, `server/src/board.test.ts`, `server/src/automations.test.ts`, `server/src/scheduled.test.ts`, `browser-extension`'s tests, and the `reload` cases of `scripts/test-window-title.sh`), confirm they describe the intended behaviour, and write one line per module here: «tests up to date» or «tests updated/added in this change»
  - `server/src/agents.test.ts`: tests updated in this change (group 3): «a typed command starts Claude Code only» and «typing agy into a shell is the command as it is» pin the placeholder `agy` launch this change replaces.
  - `server/src/agent-agy.test.ts`: tests up to date (input box, choices and images; launch cases are added in group 3).
  - `server/src/actions.test.ts`: tests up to date (`projectCommand`'s Claude Code and `nvim` lines stay); cases added in groups 3 and 4.
  - `server/src/ext.test.ts`: tests updated in this change (group 3): `taskCommand`'s positional calls move to the options object with the same expected lines; `launchTask`'s cases stay and gain Antigravity's in group 5.
  - `server/src/worktree-base.test.ts`: tests up to date; the hook definitions are added in group 5.
  - `server/src/board.test.ts`, `server/src/automations.test.ts`, `server/src/scheduled.test.ts`: tests up to date; the agent cases are added in group 4.
  - `browser-extension/src/logic.test.ts`: tests up to date; the agent cases are added in group 7.
  - `scripts/test-window-title.sh`: tests updated in this change (group 8): «Recargar un panel con la conversación de agy guardada» and «…con un agy que no guardó su conversación» expect `agy` without a mode («sin los modos de Claude»), which the modified requirement «agy is resumed with its conversation» replaces.

## 3. The agent of a launch and agy's command

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/**`, `server/src/actions.ts`, `server/src/tasks.ts` and their tests), tasks 3.2 to 3.4, `design.md` (D1, D2) and the spec deltas of `agent-providers` and `launch-agent`
- [x] 3.2 Write failing tests: `agy.starts` is true for `agy`, `/usr/local/bin/agy --model fast` and false for `agyfetch`; `agy.launch` gives `agy --mode auto`, `agy --dangerously-skip-permissions`, `agy --mode auto -i '<prompt>'` with a prompt holding `$HOME` and a backtick left unexpanded, `cd '<folder>' && agy …` with `cd`, and never `--worktree`; `machineAgent` and `launchAgent` give the cases of the `launch-agent` requirement «A machine's default agent comes from its «Comando al abrir»» (`claude --model opus` kept for Claude Code, `agy` without `--model opus` for Antigravity, `nvim` → Claude Code for a task); every existing Claude Code line in `actions.test.ts` and `ext.test.ts` stays byte for byte
- [x] 3.3 Implement `machineAgent` and `launchAgent` in `shared/agents.ts`, `worktrees` on `AgentProvider` (`true` for Claude Code, `false` for Antigravity), Antigravity's `launch` and `starts`, `projectCommand(command, skipPermissions, agent?)` (a machine command that starts no agent is typed as it is when no agent is asked) and `taskCommand` with an options object carrying `agent`; verify 3.2 passes
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. The agent in the payloads and the stored launches

- [x] 4.1 Delegate this group to `ka-developer`: layer server (`shared/types.ts`, `shared/scheduled.ts`, `server/src/index.ts`, `actions.ts`, `tasks.ts`, `board.ts`, `automations.ts`, `scheduled.ts` and their tests), tasks 4.2 to 4.5, `design.md` (D3, D6) and the spec deltas of `launch-agent`, `task-board` and `scheduled-messages`
- [x] 4.2 Write failing tests: a `launchTask` and every `ActionOp` that opens a session (`openProject`, `newWindow` with a folder, `createFolder`, `openWorktree`, `tempSpace`) with `agent: 'agy'` types `agy`'s line, without it the machine's default agent's, and with `agent: 'gemini'` fails with «Agente desconocido: gemini»; `parseFields` (`board.ts`), `sanitize` (`automations.ts`) and `parseScheduled` refuse an unknown agent and keep a known one; loading a `tasks.json`, `automations.json` and `scheduled.json` entry without `agent` gives `'claude'`; a board task, an automation run and a scheduled message saved with `agy` launch `agy` (the request `launchOnHost` receives carries it); editing a task keeps the agent sent; `hostTargets()` gives each machine's default agent
- [x] 4.3 Add `agent?: AgentId` to the `ActionOp`s that open a session, `ExtLaunchRequest`, `TaskRequest`, `TaskEdit`, `BoardTask`, `Automation`, `ScheduledMessage`, `ScheduledMessageInput` and `ExtHostTargets`; pass it from `runAction` and the `launchTask` op to `projectCommand` and `launchTask`; carry it in `board.ts` (`launch()`, `edit()`'s cleared fields), `automations.ts` (`run()`) and `scheduled.ts`; add the `index.ts` helper that fills a missing `agent` with the machine's default agent in `POST /api/tasks`, `POST /api/ext/tasks`, `POST /api/automations` and `POST /api/scheduled` (`PATCH /api/tasks/:id` keeps the task's agent when the edit sends none); verify 4.2 passes
- [x] 4.4 Boot smoke test: start the hub on a temporary data folder and a free port (`pnpm --filter server dev` or the bundle, with an isolated `TMUX_TMPDIR`), wait for its ready log line, request `GET /api/tasks` and stop it; record the log line here
  - Ready line: `tmux-web-bridge escuchando en http://127.0.0.1:45553 (0 máquinas, config …/scratchpad/smoke/config.yaml)`; `GET /api/tasks` answered 200 `[]`; `POST /api/automations` with `agent: "gemini"` answered 400 «Agente desconocido: gemini», with `agy` it saved `"agent":"agy"`, without one `"agent":"claude"`; the hub's process group was killed and none was left.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm --filter browser-extension typecheck` pass

## 5. Antigravity's worktree and the hook in its window

- [x] 5.1 Delegate this group to `ka-developer`: layer server (`server/src/worktree-base.ts`, `server/src/tasks.ts` and their tests), tasks 5.2 to 5.4, `design.md` (D4) and the spec delta of `worktree-base`
- [x] 5.2 Write failing tests: `prepareScript` with the hook flag prints `K` for a settings file that declares `WorktreeCreate` and `P` with the plugin root (from `installed_plugins.json`'s `installPath`, else the last version folder) for an enabled plugin's hook file, run on a temporary repository with a fake `CLAUDE_CONFIG_DIR` as its existing tests do; `worktreeHook()` takes the first `command` hook in the order of D4 and fails with «No se ha podido leer el hook WorktreeCreate de <file>» on unreadable JSON; `launchTask` with `agent: 'agy'` types `cd <worktree> && agy --mode auto -i …` for `created` and `reused` with a path, and the hook line of D4 (JSON input with `name` and `cwd`, `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT` for a plugin's, `[ -n "$d" ] && cd "$d" &&` before `agy`) for `native`, `hook` and `reused` without a path; with `agent: 'claude'` the line is the one typed before
- [x] 5.3 Implement the hook flag of `prepareScript`, `worktreeHook()` and the hook line in `taskCommand`; verify 5.2 passes
- [x] 5.4 Check with the real `agy` 1.6.1 in an isolated tmux (every call with `-S <socket>` and `-f /dev/null`, never `install.sh`), against a hub started on a temporary data folder: a space opened with Antigravity types `agy --mode auto`; a task with a prompt starts `agy` with it; a task in a new worktree of a repository without a hook starts `agy` inside `.claude/worktrees/<name>`; a task in a new worktree of a repository with a project-level `WorktreeCreate` hook that creates a worktree and prints its path starts `agy` there, and one whose hook exits 1 leaves its error in the window and no `agy`; record what was typed and seen here
  - Driven by a tsx script calling `runAction` and `launchTask` with a real local `HostMonitor` on an isolated tmux (`-S`, `-f /dev/null`, `CLAUDE_CONFIG_DIR` pointed at an empty folder), not through the hub's routes.
  - Space with Antigravity: typed `agy --mode auto`; agy ran in the folder in «Auto mode».
  - Task with a prompt: typed `agy --mode auto -i 'di hola'`; agy answered «¡Hola!».
  - New worktree, no hook, base `master`: typed `cd '…/plain/.claude/worktrees/wt-plain' && agy --mode auto -i 'di hola'`; branch `wt-plain` at `origin/master`, agy's working folder the worktree.
  - New worktree, project hook: typed D4's hook line; the hook got the JSON and `CLAUDE_PROJECT_DIR`, created its worktree on the branch the hub made at `origin/master`, and agy started in the folder it printed.
  - Hook exiting 1: the window showed the hook's error and stayed at the shell; no agy started.
  - agy asks whether to trust each new folder, a new worktree included, before it takes the `-i` prompt (recorded in design.md's risks).
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. The agent selector in the panel

- [x] 6.1 Delegate this group to `ka-developer`: layer web (`web/src/**`), tasks 6.2 to 6.5, `design.md` (D5) and the spec deltas of `launch-agent` and `new-space-dialog`
- [x] 6.2 Add `launchAgents` to `web/src/prefs.ts` and the helper that proposes an agent (folder's entry, then the machine's, then `machineAgent(command) ?? defaultAgent`), and create `web/src/components/AgentPicker.tsx` (two choice buttons with the agent's `Mascot` in its idle state when `prefs.mascots` is on, the names alone when off)
- [x] 6.3 Put the selector beside «Saltarse los permisos» in `Dialogs.tsx` (the first screen of «Nuevo espacio» and «Nueva ventana», the repo step, «Nuevo worktree», «Otra carpeta», «Nueva carpeta», «Temporal»), hidden in the session dialogs when the machine's command starts no agent, and in `LaunchFields.tsx` for `TaskForm.tsx`, `Automations.tsx` and `Scheduled.tsx`, which follow the folder until the owner touches it and show a stored entry's agent when editing; send `agent` in every launch, write the memory after a successful launch, and show each automation's and scheduled message's agent in their lists; `menus.ts`'s quick «Temporal» uses the machine's remembered agent
- [x] 6.4 Make the reload dialog of `menus.ts` offer «Saltarse los permisos» for any agent pane (`markedAgentOf`), and change the texts of the `launch-agent` requirement «The launch texts do not assume Claude» in `Dialogs.tsx`, `menus.ts`, `Folders.tsx`, `Automations.tsx`, `TrelloSettings.tsx`, `GitHub.tsx` and `Extension.tsx`
- [x] 6.5 Check the panel in a browser against a local hub with an isolated tmux, at a phone width and a computer width: the selector in each dialog with mascots on and off, the proposal per folder after a launch, no selector on a machine whose command is `nvim`, an automation and a scheduled message saved with Antigravity reopened for editing; record the screenshots' paths here
  - Checked against an isolated hub with two local machines (`dev-box` with `claude`, `vim-box` with `nvim`), an isolated tmux and fake `claude`/`agy`, at 390 px and 1400 px; screenshots kept outside the repository.
  - The selector shows in «Nuevo espacio», the repository step, «Nuevo worktree», «Otra carpeta» and «Nueva carpeta», with the mascots and with names alone; none on `vim-box`, which types `nvim`.
  - A folder launched with Antigravity typed `agy --mode auto`; after launching `shop` with Claude Code the dialog proposes Claude Code there.
  - The reload dialog offers «Saltarse los permisos» for an agy pane.
  - An automation and a scheduled message saved with Antigravity were stored with `"agent":"agy"` and reopen with it, their lists naming it.
  - Not driven in the browser: the task form (it shares `LaunchFields` with the two forms checked) and a real «Nuevo worktree» launch (the test repository had no `origin`); group 5 covered that launch against tmux.
- [x] 6.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 7. The extension's agent

- [x] 7.1 Delegate this group to `ka-developer`: layer browser-extension, tasks 7.2 to 7.4, `design.md` (D6) and the spec delta of `browser-extension`
- [x] 7.2 Write failing tests in the extension's logic tests: the proposed agent is the folder's remembered one, else the machine's `agent` from the targets; a target list without `agent` (an older hub) offers only Claude Code with the note «Actualiza el hub para lanzar Antigravity»; adding a task sends `agent` and remembers it per machine and folder
- [x] 7.3 Implement the agent choice in `content.ts`'s dialog, its memory in `settings.ts`/`logic.ts`/`background.ts`, and the texts: «En un worktree nuevo» without `claude --worktree`, the description of `manifest.json` and `options.html` without Claude; verify 7.2 passes
- [x] 7.4 Commit the group with `/ka:commit` once `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` pass

## 8. Reloading agy with the permission mode

- [x] 8.1 Delegate this group to `ka-developer`: layer host-kit, tasks 8.2 to 8.3, `design.md` (D7) and the spec delta of `agent-providers`
- [x] 8.2 Write failing cases in `scripts/test-window-title.sh`: `reload <pane> auto` of an `agy` pane with conversation `abc-123` respawns it with `agy --mode auto --conversation abc-123`, `skip` with `agy --dangerously-skip-permissions --conversation abc-123`, without a conversation `agy --mode auto -c`; Claude Code's reload lines do not change
- [x] 8.3 Pass the mode flags per agent in `cmd_reload` (`host-kit/tmux-window-title.sh`) and `agent_resume` (`host-kit/lib.sh`); verify 8.2 passes
  - `agent_resume` already took the command to run for `agy`, so `host-kit/lib.sh` is unchanged; only `cmd_reload` passes the mode.
- [x] 8.4 Commit the group with `/ka:commit` once the host-kit test command passes

## 9. Payload audit

- [x] 9.1 List here every producer and consumer of `agent` on the `ActionOp`s, `ExtLaunchRequest`, `TaskRequest`, `TaskEdit`, `BoardTask`, `Automation`, `ScheduledMessage`, `ScheduledMessageInput` and `ExtHostTargets` (web senders, extension, routes, stores, `launchOnHost`, `launchTask`, `projectCommand`), and confirm each was updated
  - Producers, web: `Dialogs.tsx` sends it on `openProject`, `newWindow`, `createFolder`, `tempSpace`, `openWorktree` and the «Nuevo worktree» `launchTask`; `menus.ts` on the quick «Temporal» `tempSpace`; `openFolder.ts` on the folder link's `openProject`; `TaskForm.tsx` on POST and PATCH `/api/tasks`; `Automations.tsx` on POST `/api/automations`; `Scheduled.tsx` on POST `/api/scheduled`. Each sends none only where the machine's command starts no agent.
  - Producers, extension: `content.ts` puts the dialog's choice in the `TaskRequest`, `background.ts` posts it to `/api/ext/tasks`.
  - Producers, hub: `board.ts`, `automations.ts` and `scheduled.ts` put the stored agent in the `ExtLaunchRequest` they launch; `hostTargets` puts each machine's default agent in `ExtHostTargets`; `withHostAgent` in `index.ts` fills a stored launch posted without one.
  - Consumers: `runAction` (`actions.ts`) and `launchTask` (`tasks.ts`) validate it with `agentProblem` and type the agent's line through `launchAgent`; `board.ts`, `automations.ts` and `scheduled.ts` validate and store it, loading a missing one as Claude Code; the web reads `BoardTask.agent`, `Automation.agent` and `ScheduledMessage.agent` in its forms and lists; the extension reads `ExtHostTargets.agent` for its proposal and older-hub note.
  - The Stream Deck plugin sends no launch: its `agent` is the pane's, for the mascots, untouched by this change.
- [x] 9.2 Make `BoardTask.agent` required in `shared/types.ts` (the board always stores one): add `agent` to the fixtures of `server/src/board-rules.test.ts` and `server/src/status.test.ts`, and verify the server, web and browser-extension typechecks pass
- [x] 9.3 Commit the group with `/ka:commit` if it changed any file

## 10. Fix of the review before the pull request

- [x] 10.1 Delegate this group to `ka-developer`: layers browser-extension and server, findings R1-01 and R1-03 of the adversarial review, tasks 10.2 to 10.4, `design.md` (D6) and the spec delta of `browser-extension`
- [x] 10.2 Write a failing test in `browser-extension/src/logic.test.ts`: an agent picked by hand stays chosen when the machine or the folder changes, and the proposal applies only while none has been picked (scenario «A hand-picked agent stays»)
- [x] 10.3 Keep the hand-picked agent in the extension's dialog (`content.ts`), through a pure helper of `logic.ts`; verify 10.2 passes
- [x] 10.4 Say in the doc comments of `ExtLaunchRequest.worktree` (`shared/types.ts`) and `launchTask` (`server/src/tasks.ts`) that Claude Code makes its worktree with `--worktree` and that the hub prepares Antigravity's
- [x] 10.5 Commit the group with `/ka:commit`

## 11. Fix of the owner's review

- [x] 11.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), the owner's finding on PR #217 (the agent selector shows the mascots asleep), tasks 11.2 to 11.4, `design.md` (D5) and the spec delta of `launch-agent`
- [x] 11.2 Write a failing test in `server/src/mascots.test.ts`: each agent has a `rest` pose, standing with its eyes open, no bubble, no particles, no ring, four frames that are not all the same, its top-left corner free as every pose's (scenario «Awake, not asleep»)
- [x] 11.3 Draw the `rest` pose of Clawd and of Antigravity's arch in `shared/mascots.ts`, outside `MascotState`, and let `Mascot` draw it with its CSS motion; verify 11.2 passes
- [x] 11.4 Show the `rest` pose in `AgentPicker`, and check it in a browser on «Nuevo espacio» with the mascots on and off
  - Checked against the isolated hub on «Nuevo espacio» at 1400 px and 390 px: both mascots stand with their eyes open, breathe and blink, no «z» and no bubble; with the mascots off, the names alone. Screenshots kept outside the repository.
- [x] 11.5 Commit the group with `/ka:commit`

## 12. Fix of round 3

- [x] 12.1 Delegate this group to `ka-developer`: layers web and server, findings R3-01 and R2-01, tasks 12.2 and 12.3, `design.md` (D5)
- [x] 12.2 Say in `docs/dev-standards/web-standards.md`, with `/ka:update-docs`, that a mascot drawn for no pane state (the agent selector's) uses the `rest` pose (`Mascot state="rest"`, `mascotRestPose`), never `idle`, which is a pane's sleep (R3-01)
- [x] 12.3 Make the comments of `launchTask` and its callers in `server/src/tasks.ts` say the agent where they still say claude (R2-01)
- [x] 12.4 Commit the group with `/ka:commit`

## 13. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 13.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
- [x] 13.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 13.3 Run `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`, and verify both pass
- [x] 13.4 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`, and verify it passes
- [x] 13.5 Run `ka pr-check --before-review`, and fix every failure it reports

## 14. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 14.1 Run `/ka:update-docs`: the server standards say a launch's agent is resolved by `launchAgent` and that a stored launch keeps its agent (a missing one is Claude Code's); the web standards name `AgentPicker` and the `launchAgents` memory as the pattern for a launch dialog; the browser-extension standards say the extension learns what the hub launches from `ExtHostTargets.agent`; verify `ka docs-check` passes
- [x] 14.2 Add a changelog entry with `/ka:changelog` (es-ES): Antigravity can be launched from every launch dialog, the task board, the extension, the automations and the scheduled messages, with its prompt, its permission mode and its worktree, and each machine's «Comando al abrir» decides its default agent
- [x] 14.3 Commit the group with `/ka:commit`

## 15. Review loop
<!-- ka-step: 6 -->

- [x] 15.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 15.2 Run `/ka:adversarial-review agy-launch-everywhere`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers through the artifacts
- [x] 15.3 Open the pull request with `/ka:commit --pr`
- [x] 15.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered

## 16. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 16.1 Run `/ka:update-features agy-launch-everywhere` for the capabilities it adds and modifies
- [x] 16.2 Run `ka features-check --strict`, and verify it exits 0
- [x] 16.3 Run the test command of each layer the change touches, and commit with `/ka:commit` once they pass

## 17. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 17.1 The project has no E2E suite; this step does not apply

## 18. Human review
<!-- ka-step: 9 -->

- [x] 18.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 5daefb8: deployed on the hub (deploy run 50676033241, success); before the trial the hub ran v1.49.0
  - at 7fea9bd: deployed again on the hub after the fix of the owner's finding (deploy run 50677888729, success)
  - at aaacfce: not deployed again: the commits since 7fea9bd change only a standards line, code comments and the catalogue, so the hub already runs the same behaviour
- [x] 18.2 Ask the owner with `AskUserQuestion` who reviews the pull request, naming any before-human-review action that failed, and record the answer here
  - The owner reviews it: they try the branch on the hub and report back.
  - The owner asked for the selector's mascots to stand awake instead of asleep (fixed in group 11), then tried the branch again and approved it: «todo bien ahora».

## 19. features-check before the archive
<!-- ka-step: 10 -->

- [x] 19.1 Run `ka features-check --strict` as the last task before `/opsx:archive`, and verify it exits 0

## Workflow follow-up

- Archive with `openspec archive agy-launch-everywhere -y`, run `ka pr-check --archived`, commit the archive moves, merge with `--squash`, run `/ka:harness-feedback` and the post-merge actions.
