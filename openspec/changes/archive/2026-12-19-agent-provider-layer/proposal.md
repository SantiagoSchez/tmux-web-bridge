# Proposal

## Why

twb only knows Claude Code, and that knowledge is spread across the hub, the panel and the host kit: who Claude is (`pane.command === 'claude'` in `runsClaudeCode`, a looser `isClaude` in the menus, the version-shaped process title in `commandName`), what is typed to start or resume it (`DEFAULT_COMMAND`, `projectCommand`, `taskCommand`, the resume commands the close dialog copies, the kit's `reload`, `close` and resurrect restore), what its idle state is called (`PaneState` `'claude'`), how its screen is read (`shared/claude-box.ts`) and how its accounts are kept. The agent messages of PR #211 added one more layer of the same coupling. Supporting Antigravity (`agy`) and Codex (epic Issue #116) means describing each agent once, in a provider, and having the rest of the code ask the provider. This change is phase 1 of that epic (Issue #122): it introduces the layer with Claude Code as its first and only provider, so the next phases add a provider instead of editing every call site.

## What Changes

- An agent provider in `shared/`: its identity and name, how its process is recognised, how its launch and resume commands are built (prompt, permission mode, resume a session or continue the last one, native worktree), which extras it supports (📎, `[Image #N]`, choice menus, cleaning on copy, agent messages) and how its input box is read from the screen. Claude Code is the only provider.
- One detection: `agentOf(pane)` replaces `runsClaudeCode` (`shared/panes.ts`) and `isClaude` (`web/src/menus.ts`), which today answer differently. **BREAKING** (internal contract): `PaneInfo` gains `agent` (the provider's id, or null) and `claudeSession` becomes `agentSession`.
- A neutral idle state. **BREAKING** (internal contract): `PaneState` `'claude'` becomes `'idle'`, in the hub, the panel and the kit (its state files and `@win_state`). Dictation, notices, «Pendientes», the automations, the labels and the agent messenger follow.
- One command builder: `projectCommand` (`server/src/actions.ts`), `taskCommand` (`server/src/tasks.ts`), the resume commands the close dialog copies and the default command of a machine's folders come from the provider. The commands typed stay exactly the ones typed today.
- The agent messages (`server/src/agent-messenger.ts`) ask the provider whether a pane's agent takes messages and whether its input box is empty, instead of `runsClaudeCode` and `boxIsEmpty` of `shared/claude-box.ts`, which becomes the Claude provider's screen reader.
- Accounts per agent on the hub: `AccountStore` and `AccountManager` receive the agent's account backend (login, the machine's credentials, profile, usage, and the file its accounts live in), and the hub builds one of each per agent. `claude-oauth.ts` and `host-creds.ts` become the Claude backend. Claude Code's accounts stay in `accounts.json`, in the same format and with no migration, so a hub of the previous version (the end of a branch trial, a rollback) still reads them; a later agent gets a file of its own.
- The host kit names its pane and global options for the agent, not for Claude. **BREAKING** (kit ↔ hub format): `@claude_session`, `@claude_cwd`, `@claude_account`, `@claude_rate_limits` and `@claude_limits_in_status` become `@agent_session`, `@agent_cwd`, `@agent_account`, `@agent_rate_limits` and `@agent_limits_in_status`. The kit migrates the options and state files of the panes already running when it loads. Its resume table (`reload`, `close`, the resurrect restore of `tmux-spaces.sh`) is keyed by agent, and `twb-agent.sh list` reads the neutral state.

## Capabilities

### New Capabilities

- `agent-providers`: which agent runs in a pane and what the hub, the panel and the kit do with it through that agent's provider: detection, the neutral states, the commands typed to start and resume it, the per-agent accounts, and the kit's per-agent options with their migration on machines that update.

### Modified Capabilities

None. Every user-visible behaviour of Claude Code stays as the current specs describe it (`agent-messaging`, `dictation`, `claude-accounts`, `account-auto-switch`, `usage-limits`, `pane-folder`, `window-title`, `project-tree`, `task-queue`…); only who decides it moves.

## Impact

- **Layers**: `server` (`server/**`, `shared/**`), `web`, `host-kit`. `browser-extension` and `stream-deck-plugin` do not change: the extension launches through the hub, and `GET /api/status` lists only the states question, attention, done and busy, so the `'claude'` → `'idle'` rename never reaches it. No external service is touched.
- **Shared types**: `PaneState`, `PaneInfo` (`agent`, `agentSession`). The hub and the panel ship together in one release, so no consumer outside the repository reads them.
- **Data**: none migrated. `accounts.json` keeps its name and format as Claude Code's accounts; nothing persisted holds the `claude` state.
- **Kit format**: the five tmux options above, and the state value in the kit's state files and `@win_state`. A machine on the previous kit keeps its pane states (they come from `@pane_icon`, unchanged), but until its kit is updated the panel loses that machine's Claude session ids (resume falls back to `--continue`), Claude's folder (falls back to tmux's) and the statusline's limits. The panel's update banner updates every kit at once.
- **Users' own configuration**: a `~/.tmux.conf` or a Claude Code `settings.json` written by hand may call `tmux-window-title.sh` (`start`, `state busy`, `state question`, `rename`); those subcommands and their arguments do not change. A statusline of their own (an install with `--skip-claude`) that copied the kit's block «Límites de uso para el panel web» writes the old option names: the block has to be copied again, or the panel stops showing that machine's limits and account; the README and the changelog entry say so.
- **Wiring**: `server/src/index.ts` builds the account managers with their backend, so the change needs a boot smoke test.
- **Not in this change** (non-goals): any agent other than Claude Code (Issues #117 to #120); the agent picker in the launch dialogs (Issue #118); accounts and limits grouped by agent in the panel (Issue #119), so the panel's `AccountsInfo` keeps its shape; a per-agent adapter of the hooks' JSON in the kit, which waits for a second payload shape (Issue #117); renaming the visible labels («Claude Code» in Ajustes and «Actividad») or the settings section's id; agent messages between different agents; changing the commands saved in automations and scheduled messages.

GitHub issue: [Issue #122](https://github.com/SantiagoSchez/tmux-web-bridge/issues/122) (epic [Issue #116](https://github.com/SantiagoSchez/tmux-web-bridge/issues/116)).
