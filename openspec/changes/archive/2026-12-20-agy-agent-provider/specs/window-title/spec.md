## ADDED Requirements

### Requirement: The first message of a new agy conversation asks agy to title its window

On a machine with the kit, the first message of a new `agy` conversation inside tmux SHALL reach `agy` with the same instruction Claude Code gets, as a system message, under the same conditions: the window not named by the owner or a task, and the titles not turned off in the panel. A resumed conversation SHALL get no instruction.

#### Scenario: A new conversation's first message

- **GIVEN** a window named «shop» by the kit, running `agy` with no conversation yet, with the setting on
- **WHEN** the owner sends «arregla el login en el móvil, que no guarda la sesión»
- **THEN** `agy` receives the instruction to rename its window first, with a summary of 2 to 6 words in Spanish of at most 30 characters
- **AND** the window is marked as holding a generated title

#### Scenario: A resumed conversation

- **GIVEN** a window running `agy --conversation abc-123`
- **WHEN** the owner sends a message
- **THEN** `agy` receives no instruction to rename

#### Scenario: A window the owner named

- **GIVEN** a window the owner renamed to «api», running `agy` with no conversation yet
- **WHEN** the owner sends the first message
- **THEN** `agy` receives no instruction to rename and the window keeps «api»

### Requirement: agy's own title stands in when agy does not rename its window

When the first turn of a new `agy` conversation ends and the window still waits for its generated title, the kit SHALL rename it to the title `agy` gave the conversation, cut at a whole word to 30 characters, and mark it as a generated title.

#### Scenario: The model ignores the instruction

- **GIVEN** a new `agy` conversation whose first message carried the instruction, and `agy` titled the conversation «Fix mobile login session»
- **WHEN** the first turn ends without the window being renamed
- **THEN** the window is named «Fix mobile login session», marked as a generated title

#### Scenario: The model renamed the window

- **GIVEN** a new `agy` conversation whose window `agy` renamed to «Login en el móvil» during its first turn
- **WHEN** the first turn ends
- **THEN** the window keeps «Login en el móvil»

### Requirement: The kit allows agy to rename its window without asking

Inside tmux, the kit's `PreToolUse` hook of `agy` SHALL approve, with no permission prompt, exactly the rename command it allows Claude Code, and leave every other command to `agy`'s own permissions. The kit SHALL write no permission rule into `agy`'s settings.

#### Scenario: The rename the instruction asks for

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit
- **WHEN** `agy` runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook approves it, and `agy` asks for no confirmation

#### Scenario: A rename chained with another tmux command

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit
- **WHEN** `agy` runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not approve it, and `agy` asks the owner
