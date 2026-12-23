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

#### Scenario: Antigravity's own title

- **GIVEN** an Antigravity conversation whose title is `Fix #{42}` and whose window it did not rename
- **WHEN** the kit puts that title on the window
- **THEN** the window is named `Fix #{42}`
