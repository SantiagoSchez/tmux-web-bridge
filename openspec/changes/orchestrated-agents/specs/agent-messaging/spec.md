# Spec Delta

## MODIFIED Requirements

### Requirement: A message waits for the owner's decision

A message that no space rule or team permission allows SHALL wait for the owner's decision: it SHALL be in «Pendientes» on every device, on a card with both ends' machine, space and window and its text, whole or behind «Ver todo», and the hub SHALL send a push notification with both ends, the text and the buttons «Aceptar» and «Rechazar». A text too long for the notification SHALL be cut and followed by how many characters are missing. The command SHALL answer the message's id and that it waits.

#### Scenario: A new message

- **GIVEN** no rule allows the spaces of `dev-box` pane `%3` and `mac` pane `%2`
- **WHEN** the agent in `dev-box` pane `%3` sends a short message to `mac:%2`
- **THEN** the command prints the message's id and that it waits for the owner
- **AND** «Pendientes» shows the message on every device that has it unfolded, with both panes' machine, space and window and the whole text
- **AND** the owner's subscribed devices get a push notification with «Aceptar» and «Rechazar»

#### Scenario: A text the notification cannot show whole

- **GIVEN** a device with «Pendientes» unfolded
- **WHEN** an agent sends a message of 1200 plain characters
- **THEN** the push notification shows its first 1000 characters and says that 200 are missing
- **AND** it offers «Aceptar» and «Rechazar»
- **AND** a tap on it opens the panel, where the message's card in «Pendientes» shows the text cut, and whole with «Ver todo»

#### Scenario: A text of characters that take several bytes

- **WHEN** an agent sends a message of 2000 emojis
- **THEN** the push notification shows as many of its first characters as fit in what a push service takes, no character split, and says how many are missing

#### Scenario: Accepting a text the notification cut

- **GIVEN** the notification of a message shows its text cut
- **WHEN** the owner taps «Aceptar» on it
- **THEN** the message is accepted and its receiver gets the whole text

### Requirement: The owner accepts or rejects a message

The owner SHALL accept or reject a waiting message from its card in «Pendientes» or from the buttons of its push notification. Once decided, the message SHALL leave «Pendientes» on every device. A decision on a message that is no longer waiting SHALL change nothing. The card's decisions SHALL show in one row, each with its icon and its own colour: green to accept, red to reject and blue for the third, «Permitir siempre» or, on a message that opens a window, «Permitir a su equipo».

#### Scenario: Accepting from the notification

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner taps «Aceptar» on its push notification
- **THEN** the message is accepted and leaves «Pendientes» on every device

#### Scenario: Rejecting from the panel

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner presses «Rechazar» on its card
- **THEN** the message is never delivered and leaves «Pendientes» on every device

#### Scenario: A second decision

- **GIVEN** the owner rejected a message on one device
- **WHEN** the owner taps «Aceptar» on the same message's notification on another device
- **THEN** the message stays rejected

#### Scenario: The decisions on a narrow phone

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner opens its card on a phone 320 px wide
- **THEN** «Aceptar», «Rechazar» and «Permitir siempre» show in one row, each label on one line under its icon and in its colour

#### Scenario: A message that opens a window

- **GIVEN** a message to a window that is not open waits for the owner's decision
- **WHEN** the owner opens its card on a phone 320 px wide
- **THEN** «Aceptar», «Rechazar» and «Permitir a su equipo» show in one row, each under its icon and in its colour, and the last may take two lines

### Requirement: «Permitir siempre» lets two spaces message each other

The card of a waiting message to an open window SHALL offer «Permitir siempre», which accepts it and saves a rule between the sender's space and the receiver's space, each named by machine and space name. While the rule exists, a message between any pane of one space and any pane of the other, in either direction, SHALL be accepted without asking and without a push notification, also when twb has to open its window.

#### Scenario: Allowing the pair

- **GIVEN** a message from space `shop` of `dev-box` to space `api` of `mac` waits for the owner's decision
- **WHEN** the owner presses «Permitir siempre»
- **THEN** the message is accepted
- **AND** a later message from any pane of `api` on `mac` to any pane of `shop` on `dev-box` is accepted without asking

#### Scenario: Another space

- **GIVEN** a rule allows space `shop` of `dev-box` and space `api` of `mac`
- **WHEN** an agent in space `web` of `dev-box` sends a message to a pane of `api` on `mac`
- **THEN** the message waits for the owner's decision

#### Scenario: A window that is not open

- **GIVEN** a rule saved before this version allows space `shop` of `dev-box` and space `api` of `mac`, and `api` has no window `tests`
- **WHEN** an agent of `shop` sends a message to session `api`, window `tests`, of `mac`
- **THEN** the message is accepted without asking, and twb opens the window and delivers it there

#### Scenario: A space whose name tmux escapes

- **GIVEN** a rule made while space `price $x` of `mac` was not open allows it and space `shop` of `dev-box`, and tmux 3.4 on `mac` stores that name with a backslash before the `$`
- **WHEN** an agent of `shop` sends a message to a window of that space once it is open
- **THEN** the message is accepted without asking

### Requirement: The command runs without a permission prompt only in safe forms

The kit's `PreToolUse` hook SHALL let Claude Code run `twb-agent.sh` without a permission prompt only as `list`, `machines`, alone or with a folder in single quotes, `help`, `status <id>`, or `launch` with its options in their order and its names in single quotes, `send <address>`, `send <machine> '<session>' '<window>'` and `reply <id>` with the text in a quoted here-document whose delimiter line appears only at its end. Any other command line SHALL be left to Claude Code's own permissions.

#### Scenario: A send with a here-document

- **WHEN** Claude Code runs `twb-agent.sh send mac:%2` with its text in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A command chained after the command

- **WHEN** Claude Code runs `twb-agent.sh list; rm -rf ~/x`
- **THEN** the hook does not allow it and Claude Code's own permissions decide

#### Scenario: The delimiter in the middle of the text

- **WHEN** Claude Code runs a `send` whose here-document holds its delimiter line before the end, followed by more lines
- **THEN** the hook does not allow it

#### Scenario: A send to a window by name

- **WHEN** Claude Code runs `twb-agent.sh send mac 'api' 'tests de «pago»'` with its text in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A name the shell would expand

- **WHEN** Claude Code runs `twb-agent.sh send mac "$(touch ~/x)" 'tests'`, or a name outside single quotes, with its text in a quoted here-document
- **THEN** the hook does not allow it and Claude Code's own permissions decide

#### Scenario: A launch with its options

- **WHEN** Claude Code runs `twb-agent.sh launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --base 'develop' --agent claude` with its prompt in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A launch with a name outside single quotes

- **WHEN** Claude Code runs `twb-agent.sh launch mac "$(cat ~/x)" 'Pagos'` with its prompt in a quoted here-document
- **THEN** the hook does not allow it and Claude Code's own permissions decide
