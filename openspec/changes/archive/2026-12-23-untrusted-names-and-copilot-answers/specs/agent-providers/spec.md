# Spec Delta

## ADDED Requirements

### Requirement: A folder's name never runs when its pane is reloaded

Reloading a window SHALL start each pane's new shell in the folder the pane was in, whatever characters the folder's name has, and SHALL NOT run any part of that name, with the host kit or without it.

#### Scenario: A folder named like a tmux command

- **GIVEN** pane `%3` of `dev-box` runs a shell in a folder named `x#(touch marca)y`
- **WHEN** the owner reloads its window
- **THEN** the new shell starts in that folder
- **AND** no file `marca` is made

#### Scenario: A folder with an agent in it

- **GIVEN** pane `%3` runs Claude Code, with session `abc-123`, in a folder named `x#(touch marca)y`
- **WHEN** the owner reloads its window
- **THEN** Claude Code is resumed with session `abc-123` in that folder
- **AND** no file `marca` is made

#### Scenario: A machine without the kit

- **GIVEN** `dev-box` has no host kit and pane `%3` runs a shell in a folder named `x#(touch marca)y`
- **WHEN** the owner reloads its window from the panel
- **THEN** the new shell starts in that folder
- **AND** no file `marca` is made

#### Scenario: A folder whose name holds another pane's id

- **GIVEN** `dev-box` has no host kit, pane `%3` is in a folder whose name holds a new line, `%7` and a TAB, and pane `%7` of another window runs a program
- **WHEN** the owner reloads the window of `%3`
- **THEN** the new shell of `%3` starts in that folder
- **AND** the program of `%7` keeps running

#### Scenario: A folder whose name ends in a new line

- **GIVEN** pane `%3` runs a shell, or Claude Code with session `abc-123`, in a folder named `end` and a new line, beside another named `end`
- **WHEN** the owner reloads its window, with the host kit or without it
- **THEN** the new shell, or Claude Code with session `abc-123`, starts in the folder with the new line

#### Scenario: A new line followed by a blank or a style, without the kit

- **GIVEN** `dev-box` has no host kit and pane `%3` is in a folder whose name holds a new line followed by a space, a TAB or `#[x]`
- **WHEN** the owner reloads its window from the panel
- **THEN** the new shell starts in that folder

### Requirement: A folder's name never ends inside the resume command

The command that resumes an agent, run by a reload, copied when its window closes or typed after a restore, SHALL name the agent's whole folder as one quoted word and SHALL hold nothing else of the folder's name, control characters included.

#### Scenario: Reloading in a folder with a TAB in its name

- **GIVEN** pane `%3` runs Claude Code, with session `abc-123`, in a folder whose name is `a`, a TAB and `touch marca;`
- **WHEN** the owner reloads its window
- **THEN** Claude Code is resumed with session `abc-123` in that folder
- **AND** no file `marca` is made

#### Scenario: Closing from tmux in a folder with a TAB or a new line in its name

- **GIVEN** a pane runs Claude Code, with session `abc-123`, in a folder with a TAB or a new line in its name, at its end included
- **WHEN** the owner closes it with the kit's key and confirms
- **THEN** the command copied, pasted in a shell, enters that same folder and resumes session `abc-123`
- **AND** the popup counts one Claude open

#### Scenario: Copying the command from the panel for a folder with control characters

- **GIVEN** a pane runs Claude Code in a folder with an escape character and a carriage return in its name
- **WHEN** the owner closes its window from the panel
- **THEN** the command copied holds no control character
- **AND** pasted in a shell it enters that same folder

#### Scenario: An ordinary folder

- **GIVEN** a pane runs Claude Code in `/home/dev/shop` with session `abc-123`
- **WHEN** the owner closes its window from the panel
- **THEN** the command copied is `cd /home/dev/shop && claude --resume abc-123`, as before

### Requirement: Only a well-formed session id is resumed

The kit and the panel SHALL put an agent's session id in a command only when it is made of letters, digits, `.`, `_` and `-` and does not start with `-`. With any other id the agent SHALL be resumed as one with no session id.

#### Scenario: An id with other characters

- **GIVEN** the id kept for a Claude Code pane in `/home/dev/shop` is `abc;touch marca`
- **WHEN** the owner reloads its window, or closes it and pastes the command copied
- **THEN** the command is `claude --continue` in `/home/dev/shop`
- **AND** the panel's close dialog says that no session id is kept
- **AND** no file `marca` is made
