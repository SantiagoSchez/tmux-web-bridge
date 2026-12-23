# Spec Delta

## ADDED Requirements

### Requirement: An idle teammate does not hold back the finish notice

A teammate of a pane's Claude Code that has gone idle, or whose work was interrupted or ended in an error, SHALL NOT hold the finish notice back. It holds it back again from the moment it goes back to work. A teammate whose state the machine does not know SHALL hold it back as one at work does.

#### Scenario: Every teammate is idle

- **GIVEN** Claude Code in a pane has two teammates open, both idle, and nothing else that wakes it
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports one finished turn to the hub as not seen
- **AND** the pane's window shows ✅
- **AND** the machine keeps no record of a pause for that pane

#### Scenario: One teammate is still at work

- **GIVEN** Claude Code in a pane has an idle teammate and another one at work
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: An idle teammate gets a new message

- **GIVEN** a teammate of a pane's Claude Code went idle and then started on a new message
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: Another hook keeps a teammate from going idle

- **GIVEN** a teammate of a pane's Claude Code was reported idle, but another hook kept it working
- **AND** the teammate has used a tool since
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: Another hook keeps a teammate from stopping

- **GIVEN** a pane's Claude Code had an idle teammate that was closed, and has another one that another hook kept from stopping
- **AND** the second teammate has used a tool since
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: A teammate is interrupted

- **GIVEN** the user interrupted the work of a teammate of a pane's Claude Code, and the teammate stays open
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: A teammate fails

- **GIVEN** the work of a teammate of a pane's Claude Code ended in an error of the API, and the teammate stays open
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: A subagent fails beside an idle teammate

- **GIVEN** Claude Code in a pane has an idle teammate, and a subagent of it ended in an error of the API
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: Idle teammates beside other pending work

- **GIVEN** Claude Code in a pane has an idle teammate and also a subagent, a workflow or a scheduled wakeup pending
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: A teammate is stopped while it works

- **GIVEN** Claude Code in a pane has an idle teammate, and another one was stopped before it finished
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: The conversation is cleared with idle teammates open

- **GIVEN** a pane's Claude Code has an idle teammate, and its conversation was cleared with `/clear`, which leaves the teammate open
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its next turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: The machine does not know whether a teammate works

- **GIVEN** Claude Code in a pane has a teammate of which the machine had no news
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

### Requirement: Following the teammates never holds an agent back

The hooks with which the machine follows Claude Code's teammates SHALL always let the agent go on or stop as it would without them, whatever the version of the kit that runs them.

#### Scenario: The machine goes back to an older kit

- **GIVEN** a machine whose Claude Code settings hold these hooks, and whose kit is now an older one that does not know them
- **WHEN** a teammate or a subagent starts, stops, fails or goes idle
- **THEN** the hook ends successfully, and Claude Code neither blocks the agent nor gives it any text

## MODIFIED Requirements

### Requirement: An end of turn that waits for background work sends no notice

When Claude Code ends its turn in a pane while it still has a background task of a type that wakes Claude (a subagent, a workflow, a monitor, a teammate that is not known to be idle, a cloud session or an MCP task) or a scheduled wakeup of the session, the machine SHALL send no notice to the hub and the pane SHALL keep the working mark (🔨). Any other background task, such as a shell command, Claude Code's own internal work or a type the machine does not know, does not hold the notice back.

#### Scenario: Claude waits for a background subagent

- **GIVEN** Claude Code in a pane has a subagent running in the background
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: Claude waits for the next run of a loop

- **GIVEN** Claude Code in a pane has a scheduled wakeup (`/loop`, `ScheduleWakeup` or `CronCreate`) and no background task
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine sends no notice to the hub
- **AND** the pane's window shows 🔨

#### Scenario: Only a background shell command is running

- **GIVEN** Claude Code in a pane has only a background shell command running, such as a dev server
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: Only Claude Code's internal work is running

- **GIVEN** Claude Code in a pane has only its own internal work in the background (a memory consolidation, `dream`, or an `auto-mode scan`), besides any shell command
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: A background task of a type the machine does not know

- **GIVEN** Claude Code in a pane has only a background task whose type is none of the types that wake Claude
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: Claude Code does not say what is running

- **GIVEN** Claude Code's end-of-turn input lists no background task and no scheduled wakeup, or lacks both lists
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code ends its turn in that pane
- **THEN** the machine reports the finished turn to the hub as not seen
- **AND** the pane's window shows ✅

#### Scenario: The background work ends and Claude finishes

- **GIVEN** Claude Code ended a turn in a pane while a background subagent was running, and no notice was sent
- **WHEN** the subagent ends, Claude Code resumes and ends its turn with nothing left in the background
- **THEN** the machine reports one finished turn to the hub
- **AND** the pane's window shows ✅

### Requirement: The machine records what held back a finish notice

When the machine treats an end of turn as a pause for background work, it SHALL keep, on that machine, a record for that pane of the background tasks and scheduled wakeups that held the notice back. The next pause of the pane replaces the record; a real end of turn and the end of the pane's Claude Code session remove it.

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
