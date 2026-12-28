# machine-kit Specification

## Purpose
Where the hub finds the kit installed on a machine and which version it says that kit has, so that the panel tells the owner the truth about each machine's kit.

## Requirements

### Requirement: The kit is looked up in the machine's own tmux server

The hub SHALL learn where a machine's kit is from the tmux server it uses for that machine, on the socket its configuration names when it names one, and SHALL ask no other tmux server of that user. When that server does not say where the kit is, or none runs, the hub SHALL look for it in `~/tmux-web-bridge`.

#### Scenario: A machine with a socket of its own and no spaces open

- **GIVEN** a machine whose configuration names a tmux socket, whose server on that socket runs with no spaces and says the kit is in `~/tools/twb`, at version 1.57.0
- **WHEN** the hub reads the machine
- **THEN** the machine's kit is version 1.57.0

#### Scenario: Two tmux servers with different kits

- **GIVEN** a machine whose configuration names a tmux socket, whose server there says the kit is in `~/tools/twb`, and whose default tmux server says it is in `~/old/twb`
- **WHEN** the owner checks the machine in the settings
- **THEN** the check gives the folder and the version of `~/tools/twb`

#### Scenario: No tmux server on that socket

- **GIVEN** a machine whose configuration names a tmux socket with no server, with the kit in `~/tmux-web-bridge`, and whose default tmux server says the kit is in `~/old/twb`
- **WHEN** the hub reads the machine
- **THEN** the machine's kit is the version of `~/tmux-web-bridge`

#### Scenario: A server that does not say where the kit is

- **GIVEN** a machine whose configuration names a tmux socket, whose server there runs without saying where the kit is, with the kit in `~/tmux-web-bridge`
- **WHEN** the owner checks the machine in the settings
- **THEN** the check gives the folder and the version of `~/tmux-web-bridge`
