# Design

## Context

See proposal.md (Why) for the motivation. The coupling to Claude Code sits in these places today:

| What | Where |
|---|---|
| Is Claude running here? | `runsClaudeCode` (`shared/panes.ts`, `command === 'claude'`), used by dictation, the 📎, the agent messenger; `isClaude` (`web/src/menus.ts`, the command **or** any kit mark but 📡), used by the close dialog (the resume command it copies) and «Recargar ventana»; `commandName` (`server/src/host.ts`) turns a version-shaped process title into `claude` |
| The waiting state | `PaneState` `'claude'` (`shared/types.ts`), `ICON_STATES` (`host.ts`), `PRIO` and `STATE_LABEL` (`shared/window-details.ts`), `SUBMIT_STATES`/`CLEAN_STATES` (`shared/dictation.ts`), `FREE` (`agent-messenger.ts`); the kit's state files, `icon_for`, `prio_for`, `@win_state` and `twb-agent.sh list` |
| Commands | `DEFAULT_COMMAND` (`shared/folders.ts`), the `projects.command` default (`server/src/config.ts`), `projectCommand` (`actions.ts`), `taskCommand` (`tasks.ts`), the resume command the close dialog copies (`menus.ts`), the kit's `reload`, `close` (`tmux-window-title.sh`) and resurrect restore (`tmux-spaces.sh`) |
| Screen reading | `findInputBox`/`boxIsEmpty` (`shared/claude-box.ts`), `boxHoldsAttachment`/`clearKeys` (`shared/dictation.ts`), `parseChoices` (`shared/choices.ts`), `[Image #N]` (`claude-image.ts`, `/api/claude-image`) |
| Accounts | `AccountStore` (`accounts.json`), `AccountManager`, `AccountRotation`, all calling `claude-oauth.ts` and `host-creds.ts` directly |
| Kit ↔ hub options | `@claude_session`, `@claude_cwd` (pane, from `tmux-window-title.sh`), `@claude_account` (pane), `@claude_rate_limits` (global, from `statusline.sh`), `@claude_limits_in_status` (global, written by the hub) |

Constraints that shape the approach:

- `shared/` and `server/src/` are flat folders of modules (server standards, Structure); `shared/` holds plain TypeScript imported by four targets.
- The kit reaches a machine only at a release tag, through the panel's update banner, while the hub ships with the release. Between the two, a new hub talks to the previous kit; during a branch trial on the hub (release standards), always.
- The hub can be put back on an earlier version (the end of a branch trial, a rollback) on the same `dataDir`. A login's refresh token works once, so a stale copy of `accounts.json` is worse than none.
- `twb-agent.sh` and `GET /api/agents` came with PR #211 and are not released yet (the last release is 1.47.0), so their state names change with no kit in the field using them.

## Goals / Non-Goals

**Goals:**

- Every decision that depends on which agent runs in a pane goes through one provider object, looked up from the pane.
- Claude Code keeps every behaviour the current specs describe: the provider is extracted from the code that exists, pinned by tests before the move.
- The next phase adds `agy` by writing a provider, an account backend and its kit hooks, without editing `tasks.ts`, `actions.ts`, `host.ts`, `agent-messenger.ts` or the menus.

**Non-Goals:**

- Designing for agents we have not read the payloads of. The kit's hook JSON adapter, a credential type wider than Claude's OAuth one and per-agent limit formats wait for the phase that brings a second shape (Issues #117, #119).
- Changing what the panel shows: `AccountsInfo`, `ClaudeAccount` and the settings section keep their names and shapes until the panel groups accounts by agent (Issue #119).

## Decisions

### D1. The providers are plain objects in two flat `shared/` modules

`shared/agents.ts` holds `AgentId` (`'claude'` for now), the `AgentProvider` interface, the registry and the lookups: `agentById(id)`, `agentByProcess(command)` (what runs), `agentByCommand(command)` (what a typed command starts), `defaultAgent`. `shared/agent-claude.ts` holds the Claude provider and absorbs `shared/claude-box.ts` (deleted, its test moved), the attachment check and `clearKeys` of `shared/dictation.ts`.

The interface covers what the call sites ask today, and no more:

- identity: `id`, `name` (`Claude Code`);
- process: `runs(command)` (`claude` or a version-shaped title) and `processName`, the command the panel shows;
- commands: `starts(command)` (`/^(\S*\/)?claude(\s|$)/`), `defaultCommand`, `launch({ command, skipPermissions, worktree?, prompt?, cd? })`, `resume({ path, session? })`;
- screen: `findInputBox(rows)`, `boxIsEmpty(screen)`, `boxHoldsAttachment(screen)`, `clearKeys(typed, width)`, `parseChoices(screen)`;
- extras: `attach` (📎 and upload), `images` (`[Image #N]`), `messages` (agent messages).

Alternatives: a folder per agent (`shared/agents/claude/…`) breaks the flat layout every other module follows; classes with inheritance add nothing over an object literal checked against the interface. Cleaning on copy (`shared/copy.ts`) stays as it is: it already runs on every pane and also handles other tools' quote bars, so tying it to an agent would change what a shell's copy gives.

### D2. Two answers about a pane: the agent that runs, and the agent that marked it

`runsClaudeCode` and `isClaude` disagree on purpose. Dictation must not submit to a shell left with a dead Claude's mark (the `dictation` spec), while the close dialog must copy the resume command of a Claude started from a shell without job control, which tmux reports as `zsh` (server standards, on `pane_current_command`). One merged answer would break one of them, so the pane carries both:

- `PaneInfo.agent: AgentId | null`: `agentByProcess(command)`, filled by the hub in `parse` (`host.ts`). Dictation, the 📎, the agent messenger and the input-box tap ask `agentOf(pane)`, which reads it.
- `PaneInfo.agentMark?: AgentId`: the kit's new `@agent` pane option, read as a known id or dropped. `markedAgentOf(pane)` gives `agentOf(pane)` or else, for a pane with a mark other than 📡, the marked agent. The close dialog's resume commands, «Recargar ventana», the choice buttons of a question's push and `[Image #N]` ask it.

On a machine with the previous kit there is no `@agent`, so a shell with a mark has no marked agent: the spec's «A machine on the previous kit keeps its states» says so, and the update banner ends it.

### D3. `idle` replaces `claude` as a state, with no compatibility mapping in the hub

`PaneState` becomes `'question' | 'attention' | 'done' | 'busy' | 'idle' | 'ssh'`. The hub never needed the kit's state name: it reads `@pane_icon` (🤖 → `idle`), and `@win_state` only when the name is known, so a previous kit's `claude` in `@win_state` falls back to the icon and needs no mapping. Nothing in `dataDir` stores a pane state (`activity.json` keeps only question, attention and done). `GET /api/status` never lists the waiting state, so the Stream Deck plugin and other readers see no change.

### D4. The commands come from the provider, pinned before the move

`projectCommand` and `taskCommand` keep their signatures and become: find `agentByCommand(command)`; with a provider, `provider.launch(...)`; without one, a space types the command as it is and a task falls back to `defaultAgent` (today's `DEFAULT_COMMAND` substitution). `DEFAULT_COMMAND` and the `projects.command` default read `defaultAgent.defaultCommand`. The close dialog's resume command calls `markedAgentOf(pane)?.resume({ path, session: pane.agentSession })`. Characterisation tests over the exact strings of today's `projectCommand`, `taskCommand` and resume commands are written first and kept unchanged through the move, so the spec's «The commands typed for an agent do not change» is proven by the same assertions before and after.

### D5. One account store per agent, Claude's in `accounts.json` unchanged

Context: the epic planned one `accounts.json` with an `agent` per account and the machine map nested by agent, migrated on start. A hub put back on the previous version (a branch trial's restore, a rollback) would then read a file it does not understand, and keeping the old file beside it is no fix: its refresh tokens are spent once the new hub refreshes them.

Decision: an `AccountBackend` (`server/src/account-backend.ts`) names the agent, its accounts file and the calls `AccountManager` makes today: `startLogin`, `exchangeCode`, `refresh` (with the dead-grant check), `fetchProfile`, `fetchUsage`, `inspectHost`, `writeHost`. `server/src/claude-backend.ts` implements it over `claude-oauth.ts` and `host-creds.ts`, with the file `accounts.json`. `AccountStore` takes its file from the backend, `AccountManager` takes the backend instead of importing those modules, and `index.ts` builds one store, manager and rotation per agent. The owner chose this in the planning session.

Consequences: no migration and a safe way back; an account belongs to its agent by the file it is in. The stored credential stays Claude's `OAuthCred`: generalising it against one example would be a guess, so Issue #119 widens the backend's credential type when Gemini's is known. `AccountsInfo` to the panel is still Claude's manager's.

### D6. The kit names its options for the agent and migrates live panes when it loads

`tmux-window-title.sh` writes `@agent`, `@agent_session` and `@agent_cwd` and clears them together; `statusline.sh` writes `@agent_account` and `@agent_rate_limits` (same entry format) and reads `@agent_limits_in_status`; the hub's `FIELDS` and `globalOptionWrites()` read and write only these. The pane's agent goes in a file of its own beside its state file, `<pane>.agent`, written as `claude` by this phase's hooks (all of them are Claude Code's) and removed with the state; a pane without it reads as `claude`. It is not a fourth column of the state file: a kit rolled back to the previous tag reads that file with `IFS=$'\t' read -r state name sid`, which would take the column as part of the session id (the archived decision that put Claude's folder in `<pane>.cwd` avoided a fourth field for the same reason). The state value `claude` becomes `idle`.

A `migrate` subcommand of `tmux-window-title.sh`, run by `tmux.conf` when the kit loads (`run-shell -b`), moves every pane's `@claude_session`/`@claude_cwd`/`@claude_account` to the new names with `@agent claude`, moves the global `@claude_rate_limits` to `@agent_rate_limits` and drops `@claude_limits_in_status` (the hub writes `@agent_limits_in_status` itself), rewrites state files whose state is `claude`, unsets the old options and refreshes the windows. The account and the limits move too, so the panel keeps showing them until Claude Code's statusline repaints under the new names. It finds nothing to do on a second run (host-kit standards, «A renamed kit setting migrates once»). Alternative: the hub reading both names until every machine updates; that is a compatibility layer kept alive in the hub for a transition the update banner closes in one click.

The kit keeps one resume table, `agent_resume <agent> <session|-> <dir>`, used by `reload`, `close` and `tmux-spaces.sh`'s resurrect restore. It lives in `host-kit/lib.sh`, which both scripts source, with `read_state`: a state file read with `IFS=$'\t'` would take an empty column (a session with no id) as missing, and `read_state` adds the agent from `<pane>.agent`. The resurrect save keeps each agent's panes in a file named for it, `<agent>-panes.tsv`, with the previous kit's four columns: Claude Code's is still `claude-panes.tsv`, which a rolled-back kit restores as before, and the restore skips the file of an agent the kit does not know. `twb-agent.sh list` maps `idle` instead of `claude`.

This departs from the host-kit convention «Older kits keep working with a newer hub» for the five options: states keep working, the Claude data waits for the update. The epic (Issue #116, «Migración sin compatibilidad») decided it; the host-kit standards get the exception written down.

### D7. The agent messenger asks the provider

`AgentMessenger` replaces `runsClaudeCode` with `agentOf(pane)?.messages`, its `FREE` states with `idle` and `done`, and `boxIsEmpty` with the receiving pane's provider's. Its texts keep saying «Claude Code»: it is the only agent with `messages`, and the `agent-messaging` spec words its errors that way. The kit's `SessionStart` sentence and `PreToolUse` allowance for `twb-agent.sh` stay in `claude-hooks.json`, already Claude's own hooks file.

### D8. The flow between the layers

```
Claude Code hook ──> tmux-window-title.sh ──> state file (state, name, sid, agent)
                                         └──> @pane_icon, @agent, @agent_session, @agent_cwd
statusline.sh ─────> @agent_account, @agent_rate_limits      (reads @agent_limits_in_status)
hub poll (host.ts) ─> PaneInfo { state: idle…, agent (process), agentMark (@agent), agentSession, path (@agent_cwd) }
                  └─> broadcast tree ─> panel: agentOf / markedAgentOf ─> provider (menus, 📎, dictation)
hub services ──────> agentOf / markedAgentOf ─> provider (commands, messenger, paste, choices)
hub accounts ──────> AccountManager(claude backend) ─> accounts.json, host-creds scripts, Anthropic
```

### D9. Wiring and its boot smoke test

`server/src/index.ts` changes how the account store, manager and rotation are built (per agent, with a backend) and what the messenger and the paste path receive. Typecheck and unit tests do not catch a wrong composition root, so the tasks include a boot smoke test: start the hub on a temporary `dataDir` with an `accounts.json` of the previous version, wait for its ready line, check the accounts load, stop it.

## Risks / Trade-offs

- [A branch trial runs this hub against machines on the previous kit, so the trial shows no Claude folder, session id, account or limits] → It is the spec's «A machine on the previous kit» behaviour, and what the trial is for; the kit's own migration is proven by `scripts/test-window-title.sh` and `scripts/test-spaces.sh`, since no machine gets the kit before the release.
- [The rename misses a reader of a `@claude_*` option] → The task group of the kit ends with a search of the repository for `@claude_` that must come back empty but for the migration and its test.
- [`PaneInfo` and `PaneState` change under the panel's code] → They are compiler-checked types: the typecheck of `web` lists every use, and the payload audit task lists producers and consumers by hand as well.
- [A machine rolled back to the previous kit while the hub stays on this version] → The same as a machine not updated yet: Claude data waits for the next update. The previous kit never clears the `@agent*` options this kit left in its tmux, so the hub reads them only from a kit that says it is `AGENT_KIT` (`server/src/host.ts`, the release that ships this change, 1.48.0 by `ka changelog release --dry-run`) or later; otherwise a shell would keep the folder of a Claude Code that exited, the close dialog a session id from before a `/clear`, and the limits would freeze. If another release takes 1.48.0 before this change merges, `AGENT_KIT` rises with it: a task of the human review step compares the two before the merge. The previous kit reads this kit's state files and resurrect save as its own, since the agent sits in files it never opens; a pane left in `idle`, a state it does not know, shows no 🤖 until Claude Code's next turn writes the state again.
- [A Claude Code statusline written by hand (an install with `--skip-claude`) copied the kit's block that publishes the limits and the account] → That copy keeps writing `@claude_rate_limits` and `@claude_account` and reading `@claude_limits_in_status`, which the hub no longer reads or writes, so the machine's limits and account stop showing. `migrate` moves them once, not after each repaint. The README and the changelog entry ask to copy the block again.
- [Claude Code repaints its statusline between the kit's update and the `source-file` that runs `migrate`] → The new statusline writes `@agent_rate_limits` with only its own account; `migrate` merges the two lists account by account (the sixth word of each entry), keeping the newer reading of an account and the other accounts' readings from `@claude_rate_limits`.
- [The provider interface fits Claude only] → It holds what the call sites ask today; Issue #117 will reshape it with `agy`'s needs in view, and the interface is internal, so that costs no migration.

## Migration Plan

1. Release the hub and the kit together. The hub needs no data migration: `accounts.json` is read as before.
2. After the deploy, the panel shows the update banner; the owner updates every kit at once. Each machine's tmux loads the new `tmux.conf`, whose `migrate` moves the running panes' options and states.
3. Rollback: deploy the previous hub tag; it reads `accounts.json` as it left it, logins renewed since included. Machines already on the new kit show their states, without Claude data, until their kit goes back to the previous tag or the hub comes forward again.
