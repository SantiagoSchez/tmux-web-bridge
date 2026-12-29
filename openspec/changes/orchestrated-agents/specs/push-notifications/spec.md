# Spec Delta

## MODIFIED Requirements

### Requirement: A notice the hub holds back leaves a log line

When the hub receives a notice from a machine and sends no push notification for it, it SHALL write one `[push]` log line that names the notice and the reason in Spanish: the machine is not one of the hub's machines, the machine reported it as seen, the pane is open in the web app, the web app is on screen at the device where the owner is working, the agent that opened that one is told instead, the agents it opened still work, the notifications are muted, or it is inside the quiet schedule.
#### Scenario: The machine reports the notice as seen

- **GIVEN** a machine reports a finished turn as seen
- **WHEN** the hub receives the notice
- **THEN** the hub sends no push notification
- **AND** its log has a `[push]` line saying it was not sent because it was already seen at the terminal

#### Scenario: The pane is open in the web app

- **GIVEN** the pane is open in a visible tab of the web app
- **WHEN** the hub receives a notice for that pane reported as not seen
- **THEN** the hub sends no push notification
- **AND** its log has a `[push]` line naming the pane's window and saying it is open in the web app

#### Scenario: The notice comes from a machine the hub does not have

- **GIVEN** a machine whose id is not among the hub's machines (renamed or removed from the panel) still has the notify token
- **WHEN** the hub receives a notice from it
- **THEN** the hub sends no push notification
- **AND** its log has a `[push]` line naming that machine id and saying it is not one of the panel's machines

#### Scenario: The notice arrives inside the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window
- **WHEN** the hub receives a notice for a pane reported as not seen and not open in the web app
- **THEN** the hub sends no push notification
- **AND** its log has a `[push]` line naming the pane's window and saying it is inside the quiet schedule

#### Scenario: The notice arrives while muted

- **GIVEN** push notifications are muted
- **WHEN** the hub receives a notice for a pane reported as not seen and not open in the web app
- **THEN** the hub sends no push notification
- **AND** its log has a `[push]` line naming the pane's window and saying the notifications are muted

#### Scenario: Muted inside the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window
- **AND** push notifications are muted
- **WHEN** the hub receives a notice for a pane reported as not seen and not open in the web app
- **THEN** its log has a `[push]` line saying the notifications are muted

#### Scenario: The orchestrator is told instead

- **GIVEN** an agent that another one opened
- **WHEN** it finishes a turn and the hub writes the notice to the agent that opened it
- **THEN** the hub sends no push notification
- **AND** its log has a `[push]` line naming the pane's window and saying that the agent that opened it was told
