# push-notifications Specification

## Purpose

Defines when the hub sends a push notification for a pane's question, permission request or finished Claude Code turn, and when it holds one back because the owner is already looking at that pane.

## Requirements

### Requirement: Only a terminal showing the pane counts as looking at it

A machine SHALL report a notice as already seen only when a terminal attached to its tmux, other than the panel's web terminal, currently shows the notifying pane and the owner is in front of it: on macOS, Ghostty is visible; elsewhere, that terminal had input in the last 120 seconds. The web terminal never makes a notice count as seen; whether the web app shows the pane is the hub's decision.

#### Scenario: The web terminal is still connected after the owner locks the phone

- **GIVEN** a pane of a Linux machine is open only in the panel's web terminal
- **AND** the owner typed in it 60 seconds ago and then locked the phone
- **WHEN** Claude Code finishes its turn in that pane
- **THEN** the machine reports the notice as not seen
- **AND** the hub sends the push notification

#### Scenario: A terminal on the machine shows the pane and was just used

- **GIVEN** a terminal attached to a Linux machine's tmux shows the pane
- **AND** it had input 30 seconds ago
- **WHEN** Claude Code finishes its turn in that pane
- **THEN** the machine reports the notice as seen
- **AND** the hub sends no push notification

#### Scenario: A terminal on the machine shows another pane

- **GIVEN** a terminal attached to a Linux machine's tmux, with input 30 seconds ago, shows another window of the same session
- **WHEN** Claude Code finishes its turn in the pane
- **THEN** the machine reports the notice as not seen

#### Scenario: A terminal shows the pane but has been idle

- **GIVEN** a terminal attached to a Linux machine's tmux shows the pane
- **AND** its last input was 150 seconds ago
- **WHEN** Claude Code finishes its turn in that pane
- **THEN** the machine reports the notice as not seen

### Requirement: A finished pane keeps its mark unless a terminal shows it

When Claude Code finishes its turn in a pane, the pane SHALL show the finished mark (✅) unless a terminal attached to the machine's tmux, other than the panel's web terminal, currently shows that pane; in that case it shows the idle Claude mark (🤖).

#### Scenario: Finished while only the web terminal shows the pane

- **GIVEN** a pane is open only in the panel's web terminal
- **WHEN** Claude Code finishes its turn in that pane
- **THEN** the pane's window shows ✅

#### Scenario: Finished while a terminal on the machine shows the pane

- **GIVEN** a terminal attached to the machine's tmux shows the pane
- **WHEN** Claude Code finishes its turn in that pane
- **THEN** the pane's window shows 🤖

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

### Requirement: The quiet window silences push notifications on its days

While the quiet schedule (`QuietHours` in the hub settings) is on, the hub SHALL send no push notification between its start and end time on each day it lists, in the hub's local time. A window whose end is earlier than its start crosses midnight and belongs to the day it starts on. The start minute is inside the window; the end minute is not.

#### Scenario: A turn ends inside a window that crosses midnight

- **GIVEN** the quiet schedule is on, from 22:00 to 08:00 on Fridays
- **AND** the pane is open only in the panel's web terminal
- **WHEN** Claude Code finishes its turn in that pane on Saturday at 03:00
- **THEN** the hub sends no push notification
- **AND** the pane's window shows ✅

#### Scenario: A turn ends just before the window starts

- **GIVEN** the quiet schedule is on, from 22:00 to 08:00 on Fridays
- **WHEN** Claude Code finishes its turn in a pane on Friday at 21:59, reported as not seen
- **THEN** the hub sends the push notification

#### Scenario: A turn ends at the window's end time

- **GIVEN** the quiet schedule is on, from 22:00 to 08:00 on Fridays
- **WHEN** Claude Code finishes its turn in a pane on Saturday at 08:00, reported as not seen
- **THEN** the hub sends the push notification

#### Scenario: The night after a day the window does not list

- **GIVEN** the quiet schedule is on, from 22:00 to 08:00 on Fridays only
- **WHEN** Claude Code asks a question in a pane on Sunday at 03:00, reported as not seen
- **THEN** the hub sends the push notification

#### Scenario: A window inside one day

- **GIVEN** the quiet schedule is on, from 14:00 to 16:00 on every day
- **WHEN** Claude Code asks for permission in a pane on Tuesday at 15:00, reported as not seen
- **THEN** the hub sends no push notification

### Requirement: A whole quiet day silences push notifications all day

While the quiet schedule is on, the hub SHALL send no push notification at any time, from 00:00 to 24:00 in the hub's local time, on each day the schedule lists as a whole quiet day, whatever the window says.

#### Scenario: A question on a whole quiet day

- **GIVEN** the quiet schedule is on, with Sunday as a whole quiet day and a window from 22:00 to 08:00 on weekdays
- **WHEN** Claude Code asks a question in a pane on Sunday at 15:00, reported as not seen
- **THEN** the hub sends no push notification

#### Scenario: The day after a whole quiet day

- **GIVEN** the quiet schedule is on, with Sunday as the only whole quiet day and no window day
- **WHEN** Claude Code finishes its turn in a pane on Monday at 00:30, reported as not seen
- **THEN** the hub sends the push notification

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

### Requirement: Turning the quiet schedule off keeps it

The hub SHALL keep the quiet schedule's window, window days and whole quiet days while it is off, and SHALL send push notifications as if there were no schedule. Turning it on again SHALL use the same window and days.

#### Scenario: The schedule is off

- **GIVEN** the quiet schedule from 22:00 to 08:00 on every day is off
- **WHEN** Claude Code finishes its turn in a pane at 23:00, reported as not seen
- **THEN** the hub sends the push notification

#### Scenario: The schedule is turned on again

- **GIVEN** the quiet schedule from 22:00 to 08:00 on Fridays, with Sunday as a whole quiet day, was turned off
- **WHEN** the owner turns it on again
- **THEN** the schedule is from 22:00 to 08:00 on Fridays, with Sunday as a whole quiet day

### Requirement: A quiet window must start and end at different times

The hub SHALL refuse a quiet schedule whose window starts and ends at the same minute, or whose times or days are not valid, and SHALL keep the schedule it had. The settings screen SHALL say why it cannot be saved.

#### Scenario: A window from 08:00 to 08:00

- **GIVEN** the quiet schedule is from 22:00 to 08:00 on every day
- **WHEN** the owner sets the window from 08:00 to 08:00
- **THEN** the settings screen says the window cannot start and end at the same time
- **AND** the hub keeps the schedule from 22:00 to 08:00

### Requirement: The owner can mute push notifications for a while

The panel's top bar SHALL have a button that mutes push notifications for 1, 2, 3 or 5 hours, or until further notice, chosen from a menu. The hub SHALL keep the mute, measured on its own clock, and apply it to every device. While a mute lasts, the hub SHALL send no push notification. A mute with an end SHALL stop applying at that time without any action.

#### Scenario: Muting for two hours

- **GIVEN** push notifications are not muted
- **WHEN** the owner chooses to mute them for 2 hours at 15:00
- **AND** Claude Code finishes its turn in a pane at 16:30, reported as not seen
- **THEN** the hub sends no push notification
- **AND** the pane's window shows ✅

#### Scenario: The mute ends on its own

- **GIVEN** the owner muted push notifications for 1 hour at 15:00
- **WHEN** Claude Code asks a question in a pane at 16:00, reported as not seen
- **THEN** the hub sends the push notification

#### Scenario: Muting until further notice

- **GIVEN** the owner muted push notifications until further notice
- **WHEN** Claude Code asks for permission in a pane two days later, reported as not seen
- **THEN** the hub sends no push notification

#### Scenario: Muting from one device mutes every device

- **GIVEN** the panel is open on a phone and on a computer
- **WHEN** the owner mutes push notifications from the phone
- **THEN** the computer's top bar shows them as muted
- **AND** no subscribed device receives a push notification while the mute lasts

### Requirement: The mute button says until when and unmutes with one tap

While push notifications are muted, the top bar's button SHALL look muted and say until when the mute lasts (a time, or that it lasts until further notice). A tap on it SHALL end the mute at once, on every device. When a mute ends on its own, the button SHALL stop looking muted without reloading the panel.

#### Scenario: Unmuting before the end

- **GIVEN** the owner muted push notifications for 5 hours at 15:00
- **WHEN** the owner taps the mute button at 16:00
- **AND** Claude Code finishes its turn in a pane at 16:05, reported as not seen
- **THEN** the hub sends the push notification
- **AND** the button no longer looks muted on any device

#### Scenario: The button when the mute ends

- **GIVEN** the owner muted push notifications for 1 hour at 15:00 and the panel stays open
- **WHEN** it is 16:00
- **THEN** the button no longer looks muted

#### Scenario: Until when

- **GIVEN** the owner muted push notifications for 3 hours at 15:00
- **WHEN** the owner looks at the mute button
- **THEN** it says the notifications are muted until 18:00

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

### Requirement: agy's work and questions set its pane's state

When `agy` starts a turn or calls a tool, its pane SHALL show the working state (🔨) with no notice. When it calls `ask_question`, the pane SHALL show the question state (🙋), list it in «Pendientes» and send a notice; when the question is answered, it SHALL go back to working.

#### Scenario: A turn starts

- **GIVEN** an `agy` pane waiting
- **WHEN** the owner sends it a message and `agy` runs a tool
- **THEN** the pane shows 🔨 and the machine sends no notice

#### Scenario: agy asks

- **GIVEN** an `agy` pane at work
- **WHEN** `agy` calls `ask_question` with the question «¿Qué base de datos uso?»
- **THEN** the pane shows 🙋, it is listed in «Pendientes», and the hub sends a notice whose text is «¿Qué base de datos uso?»
- **AND** when the owner answers, the pane shows 🔨 again

### Requirement: agy asking to confirm a tool is a pane that needs attention

When `agy`'s status line says a tool waits for the owner's confirmation, its pane SHALL show the attention state (💬) and send a notice naming the tool. When the tool is confirmed or refused, the pane SHALL go back to working.

#### Scenario: A command to confirm

- **GIVEN** an `agy` pane at work
- **WHEN** `agy` asks to confirm `run_command` with `npm test`, and its status line reports the confirmation pending
- **THEN** the pane shows 💬 and the hub sends a notice that names `npm test`
- **AND** when the owner confirms it, the pane shows 🔨 again

### Requirement: agy finishing its turn is a finished pane

When `agy` ends its turn fully idle with no continuation pending, its pane SHALL show the finished mark (✅), or the idle mark (🤖) when a terminal shows the pane as for Claude Code, and the machine SHALL send a notice whose text is `agy`'s last message, cut to 200 characters.

#### Scenario: The turn ends

- **GIVEN** an `agy` pane at work that only the panel's web terminal shows
- **WHEN** `agy` ends its turn fully idle with the last message «Tests en verde.»
- **THEN** the pane shows ✅ and the hub sends a notice whose text is «Tests en verde.»

### Requirement: An agy pause is not the end of its turn

When `agy` stops while it is not fully idle or a continuation is pending, as when a command moves to the background, the pane SHALL keep the working mark (🔨) and send no notice, even if its status line then says it is idle, until `agy` starts or ends a turn again.

#### Scenario: A command moved to the background

- **GIVEN** an `agy` pane at work
- **WHEN** a command of `agy` runs longer than 5 seconds, `agy` stops with fully idle false, and its status line says idle
- **THEN** the pane shows 🔨 and the machine sends no notice
- **AND** when the command ends and `agy` ends its turn fully idle, the pane shows ✅ and the hub sends the notice

### Requirement: An interrupted agy goes idle without a notice

When the owner interrupts `agy`, which then reports no end of turn, and its status line says it is idle with no pause pending, its pane SHALL show the idle mark (🤖) and the machine SHALL send no notice.

#### Scenario: Esc during a turn

- **GIVEN** an `agy` pane at work
- **WHEN** the owner presses Esc and `agy`'s status line says idle
- **THEN** the pane shows 🤖 and the machine sends no notice

### Requirement: agy's notices offer the options on screen as buttons

A notice of an `agy` question with one answer or tool confirmation SHALL offer the numbered options `agy` shows as answer buttons, as for Claude Code, leaving out its free-text option «Write-in...». A button SHALL send the option's number key to the pane only while the same menu is on screen.

#### Scenario: Answering a question from the notice

- **GIVEN** an `agy` question with the options «1. PostgreSQL», «2. SQLite» and «3. Write-in...»
- **WHEN** the hub sends its notice
- **THEN** the notice offers «PostgreSQL» and «SQLite» and no «Write-in...»
- **AND** pressing «SQLite» types `2` into the pane, and `agy` picks SQLite

#### Scenario: A stale button

- **GIVEN** a notice of an `agy` question that the owner already answered in the terminal
- **WHEN** the owner presses one of its buttons
- **THEN** the hub types nothing into the pane

### Requirement: agy's hooks never block it

Every hook and status line command the kit gives `agy` SHALL end successfully, with an empty or valid answer, even when `jq`, tmux or the hub is missing, and SHALL not wait for the notice it sends.

#### Scenario: A machine without jq

- **GIVEN** a machine where the kit wired `agy` and `jq` is not on the PATH
- **WHEN** `agy` runs a hook of the kit
- **THEN** the hook ends successfully and `agy` goes on as if it had no hook

### Requirement: copilot's work and questions set its pane's state

When Copilot CLI starts a turn or calls a tool, its pane SHALL show the working state (🔨) with no notice. When it asks the owner a question, the pane SHALL show the question state (🙋), list it in «Pendientes» and send a notice with the question; when the question is answered, it SHALL go back to working. When it asks for permission, the pane SHALL show the attention state (💬) and send a notice.

#### Scenario: A turn that uses a tool

- **GIVEN** a Copilot CLI pane waiting
- **WHEN** the owner sends it a message and it runs a tool
- **THEN** the pane shows 🔨 and no notice is sent

#### Scenario: The first message of a resumed session

- **GIVEN** a Copilot CLI just resumed, whose session start and first message reach the kit at the same time
- **WHEN** the session start is the last to be noted
- **THEN** the pane stays at 🔨 until the turn ends

#### Scenario: Copilot CLI asks

- **GIVEN** a Copilot CLI pane at work
- **WHEN** it asks «¿Qué color?» with its question tool
- **THEN** the pane shows 🙋, «Pendientes» lists it and the notice carries «¿Qué color?»

#### Scenario: Copilot CLI asks for permission

- **GIVEN** a Copilot CLI pane at work
- **WHEN** it asks whether it may run a command
- **THEN** the pane shows 💬 and the hub sends a notice

### Requirement: copilot finishing its turn is a finished pane

When Copilot CLI ends its turn, its pane SHALL show the finished mark (✅), or the idle mark (🤖) when a terminal shows the pane as for Claude Code, and the machine SHALL send a notice whose text is Copilot CLI's last message, cut to 200 characters.

#### Scenario: A finished turn

- **GIVEN** a Copilot CLI pane at work that only the panel's web terminal shows
- **WHEN** it ends its turn with the last message «Tests en verde.»
- **THEN** the pane shows ✅ and the notice says «Tests en verde.»

### Requirement: copilot's notices offer the options on screen as buttons

A notice of a Copilot CLI question with one answer or permission SHALL offer the options on screen as answer buttons, as for Claude Code, leaving out its last row, «Other (type your answer)». An option or a question wrapped over several rows SHALL count as one text. The hub SHALL answer a permission with the option's number, followed by Enter for «No», and a question with the arrow keys and Enter, only while the same menu is on screen.

#### Scenario: Answering a question from the notice

- **GIVEN** a Copilot CLI question with the options «rojo», «verde» and «Other (type your answer)», with the cursor on «rojo»
- **WHEN** the owner presses «verde» on the notice
- **THEN** the hub presses Down and Enter in the pane, and Copilot CLI goes on with «verde»

#### Scenario: An option of its own that starts with «Other»

- **GIVEN** a Copilot CLI question with the options «Mantener la cookie», «Other framework», «Usar un token» and «Other (type your answer)», with the cursor on the first
- **WHEN** the owner presses «Usar un token» on the notice
- **THEN** the hub presses Down twice and Enter, and Copilot CLI goes on with «Usar un token»

#### Scenario: A numbered list above the question

- **GIVEN** a Copilot CLI question with the options «rojo» and «verde», with the cursor on «rojo», under a message of the owner that lists «1. lee el código» and «2. pregúntame el color» and is still on screen
- **WHEN** Copilot CLI asks it, and the owner presses «verde» on the notice
- **THEN** the notice offers «rojo» and «verde», not the lines of the message, and the hub presses Down and Enter in the pane

#### Scenario: Options with a number in their text

- **GIVEN** a Copilot CLI question with the options «1. rojo», «2. verde» and «3. azul», with the cursor on the first
- **WHEN** the owner presses «3. azul» on the notice
- **THEN** the hub presses Down twice and Enter, and types no digit

#### Scenario: A question with one option of its own

- **GIVEN** a Copilot CLI question whose only options are «rojo» and «Other (type your answer)», with the cursor on «rojo», under a numbered list still on screen
- **WHEN** the owner presses the notice's only button, «rojo»
- **THEN** the hub presses Enter, and types no digit

#### Scenario: A question the hub cannot read

- **GIVEN** a Copilot CLI question on screen whose options the hub cannot tell, under a numbered list
- **WHEN** the notice is sent
- **THEN** it has no answer buttons

#### Scenario: A question in a narrow pane

- **GIVEN** a pane of 60 columns where a Copilot CLI question and its first option take two rows each
- **WHEN** Copilot CLI asks it
- **THEN** the notice carries the whole question and offers its options as buttons, each with its whole text up to the notice's limit

#### Scenario: Answering a permission from the notice

- **GIVEN** a Copilot CLI permission with the options «1. Yes» and «2. No»
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: A stale button

- **GIVEN** a notice of a Copilot CLI question the owner already answered in the terminal
- **WHEN** the owner presses one of its buttons
- **THEN** the hub sends no key to the pane

#### Scenario: Refusing a permission from the notice

- **GIVEN** a Copilot CLI permission with the options «1. Yes» and «2. No», whose «No» also takes a note
- **WHEN** the owner presses «No» on the notice
- **THEN** the hub types `2`, and Enter once the screen shows the cursor on it with no note written

### Requirement: copilot's hooks never block it

Every hook the kit gives Copilot CLI SHALL end successfully, with an empty or valid answer, even when the kit's script, `jq`, tmux or the hub is missing or the input is broken, and SHALL not wait for the notice it sends: Copilot CLI refuses a tool whose hook fails.

#### Scenario: The kit's clone is gone

- **GIVEN** a machine where the kit wired Copilot CLI and whose clone was deleted, or went back to a release without Copilot CLI
- **WHEN** Copilot CLI runs a tool
- **THEN** every hook ends successfully with an empty answer and the tool runs

#### Scenario: A machine without jq

- **GIVEN** a machine where the kit wired Copilot CLI and `jq` is not on the PATH
- **WHEN** Copilot CLI runs a hook of the kit
- **THEN** the hook ends successfully and Copilot CLI goes on as if it had no hook

### Requirement: Every push carries a topic the push services accept

Every push notification with a tag SHALL be sent with a `Topic` header of at most 32 characters that decodes as URL-safe base64, whatever the names of the machine and the window it comes from.

#### Scenario: A machine whose name gives a tag that is not base64

- **GIVEN** a phone subscribed through Apple's push service
- **AND** a machine called `mac-mini`, whose window's tag without its symbols has nine characters, a length no base64 has
- **WHEN** Claude Code asks a question in that window
- **THEN** the hub sends the push with a topic that decodes as URL-safe base64

#### Scenario: A machine with a long name

- **GIVEN** a machine whose name alone is longer than 32 characters
- **WHEN** Claude Code asks a question in one of its windows
- **THEN** the push's topic has 32 characters at most and decodes as URL-safe base64

### Requirement: A pending push is replaced only by a newer one with its tag

Two push notifications SHALL carry the same topic when their `PushPayload` has the same `tag`, and different topics when it does not, so the push service keeps only the last pending one of each window and never drops another window's.

#### Scenario: Two notices of one window while the phone is offline

- **GIVEN** a phone without connection
- **WHEN** the hub sends two notices of the same window
- **THEN** both carry the same topic

#### Scenario: Notices of two windows of a machine with a long name

- **GIVEN** a machine whose name alone is longer than 32 characters
- **WHEN** the hub sends a notice of each of two of its windows
- **THEN** each one carries a topic of its own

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

### Requirement: An answer button answers only the request its notice was about

The hub SHALL send the keys of an answer button only while the pane shows the same request the notice was sent for, whatever agent asks it. Two requests SHALL count as the same only when their boxes show the same: what is asked for (the command, the change to a file, the folder), the question, and every option whole, with its description. The time left that a box counts down does not count. Otherwise the hub SHALL type nothing and answer that the question is no longer there.

#### Scenario: Another command with the same question

- **GIVEN** a notice of a Claude Code permission to run `touch uno.txt`, which the owner answered in the terminal, and a second permission on screen, to run `touch dos.txt`, with the same question and the same options
- **WHEN** the owner presses «Yes» on the first notice
- **THEN** the hub types nothing into the pane, and `touch dos.txt` keeps waiting

#### Scenario: Another command asked by the other agents

- **GIVEN** a notice of an `agy` or a Copilot CLI permission, and another permission of the same agent on screen that differs only in its command, its file's content or its folder
- **WHEN** the owner presses a button of the notice
- **THEN** the hub sends no key to the pane

#### Scenario: Commands that differ in spaces

- **GIVEN** a notice of a permission to run `rm -r build/tmp`, and a permission on screen to run `rm -r build /tmp`, with the same question and options
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types nothing into the pane

#### Scenario: A command that draws a line

- **GIVEN** two permissions whose commands have a row of `─` in their text and differ only above that row
- **WHEN** the owner presses a button of the first one's notice while the second is on screen
- **THEN** the hub types nothing into the pane

#### Scenario: A question whose text draws a line

- **GIVEN** a notice of a Claude Code question whose text has a row of `─` from the first column, shorter than the pane or as long as it, and another question on screen with the same options that differs only above that row
- **WHEN** the owner presses a button of the notice
- **THEN** the hub types nothing into the pane

#### Scenario: Options that differ only at their end

- **GIVEN** a notice of a menu, and another menu on screen whose options differ from the first one's only past their first 90 characters
- **WHEN** the owner presses a button of the notice
- **THEN** the hub sends no key to the pane

#### Scenario: A box that does not fit in the pane

- **GIVEN** a notice of a permission in a pane too low for its box, which shows its last rows and «↑ 79 more lines», and a second permission later in the same pane that shows other rows or another number of hidden lines
- **WHEN** the owner presses a button of the first one's notice while the second is on screen
- **THEN** the hub types nothing into the pane

### Requirement: An answer button works while its request waits

A request SHALL count as the same one while it waits, though the cursor moves over its options, the conversation above its box changes and the time left it counts down goes by, so its notice's buttons keep answering it, unless its window takes no answer then.

#### Scenario: The conversation above goes on

- **GIVEN** a notice of a permission still on screen, while Claude Code counts the seconds of a tool and adds rows above the permission's box
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: The conversation goes on in a narrow pane

- **GIVEN** a notice of an `agy` permission still on screen, in a pane of 60 columns or fewer, where the line `agy` draws above the owner's message is as long as the box's
- **WHEN** the conversation between that message and the box changes, and the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: The cursor is on another option

- **GIVEN** a notice of a permission still on screen, whose cursor the owner moved to another option in the terminal
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: The cursor moves to an option that starts with the cursor's sign

- **GIVEN** a notice of a Copilot CLI question whose options are «5 GB» and «> 10 GB», with the cursor on the first
- **WHEN** the owner moves the cursor to «> 10 GB» in the terminal and then presses the button of «5 GB» on the notice
- **THEN** the hub sends `Up` and `Enter` to the pane

#### Scenario: The time left goes by

- **GIVEN** a notice of a Claude Code permission still on screen, whose box says that it will be blocked in 0:46
- **WHEN** 20 seconds pass and the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

### Requirement: A window's notice closes once its pane no longer waits

The push notification of a pane's question, permission or finished turn SHALL close on every device that shows it once the pane leaves the state it had when the notice was sent, or once the pane closes, the restart of its tmux server included. A permission request SHALL still wait while its menu is on the pane's screen. A question that becomes a permission request, or a permission request that becomes a question, SHALL still wait.

#### Scenario: A question answered at the computer

- **GIVEN** an Android phone with the panel closed shows the notice of a question
- **WHEN** the owner answers it in the computer's terminal and the agent goes on working
- **THEN** the notice leaves the phone

#### Scenario: The window's next notice goes only to the computer

- **GIVEN** an Android phone with the panel closed shows the notice of a question
- **WHEN** the owner answers it at the computer and the turn ends at once, so its notice goes only to the computer
- **THEN** the question's notice leaves the phone
- **AND** the finished turn's notice stays on the computer

#### Scenario: A finished turn seen on another device

- **GIVEN** a phone shows the notice of a finished turn, whose window shows ✅
- **WHEN** the owner opens that window in the panel of a computer and it turns 🤖
- **THEN** the notice leaves the phone

#### Scenario: A pane that closes

- **GIVEN** a phone shows the notice of a question
- **WHEN** the question's pane closes
- **THEN** the notice leaves the phone

#### Scenario: tmux restarts and another pane takes the id

- **GIVEN** a phone shows the notice of a question of pane `%3`
- **WHEN** the machine's tmux server restarts and its new pane `%3` asks a question too
- **THEN** the notice of the first question leaves the phone

#### Scenario: Another agent of the pane works while a permission waits

- **GIVEN** a phone shows the notice of a permission request
- **WHEN** a subagent of the same pane uses a tool and the machine's kit marks the pane 🔨, with the permission's menu still on screen
- **THEN** the notice stays
- **AND** it closes once the owner answers the menu

#### Scenario: A question still waiting

- **GIVEN** a phone shows the notice of a question
- **WHEN** the owner opens the panel on another device without answering it
- **THEN** the notice stays on the phone

#### Scenario: A finished pane that never showed its mark

- **GIVEN** a terminal idle for 150 seconds shows a pane whose turn ends, so the pane shows 🤖 and the hub sends its notice
- **WHEN** the pane stays as it is
- **THEN** the notice stays
- **AND** it closes once the agent of that pane works again

#### Scenario: Answered while the hub prepares the notice

- **GIVEN** the hub is reading the options of a question to send its notice
- **WHEN** the owner answers the question before the notice goes out
- **THEN** the notice closes on the devices that got it

#### Scenario: A machine that disconnects

- **GIVEN** a phone shows the notice of a question
- **WHEN** the hub loses the connection with the question's machine
- **THEN** the notice stays until the machine is back and its pane no longer waits

### Requirement: A pane waits for the owner while its permission menu is on screen

A pane whose agent asked for a permission SHALL show the attention state (💬) in the panel and stay in «Pendientes» for as long as the permission's menu is on its screen, also when another agent of the pane works meanwhile. Once the menu is gone and the agent works, it SHALL show the working state (🔨) and leave «Pendientes». A restart of the hub SHALL NOT take it out while the menu is on screen. A screen that cannot be read SHALL leave in «Pendientes» a pane it already lists.

#### Scenario: A subagent works while a permission waits

- **GIVEN** «Pendientes» lists a pane that asks for a permission
- **WHEN** a subagent of the pane uses a tool, with the permission's menu still on screen
- **THEN** «Pendientes» still lists the pane and its window shows 💬

#### Scenario: The permission is answered

- **GIVEN** a pane that asks for a permission while a subagent of the pane works
- **WHEN** the owner answers the menu and the agent goes on working
- **THEN** the pane leaves «Pendientes» and its window shows 🔨

#### Scenario: The hub restarts while the permission waits

- **GIVEN** a pane that asks for a permission while a subagent of the pane works
- **WHEN** the hub restarts
- **THEN** «Pendientes» lists the pane again, with no new notice

#### Scenario: The hub restarts and cannot read the screen at first

- **GIVEN** a pane that asks for a permission while a subagent of the pane works, with its notice open
- **WHEN** the hub restarts and its first look at the pane's screen fails or catches it half drawn
- **THEN** «Pendientes» lists the pane and its notice stays

#### Scenario: The screen cannot be read

- **GIVEN** a pane that asks for a permission while a subagent of the pane works
- **WHEN** the hub cannot read the pane's screen
- **THEN** «Pendientes» still lists the pane

#### Scenario: A subagent works right after the request

- **GIVEN** a pane has just asked for a permission and the hub has not read its machine since
- **WHEN** a subagent of the pane uses a tool before the hub reads it
- **THEN** «Pendientes» lists the pane and its notice stays until the owner answers the menu

### Requirement: A notice kept in «Actividad» closes when the owner opens «Actividad»

The push notification of an event that «Actividad» keeps (an automation or a scheduled message that could not launch, an account's limit or switch, a worktree that could not be deleted) SHALL close on every device that shows it once the owner opens «Actividad» on any device. A notice that arrives with «Actividad» already open SHALL close once the owner uses that page or comes back to it, not as it arrives.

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

### Requirement: The panel closes its device's resolved notices

While it is connected, the panel SHALL close on its device each notice the hub says is resolved, whether it shows on screen or not. When it opens or reconnects, it SHALL close those resolved meanwhile. A notice resolved before its notification shows SHALL close as it shows. This SHALL work in every browser that takes push notifications. It SHALL leave alone a notice still open, one sent after the hub's last word and the test notification.

#### Scenario: Resolved while the panel was closed

- **GIVEN** an iPhone with the panel closed shows the notices of a question and of a permission request
- **AND** the owner answers the question at the computer
- **WHEN** the owner opens the panel on the iPhone
- **THEN** the question's notice closes and the permission request's stays

#### Scenario: Resolved before the notification shows

- **GIVEN** a computer with the panel open in Firefox
- **WHEN** the owner answers a question while the hub prepares its notice, and the notification shows after the hub's list has left it out
- **THEN** the panel closes the notification

#### Scenario: A notice newer than what the panel knows

- **GIVEN** a phone's panel holds the hub's list of open notices from a moment ago
- **WHEN** a push shows a new notice before the panel gets the next list
- **THEN** the panel does not close the new notice

#### Scenario: The hub restarts

- **GIVEN** a phone shows the notice of a question that still waits
- **WHEN** the hub restarts and the phone's panel reconnects
- **THEN** the notice stays
- **AND** it closes once the question is answered

### Requirement: A resolved notice closes on a phone with the panel closed

When a notice is resolved, the hub SHALL send a push that shows nothing and closes it to each browser subscribed through Google's push service that was sent the notice and has not told the hub that it no longer shows it. When the push service fails for a reason that may pass, the hub SHALL try again. The hub SHALL send no such push to any other browser. The mute and the quiet schedule SHALL NOT hold it back.

#### Scenario: An iPhone

- **GIVEN** an iPhone subscribed through Apple's push service was sent the notice of a question
- **WHEN** the question is answered at the computer
- **THEN** the hub sends no push to the iPhone

#### Scenario: Chrome's Beta channel

- **GIVEN** a browser subscribed through `jmt17.google.com`, the push host of Chrome's Beta, Dev and Canary channels, was sent the notice of a question
- **WHEN** the question is answered at the computer
- **THEN** the hub sends it the closing push

#### Scenario: The push service fails for a moment

- **GIVEN** an Android phone with the panel closed shows the notice of a question
- **WHEN** the question is answered and Google's push service answers 503 to the closing push
- **THEN** the hub sends it again 1 minute later and the notice leaves the phone

#### Scenario: A device that was not sent the notice

- **GIVEN** the notice of a finished turn went only to the computer where the owner was
- **WHEN** the finished turn is seen
- **THEN** the hub sends no push to the phone

#### Scenario: A notice answered or dismissed on the phone

- **GIVEN** two Android phones show the notice of a message
- **WHEN** the owner taps «Aceptar» on it on one of them
- **THEN** the hub sends the closing push only to the other one

#### Scenario: Resolved during the quiet schedule

- **GIVEN** an Android phone shows the notice of a question sent just before the quiet schedule started
- **WHEN** the question is answered inside the quiet schedule
- **THEN** the hub sends the closing push and the notice leaves the phone

### Requirement: Closing a notice never takes a newer one with it

A closing push SHALL close only the notice it is about and older ones of the same tag. It SHALL carry the topic of its notice, so that it takes the place of a notice still pending in the push service, and a phone without connection never shows it. A closing push SHALL NOT replace a newer notice pending there.

#### Scenario: The same window asks again

- **GIVEN** a phone shows the notice of a question
- **WHEN** the owner answers it at the computer and the agent asks another question in that window at once
- **THEN** the phone ends up showing the second question's notice

#### Scenario: Resolved before the phone connects

- **GIVEN** a phone without connection, with the notice of a question pending in Google's push service
- **WHEN** the question is answered at the computer and the phone connects
- **THEN** the phone shows no notice of that question

### Requirement: An answer button types nothing into a window that takes no answer

While the pane is in tmux's copy mode, or the hub is typing something else into it, an answer button SHALL type nothing and SHALL open the pane in the panel. When the option would send or join a text of the owner half written in the question, that text SHALL stay unsent and the pane SHALL open too. With the cursor on the row to answer in one's own words, the hub SHALL take it off that row before it types an option's number.

#### Scenario: A window in copy mode

- **GIVEN** a notice of a permission still on screen, in a pane the owner scrolled back in the terminal
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types nothing into the pane, and the panel opens on it

#### Scenario: While the board answers

- **GIVEN** a notice of a question, whose answer the hub is typing from the «Agentes» board
- **WHEN** the owner presses a button of the notice
- **THEN** the hub types nothing more into the pane

#### Scenario: A note half written

- **GIVEN** a Copilot CLI permission whose «No» holds a note the owner started in the terminal
- **WHEN** the owner presses «No» on its notice
- **THEN** the hub sends no Enter, and the note stays there, unsent

#### Scenario: The cursor on the row to write in

- **GIVEN** a Claude Code question with the cursor on its last row, «Type something else», with nothing written
- **WHEN** the owner presses the first option on the notice
- **THEN** the hub presses Up and then types `1`, and Claude Code goes on with that option

### Requirement: A notice of a question with several answers has no answer buttons

A question that takes several answers SHALL give a notice with the question and no answer buttons, whatever its agent, since one button could only tick a box or send whatever is ticked. The owner answers it on the board or in its window, where the notice opens.

#### Scenario: Several answers in each agent

- **GIVEN** a question that takes several answers, of Claude Code, of Antigravity or of Copilot CLI
- **WHEN** the notice is sent
- **THEN** it carries the question and has no answer buttons

### Requirement: Claude Code's notices offer only options

A notice of a Claude Code question with one answer SHALL offer as answer buttons its own options, and SHALL leave out the row to answer in one's own words. A question that does not fit in its pane SHALL be read whole, as for the «Agentes» board; when it cannot be, the notice SHALL have no answer buttons.

#### Scenario: The row to write in

- **GIVEN** a Claude Code question with the options «Rojo», «Verde» and the row «Type something else»
- **WHEN** the notice is sent
- **THEN** its buttons are «Rojo» and «Verde»

#### Scenario: A question too tall for its pane

- **GIVEN** a Claude Code question of five options in a low pane that no terminal shows, which shows the first two and that there are three more
- **WHEN** the notice is sent, and the owner presses the button of the last option
- **THEN** Claude Code goes on with the fifth option, and the pane has its size again

#### Scenario: A question too tall for a pane that a terminal shows

- **GIVEN** that same question in a pane that a terminal shows
- **WHEN** the notice is sent
- **THEN** it has no answer buttons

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
