# space-terminal Specification

## Purpose
Which windows the panel's terminal shows for a space, how it stays apart from the other spaces of the machine whatever their names, and what the panel says when a terminal cannot be opened.

## Requirements

### Requirement: A space's terminal shows the windows of that space

The panel's terminal SHALL show the window the owner opened, whatever names the machine's other spaces have or had. Opening it SHALL leave the windows and the name of every space as they were, and SHALL NOT tie the windows of two spaces together: a window opened or closed later in one space changes no other.

#### Scenario: A space with the old name of another

- **GIVEN** the space «shop», opened in the panel and then renamed to «notes», and a new space «shop» on the same machine
- **WHEN** the owner opens the window of the new «shop» in the panel
- **THEN** the terminal shows that window
- **AND** both spaces keep their names and their own windows

#### Scenario: A window opened later in the renamed space

- **GIVEN** the new «shop» of the previous scenario, open in the panel
- **WHEN** a window is opened, and another one closed, in «notes»
- **THEN** the windows of «shop» stay open with what runs in them

#### Scenario: Several terminals on one space

- **GIVEN** the space «shop» with two windows, open in the panel on a computer
- **WHEN** the owner opens its second window in the panel on a phone
- **THEN** each terminal shows its own window, and a window opened later in «shop» is in both

#### Scenario: A name with signs that tmux reads

- **GIVEN** a space whose name holds spaces, quotes, `$`, `;` or `#{pid}`
- **WHEN** the owner opens its window in the panel
- **THEN** the terminal shows it and the space keeps its name exactly

#### Scenario: The terminal cannot be opened

- **GIVEN** a space the panel had not opened before
- **WHEN** tmux refuses to open its terminal
- **THEN** the space keeps its name

### Requirement: A space mixed with another is not opened on the other's window

When a space shares its tmux group with a space whose windows are not the same, and tmux would show that other one's, the panel SHALL NOT open the terminal. It SHALL name the other space, warn that opening or closing windows in either closes the other's and give a command that separates them, with what it does. A hub that has not read the machine yet SHALL read it first, and open none when it cannot. A space whose group holds only sessions with its same windows SHALL open as any other.

#### Scenario: Two spaces already mixed

- **GIVEN** the space «shop» in the tmux group of «notes», each with its own window
- **WHEN** the owner opens the window of «shop» in the panel
- **THEN** the panel shows no window of «notes», names «notes» and gives the command that separates them
- **AND** it says that the windows go to the new space «shop-2» and that a terminal of the machine with «shop» open is disconnected
- **AND** the window of «notes» still opens when the owner taps it

#### Scenario: The hub has just started

- **GIVEN** the space «shop» mixed with «notes», and a hub that has not read the machine since it started
- **WHEN** the panel asks for the terminal of «shop»
- **THEN** the hub reads the machine first and gives the notice, with no window of «notes» shown
- **AND** when it cannot read the machine, it opens no terminal and says so

#### Scenario: A group made on purpose

- **GIVEN** the session «shop-tv» the owner opened with `tmux new-session -t shop`, so both show the same windows
- **WHEN** the owner opens a window of «shop-tv» in the panel
- **THEN** the terminal shows it

### Requirement: The command that separates two spaces closes no window

The command SHALL move every window of the mixed space, with what runs in it, to a new space no other shares windows with. When the space's windows are no longer the ones the command was made for, it SHALL change nothing and say so.

#### Scenario: The command separates them

- **GIVEN** the two mixed spaces, «shop» with two windows and a process running in each
- **WHEN** the owner runs the given command on that machine
- **THEN** a new space, whose name no other space has, holds both windows in their order with their processes running
- **AND** a window opened later in «notes» closes none of them
- **AND** a window opened later in the new space has the SSH agent that the machine's other spaces have, wherever the command ran

#### Scenario: The command of a name with signs

- **GIVEN** a mixed space whose name holds `:`, `.`, quotes, `$`, `;` or `#{pid}`
- **WHEN** the owner runs the given command
- **THEN** its windows move to the new space, and no other space is made

#### Scenario: A window opened after the notice

- **GIVEN** the notice of the mixed space «shop» on screen, and a window opened or closed in «shop» since
- **WHEN** the owner runs the command of that notice
- **THEN** every window of «shop» stays open with what runs in it, no space is made, and the command says that the windows have changed and to try again in the panel

### Requirement: A terminal that is not opened says why

When the hub gives a reason for not opening a terminal, the panel SHALL show it in the terminal's place, with the command that solves it when there is one, a button that copies the command and «Reconectar», which tries again.

#### Scenario: A mixed space on the phone

- **GIVEN** a phone 390 px wide and the space «shop» mixed with «notes»
- **WHEN** the owner opens «shop»
- **THEN** the reason and the whole command can be read without leaving the screen, and a tap copies the command

#### Scenario: Trying again once separated

- **GIVEN** the notice of a mixed space on screen, and the mix gone since
- **WHEN** the owner taps «Reconectar»
- **THEN** the terminal opens and the notice goes

#### Scenario: A terminal that ends without a reason

- **GIVEN** an open terminal
- **WHEN** its tmux client ends
- **THEN** the panel says «Terminal desconectada» with «Reconectar», as before
