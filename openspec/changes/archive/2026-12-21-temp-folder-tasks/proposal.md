# Proposal

GitHub issue: [#225 Tareas en una carpeta temporal](https://github.com/SantiagoSchez/tmux-web-bridge/issues/225).

## Why

A task of the «Tareas» board can only go to one of the machine's folders of «Nuevo espacio». Throwaway work (reviewing an email, a quick question that belongs to no project) has nowhere to go, while the panel already opens throwaway spaces with «Nuevo espacio › Temporal». Every temporary folder is new, so Claude Code and Antigravity also ask whether to trust it each time: a queued task would sit behind that question until the owner answers it.

## What Changes

- A task can target the machine's temporary folder: `target: { temp: true }` in `POST /api/tasks`, `POST /api/ext/tasks` and `PATCH /api/tasks/:id`, kept as such in `tasks.json`. The folder does not exist while the task waits in the Inbox. When the task launches, the hub makes a new temporary folder, opens a `tmp-xxxx` space there with its window marked `@twb_temp`, and starts the task's agent with its prompt and instructions, as any task.
- A temporary task with `worktree` (or `base`) is refused with 400: the folder is not a repository.
- A temporary task needs only its machine to be in the panel. Any connected machine can take one, with or without «Comando al abrir».
- `GET /api/ext/targets` says that the hub accepts temporary tasks, so a client offers the choice only to a hub that takes it.
- The panel's task form offers «Carpeta temporal» beside the machine's folders, and hides the worktree box while it is chosen. Editing an Inbox task moves it between a folder and the temporary folder. The board shows «Carpeta temporal» where a task's folder name goes.
- The browser extension's dialog offers «Carpeta temporal» when the hub accepts it, and hides the worktree fields while it is chosen. The dialog and the panel remember that choice per board, repository or account, as they remember a folder.
- Temporary folders move into a folder of twb's own inside the machine's temp dir (`${TMPDIR:-/tmp}/twb-tmp/xxxx`), private to the machine's user. Folders of the old layout (`…/twb-tmp-xxxx`) are still removed once nothing uses them.
- Claude Code does not ask to trust a temporary folder of twb: the hub records twb's temp parent folder as trusted in the machine's Claude Code account file once, and Claude Code applies that trust to every folder inside it. Antigravity does not ask either: its launch line in a temporary folder carries that one folder as trusted, for that session only, with `--settings`. This holds for the tasks and for «Nuevo espacio › Temporal». The added folders keep asking as they do today.

## Capabilities

### New Capabilities

- `temp-folders`: where the machine's temporary folders of twb live, when they are removed, and that the agents started in them do not ask to trust them.

### Modified Capabilities

- `task-board`: a task's target is a folder or the temporary folder; the form, the edit and the board's card show it; a temporary task with a worktree is refused.
- `browser-extension`: the dialog offers «Carpeta temporal» when the hub accepts temporary tasks.

## Impact

- Layers: `server` (with `shared`), `web`, `browser-extension`. No external service changes. The mail client that posts tasks with an access token can send the new target without being changed.
- API contract: `TaskRequest.target`, `TaskEdit.target` and `BoardTask.target` become `{ folder, sub? } | { temp: true }`; `ExtLaunchTarget` gains `{ temp: true }`; `ExtTargets` gains a field that says the hub accepts temporary tasks. All additive: an older extension keeps working with the new hub.
- Stored data: `tasks.json` accepts the new target; tasks saved before load unchanged, so no migration.
- Machines: the hub writes one entry into each machine's Claude Code account file (`~/.claude.json`, or `<CLAUDE_CONFIG_DIR>/.claude.json`) the first time it opens a temporary folder there. The temporary folders change their path on the machine.
- Code: `shared/types.ts`, `shared/board.ts`, `shared/agents.ts` with `shared/agent-agy.ts`, `shared/launch-choices.ts` (new), `shared/launch-agents.ts`, `server/src/board.ts`, `server/src/tasks.ts`, `server/src/temp.ts`, `server/src/actions.ts`, `server/src/index.ts`, `server/src/claude-trust.ts` (new), `web/src/components/LaunchFields.tsx`, `TaskForm.tsx`, `Tasks.tsx`, `web/src/prefs.ts`, `browser-extension/src/content.ts`, `logic.ts`, `background.ts`, `types.ts` and `styles.ts`; the API table of the root `README.md`.

## Non-goals

- Choosing where the temporary folder is made: it is the machine's temp dir, as now.
- Keeping a temporary folder after its window is closed.
- Skipping the trust question in added folders, their subfolders or worktrees.
- Temporary folders for automations and scheduled messages, which share the launch fields with the task form.
- Changing the mail client.
