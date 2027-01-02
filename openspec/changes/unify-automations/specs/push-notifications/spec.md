## MODIFIED Requirements

### Requirement: The mute covers every push except the test

The mute SHALL silence the same push notifications as the quiet schedule: Claude Code's question, attention and finished-turn notices, the notice that an automation could not run, and the notice of an agent's message or launch waiting for the owner's decision. The test notification sent from «Enviar prueba» SHALL always be sent. Muting does not change pane marks, the pending list or the activity list.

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

#### Scenario: An agent's launch while muted

- **GIVEN** push notifications are muted
- **WHEN** an agent asks to launch another and it waits for the owner's decision
- **THEN** the hub sends no push notification
- **AND** «Pendientes» shows the launch

### Requirement: A notice kept in «Actividad» closes when the owner opens «Actividad»

The push notification of an event that «Actividad» keeps (an automation that could not run, an account's limit or switch, a worktree that could not be deleted) SHALL close on every device that shows it once the owner opens «Actividad» on any device. A notice that arrives with «Actividad» already open SHALL close once the owner uses that page or comes back to it, not as it arrives.

#### Scenario: Opening «Actividad» on the computer

- **GIVEN** a phone shows the notice of an automation that could not launch
- **WHEN** the owner opens «Actividad» on a computer
- **THEN** the notice leaves the phone

#### Scenario: «Actividad» left open with nobody in front

- **GIVEN** a computer shows «Actividad» on screen and the owner has left
- **WHEN** an automation cannot launch and its notice reaches the phone
- **THEN** the notice stays on the phone
- **AND** it closes once the owner moves the mouse, presses a key or taps on that page

#### Scenario: Opening the panel without «Actividad»

- **GIVEN** a phone shows the notice of an automation that could not launch
- **WHEN** the owner opens the panel on that phone and not «Actividad»
- **THEN** the notice stays

### Requirement: Every notice goes only to the device where the owner is

While a device reports that the owner is working at it («Silenciar mientras lo uso»), the hub SHALL send every push notification only to the devices that report so and have notifications on, whatever the notice is about. With no device reporting it, or none of them with notifications on, the hub SHALL send the notice to every device with notifications on. The mute and the quiet schedule SHALL hold the notice back in every case.

#### Scenario: Nobody is at a device

- **GIVEN** a computer and a phone with notifications on, and neither reports that the owner is at it
- **WHEN** an agent's message waits for the owner's decision
- **THEN** the notice reaches the computer and the phone

#### Scenario: The owner is at the computer with the app hidden

- **GIVEN** the owner works at a computer with notifications on and the app hidden, and a phone has notifications on
- **WHEN** an automation cannot launch
- **THEN** the notice reaches the computer and not the phone

#### Scenario: The device where the owner is has no notifications

- **GIVEN** the owner works at a computer with notifications off and the app hidden, and a phone has notifications on
- **WHEN** a machine's Claude account is switched near its limit
- **THEN** the notice reaches the phone

#### Scenario: The owner is at two devices

- **GIVEN** two computers with notifications on report that the owner is at them, both with the app hidden, and a phone has notifications on
- **WHEN** a worktree could not be deleted
- **THEN** the notice reaches both computers and not the phone

#### Scenario: The owner is at the computer inside the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window, and the owner works at a computer with notifications on
- **WHEN** the message of an automation cannot be delivered
- **THEN** the hub sends no push notification

### Requirement: The log says where the owner's presence sent a notice

For every push notification except the test, the hub SHALL write one `[push]` line in Spanish with the notice's title when it holds it back because the app is in view, naming the device; when it sends it only to the devices where the owner is, naming each of them; and when none of them takes it and it goes to every device.

#### Scenario: An agent's message with the app in view

- **GIVEN** the owner works at the device «laptop» with the app in view
- **WHEN** an agent's message waits for the owner's decision
- **THEN** the log has one `[push]` line with the notice's title that says it was not sent because twb is in view on «laptop»

#### Scenario: An automation's error with the app hidden

- **GIVEN** the owner works at the device «laptop» with notifications on and the app hidden
- **WHEN** an automation cannot launch
- **THEN** the log has a `[push]` line with the notice's title that says it goes only to «laptop», where the owner is

#### Scenario: The owner is at two devices with the app hidden

- **GIVEN** the owner works at the devices «laptop» and «desktop», both with notifications on and the app hidden
- **WHEN** an automation cannot launch
- **THEN** the `[push]` line with the notice's title names «laptop» and «desktop»

#### Scenario: The device does not take it

- **GIVEN** the owner works at the device «laptop», whose push service refuses the notice, with the app hidden
- **WHEN** the message of an automation cannot be delivered
- **THEN** the log has a `[push]` line with the notice's title that says it did not reach the device where the owner is and goes to every device
