# Proposal

GitHub issue: [#118 Antigravity (agy): lanzar desde el panel, Trello, automatizaciones y programados](https://github.com/SantiagoSchez/tmux-web-bridge/issues/118), phase 3 of the multi-agent epic (#116).

## Why

Every launch of the panel ends in `projectCommand` (a session without a prompt) or `taskCommand` (a task with a prompt and an optional worktree), and both ask the agent's provider what to type. Antigravity's provider has a placeholder `launch` that ignores the prompt, the permission mode and the worktree, and its `starts` never says yes. So a machine whose «Comando al abrir» is `agy` opens sessions with a bare `agy`, its tasks start `claude` without a word, and no dialog lets the owner pick Antigravity for one launch. Phase 2 (#117) made `agy` a first-class agent once it runs; this change makes it launchable from everywhere Claude Code is.

## What Changes

- Antigravity's provider types its real launch line: `[cd <folder> &&] <command> --mode auto | --dangerously-skip-permissions [-i '<prompt>']`, and recognises a command that starts `agy` (by name or path), so a machine whose «Comando al abrir» is `agy` launches `agy` everywhere. Claude Code's lines do not change in any byte.
- Every launch carries the agent chosen for it. An optional `agent: 'claude' | 'agy'` joins the tree actions that open a session (`openProject`, `newWindow`, `createFolder`, `openWorktree`, `tempSpace`, `launchTask`), `ExtLaunchRequest`, `TaskRequest`/`TaskEdit`, `BoardTask`, `Automation`, `ScheduledMessage` and `ScheduledMessageInput`. A request without it launches the machine's default agent; an unknown value is refused with a 400.
- The machine's default agent is the one its «Comando al abrir» starts, else Claude Code. No migration: the setting keeps its value. When the chosen agent is the machine's, its command is typed with its own options; otherwise that agent's default command.
- Stored entries keep their agent: `tasks.json`, `automations.json` and `scheduled.json` save it, and an entry saved before this change (no `agent`) launches with Claude Code, which is what it launched with.
- A new worktree for an agent that cannot make its own (Antigravity has no `--worktree`) is always prepared by the hub. Without a `WorktreeCreate` hook the hub creates it as today and the agent starts in it with `cd`. With a hook, the hub types into the new window a line that runs that hook as Claude Code would, enters the folder it prints and starts the agent; a failing hook shows its error in the window and the agent does not start.
- An agent selector (Claude Code / Antigravity, each with its mascot unless «Mascotas de los agentes» is off) sits next to «Saltarse los permisos» in «Nuevo espacio», «Nueva ventana», the repo step, «Nuevo worktree», «Otra carpeta», «Nueva carpeta», the task form, the automations, the scheduled messages and the extension's dialog. It proposes the agent last launched in that folder from this device, else the machine's default. A session dialog on a machine whose command starts no agent (`nvim`, or only the shell) shows no selector and types that command as today.
- The extension learns from the hub whether it launches Antigravity (each machine's default agent in `/api/ext/targets`); against an older hub it says so instead of launching Claude Code silently.
- Reloading a window resumes `agy` with the permission mode chosen, as it already does for Claude Code (host kit `reload`).
- The texts that say «Claude» where the agent may now be either («¿Dónde arranca Claude?», «Sin marcar, Claude arranca en auto mode», «Una ventana sin carpeta ni Claude», «En una carpeta temporal, con Claude», «Recargar ventana (.zshrc y Claude)», Ajustes › Carpetas, Automatizaciones, Trello, GitHub and Extensión, and the extension's manifest, options page and dialog) say «el agente» or name the chosen one.

## Capabilities

### New Capabilities

- `launch-agent`: which agent each launch starts. The agent selector of the launch dialogs, the agent it proposes (per folder on the device, else the machine's), the machine's default agent from its «Comando al abrir», and the agent kept by stored tasks, automations and scheduled messages.

### Modified Capabilities

- `agent-providers`: Antigravity is launched with its prompt and permission mode and recognised as a machine's command; reloading an `agy` window applies the permission mode.
- `worktree-base`: a worktree for Antigravity is prepared by the hub, running the repository's `WorktreeCreate` hook in the window when there is one.
- `new-space-dialog`: the first screen's footer holds the agent selector beside «Saltarse los permisos».
- `task-board`: a task holds its agent.
- `scheduled-messages`: a scheduled message launches with its agent.
- `browser-extension`: the dialog offers the agent, remembers it per folder, and says when the hub cannot launch Antigravity.

## Impact

- **Layers**: `server` (with `shared`), `web`, `browser-extension`, `host-kit`. `stream-deck-plugin` is untouched.
- **External services**: none new. The host kit's `reload` changes on the machines once they update the kit; an older kit reloads `agy` without the permission mode, as today.
- **Contracts** (all additive): `agent?: AgentId` on the `ActionOp`s that open a session and `launchTask`, `ExtLaunchRequest`, `TaskRequest`, `TaskEdit`, `BoardTask`, `Automation`, `ScheduledMessage`, `ScheduledMessageInput`; `agent?: AgentId` on `ExtHostTargets` (the machine's default agent, absent from an older hub). Stored files `tasks.json`, `automations.json` and `scheduled.json` gain an `agent` field; an older hub put back ignores it and launches Claude Code. No new environment variable, no data migration.
- **Wiring**: the launch path of `index.ts` (`launchOnHost`, the `launchTask` op, the task, automation and scheduled routes) carries the agent: a boot smoke test is part of the change.

## Non-goals

- `agy`'s plan mode and `--mode accept-edits`: only auto and skipping permissions are offered, as with Claude Code.
- Gemini accounts (Issue #119) and Codex (Issue #120).
- Switching the agent of a pane already open.
- Checking that `agy` is installed on a machine before launching it: a machine without it shows the shell's «command not found» in the new window.
- Resuming `agy` with a permission mode from tmux-resurrect or from the copied close command, which stay as they are.
