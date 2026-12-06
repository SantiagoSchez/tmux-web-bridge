# Proposal

GitHub issue: [#136](https://github.com/SantiagoSchez/tmux-web-bridge/issues/136).

## Why

When Claude Code moves into a worktree, the panel keeps showing the branch of the repository's main folder (`main`) for its pane, and loses the worktree's OpenSpec changes. The hub takes a pane's folder from tmux's `pane_current_path`, which is the folder of the process group in the terminal's foreground. When `claude` is started from a shell without job control (`tmux new-window "zsh -c 'claude …; exec zsh'"`, as scripts and other agents do), `claude` shares that shell's process group, and tmux reports the shell's folder, which never moves, instead of Claude's. The tasks the panel launches type the command into the window's interactive shell and are not affected; every other way of starting `claude` may be.

## What Changes

- The host kit publishes the folder Claude Code works in as a pane option, `@claude_cwd`, from the `cwd` of the JSON every Claude Code hook receives. It is set when Claude starts and updated on any later hook whose `cwd` differs (entering a worktree happens mid-turn, between two tool calls). It lives and goes away with the state the kit already keeps for the pane (`@claude_session`): cleared when Claude ends.
- The hub reads `@claude_cwd` in its poll and, when it is set, uses it as the pane's folder instead of `pane_current_path`. Everything that already follows a pane's folder follows it: its worktree or branch and its OpenSpec changes, the folder in its details, and the folder relative paths printed in it resolve against.
- A pane without `@claude_cwd` (no Claude in it, or a machine whose kit predates this change) keeps tmux's `pane_current_path`, as today.

## Capabilities

### New Capabilities

- `pane-folder`: which folder the panel takes as a pane's folder: Claude Code's own folder when it runs in the pane and the kit publishes it, tmux's otherwise; and how long Claude's folder holds.

### Modified Capabilities

None. `window-details` and `change-progress` already describe a pane's worktree, branch, folder and changes in terms of «its folder»; this change defines that folder and does not alter their requirements.

## Impact

- Layers: `host-kit` (`host-kit/tmux-window-title.sh`: the hook commands `start`, `state` and `tool` record the payload's `cwd`, `cmd_refresh` publishes and clears `@claude_cwd`; `scripts/test-window-title.sh`) and `server` (`server/src/host.ts`: the poll's format reads `@claude_cwd` and the pane's `path` takes it).
- Contracts: a new tmux pane option, `@claude_cwd`, written by the kit and read by the hub. No REST or websocket payload, shared type, data model or environment variable changes: `PaneInfo.path` keeps its type and gets a more accurate value.
- Compatibility: a newer hub with an older kit sees no `@claude_cwd` and behaves as today; a newer kit with an older hub sets an option nobody reads.
- The kit's part reaches each machine at the next release, through «Actualizar».
- No external service.
- Documentation: one changelog entry (a flow visible to the end user, across both layers) and the feature catalogue section for the new capability.

## Non-goals

- Changing how `claude` is started by scripts or other agents.
- Changing what tmux itself does with the pane's folder: «Nueva ventana» and splits from the panel keep using tmux's `#{pane_current_path}`, which a tmux format resolves on the machine.
- Reading Claude's folder from the process table (`/proc`, `lsof`): the hooks already have it and work on macOS and Linux alike.
- Following the folder of programs other than Claude Code.
