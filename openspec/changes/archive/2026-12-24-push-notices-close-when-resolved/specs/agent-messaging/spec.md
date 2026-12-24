## ADDED Requirements

### Requirement: A message's notice closes once the message is decided

When a message stops waiting for the owner's decision, whether accepted, rejected or expired, its push notification SHALL close on every device that shows it, as any resolved notice does.

#### Scenario: Decided in the panel of the same phone

- **GIVEN** a phone shows the notification of a waiting message
- **WHEN** the owner presses «Aceptar» on its card in the panel of that phone
- **THEN** the notification leaves the phone

#### Scenario: Decided on another device

- **GIVEN** an Android phone with the panel closed shows the notification of a waiting message
- **WHEN** the owner rejects the message on a computer
- **THEN** the notification leaves the phone

#### Scenario: A message that expires

- **GIVEN** a phone shows the notification of a waiting message
- **WHEN** the message expires without a decision
- **THEN** the notification leaves the phone

## MODIFIED Requirements

### Requirement: A message waits for the owner's decision

A message that no space rule allows SHALL wait for the owner's decision: it SHALL show in «Pendientes» on every device, with both ends' machine, space and window and its whole text, and the hub SHALL send a push notification with both ends, the text and the buttons «Aceptar» and «Rechazar». A text too long for the notification SHALL be cut and followed by how many characters are missing. The command SHALL answer the message's id and that it waits.

#### Scenario: A new message

- **GIVEN** no rule allows the spaces of `dev-box` pane `%3` and `mac` pane `%2`
- **WHEN** the agent in `dev-box` pane `%3` sends a short message to `mac:%2`
- **THEN** the command prints the message's id and that it waits for the owner
- **AND** «Pendientes» shows the message on every device, with both panes' machine, space and window and the whole text
- **AND** the owner's subscribed devices get a push notification with «Aceptar» and «Rechazar»

#### Scenario: A text the notification cannot show whole

- **WHEN** an agent sends a message of 1200 plain characters
- **THEN** the push notification shows its first 1000 characters and says that 200 are missing
- **AND** it offers «Aceptar» and «Rechazar»
- **AND** a tap on it opens «Pendientes», where the card shows the whole text

#### Scenario: A text of characters that take several bytes

- **WHEN** an agent sends a message of 2000 emojis
- **THEN** the push notification shows as many of its first characters as fit in what a push service takes, no character split, and says how many are missing

#### Scenario: Accepting a text the notification cut

- **GIVEN** the notification of a message shows its text cut
- **WHEN** the owner taps «Aceptar» on it
- **THEN** the message is accepted and its receiver gets the whole text
