# Design

## Context

See proposal.md for the motivation. Today:

- Every launch ends in `projectCommand(command, skipPermissions)` (`server/src/actions.ts`, sessions without a prompt: `openProject`, `openWorktree`, `openFolderWindow`, `tempSpace`) or `taskCommand(command, skipPermissions, prompt, worktree?, cd?)` (`server/src/tasks.ts`, called once, from `launchTask`). Both pick the agent from the machine's command (`machine.command`, `settings.commands[host] ?? DEFAULT_COMMAND`) through `agentByCommand`, and `taskCommand` falls back to `defaultAgent` (Claude Code).
- `launchTask` is reached by the `launchTask` tree action («Nuevo worktree») and by `launchOnHost()` of `index.ts`, which the board (`board.ts`), the automations (`automations.ts`) and the scheduled messages (`scheduled.ts`) use.
- `agy`'s provider (`shared/agent-agy.ts`) has a placeholder `launch` and `starts: () => false`.
- Worktrees: `prepareScript` (`server/src/worktree-base.ts`) detects a `WorktreeCreate` hook by a text match and, with one, leaves the worktree to `claude --worktree` (`native`, `hook`, `reused` without a path); without one it creates the worktree and `claude` starts in it with `cd` (`created`, `reused` with a path).
- The extension posts a `TaskRequest` to `/api/ext/tasks`; the hub copies its fields one by one (`parseFields` of `board.ts`), so an older hub drops an unknown `agent`. The extension has no route that tells the hub's version or capabilities.
- The kit's `reload` (`host-kit/tmux-window-title.sh`, `cmd_reload`) adds the permission mode only to `claude`; `agent_resume` (`host-kit/lib.sh`) resumes `agy` without one.

## Goals / Non-Goals

**Goals:**

- One place decides which agent a launch starts and what is typed for it, shared by every launch path.
- Claude Code's typed lines stay byte for byte as they are.
- A worktree made for `agy` lands where, and prepared as, a Claude Code one would.

**Non-Goals:**

- Detecting whether `agy` is installed on a machine.
- A per-agent permission mode other than auto and skip.
- Running the worktree hook with every field Claude Code sends (`session_id`, `transcript_path`): the hub has no session to name.

## Flow

```
panel (web)                         hub (server)                                   machine
─────────────                       ────────────                                   ───────
dialog: agent + skip ── WS action {op, agent?, skipPermissions?} ──► runAction / launchTask
task form ── POST/PATCH /api/tasks {agent?} ──► route fills agent ──► TaskBoard ── launchOnHost ──► launchTask
automation form ── POST /api/automations {agent?} ──► route fills agent ──► Automations ── launchOnHost ──► launchTask
scheduled form ── POST /api/scheduled {agent?} ──► route fills agent ──► Scheduled ── launchOnHost ──► launchTask
extension ── GET /api/ext/targets ◄── hosts[].agent (machine's default agent)
extension ── POST /api/ext/tasks {agent?} ──► route fills agent ──► TaskBoard ...
                                    launchTask: prepareScript over SSH ──────────────► git, hook detection
                                                ◄── prepared + hook definitions
                                    launchAgent(machine.command, agent) → provider.launch
                                    tmux send-keys -l <line> ──────────────────────► new window's shell
reload menu ── WS reloadWindow {skipPermissions} ──► tmux-window-title.sh reload <pane> <mode> ──► kit resumes the pane's agent with the mode
```

## Decisions

### D1. One shared function resolves the agent and the command of a launch

**Context.** `projectCommand` and `taskCommand` each decide the agent from the machine's command, and the panel and the extension also need the machine's default agent to propose it.

**Decision.** `shared/agents.ts` gains `machineAgent(command): AgentProvider | null` (the agent the command starts; null for `nvim` or an empty command) and `launchAgent(command, agent?: AgentId)`, which returns the provider and the command to type: the agent asked for, else `machineAgent(command) ?? defaultAgent`; the machine's command when that agent is the one it starts, else the agent's `defaultCommand`. `projectCommand` keeps typing the machine's command as it is when no agent is asked and the command starts none (today's `nvim` case); with an explicit agent it launches that agent. `taskCommand` takes an options object (`{ command, agent?, skipPermissions, prompt, worktree?, cd?, hookLine? }`) instead of five positional arguments.

**Consequences.** The panel and the extension use the same function to know a machine's default agent and whether a session dialog shows the selector (`machineAgent(command) !== null`). Claude Code's lines come out of the same `claude.launch` with the same options, so they do not change.

### D2. agy's provider types its real line and recognises `agy` commands

`agy.launch` builds `[cd <folder> &&] <command> --mode auto|--dangerously-skip-permissions [-i <prompt>]`, quoting the folder and the prompt with `shellWord` as Claude's does. `agy.starts` matches `/^(\S*\/)?agy(\s|$)/`. The provider interface gains `worktrees: boolean` (the agent makes a worktree itself with `--worktree`): `true` for Claude Code, `false` for `agy`. `agy.launch` ignores `worktree`: the hub decides how its worktree is made (D4).

Alternative considered: a per-provider `worktreeFlag?: string`. Rejected: no other agent has a flag with Claude's semantics (hook, branch naming), and the hub must know whether to prepare the worktree, not how to spell a flag.

### D3. A request without an agent starts the machine's; a stored entry without one is Claude Code's

**Context.** Two absences mean different things: an older extension's request (the owner chose nothing, so the machine decides) and an entry saved before this change (it launched Claude Code and must keep doing so).

**Decision.** The routes that create or replace a stored launch (`POST /api/tasks`, `POST /api/ext/tasks`, `POST /api/automations`, `POST /api/scheduled`) fill a missing `agent` with the machine's default agent before handing the body to the store, through `withHostAgent` of `index.ts`, which reads `settings.commands` and calls `withMachineAgent` of `tasks.ts`. `PATCH /api/tasks/:id` fills nothing: a task always holds an agent, and an edit without one keeps it. An `agent` that is present but not an `AgentId` is refused with 400 (`Agente desconocido: <valor>`), by the stores' strict validation (`parseFields`, `sanitize` of `automations.ts`, `parseScheduled` of `shared/scheduled.ts`). When loading their files, the stores treat a missing or unknown `agent` as `'claude'`. The tree actions are not stored: `runAction` and the `launchTask` op pass `op.agent` through, refusing an unknown one with the action's error, and a missing one resolves to the machine's default in D1.

**Consequences.** Stored entries always carry an explicit agent from now on. The stores need no access to the settings, so their constructors and wiring do not change; only the routes do.

### D4. The worktree hook of an agent without `--worktree` runs in its window

**Context.** The owner chose to run the hook in the window (a hook may install dependencies for minutes; the hub cuts a launch at 25 s and the extension gives up at 30 s).

**Decision.** When the agent's provider has `worktrees: false` and `prepareScript` answers `native`, `hook` or `reused` without a path (the cases a hook handles), the hub needs the hook's command. `prepareScript` takes a flag to print the hook definitions it matched: each settings file that declares `WorktreeCreate` (user, project, project local of the checkout and of the main one) as `K\t<file>\t<base64 of the file>`, each enabled plugin's hook file with its plugin root as `P\t<root>\t<file>\t<base64>` (the file's path names it in the error below), the root taken from `installed_plugins.json`'s `installPath` when listed there (the entry of this repository's project first, then the main checkout's, then the user's, then any other), else, or when that folder lacks the hook file, the plugin's most recent cached version folder. A file reached both as the checkout's and the main one's is read once. Files are read with `head -c` up to the size the harness config reader already allows. The hub parses them in Node (`worktreeHook()` in `worktree-base.ts`) and takes the first `command` hook of `WorktreeCreate` in the order of the search: each settings file (user, project, project local of the checkout and of the main one), followed by the plugins that file enables. `taskCommand` then types:

```
cd <target folder> && d=$(printf '%s\n' '<json>' | CLAUDE_PROJECT_DIR=<target folder> [CLAUDE_PLUGIN_ROOT=<root>] sh -c '<command>') && [ -n "$d" ] && cd "$d" && agy --mode auto -i '<prompt>'
```

with `<json>` = `{"hook_event_name":"WorktreeCreate","name":"<worktree>","cwd":"<target folder>"}`, every value quoted with `shQuote`. A hook that exits non-zero, or prints nothing, stops the `&&` chain: its error stays on the window and the shell waits. A file whose JSON cannot be read is skipped, as Claude Code does not load it. When none is left, the launch fails with «No se ha podido leer el hook WorktreeCreate de <file>», before any window opens; when the hooks found have no `command` hook (an empty list, an `http` hook), it fails with «El hook WorktreeCreate de <file> no tiene ningún comando que se pueda ejecutar»; and when the text match found a hook whose definition was not printed (a plugin whose hook is only in an older cached version), with «No se ha encontrado el hook WorktreeCreate».

Alternatives considered: running the hook over SSH before opening the window (rejected by the owner: the 25 s budget), and a kit helper that finds and runs the hook (rejected: it would need a JSON parser on every machine and a kit version gate, while the hub already parses JSON).

**Consequences.** A launch of `agy` with a hook types a long line that shows in the window and in the shell history. A hook that writes logs to stdout besides the path breaks `cd`, as it breaks Claude Code.

### D5. The selector is one web component; its memory is a device pref

`web/src/components/AgentPicker.tsx` renders two choice buttons (Claude Code, Antigravity), each with the agent's mascot standing awake when `prefs.mascots` is on: a `rest` pose of `shared/mascots.ts`, outside the pane states (`MascotState`, which the Stream Deck draws, does not change), with open eyes, no bubble, no particles and a calm breathing and blinking cycle, drawn by `Mascot` like any pose, bound to a value and an `onChange`. A session dialog shows it only when `machineAgent(command)` is not null. The memory is `prefs.launchAgents: Record<string, AgentId>`, keyed `host\tfolder\tsub` per folder (as `worktreeBases`) and `host` per machine, written after a successful launch; the helper `agentProposal(host, place?)` (`web/src/launchAgent.ts`), over `proposedAgent` of `shared/launch-agents.ts`, reads the folder's entry, then the machine's, then `machineAgent(command) ?? defaultAgent`. The forms (`TaskForm`, `Automations`, `Scheduled`) move the selector when the folder changes, until the owner touches it. Editing a stored entry shows its saved agent. The quick «Temporal» entries of `menus.ts`, which show no dialog, use the machine's remembered agent.

### D6. The extension learns each machine's agent from `/api/ext/targets`

`ExtHostTargets` gains `agent?: AgentId`, the machine's default agent, filled by `hostTargets()`. Its presence is how the extension knows the hub launches Antigravity: a target list with no `agent` on any machine comes from an older hub, and the dialog then offers only Claude Code with the note «Actualiza el hub para lanzar Antigravity». The extension's `Memory` gains `agents: Record<string, AgentId>` keyed `host\tfolderKey`, saved when a task is added. Its dialog shows the names only (no mascots: it has no access to the panel's drawings and keeps its bundle small). The worktree label «En un worktree nuevo `claude --worktree`» becomes «En un worktree nuevo».

### D7. The kit reloads `agy` with the permission mode

`cmd_reload` builds the mode flags per agent: `--permission-mode auto`/`--dangerously-skip-permissions` for `claude` as today, `--mode auto`/`--dangerously-skip-permissions` for `agy`, and `agent_resume` takes the command with the flags for either agent. The panel's reload dialog offers «Saltarse los permisos» when any pane of the window has an agent (`markedAgentOf`), not only Claude Code. A machine on an older kit reloads `agy` without the mode, as today; no version gate is needed because the hub's call does not change.

## Risks / Trade-offs

- [The typed hook line is long and lands in the shell history] → It is what the owner sees run; it carries no secret (the worktree name, the folder and the hook's command).
- [The hook's JSON input lacks `session_id` and `transcript_path`] → Hooks that need them fail visibly in the window. The known hook (koalarnes) reads only `name` and `cwd`.
- [A machine without `agy` installed] → The window shows the shell's «command not found»; out of scope (proposal).
- [A hook with no `command` (an empty `WorktreeCreate` list, an `http` hook)] → The text match counts it as a hook, so the hub leaves the worktree to it; for Antigravity the launch fails with its message instead of running a hook it cannot. Claude Code keeps its own handling.
- [The hook line is POSIX shell (`d=$(…)`)] → A window whose shell is `fish` cannot run it; bash and zsh can. The panel's other typed lines already assume a POSIX-like shell.
- [`agy` asks whether to trust each new folder, a new worktree included] → Its prompt waits until the owner answers in the window; the hub cannot answer for them.
- [A repository's committed `.claude/settings.json`, or a plugin it enables, runs its `WorktreeCreate` hook in Antigravity's window before agy asks whether to trust the folder; Claude Code runs it only in a trusted folder] → Accepted by the owner: the folders of Ajustes › Carpetas are the ones they added, and `agy --mode auto` already runs what the repository asks of it.
- [Several `WorktreeCreate` hooks] → The hub runs the first in a fixed order, documented in D4; Claude Code's own order is not documented.
- [Rollback to an older hub] → It ignores `agent` in the stored files and launches Claude Code for tasks, automations and messages saved with Antigravity; nothing is lost and a new upgrade launches them with `agy` again.
- [The extension against an older hub] → Covered by D6: Antigravity is not offered there.

## Migration Plan

No data migration: stored entries without `agent` are read as Claude Code's (D3), and «Comando al abrir» keeps its value. Deploy order does not matter: an older extension against a newer hub launches the machine's default agent; a newer extension against an older hub offers only Claude Code. The host kit change reaches each machine with its next kit update.

The change touches the launch wiring of `index.ts` (the routes and `launchOnHost`): the tasks include a boot smoke test of the hub.
