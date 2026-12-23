# space-persistence Specification

## Purpose
Defines how long a machine's tmux server and its spaces last, and which spaces come back when the server or the machine starts again, so a space the owner closed stays closed and one nobody closed is not lost.

## Requirements

### Requirement: The tmux server outlives its last space

On a machine with the kit, closing the last space SHALL leave the tmux server running. The next space SHALL open on that same server, with no closed space restored beside it.

#### Scenario: Closing the last space and opening another

- **GIVEN** a machine with the kit, tmux-continuum restoring at start, and the single space «shop»
- **WHEN** the owner closes «shop» and then opens «my-app» from the panel
- **THEN** «my-app» opens on the same tmux server process, and it is the machine's only space

#### Scenario: The panel with no spaces

- **GIVEN** a machine whose tmux server runs with no spaces
- **WHEN** the panel reads it
- **THEN** the panel shows the machine connected with no spaces and no error

### Requirement: Closing the last space on purpose forgets the save

When the owner closes a space, a window or a pane from the panel or with the kit's shortcuts, and no space is left on a server where tmux-continuum restores at start, the kit SHALL stop pointing at the last tmux-resurrect save. The panel's own terminal sessions SHALL NOT count as spaces. The save files SHALL stay on disk. The kit SHALL find the save in the folder tmux-resurrect uses, with `~`, `$HOME` and `$HOSTNAME` in `@resurrect-dir` read as tmux-resurrect reads them.

#### Scenario: Restarting after closing everything from the panel

- **GIVEN** a machine whose last save holds «shop», and «shop» is its only space
- **WHEN** the owner closes «shop» from the panel and the machine restarts
- **THEN** «shop» does not come back, and its save file is still in tmux-resurrect's folder

#### Scenario: Closing the last pane with the kit's shortcut

- **GIVEN** the only space of a machine has one window with one pane
- **WHEN** the owner closes that pane with the kit's shortcut
- **THEN** the save is forgotten as when closing the space

#### Scenario: A terminal of the panel is still open

- **GIVEN** the panel shows a terminal of «shop», the machine's only space
- **WHEN** the owner closes «shop» from the panel
- **THEN** the save is forgotten, although the panel's terminal session has not ended yet

#### Scenario: Other spaces are left

- **GIVEN** a machine with «shop» and «my-app»
- **WHEN** the owner closes «shop»
- **THEN** the save stays as it was

#### Scenario: Restoring by hand

- **GIVEN** a machine with tmux-resurrect that does not restore at start
- **WHEN** the owner closes its last space
- **THEN** the save stays as it was, and the owner can restore it by hand

#### Scenario: A save folder for each machine

- **GIVEN** a machine whose `tmux.conf` sets `@resurrect-dir` to `$HOME/saves/$HOSTNAME`
- **WHEN** the owner closes its last space from the panel
- **THEN** the save in that machine's folder is forgotten

### Requirement: Spaces nobody closed keep their save

When the last space ends without the owner closing it from the panel or with the kit's shortcuts, the kit SHALL leave the last tmux-resurrect save as it was, whether or not the tmux server is still running.

#### Scenario: The shells end before tmux

- **GIVEN** a machine with the spaces «shop» and «my-app» in its last save
- **WHEN** the machine shuts down and their shells end one by one while the tmux server still runs
- **THEN** the save still points at both spaces, and they come back when the machine starts

#### Scenario: The server is killed

- **GIVEN** a machine with the space «shop» in its last save
- **WHEN** `tmux kill-server` runs, or the tmux server gets a termination signal
- **THEN** the save still points at «shop»

### Requirement: A kit or a hub of another version still closes

Closing from a hub SHALL work on a machine whose kit cannot forget the save, or that has no kit, and SHALL show no error there.

#### Scenario: A newer hub and an older kit

- **GIVEN** a machine whose kit is older than this change
- **WHEN** the owner closes its last space from the panel
- **THEN** the space closes and the panel and tmux show no error

### Requirement: The default terminal is never empty

When the kit loads and tmux's `default-terminal` is empty, the kit SHALL set it to `tmux-256color`, or to `screen-256color` on a machine that does not know that terminal. It SHALL leave any other value as it is.

#### Scenario: A server started by the panel over SSH

- **GIVEN** a machine whose `tmux.conf` sets `default-terminal` from `${TERM}` before it loads the kit
- **WHEN** the panel opens the first space over SSH, with no `TERM`
- **THEN** the first pane's `TERM` is `tmux-256color`

#### Scenario: A value of the owner's

- **GIVEN** a `tmux.conf` that sets `default-terminal` to `xterm-256color`
- **WHEN** the kit loads
- **THEN** `default-terminal` is still `xterm-256color`

### Requirement: Removing the kit gives the server's setting back

Removing the kit from a machine SHALL return the running tmux server to the owner's own setting for a server with no spaces: the one in their `tmux.conf`, else tmux's default. It SHALL do so whether or not a client is attached and whether or not a space is open.

#### Scenario: Uninstalling

- **GIVEN** a machine with the kit and the space «shop», whose `tmux.conf` says nothing about `exit-empty`
- **WHEN** the owner removes the machine from the panel, and later closes «shop»
- **THEN** «shop» stays open during the removal, and closing it ends the tmux server

#### Scenario: Uninstalling with nobody attached

- **GIVEN** a machine with the kit and the space «shop», and no client attached to its tmux
- **WHEN** the owner removes the machine from the panel
- **THEN** the kit's keys and hooks are gone from the running tmux, and closing «shop» ends the server

#### Scenario: Uninstalling with no spaces

- **GIVEN** a machine with the kit whose tmux server runs with no spaces
- **WHEN** the owner removes the machine from the panel
- **THEN** the tmux server ends

#### Scenario: Uninstalling with no spaces and the owner's own setting

- **GIVEN** a machine with the kit whose tmux server runs with no spaces, and whose `tmux.conf` sets `exit-empty off`
- **WHEN** the owner removes the machine from the panel
- **THEN** the tmux server is still running
