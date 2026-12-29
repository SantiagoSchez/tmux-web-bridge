# Spec Delta

## MODIFIED Requirements

### Requirement: A notice the hub holds back leaves a log line

When the hub receives a notice from a machine and sends no push notification for it, it SHALL write one `[push]` line with the notice and the reason in Spanish: the machine is not one of the hub's or reported it as seen, its pane is open in the web app or this is on screen where the owner is, the agent that opened it is told instead, its agents work, an opening of its family awaits the owner, a turn that waited was seen or is not the last, the notifications are muted, or the quiet schedule.

#### Scenario: The agent works again before its orchestrator is told

- **GIVEN** «plan» opened «tests», whose finished turn waits for the input box of «plan» to be empty
- **WHEN** «tests» starts another turn
- **THEN** the hub writes one `[push]` line with that finished turn and that the agent works again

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

#### Scenario: An opening waits for the owner

- **GIVEN** an agent asked twb to launch another one, and the owner has not decided yet
- **WHEN** it finishes its turn
- **THEN** the hub sends no push notification of that turn
- **AND** its log has a `[push]` line naming the pane's window and saying that an opening waits for the owner's decision

### Requirement: The quiet schedule covers every push except the test

The quiet schedule SHALL silence every push notification the hub sends: Claude Code's question, attention and finished-turn notices, the notice that an automation could not launch, and the notice of an agent's message or launch waiting for the owner's decision. The test notification sent from «Enviar prueba» SHALL always be sent. Silencing a push does not change pane marks, what waits in «Pendientes» or the activity list.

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

#### Scenario: An agent's launch during the quiet schedule

- **GIVEN** the quiet schedule is on and it is inside its window
- **WHEN** an agent asks to launch another and it waits for the owner's decision
- **THEN** the hub sends no push notification
- **AND** «Pendientes» shows the launch

### Requirement: The mute covers every push except the test

The mute SHALL silence the same push notifications as the quiet schedule: Claude Code's question, attention and finished-turn notices, the notice that an automation or a scheduled message could not launch, and the notice of an agent's message or launch waiting for the owner's decision. The test notification sent from «Enviar prueba» SHALL always be sent. Muting does not change pane marks, the pending list or the activity list.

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

### Requirement: The machine records what held back a finish notice

When the machine treats an end of turn as a pause for background work or for text still to read, it SHALL keep, on that machine, a record for that pane of the background tasks and scheduled wakeups that held the notice back, and of how many texts wait. The next pause of the pane replaces the record; a real end of turn and the end of the pane's Claude Code session remove it.

#### Scenario: A pause leaves its record

- **GIVEN** Claude Code in a pane has a subagent running in the background and a scheduled wakeup
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine keeps a record for that pane listing that subagent and that scheduled wakeup
- **AND** the record lists no shell command or other task that does not wake Claude

#### Scenario: A real finish removes the record

- **GIVEN** a pane has a record left by an earlier pause
- **WHEN** Claude Code ends its turn in that pane with nothing that wakes Claude in the background
- **THEN** the machine no longer keeps a record for that pane

#### Scenario: An idle teammate is left out of the record

- **GIVEN** Claude Code in a pane has an idle teammate and a subagent running in the background
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine keeps a record for that pane that lists the subagent and no teammate

#### Scenario: A subagent of a subagent is not taken for a teammate

- **GIVEN** Claude Code in a pane has an idle teammate and a subagent running in the background, which has launched a subagent of its own
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine keeps a record for that pane that lists the first subagent and no teammate

#### Scenario: Only the teammate at work is in the record

- **GIVEN** Claude Code in a pane has an idle teammate and another one at work
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine keeps a record for that pane that lists the teammate at work, by its name, and not the idle one

#### Scenario: Text still to read

- **GIVEN** Claude Code works in a pane with no background work, and the owner sends it two more texts
- **WHEN** Claude Code ends that turn
- **THEN** the machine keeps a record for that pane that says two texts wait

## ADDED Requirements

### Requirement: An end of turn with text waiting for Claude Code sends no notice

When Claude Code ends its turn in a pane while text typed during that turn, by the owner or by twb, still waits to be read, the machine SHALL send no notice to the hub and the pane SHALL keep the working mark (🔨), since another turn follows at once. The pane's record of the pause SHALL say how many texts waited. A queued command that starts with `/` or `!`, and a queue the machine cannot read, SHALL NOT hold the notice back.

#### Scenario: A message arrives during a long answer

- **GIVEN** Claude Code writes an answer in a pane, and a message of another agent is typed into it meanwhile
- **WHEN** it ends that turn, reads the message in another turn that lasts two minutes, and ends it
- **THEN** the machine reports one finished turn to the hub, the second one
- **AND** the pane's window shows 🔨 until then

#### Scenario: Claude Code read it within the turn

- **GIVEN** text was typed into the pane while Claude Code used its tools, and Claude Code read it in the same turn
- **WHEN** it ends the turn
- **THEN** the machine reports the finished turn to the hub

#### Scenario: A queued command

- **GIVEN** the owner typed `/model` while Claude Code worked
- **WHEN** Claude Code ends its turn
- **THEN** the machine reports the finished turn to the hub

#### Scenario: Text left from a session that was closed

- **GIVEN** a conversation whose Claude Code was closed with text waiting, resumed since
- **WHEN** Claude Code ends a turn during which nothing was typed
- **THEN** the machine reports the finished turn to the hub
