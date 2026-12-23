# Design

## Context

See proposal.md for the motivation. What shapes the approach, checked on isolated tmux servers (3.8):

- With `exit-empty off` the server stays with the same pid after its last session ends. `list-panes -a` then answers «no current target», which `TmuxError.noServer` (`server/src/exec.ts`) already reads as an empty machine; `show-options -g`, `set-option -g`, `new-session`, `if-shell` and `run-shell -b` work with no session.
- `session-closed` runs its hook in three cases that matter. When the owner kills the last session and when the shells die one by one, the hook sees the same: a live server, no session. On `kill-server` a `run-shell` of the hook without `-b` can still run its script, whose tmux queries fail; on SIGTERM nothing runs.
- tmux has no `after-kill-session` hook, and an `after-*` hook needs a session to run on.
- tmux-resurrect's `last` is a link to the newest save. Without it, the restore says there is no file and ends, and the next save makes the link again. Nothing saves with no spaces: tmux-continuum saves from the status line of a client.
- Three actions of the hub close spaces, windows and panes (`killSession`, `killWindow`, `killPane` in `server/src/actions.ts`); deleting a worktree with its window uses the first two. In the kit, `kill_target` and the `confirm-before` of `cmd_close` (`host-kit/tmux-window-title.sh`) do.

## Goals / Non-Goals

**Goals:**

- Forget the save only on evidence that the owner closed the space, never by inferring it from an empty server.
- Leave the hub's reading of a machine as it is.

**Non-Goals:**

- Changing how tmux-resurrect or tmux-continuum save and restore.

## Decisions

### D1. The kit sets exit-empty off in its tmux.conf

`set -s exit-empty off` in `host-kit/tmux.conf`. It reaches every machine with the kit, however the space is closed. Alternative: the hub creating a hidden session to hold the server. Every list of sessions would have to filter it, and closing from the machine without the hub would not be covered.

Consequence: the server's global environment and its tmux version last until `kill-server`. The README says how to restart it.

### D2. Whoever closes says so, instead of the session-closed hook

The one that runs the closing command also asks the kit to forget: `tmux-spaces.sh closed`. A shutdown runs no closing command, so the signal cannot come from one. Alternative: `session-closed` with a check that the server is alive and empty. It was tried and it fires when the shells die one by one, which would lose the spaces of a restart. A delay before acting does not help: the time between the shells' end and the server's is not bounded.

Consequence: `exit` in the last shell keeps the save, so those spaces can come back after a restart.

### D3. The notice travels in the same tmux command as the close

`kill-… -t <id> ; run-shell -b "<script> closed"`, run by the tmux server. The kit's popup runs in a client of the space being closed, and it dies with it: a second command from the script would not run. From the hub it also saves an SSH round trip, and a close that fails stops the sequence.

The hub guards it as it does `TITLE_SCRIPT`: `if-shell 'test -x #{q:@twb_kit_dir}/host-kit/tmux-spaces.sh'`, and the script's output and exit code are discarded, since an older kit exits 2 on a verb it does not know and `run-shell` would show it.

### D4. closed forgets only with nothing left and an automatic restore

`cmd_closed` in `host-kit/tmux-spaces.sh` removes `last` when all of these hold:

- `tmux list-sessions` answers with exit code 0, and no session other than `_tw-*` is left. A failed query changes nothing.
- `@continuum-restore` is `on` in this server. Without an automatic restore nothing comes back by itself, and the owner may want to restore by hand. It also leaves alone a server that does not load the owner's plugins, such as a test's.
- `last` is a symbolic link in `resurrect_dir`. A regular file would be the save itself.

`resurrect_dir` also reads `$HOSTNAME` in `@resurrect-dir`, as tmux-resurrect does: without it, `last` is not found where the owner keeps a folder for each machine.

Only the link goes. The `tmux_resurrect_*.txt` files stay, and `ln -sfn <file> last` in that folder undoes it.

### D5. default-terminal falls back only when it is empty

In `host-kit/tmux.conf`, `if -F '#{default-terminal}'` with nothing to do when it has a value; else `tmux-256color` when `infocmp` knows it, and `screen-256color` when not (macOS before 14 lacks the first). The kit's block goes at the end of `~/.tmux.conf` unless the owner moved it, so the owner's value is read first. tmux waits for the configuration before it opens the first pane, so that pane already gets the value.

### D6. Uninstalling unsets exit-empty last

`unloadKit` in `server/src/kit.ts` adds `set-option -su exit-empty` as its last line and then loads the owner's `tmux.conf`, as it does for the rest. Both files load in one call to tmux: tmux does not end an empty server while a client is connected, so the owner's `exit-empty off` is read before the server could end. With the default, a server with no spaces ends after that call, which is tmux's own behaviour.

What asks whether a tmux server is running, here and in `install.sh`, is `tmux list-sessions`. `tmux info` fails with «no current client» on tmux 3.2a to 3.5a when nobody is attached, and the kit stayed loaded there. `default-terminal` needs nothing: the owner's file sets it again. The kit's options that `unloadKit` never took out (`set-clipboard`, `focus-events`, `user-keys`, the hyperlinks of `terminal-features`) stay until the server restarts, as before.

## Flow

```
panel ── killSession/killWindow/killPane ──► hub
hub ── tmux kill-… -t <id> ; if-shell <kit?> "run-shell -b '… tmux-spaces.sh closed'" ──► machine's tmux
kit's shortcut ── tmux kill-… -t <id> ; run-shell -b '… tmux-spaces.sh closed' ──► the same tmux
tmux-spaces.sh closed ── no space left, @continuum-restore on ──► removes <resurrect dir>/last
```

## Risks / Trade-offs

- [A space ends by itself, the owner closes the only other one, and the last save still holds both] → both are forgotten. The files stay, and tmux-continuum's next save would have dropped the first one too.
- [A save that began before the close ends after it and links the closed spaces again] → they can come back after a restart, as today. The window is the seconds a save takes.
- [Two tmux servers of the same user share tmux-resurrect's folder] → closing the last space of one drops the link the other wrote. The other's next save makes it again. They already overwrite each other's saves.
- [tmux 3.4 gives `@resurrect-dir` with a `\` before each `$`, and tmux-resurrect then saves in a folder with that `\` in its name; with `$HOME`, in a relative one] → `resurrect_dir` reads the option as the plugin does, so with `~/saves/$HOSTNAME` the kit forgets the save there too. With `$HOME`, tmux-resurrect itself does not work well on 3.4, and the kit does not mend it.
- [Older tmux versions answer something else with no sessions] → the tests run on 3.2a, 3.3a, 3.4 and 3.5a in containers.

## Migration Plan

It ships with the next release and reaches a machine when its kit is updated, which loads `tmux.conf` on the running server. Going back to an older kit leaves `exit-empty off` on that server until it restarts, with no other effect.
