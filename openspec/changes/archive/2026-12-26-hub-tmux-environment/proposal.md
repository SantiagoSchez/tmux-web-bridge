# Proposal

## Why

On a machine with no tmux server running, the first space opened from the panel starts it from the hub's own SSH session, and every pane inherits that session's environment. On macOS that session has no SSH agent, so `git fetch` and `git push` fail with a key protected by a passphrase ([GitHub issue 115](https://github.com/SantiagoSchez/tmux-web-bridge/issues/115)). It may also have no UTF-8 locale, and then zsh replaces each byte of an accented character with `?`: the prompt of a task arrives at the agent as `est??s` instead of `estás`.

## What Changes

- When the hub opens a space, it gives the machine's tmux server an SSH agent and a UTF-8 character encoding if it has none that works, in the same tmux command that opens the space, so its first pane has them too.
- When the hub connects to a machine whose tmux server is already running, it repairs that server's environment in the same way, once per server, so the windows opened from then on are right.
- A value that works is never replaced, whoever set it, the owner's `tmux.conf` included. An SSH agent the owner chose stays even when it has not started yet.
- The search for macOS's own SSH agent, used for the hub's own `git fetch`, also looks in `/var/run/com.apple.launchd.*/Listeners`, where recent macOS versions keep it.

## Non-goals

- Repairing shells that are already open: a running process keeps its environment.
- Starting an SSH agent or adding keys to one.
- Changing the language of the machine's programs (`LANG`) or its time and number formats.
- Changing the shell's startup files or the host kit.
- Overriding an `LC_ALL` that the owner set.

## Capabilities

### New Capabilities

- `tmux-environment`: what the hub guarantees about the environment of a machine's tmux server, so that the panes it opens can use the owner's SSH agent and receive text in UTF-8.

### Modified Capabilities

None.

## Impact

- **Layers**: `server` only. No change in `web`, `browser-extension`, `stream-deck-plugin` or `host-kit`.
- **Code**: a new module for the environment, the three places that create a space (`actions.ts` twice, `temp.ts`), the poll of `host.ts` and `sshAgent()` in `worktree-base.ts`.
- **Contracts**: no change to API payloads, stored data or the hub's configuration. The global environment of a machine's tmux server can gain `LC_CTYPE` and `SSH_AUTH_SOCK`.
- **External services**: none. The machine's `ssh-add` and `locale` commands are run when they exist.
