# Spec delta: agent-providers

## ADDED Requirements

### Requirement: The kit's close confirmation works on every tmux it admits

When the owner closes a pane, a window or a space with the kit's shortcuts and an agent is open inside, the kit SHALL ask for confirmation on every tmux version it admits (3.2 or later), say what is being closed, and close it only once the owner accepts. Closing SHALL NOT end the tmux server or any other space.

#### Scenario: Closing with an agent inside on tmux 3.2

- **GIVEN** a machine with tmux 3.2a, and the space «shop» with a Claude Code session open, next to another space
- **WHEN** the owner presses the kit's shortcut to close the space and answers `y`
- **THEN** the confirmation names the space «shop», «shop» closes, the command to resume the session is in tmux's buffer, and the other space stays open on the same server

#### Scenario: A pane and a window on tmux 3.2

- **GIVEN** a machine with tmux 3.2a, and a pane or a window with an agent open inside
- **WHEN** the owner closes it with the kit and answers `y`
- **THEN** the confirmation says what is being closed, only that pane or window closes, tmux shows the notice of the copied command, and the pane that stays shows no error of the kit

#### Scenario: The popup keeps its title

- **GIVEN** a machine with tmux 3.3 or later, and a window «api» with an agent open inside
- **WHEN** the owner closes it with the kit
- **THEN** the confirmation opens with the title «Cerrar la ventana «api»», as before

#### Scenario: The owner does not accept

- **GIVEN** the confirmation of a space with an agent inside
- **WHEN** the owner answers `n`, presses any other key or closes the popup
- **THEN** nothing closes and nothing is copied

#### Scenario: A client smaller than the text

- **GIVEN** a client of 40 columns and 12 rows, on any tmux the kit admits
- **WHEN** the owner closes a space with an agent inside
- **THEN** the confirmation opens at the client's size, with the question in view

#### Scenario: The command does not name the client

- **GIVEN** two clients on the same server, the larger one connected first, and a space with an agent inside in view on the smaller one
- **WHEN** the owner types the kit's close command in the smaller one without naming the client, and answers `y`
- **THEN** the confirmation opens on that client at its size, and the space closes

### Requirement: Recording an agent's state never waits without end

A process of the kit that waits its turn to record a state SHALL end in bounded time, whatever happens to the server's state folder, and SHALL NOT make the agent's hook fail when it gives up.

#### Scenario: The state folder is deleted while a process waits

- **GIVEN** a process of the kit waiting for another one that is recording a state
- **WHEN** the server's state folder is deleted
- **THEN** the process creates the folder again, records its state and ends

#### Scenario: The state folder cannot be written

- **GIVEN** a state folder without write permission, with or without the mark of another process in it, or a file in the folder's place
- **WHEN** an agent's hook records a state
- **THEN** the process gives up in a few seconds with exit status 0 and leaves nothing running

#### Scenario: The turn never comes

- **GIVEN** a state folder that looks writable and a turn that never becomes free, as on a full disk
- **WHEN** an agent's hook records a state
- **THEN** the process gives up about 10 seconds later, however loaded the machine is, with exit status 0, and does not release another process's turn

#### Scenario: agy leaves while the state folder cannot be written

- **GIVEN** a pane whose `agy` has gone, and a state folder without write permission
- **WHEN** the folder can be written again
- **THEN** the kit takes the mark of `agy` off the pane

#### Scenario: A process that died without releasing its turn

- **GIVEN** the mark of a process that died while it recorded a state
- **WHEN** another process waits for its turn
- **THEN** it takes the turn after about two seconds and records its state, as before
