# tmux-environment Specification

## Purpose
Defines what the hub guarantees about the environment of a machine's tmux server, so that the panes opened from the panel can use the owner's SSH agent and receive accented text unchanged, whoever started that server.

## Requirements

### Requirement: Panes read text as UTF-8

When the hub opens a space, or first reads a running tmux server, and the character encoding that server gives its panes is not UTF-8, the hub SHALL set `LC_CTYPE` in the server's global environment to a UTF-8 locale installed on the machine. A locale that is named but not installed SHALL count as not UTF-8. The hub SHALL NOT change `LANG`, and SHALL change nothing when `LC_ALL` is set, when the encoding is UTF-8 already, or when the machine has no UTF-8 locale it can find.

#### Scenario: The first space of a machine without a locale

- **GIVEN** a machine with no tmux server, whose SSH sessions have no locale, and whose shell is zsh
- **WHEN** the owner launches a task with the prompt «estás aquí» on it
- **THEN** the agent receives «estás aquí», with no `?` in place of the accented characters

#### Scenario: A locale that is not installed

- **GIVEN** a machine whose tmux server has `LANG=xx_XX.UTF-8`, which is not installed there
- **WHEN** the hub opens a space on it
- **THEN** the space's panes have an `LC_CTYPE` that is installed and is UTF-8, and `LANG` is still `xx_XX.UTF-8`

#### Scenario: A UTF-8 locale is kept

- **GIVEN** a machine whose tmux server has `LANG=es_ES.UTF-8`, installed there
- **WHEN** the hub opens a space on it
- **THEN** the server's environment is unchanged

#### Scenario: The owner set LC_ALL

- **GIVEN** a machine whose tmux server has `LC_ALL=C`
- **WHEN** the hub opens a space on it
- **THEN** the server's locale variables are unchanged

### Requirement: Panes reach macOS's SSH agent

When the hub opens a space, or first reads a running tmux server, and that server has no `SSH_AUTH_SOCK` or has one that the requirement «Only a login session's dead agent is replaced» allows replacing, the hub SHALL set it in the server's global environment to the socket of macOS's own agent, if there is one that answers. An agent that answers with no keys SHALL count. The hub SHALL look for it both in `/var/run` and in `/private/tmp`, and SHALL set nothing when no agent answers.

#### Scenario: The first space of a Mac

- **GIVEN** a Mac with no tmux server, whose agent listens in `/var/run/com.apple.launchd.<id>/Listeners`
- **WHEN** the owner opens a space from the panel
- **THEN** its first pane has `SSH_AUTH_SOCK` set to that socket

#### Scenario: The agent the server had is gone

- **GIVEN** a Mac whose tmux server has an `SSH_AUTH_SOCK` that a login session made, such as `/tmp/ssh-<random>/agent.<pid>`, and that no longer exists
- **WHEN** the hub opens a space on it
- **THEN** `SSH_AUTH_SOCK` is macOS's own agent

#### Scenario: A machine without an agent

- **GIVEN** a Linux machine whose tmux server has no `SSH_AUTH_SOCK`
- **WHEN** the hub opens a space on it
- **THEN** the space opens and `SSH_AUTH_SOCK` is still not set

### Requirement: Only a login session's dead agent is replaced

The hub SHALL replace an `SSH_AUTH_SOCK` that has a value only when it is a socket that a login session made (launchd's, or that of `ssh-agent` or of a forwarded agent) and it is no longer a socket of the machine's user. Any other value SHALL stay as it is.

#### Scenario: The agent of the owner's choice is kept

- **GIVEN** a machine whose tmux server has an `SSH_AUTH_SOCK` that names a socket of the user
- **WHEN** the hub opens a space on it
- **THEN** `SSH_AUTH_SOCK` is unchanged

#### Scenario: The owner's agent has not started yet

- **GIVEN** a Mac whose own agent answers, and whose tmux server has an `SSH_AUTH_SOCK` with a path the owner chose, where nothing listens yet
- **WHEN** the hub reads that server or opens a space on it
- **THEN** `SSH_AUTH_SOCK` is unchanged

### Requirement: The owner's tmux.conf wins

When opening a space is what starts the machine's tmux server, a UTF-8 `LC_CTYPE` or an `SSH_AUTH_SOCK` that the owner's `tmux.conf` sets SHALL win over the one the hub would give.

#### Scenario: The owner's tmux.conf sets the locale

- **GIVEN** a machine with no tmux server, whose SSH sessions have no locale, and whose `tmux.conf` sets `LC_CTYPE` to a UTF-8 locale installed there
- **WHEN** the owner opens a space from the panel
- **THEN** its first pane has the `LC_CTYPE` of `tmux.conf`

#### Scenario: The owner's tmux.conf sets the agent

- **GIVEN** a Mac with no tmux server, whose own agent answers, and whose `tmux.conf` sets `SSH_AUTH_SOCK` to another socket of the user
- **WHEN** the owner opens a space from the panel
- **THEN** its first pane has the `SSH_AUTH_SOCK` of `tmux.conf`

### Requirement: The hub's readings repair a running server once

The hub's readings SHALL check the environment of a machine's tmux server the first time they read it, and again only when another server replaces it or when the machine could not be reached. Opening a space SHALL check it each time. What the hub repairs SHALL reach the windows opened afterwards.

#### Scenario: The hub is updated with the servers running

- **GIVEN** a machine whose tmux server was started by an earlier hub, with no locale
- **WHEN** the new hub connects to it and the owner launches a task in a new window of an open space
- **THEN** the prompt reaches the agent with its accented characters

#### Scenario: The owner changes the environment afterwards

- **GIVEN** a tmux server the hub has already checked
- **WHEN** the owner removes `LC_CTYPE` from its global environment
- **THEN** the hub's next readings do not put it back

#### Scenario: A space is opened after the owner changes the environment

- **GIVEN** a tmux server the hub has already checked, with no UTF-8 locale because the owner removed `LC_CTYPE`
- **WHEN** the owner opens a space from the panel
- **THEN** `LC_CTYPE` is a UTF-8 locale again

#### Scenario: The machine could not be reached

- **GIVEN** a tmux server whose check failed because SSH could not reach the machine
- **WHEN** the hub reads that server again
- **THEN** it checks its environment again

### Requirement: The environment never prevents opening a space

When the check fails or does not answer in time, the hub SHALL open the space as asked, with the environment as it was.

#### Scenario: The check fails

- **GIVEN** a machine where the check of the environment ends with an error
- **WHEN** the owner opens a space
- **THEN** the space opens and the panel shows no error

### Requirement: The hub's own fetch finds macOS's agent

When the hub runs `git fetch` on a machine and neither its session nor the machine's tmux has an SSH agent with keys, it SHALL use macOS's own agent if it has keys, looking both in `/var/run` and in `/private/tmp`.

#### Scenario: Listing branches on a recent macOS

- **GIVEN** a Mac whose agent, with keys, listens in `/var/run/com.apple.launchd.<id>/Listeners`, and no other agent
- **WHEN** the owner opens the list of branches of a repository whose origin is reached over SSH
- **THEN** the fetch uses that agent
