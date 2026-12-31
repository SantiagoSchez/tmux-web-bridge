# Spec Delta

## MODIFIED Requirements

### Requirement: A message that cannot launch says so

When a scheduled message cannot launch (its machine is not connected or no longer in the panel, its folder is gone, the launch fails), the hub SHALL record the error in the message's result, add it to the activity list, and send a push notification saying the scheduled message could not launch. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

#### Scenario: The machine is not connected

- **GIVEN** a scheduled message on machine `mac`, which is not connected
- **AND** nothing holds push notifications back
- **WHEN** its time arrives
- **THEN** the message's result is an error saying `mac` is not connected
- **AND** the activity list shows the error
- **AND** the hub sends a push notification saying the scheduled message could not launch

#### Scenario: The machine is not connected while muted

- **GIVEN** a scheduled message on machine `mac`, which is not connected
- **AND** push notifications are muted
- **WHEN** its time arrives
- **THEN** the message's result is an error saying `mac` is not connected
- **AND** the activity list shows the error
- **AND** the hub sends no push notification

#### Scenario: The machine is not connected and the app is in view

- **GIVEN** a scheduled message on machine `mac`, which is not connected
- **AND** the owner works at a computer with the app in view
- **WHEN** its time arrives
- **THEN** the activity list shows the error
- **AND** the hub sends no push notification
