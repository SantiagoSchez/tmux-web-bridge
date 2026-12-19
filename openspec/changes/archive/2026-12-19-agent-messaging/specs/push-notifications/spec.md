## MODIFIED Requirements

### Requirement: The quiet schedule covers every push except the test

The quiet schedule SHALL silence every push notification the hub sends: Claude Code's question, attention and finished-turn notices, the notice that an automation could not launch, and the notice of an agent's message waiting for the owner's decision. The test notification sent from «Enviar prueba» SHALL always be sent. Silencing a push does not change pane marks, the messages waiting in «Pendientes» or the activity list.

#### Scenario: An automation fails during the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window
- **WHEN** an automation cannot launch because its machine is not connected
- **THEN** the hub sends no push notification
- **AND** the activity list shows the automation's error

#### Scenario: The test notification during the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window
- **WHEN** the owner presses «Enviar prueba» on a subscribed device
- **THEN** the hub sends the test notification to that device

#### Scenario: An agent's message during the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window
- **WHEN** an agent sends a message that waits for the owner's decision
- **THEN** the hub sends no push notification
- **AND** «Pendientes» shows the message

### Requirement: The mute covers every push except the test

The mute SHALL silence the same push notifications as the quiet schedule: Claude Code's question, attention and finished-turn notices, the notice that an automation or a scheduled message could not launch, and the notice of an agent's message waiting for the owner's decision. The test notification sent from «Enviar prueba» SHALL always be sent. Muting does not change pane marks, the pending list or the activity list.

#### Scenario: An automation fails while muted

- **GIVEN** push notifications are muted
- **WHEN** an automation cannot launch because its machine is not connected
- **THEN** the hub sends no push notification
- **AND** the activity list shows the automation's error

#### Scenario: The test notification while muted

- **GIVEN** push notifications are muted
- **WHEN** the owner presses «Enviar prueba» on a subscribed device
- **THEN** the hub sends the test notification to that device

#### Scenario: An agent's message while muted

- **GIVEN** push notifications are muted
- **WHEN** an agent sends a message that waits for the owner's decision
- **THEN** the hub sends no push notification
- **AND** «Pendientes» shows the message
