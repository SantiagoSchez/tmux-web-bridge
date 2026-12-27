# Design

## Context

The panel's terminal is a tmux client on a session of its own (`_tw-…`) grouped with the space's: `new-session -t <space>` (`openTerminal` in `server/src/terminal.ts`). Three facts of tmux, checked on 3.2a and 3.8, cause the bug:

- The first `new-session -t` on a session with no group makes one and names it after the session. If a group with that name exists, tmux uses it instead, with no error.
- A group keeps its name when its sessions are renamed, and lives while it has a session. The renamed space is enough to keep it.
- A session that joins a group takes the windows of the group's first other session. Any window opened or closed later in a session of the group makes the others' windows equal to it, and closes those that no session holds any more.

tmux has no command that takes a session out of its group.

## Goals / Non-Goals

**Goals:** no space ever joins the group of another through the panel; a mix that is already there is told, not shown as the wrong window.

**Non-Goals:** finding a mix the moment it appears. The hub reads the groups with each poll and looks at them when a terminal opens.

## Decisions

### D1. The group of a space gets a unique name through a momentary rename

The group takes the session's name, and nothing else sets it. So, when the space has no group yet, the command that opens the terminal renames it to `<name>~<hex of the web session>`, opens the grouped session and gives the space its name back. It is one tmux command line: tmux runs it without attending any other client in between, so neither the hub's poll nor the owner sees the other name.

- The name is kept meanwhile in the session option `@twb_space_name`, written and read by tmux itself (`set-option -F`, `rename-session -- '#{@twb_space_name}'`): it never travels through the hub, so no quoting can change it, and a rename made just before is respected. tmux escapes what a rename stores (`\` as `\\`, and before 3.5 `$` as `\$`) and would do it again to the name given back, so the format undoes it first. The option is compared with the empty text, since a space named «0» is false to tmux.
- The condition is tmux's own (`if-shell -F '#{session_grouped}'`), not what the hub polled, which can be a second old.
- An error ends only the command list it happens in, so `new-session` goes inside its own `if-shell -F 1`: when it fails, the space still gets its name back.
- What follows (`destroy-unattached`, `status`, `select-window`) names the web session as its target: with `new-session` failed, the current session would be another one.

Consequences: a space is renamed twice the first time it opens in the panel, which runs the owner's `session-renamed` hooks, if any (the kit has none). `#{session_group}` reads `shop~1a2b3c4d` instead of `shop`.

Alternatives: looking for a group with the space's name and renaming only then needs one more trip to the machine before each terminal, or a loop of formats, and leaves the plain names that cause the next clash. Linking the windows one by one into the web session, with no group, would lose the windows opened later.

### D2. The poll tells which spaces are mixed

`list-panes` reads `session_group` and `session_group_list` too. `parse` keeps, for every session of a group (the web ones included, which can be the first), its window ids. A space is mixed when the first session of its group is another one and has other windows: the first is whose windows tmux gives to the terminal. The comparison is of one reading, so a healthy group, whose sessions always have the same windows, never looks mixed. The first space of the group opens its own windows, so it is not refused.

`session_group_list` separates the names with commas, and a name may hold commas: the first session is the one of the group, by `session_group`, whose name starts the list and is followed by a comma or by its end, the longest when several do.

`HostMonitor` answers it (`mixedWith(session)`) from its last good reading, with no trip to the machine. A hub that has just started has none, and a panel left open asks for its terminals again at once: the first terminal waits for a reading, and is refused with a reason when it fails, since «not read» is not «not mixed». What the panel sends meanwhile (its size, another window) counts, and a panel that leaves gets no terminal. It stays out of `HostInfo`: only the terminal asks.

### D3. The notice carries a command the owner runs

```
tmux if-shell -F -t '$5:' '<its windows are still @9 @12>' \
  'new-session -d -E -s "<name>-2" ; link-window -a -s "$5:@9" -t "=<name>-2:" ; … ; kill-session -t "$5"' \
  'display-message -p "<the windows have changed: try again in the panel>"'
```

A window linked into the new session survives the end of the old one, with its processes. The first command that fails stops the rest, and `kill-session` is the last, so nothing closes unless every window has its new place. The command can be run long after the notice, so tmux first compares the space's windows with the ones it was made for: a window opened since would close with the old space. `-E` keeps the environment of the shell it runs in, which may have no SSH agent, out of the new space. The name takes the first number no session of the machine has, with `-` in place of every sign but letters, digits, spaces, `_` and `-`: `:` ends the session's part of a target, `$` and `\` cannot be in one, a `.` becomes `_` in tmux 3.4 and earlier, and `#`, `;` and quotes mean something inside a command within a command. The hub writes it with the machine's own tmux and socket (`tmuxCommand`), quoted for the shell with the helpers of `exec.ts`. The new space also holds the empty shell it was made with. Closing the old one disconnects the terminals attached to it, and whoever runs the command in one of them only sees `[exited]`: the notice says it first, and names the new space.

The hub does not run it: it replaces the owner's session (its id, its place in the list, the terminals attached to it), so it is their decision.

### D4. The reason travels in the `exit` message that exists

`/ws/term` already ends with `{ t: 'exit', reason }` when the terminal's process does not start. It gains `command?`, the reason of a terminal whose process did not start is now said in Spanish, and the panel, which only looked at `t`, keeps both and shows them where it says «Terminal desconectada». The message has two sides, the hub and the panel it serves, so no older client reads it; its type goes to `shared/types.ts`.

```
panel ── /ws/term?session=$5&window=@9 ──▶ hub
                                            mixedWith($5)?
        no  ◀── terminal bytes ──────────── pty: tmux if-shell … new-session -t $5 …
        yes ◀── {t:'exit', reason, command} and close
```

## Risks / Trade-offs

- [The owner's `session-renamed` hook sees two renames] → only the first time a space opens after it was made; the names it reads are the space's own at the end.
- [A name with a TAB on tmux 3.4 or earlier is not given back exactly] → tmux stores it as `\011` there; such a name comes from no form of the panel or the kit.
- [tmux dies between both renames] → the sessions die with it.
- [A mix made after the last poll] → nothing in the panel makes one any more; the next opening tells it.
- [The spaces are mixed and the owner does not open the second one] → the danger is there and is not told. It needs a hub older than this change to have made the mix.
