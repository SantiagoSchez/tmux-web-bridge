# Spec Delta

## ADDED Requirements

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
- **WHEN** a scheduled message cannot be sent
- **THEN** the hub sends no push notification

### Requirement: The app in view replaces the notices it shows

While the owner works at a device with the app in view, the hub SHALL send no push notification for what the app already shows: a pane, a message or a launch that waits in «Pendientes», or an entry of «Actividad». A notice that the app shows in neither SHALL go to the device where the owner is, as when the app is hidden.

#### Scenario: A launch waits while the app is in view

- **GIVEN** the owner works at a computer with the app in view, and a phone has notifications on
- **WHEN** an agent asks to launch another and it waits for the owner's decision
- **THEN** the hub sends no push notification
- **AND** «Pendientes» shows the launch

#### Scenario: An automation fails while the app is in view

- **GIVEN** the owner works at a computer with the app in view, and a phone has notifications on
- **WHEN** an automation cannot launch
- **THEN** the hub sends no push notification
- **AND** the activity list shows the automation's error

#### Scenario: The app is in view where notifications are off

- **GIVEN** the owner works at a computer with the app in view and notifications off, and a phone has notifications on
- **WHEN** Claude Code asks a question in a pane that is not open in the app
- **THEN** the hub sends no push notification

#### Scenario: A notice the app shows nowhere

- **GIVEN** the owner works at a computer with the app in view and notifications on, and a phone has notifications on
- **WHEN** a machine sends the notice of a pane that the hub does not find in its reading of that machine
- **THEN** the notice reaches the computer and not the phone

#### Scenario: A finished turn whose pane shows no mark

- **GIVEN** the owner works at a computer with the app in view and notifications on, and a phone has notifications on
- **AND** a terminal idle for 150 seconds shows a pane that is not open in the app
- **WHEN** the turn of that pane ends, so the pane shows 🤖 and «Pendientes» does not list it
- **THEN** the notice reaches the computer and not the phone

#### Scenario: The machine has just lost its connection

- **GIVEN** the owner works at a computer with the app in view and notifications on, and a phone has notifications on
- **AND** the hub lost the connection with a machine a few seconds ago, so «Pendientes» lists none of its panes
- **WHEN** Claude Code asks a question in a pane of that machine and its notice reaches the hub
- **THEN** the notice reaches the computer and not the phone

#### Scenario: The app is in view and nobody is there

- **GIVEN** the app is in view at a computer that does not report that the owner is at it, and a phone has notifications on
- **WHEN** a Gemini account reaches its limit
- **THEN** the notice reaches every device with notifications on

### Requirement: A notice the owner's device does not take goes to every device

When none of the devices where the owner is takes a notice sent only to them, the hub SHALL send it to every device with notifications on, unless it was resolved meanwhile, or the mute, the quiet schedule or the app in view hold it back by then. Both sendings SHALL be one notice, which closes on every device that shows it once it is resolved.

#### Scenario: The computer's subscription is gone

- **GIVEN** the owner works at a computer whose push service no longer knows its subscription, with the app hidden, and a phone has notifications on
- **WHEN** an agent's message waits for the owner's decision
- **THEN** the notice reaches the phone
- **AND** it closes on the phone once the owner decides

#### Scenario: Resolved before the second sending

- **GIVEN** the notice of an agent's message was sent only to the computer where the owner is, and its push service has not answered
- **WHEN** the owner decides on the message, and then the push service refuses the notice
- **THEN** the hub does not send the notice to the phone

#### Scenario: Muted before the second sending

- **GIVEN** the notice of an agent's message was sent only to the computer where the owner is, and its push service has not answered
- **WHEN** the owner mutes the notifications, and then the push service refuses the notice
- **THEN** the hub does not send the notice to the phone
- **AND** the log says that the notifications are muted

#### Scenario: The app comes into view before the second sending

- **GIVEN** the notice of an agent's message was sent only to the computer where the owner is, with the app hidden, and its push service has not answered
- **WHEN** the owner brings the app into view there, and then the push service refuses the notice
- **THEN** the hub does not send the notice to the phone

### Requirement: The test notification ignores where the owner is

The test notification of «Enviar prueba» SHALL go to the device where the owner presses it, also with the app in view and whatever other device reports that the owner is at it.

#### Scenario: Testing with the app in view

- **GIVEN** the owner works at a computer with the app in view and notifications on
- **WHEN** the owner presses «Enviar prueba» there
- **THEN** the hub sends the test notification to that computer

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
- **WHEN** a scheduled message cannot be sent
- **THEN** the log has a `[push]` line with the notice's title that says it did not reach the device where the owner is and goes to every device

### Requirement: Silencing while at a device holds in every tab

Turning «Silenciar mientras lo uso» on or off in one tab or window of the web app SHALL apply at once to the others open in the same browser, with no reload: each SHALL show the switch as it was left and start or stop telling the hub that the owner is at the device, without asking for the permission again. Turned off while a tab is still starting to detect, that tab SHALL stay off.

#### Scenario: Turned off in one tab

- **GIVEN** two tabs of the web app open in one browser, both telling the hub that the owner is at the device
- **WHEN** the owner turns «Silenciar mientras lo uso» off in one of them
- **THEN** both tell the hub that the owner is not there, and both show the switch off

#### Scenario: Turned on in one tab

- **GIVEN** two tabs of the web app open in one browser, with «Silenciar mientras lo uso» off
- **WHEN** the owner turns it on in one of them and grants the permission
- **THEN** both tell the hub that the owner is at the device and show the switch on
- **AND** the other tab asks for no permission

#### Scenario: Turned off while a tab is starting

- **GIVEN** a tab with the setting on that is still waiting for the browser to start detecting
- **WHEN** the owner turns the setting off in another tab
- **THEN** the first tab shows the switch off, with no error, and does not tell the hub that the owner is there

#### Scenario: The permission comes back

- **GIVEN** a tab with the setting on that shows the switch off, since the browser no longer grants the permission
- **WHEN** the owner turns the switch on in another tab and grants the permission
- **THEN** the first tab shows the switch on and tells the hub that the owner is there
