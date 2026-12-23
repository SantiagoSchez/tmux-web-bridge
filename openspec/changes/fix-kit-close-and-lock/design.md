# Design

## Context

`cmd_close` in `host-kit/tmux-window-title.sh` opens `display-popup -E -T <title>`, which runs `close-popup`: it prints the text, reads a key, copies the resume commands, closes the target and shows a notice. `lock` serialises the state changes of a tmux server with a `mkdir` in the server's state folder.

The facts below were measured with a real attached client on tmux 3.2a, 3.3a, 3.4, 3.5a and 3.8:

| | 3.2a | 3.3a to 3.8 |
|---|---|---|
| `display-popup -T` | `unknown option -- T`, status 1, nothing opens | works |
| `kill-session` of the client's space by the kit from inside its popup | the tmux server ends, other spaces included | works |
| `kill-session` of the same space once the popup has ended | works | works |
| `display-message -c <client> <text>` | usage error: `-c` takes no value | works |
| a popup larger than the client | does not open | does not open |
| status of `display-popup -E` | the command's own | the command's own |

## Goals / Non-Goals

**Goals:** the confirmation and the close work on 3.2a as on the later versions; no process waits for the lock for ever.

**Non-Goals:** those of the proposal.

## Decisions

### D1. Ask tmux whether its popup takes a title

`tmux list-commands display-popup` prints the usage, which contains `-T` where the option exists. The kit adds `-T` only then. Without it, the question at the end of the text names the target («¿Cerrar el espacio «shop»? (y/n)»), next to the key the owner is about to press, so it stays in view when a small client cuts the top of the text. The text also gives the popup its size, so nothing else changes.

Alternatives: retrying without `-T` on a failure would open the popup twice, since `display-popup -E` also returns the status of the command it runs. Comparing `tmux -V` needs parsing `3.2a`, `next-3.4` and the vendors' own strings.

### D2. The popup asks; the process that opened it closes

`close-popup` prints the text, reads the key and exits with status 10 when the owner accepts, or when no agent is left inside by the time it opens. Any other status (another key, the popup closed with Escape, a client that went away, a tmux error) closes nothing. `cmd_close`, which waits for `display-popup`, then reads the agents again, copies the commands, closes with `kill_target` and shows the notice. `kill_target` keeps the notice for `tmux-spaces.sh` in the same tmux command.

This is the same path on every version: a branch only for 3.2 would leave the dangerous one alive and untested. The 10 is a status neither tmux nor bash gives by itself.

Outside the popup there is no current client, so `set-buffer -w` gets it with `-t`; without it the command would not reach the clipboard of the owner's terminal.

### D3. Ask for the client in ways 3.2 understands

- The client's size comes from `list-clients`, filtered by its name, instead of `display-message -p -c`. `close` typed by hand may not say the client: the current one is then asked for with `display-message -p '#{client_name}'`, before measuring, so the size, the popup, the copy and the notice all go to the same client.
- The notice tries `display-message -c <client>` and falls back to `display-message` without it, as `tmux-spaces.sh` already does. The fallback also covers a client that went away with its space.

### D4. The lock gives up

In `lock`, each failed attempt creates the state folder again when it is missing. Every 100 attempts (about 2 s), after removing a lock that is too old as today, it gives up if the state folder is not a folder it can write. After 10 s it gives up whatever the reason, which covers what the first check cannot see, such as a full disk. That limit is measured in time (`SECONDS`), not in attempts: on a loaded machine 500 attempts took 15 s, the time after which Copilot CLI refuses the tool.

Giving up is `exit 0`: an agent shows its hook's failure to the owner, and a lost icon is not worth it. It happens before the `trap` that releases the lock is set, so it never releases another process's.

The watcher of `agy` (`agy-watch-loop`) takes the lock in a subshell and read its status 0 as «cleaned up». No hook follows an `agy` that has gone, so a watcher that left there would keep the pane marked for ever: its subshell now ends with 10 once it has cleaned up, and any other status makes it try again on its next turn, while the pane exists.

Alternative: leaving at the first missing folder. It would lose the state change when something cleans `/tmp` under a live server.

### D5. The hooks a close fires never show an error

When the popup ends, tmux fires the focus and close hooks of the kit on a pane, a window or a space that is going away. `focus` and `refresh-all` then failed half-way, and `run-shell` printed «… returned 1» over the pane that stays. The race is older than this change, but closing after the popup leaves the message in view. Both verbs now end with status 0, as the agents' hooks already do.

## Risks / Trade-offs

- [A machine so loaded that a process waits 10 s for its turn loses that state change] → a holder keeps the lock for milliseconds and an old one is removed at 2 s; the next hook records the state.
- [A hook that takes the lock several times adds up the waits: about 10 s each when the lock can never be taken, 7 s in all in a folder without write permission] → it only happens where nothing can be recorded, and before it never ended. The `PreToolUse` hook of Copilot CLI, which refuses the tool when it runs out of time, takes the lock once and stays within its 15 s.
- [The kit is updated with a confirmation open: the old process ignores the status 10] → nothing closes and the owner presses the shortcut again.
- [A test that calls `close-popup` directly no longer sees the copy nor the close] → those tests go through `close` with a real client, which is what broke here unseen.

## Migration Plan

The kit of the next release carries it. Going back to an earlier kit needs nothing.
