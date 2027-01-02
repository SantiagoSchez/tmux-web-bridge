# agent-providers Specification Delta

## MODIFIED Requirements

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

#### Scenario: A process that died without releasing its turn, on a loaded machine

- **GIVEN** the mark of a process that died while it recorded a state, on a machine so loaded that each try of the wait takes several times longer
- **WHEN** another process waits for its turn
- **THEN** it takes the turn within about half of the 10 seconds it can wait, and records its state
