## MODIFIED Requirements

### Requirement: A message waits for the owner's decision

A message that no space rule allows SHALL wait for the owner's decision: it SHALL be in «Pendientes» on every device, on a card with both ends' machine, space and window and its text, whole or behind «Ver todo», and the hub SHALL send a push notification with both ends, the text and the buttons «Aceptar» and «Rechazar». A text too long for the notification SHALL be cut and followed by how many characters are missing. The command SHALL answer the message's id and that it waits.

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

## ADDED Requirements

### Requirement: A waiting message while the pending cards are folded

On a device with «Pendientes» folded, a message that waits for the owner's decision SHALL count in the number of its title, and SHALL NOT unfold it. A tap on the message's notification SHALL open the panel with «Pendientes» as it was. Unfolding it SHALL show the message's card.

#### Scenario: A message with the pending cards folded

- **GIVEN** a device with «Pendientes» folded, and a message that waits for the owner's decision
- **WHEN** the owner taps its notification there, and then the title of «Pendientes»
- **THEN** the panel opens with «Pendientes» folded and the message counted in its number, and the title unfolds its card, with its text and its decisions
