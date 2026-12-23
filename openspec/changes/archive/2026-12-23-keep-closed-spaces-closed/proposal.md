# Proposal

## Why

Closing the last space of a machine ends its tmux server (`exit-empty` is `on` by default). The next space opened from the panel starts another server from scratch, and tmux-continuum, with `@continuum-restore on`, restores the last save about two seconds later: the spaces the owner had just closed come back with their agents. It was seen on macOS in the machine's event log, and it reaches any machine with the kit and tmux-continuum. There is no GitHub issue for it.

## What Changes

- The kit keeps the tmux server alive when it has no spaces, so the next space opens on the same server and nothing is restored.
- When the owner closes the last space on purpose, from the panel or with the kit's shortcuts, the kit stops pointing at the last tmux-resurrect save. The closed spaces do not come back after the machine restarts either. The save files stay on disk.
- Spaces that end any other way (a shutdown, a logout, `kill-server`, a shell that exits or is killed) keep their save.
- A server started without `TERM` (the panel starts it over SSH) no longer leaves `default-terminal` empty when the owner's `tmux.conf` sets it from `${TERM}`: the kit fills in a value only when it is empty.
- Removing the kit gives `exit-empty` back.

Layers affected: `host-kit` (`host-kit/tmux.conf`, `host-kit/tmux-spaces.sh`, `host-kit/tmux-window-title.sh`, `server/src/kit.ts`) and `server` (`server/src/actions.ts`). No API payload, message, stored data or environment variable changes, and no external service is involved.

## Non-goals

- The server that the hub starts on macOS without an SSH agent (Issue #115).
- Forgetting the save when the last space ends because its shell exits (`exit`, Ctrl+D). From tmux it looks exactly like a shutdown that kills the shells first, and losing the spaces of a restart is worse than bringing closed ones back.
- Closing one of several spaces and restarting before tmux-continuum saves again: the closed one comes back, as before.
- A key of the owner's own that closes a space, a window or a pane without going through the kit's `close`: it keeps the save.

## Capabilities

### New Capabilities

- `space-persistence`: when a machine's spaces and its tmux server last, and which spaces come back after the server or the machine restarts.

### Modified Capabilities

None.

## Impact

- Machines get it with the kit of the next release. A newer hub with an older kit, and an older hub with a newer kit, keep closing spaces as before.
- The tmux server no longer restarts by closing every space. Loading a new tmux version, or a `~/.tmux.conf` from scratch, takes `tmux kill-server`; the README says so.
