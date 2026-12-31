# Spec Delta

## MODIFIED Requirements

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
- **THEN** the confirmation opens with the title «Cerrar el agente «api»», as before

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
