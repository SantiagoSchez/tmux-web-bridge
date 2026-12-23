# Spec Delta

## ADDED Requirements

### Requirement: A window's or a space's name is kept as given

The name the panel or the kit gives a window or a space SHALL be the text the owner, an agent or the folder gave, `#` included. tmux SHALL NOT expand it as a format.

#### Scenario: Renaming a window from the panel

- **GIVEN** window `api` of `dev-box`
- **WHEN** the owner renames it `issue #{42} #(date)` in the panel
- **THEN** the window is named `issue #{42} #(date)`

#### Scenario: Renaming a space from the panel

- **GIVEN** space `shop` of `dev-box`
- **WHEN** the owner renames it `shop #{2}` in the panel
- **THEN** the space is named `shop #{2}`

#### Scenario: A window the kit names after its folder

- **GIVEN** a window whose name is not pinned
- **WHEN** Claude Code starts in it in a folder named `x#{pane_id}y`
- **THEN** the kit names the window `x#{pane_id}y`

#### Scenario: A name that ends in a semicolon

- **WHEN** the owner names a window or a space `done;`, from the panel or from tmux
- **THEN** it is named `done;`

#### Scenario: A name with a tmux style in it

- **WHEN** the owner names a window or a space `notes #[x]`, from the panel or from tmux
- **THEN** it is named `notes #[x]`, with one `#`

#### Scenario: Confirming the name a prompt offers

- **GIVEN** a space or a window named `x#(touch marca)y`, after its folder
- **WHEN** the owner presses the kit's shortcut to rename the space, or `prefix + ,` for the window, and then Enter
- **THEN** the name stays `x#(touch marca)y`
- **AND** no file `marca` is made

#### Scenario: A name typed in a prompt of the kit

- **WHEN** the owner types `it's #{42} "x"; $HOME` in the kit's prompt for a new space, or in the one to rename a space or a window
- **THEN** the space or the window is named `it's #{42} "x"; $HOME`

#### Scenario: A window renamed with tmux's key

- **GIVEN** a window with a generated title on a machine with the kit
- **WHEN** the owner renames it `deploy` with `prefix + ,`
- **THEN** the name is the owner's and a later session does not replace it

#### Scenario: Taking the kit out

- **WHEN** the owner uninstalls the kit from a machine
- **THEN** `prefix + ,` is tmux's own prompt again

#### Scenario: Antigravity's own title

- **GIVEN** an Antigravity conversation whose title is `Fix #{42}` and whose window it did not rename
- **WHEN** the kit puts that title on the window
- **THEN** the window is named `Fix #{42}`
