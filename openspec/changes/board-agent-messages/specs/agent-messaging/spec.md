## MODIFIED Requirements

### Requirement: The owner accepts or rejects a message

The owner SHALL accept or reject a waiting message from its card in «Pendientes», from its sender on the «Agentes» board or from the buttons of its push notification. Once decided, the message SHALL leave «Pendientes» and the board's decisions on every device. A decision on a message that is no longer waiting SHALL change nothing. The card's decisions SHALL show in one row, each with its icon and its own colour: green to accept, red to reject and blue for the third, «Permitir siempre» or, on a message that opens a window, «Permitir a su equipo».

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

#### Scenario: Accepting from the board

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner presses «Aceptar» on its sender's card of the «Agentes» board
- **THEN** the message is accepted and leaves «Pendientes» on every device

### Requirement: The owner sees the machine, space and window of both ends

Wherever the panel or a push notification shows a message, but for the «Agentes» board, it SHALL name the machine, the space and the window of its sender and of its receiver, also when the hub has a single machine, and SHALL say when accepting it opens a window, and whether that window is new or closed. The board, where each message is at its agent, SHALL name the other end by its window, and SHALL say the same of what accepting it opens.

#### Scenario: A hub with one machine

- **GIVEN** the hub has only `dev-box`, and a message from window `checkout` of `shop` to window `tests` of `api` waits
- **WHEN** the owner reads its card
- **THEN** it shows, for each end, the machine `dev-box`, the space and the window, labelled as sender and receiver

#### Scenario: The receiver closes while the message waits

- **GIVEN** a message to the open window `tests` of `api` waits for the owner
- **WHEN** that window closes, before the owner decides
- **THEN** its card says that the window closed and that accepting the message opens it again

#### Scenario: The missing window appears while the message waits

- **GIVEN** the card of a waiting message says that accepting it opens the window `tests` of `api`
- **WHEN** the owner opens a window of that name with an agent
- **THEN** the card no longer says that a window will open

#### Scenario: A push for a new window

- **GIVEN** no rule allows a message from `shop` on `dev-box` to the new window `tests` of `api` on `mac`
- **WHEN** the hub sends its push notification
- **THEN** the notification names the machine, space and window of both ends and says that the window is new

#### Scenario: On the board

- **GIVEN** a message from window `checkout` of `shop` to the new window `tests` of `api` waits
- **WHEN** the owner looks at the card of `checkout` on the «Agentes» board
- **THEN** it says that it wants to write to `tests`, and that accepting it opens a new window
