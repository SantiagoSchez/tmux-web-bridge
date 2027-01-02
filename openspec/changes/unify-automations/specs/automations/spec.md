## Purpose

What the hub does on its own at the times the owner sets: launching an agent or writing to one that is already open, once or repeatedly, and how the right column of the panel lists, edits and runs those automations and shows what became of each run.

## ADDED Requirements

### Requirement: An automation runs at the times the owner chose

An automation SHALL run on one of these schedules, in the hub's time zone: once, at a date and time; on chosen days of the week at a time; every N hours at a minute; on a five-field cron expression; or before the weekly limit of an account resets (see «An automation can use what is left of the week»). The hub SHALL launch it within a minute of its time.

#### Scenario: Every night at one

- **GIVEN** an automation «Repaso nocturno» for every day at 01:00
- **WHEN** 01:00 comes on two nights in a row
- **THEN** it runs on both, and its row says when it runs next

#### Scenario: Once

- **GIVEN** an automation saved for once, on 10 March at 18:30
- **WHEN** that time comes
- **THEN** it runs, and never again on its own

#### Scenario: Every six hours

- **GIVEN** an automation every 6 hours at minute 15
- **WHEN** a day goes by
- **THEN** it runs at 00:15, 06:15, 12:15 and 18:15

### Requirement: An automation can use what is left of the week

An automation MAY run H hours before the weekly limit of the Claude account of its machine resets, only while more than N % of that limit is left. On its own it SHALL run at most once for each account and week. While its machine is not connected, its usage is unknown or the agent of its earlier run is at work, it SHALL wait, and run if that ends before the reset. It SHALL be offered only for Claude Code.

#### Scenario: Enough is left

- **GIVEN** an automation for 6 hours before the reset with more than 20 % left, and an account that resets on Thursday at 12:00 with 35 % left
- **WHEN** Thursday 06:00 comes
- **THEN** it runs, and does not run again before the reset

#### Scenario: Too little is left

- **GIVEN** the same automation and an account with 12 % left
- **WHEN** Thursday 06:00 comes
- **THEN** it does not run, no notice is sent, and its row says that 12 % is left

#### Scenario: The machine comes back in time

- **GIVEN** the same automation, whose machine is not connected from 05:00 to 09:00 that Thursday
- **WHEN** the machine is back, with 35 % left
- **THEN** it runs

#### Scenario: The usage is not known

- **GIVEN** the same automation on a machine with no reading of its account
- **WHEN** the owner looks at its row
- **THEN** it says that the account's limit is not known, and the automation does not run

#### Scenario: Another agent

- **GIVEN** the form of an automation that launches Antigravity
- **WHEN** the owner looks at «Cuándo»
- **THEN** it does not offer the schedule of the limits

### Requirement: A run missed while the hub was stopped depends on the schedule

When the hub starts, a one-off automation whose time passed while it was stopped SHALL run on the first check, and its result SHALL say that it ran late and when it was due. An automation that repeats SHALL NOT run for the times it missed: it waits for its next one.

#### Scenario: A one-off missed

- **GIVEN** a one-off automation for 03:00 and the hub stopped from 02:00 to 08:00
- **WHEN** the hub starts at 08:00
- **THEN** it runs, and its result says that it ran late, due at 03:00

#### Scenario: A nightly automation missed

- **GIVEN** an automation for every day at 01:00 and the hub stopped from 00:00 to 08:00
- **WHEN** the hub starts at 08:00
- **THEN** it does not run until 01:00 of the next day

### Requirement: A one-off automation ends with its run

A one-off automation SHALL be finished once it runs, by its time or by hand, whatever the result. It SHALL NOT be skipped for an earlier run, whether its agent still works or its message still waits, and runs made before it was set to run once SHALL NOT count. A finished one SHALL NOT be edited nor run again, but it can be duplicated. The hub SHALL remove it 7 days after its run; the owner can do it before.

#### Scenario: Run by hand before its time

- **GIVEN** a one-off automation for tomorrow
- **WHEN** the owner runs it now
- **THEN** it is finished, and does not run tomorrow

#### Scenario: A nightly automation changed to run once

- **GIVEN** a nightly automation with 5 runs in its history, whose last agent is still working
- **WHEN** the owner changes it to run once, tomorrow at 10:00, and that time comes
- **THEN** it was pending until then, it runs, and only then is it finished

#### Scenario: Seven days later

- **GIVEN** a one-off automation that ran on 1 March at 10:00
- **WHEN** 8 March at 10:00 passes
- **THEN** it leaves the list

### Requirement: An automation is never run twice for one time

The hub SHALL save a run as started before it opens a window or writes to an agent. A launch found started when the hub starts SHALL become an error that says the hub restarted while launching it, and SHALL NOT be tried again. A message already handed to the agents' messages SHALL go on from where it was.

#### Scenario: The hub stops in the middle of a one-off

- **GIVEN** a one-off automation whose window is being opened when the hub stops
- **WHEN** the hub starts again
- **THEN** the automation is finished with that error, and no second window opens

#### Scenario: The hub stops with a message waiting

- **GIVEN** an automation whose message waits for an agent that asks its owner something, and the hub stops
- **WHEN** the hub starts and the owner answers that agent
- **THEN** the message is delivered once

### Requirement: An automation launches an agent or writes to one

An automation SHALL do one of two things: launch a new agent with a prompt in a folder of a machine, with the choices of a launch (the agent, a new worktree with its base branch, skipping permissions); or write a message to an agent of any connected machine, chosen among those open. It SHALL run whatever the limits of the account are.

#### Scenario: A new agent in a worktree

- **GIVEN** an automation «Revisar PR» that launches Claude Code in «shop» of «linux-box» in a new worktree
- **WHEN** it runs
- **THEN** a window opens in the space of «shop», in a worktree named after the automation and the time, with its prompt

#### Scenario: Two runs in the same minute

- **GIVEN** an automation that launches its agents in a new worktree and has just run
- **WHEN** the owner runs it again in the same minute, once its agent waits for them
- **THEN** the second agent works in a worktree of its own

#### Scenario: The limit is used up

- **GIVEN** a machine whose account has used its 5-hour limit
- **WHEN** an automation of that machine is due
- **THEN** it runs all the same

#### Scenario: A message to an open agent

- **GIVEN** an automation that writes «sigue con la siguiente tarea» to the agent «tests» of «api» on «mac»
- **WHEN** it runs
- **THEN** that agent gets the message, and no window opens

### Requirement: An automation writes to an agent as another agent would

The message of an automation SHALL need no decision of the owner and SHALL be delivered as an accepted message between agents (see `agent-messaging`): at once even while the agent works, and waiting while it asks its owner something. The run SHALL say that it waits until then, and how it ended. While a message of an automation that repeats waits, its next run SHALL be skipped.

#### Scenario: The agent is working

- **GIVEN** an automation for an agent that is in the middle of a turn
- **WHEN** it runs
- **THEN** the agent gets the message without its turn being interrupted

#### Scenario: The agent asks for a permission

- **GIVEN** an automation for an agent that waits for a permission
- **WHEN** it runs, and the owner answers the permission later
- **THEN** its run says that the message waits, and then that it was delivered

#### Scenario: The next run comes while the message waits

- **GIVEN** an hourly automation whose 10:00 message still waits
- **WHEN** 11:00 comes
- **THEN** that run is skipped, and the history says that the earlier message still waits

### Requirement: An automation follows its agent

The hub SHALL follow the agent an automation writes to when its window or its space is renamed or moved. When its window closed, the run SHALL open it again as a message between agents does: with the same name, in the same space and worktree, without the earlier conversation, and with the message as its first prompt.

#### Scenario: A renamed agent

- **GIVEN** an automation for the agent «tests», which the owner renames «pruebas»
- **WHEN** it runs
- **THEN** «pruebas» gets the message, and the automation's row names it so

#### Scenario: A closed agent

- **GIVEN** an automation for the agent «tests» of the space «api», whose window was closed yesterday
- **WHEN** it runs
- **THEN** a window «tests» opens in «api», and its agent starts with the message and is told that it starts without the earlier conversation

#### Scenario: Neither the space nor its folder is there

- **GIVEN** an automation for an agent of a space that is closed and has no added folder of its name
- **WHEN** it runs
- **THEN** the run ends in an error that says so, and no window opens

### Requirement: A new run can close the earlier ones

An automation that repeats and launches agents SHALL have a switch «Cerrar las ejecuciones anteriores», on in a new one. With it on, once a run has launched its agent, the hub SHALL close the windows of the earlier runs whose agent waits with nothing for the owner to see or answer. It SHALL leave open one whose agent works, asks or finished unseen, one the owner split, and one a device is showing.

#### Scenario: A run already seen

- **GIVEN** a nightly automation with the switch on, whose run of yesterday finished and was looked at by the owner
- **WHEN** tonight's run launches its agent
- **THEN** the window of yesterday closes

#### Scenario: A run nobody looked at

- **GIVEN** the same automation, whose run of yesterday finished and the owner has not looked at it
- **WHEN** tonight's run launches its agent
- **THEN** yesterday's window stays, and a later run closes it once the owner has looked at it

#### Scenario: The new run fails

- **GIVEN** the same automation, and a machine that cannot open the new window
- **WHEN** tonight's run ends in an error
- **THEN** no earlier window closes

#### Scenario: The owner is in it

- **GIVEN** the panel of a device shows the window of yesterday's run
- **WHEN** tonight's run launches its agent
- **THEN** that window stays open

### Requirement: Closing an earlier run loses no work

When an earlier run worked in a worktree, the hub SHALL close its window only if that worktree can be deleted with nothing lost: no changed or untracked files, every commit in a branch of origin, no other window in it and nothing else that blocks its deletion. It SHALL then delete the worktree as closing the window from the panel does. Otherwise it SHALL leave both, and the history SHALL say why.
#### Scenario: Everything is in origin

- **GIVEN** an earlier run already seen, whose worktree has no changes and whose branch is pushed
- **WHEN** a new run closes it
- **THEN** its window closes and its worktree is deleted

#### Scenario: Commits not pushed

- **GIVEN** an earlier run already seen, whose worktree has 2 commits that origin does not have
- **WHEN** a new run launches its agent
- **THEN** its window and its worktree stay, and its entry in the history says that it has 2 commits not in origin

#### Scenario: The worktree cannot be read

- **GIVEN** an earlier run already seen, on a machine whose git does not answer
- **WHEN** a new run launches its agent
- **THEN** the window and the worktree of the earlier run stay

### Requirement: Closing an earlier run keeps the owner's folder

An automation MAY launch its agents in a folder that is itself a worktree of the owner. That worktree is not the run's own: the hub SHALL NOT delete it, and what it holds SHALL NOT keep the window of an earlier run open.

#### Scenario: The folder of the automation is a worktree

- **GIVEN** an automation that launches its agents in a worktree of the owner, without a new one for each run, and an earlier run already seen
- **WHEN** a new run launches its agent
- **THEN** the window of the earlier run closes, and the worktree stays

### Requirement: An automation is checked when saved

The hub SHALL refuse, saying why and saving nothing, an automation with no name, with an empty prompt or message or one over the length its kind allows, with a schedule that is not valid, with a one-off time that has passed, or for a machine, folder or agent the hub does not know. An edit SHALL be refused when the automation is finished or being run. At most 50 automations that are not finished SHALL be kept.

#### Scenario: A time that has passed

- **GIVEN** the form with «Una vez» and a time of ten minutes ago
- **WHEN** the owner tries to save
- **THEN** the form says that the time has passed, and nothing is saved

#### Scenario: A cron expression with an error

- **GIVEN** the form with the cron expression `0 25 * * *`
- **WHEN** the owner looks at the form
- **THEN** it says that the hour is not valid, and it cannot be saved

#### Scenario: A message with a line of twb

- **GIVEN** an automation that writes to an agent, with a line that starts with `[twb]`
- **WHEN** the owner tries to save
- **THEN** it is refused, saying that only twb uses that mark

### Requirement: An automation can be paused

The owner SHALL be able to pause an automation and resume it from its row. Paused, it SHALL NOT run on its own, and can still be run by hand. Resuming a one-off whose time passed meanwhile SHALL ask for a new time. Removing a machine from the hub SHALL pause its automations.

#### Scenario: Pausing and resuming

- **GIVEN** an automation for every day at 01:00, paused on Monday
- **WHEN** the owner resumes it on Thursday at 10:00
- **THEN** it has not run meanwhile, and its next run is on Friday at 01:00

#### Scenario: A one-off resumed too late

- **GIVEN** a one-off automation for Monday at 18:00, paused until Tuesday
- **WHEN** the owner resumes it
- **THEN** its form opens for a new time, and it does not run before it has one

### Requirement: The owner can run an automation at once

«Ejecutar ahora» SHALL ask to confirm, run the automation at that moment and say the result: launched, sent, skipped and why, or the error. It SHALL follow the same rules as a run at its time, and SHALL NOT change the next time of one that repeats.

#### Scenario: A daily automation by hand

- **GIVEN** an automation for every day at 01:00
- **WHEN** the owner presses «Ejecutar ahora» at 17:00 and confirms
- **THEN** it runs, the panel says so, its history marks the run as made by hand, and its next run is still at 01:00

#### Scenario: Its agent is still at work

- **GIVEN** an automation that launches agents, whose last run is still working
- **WHEN** the owner runs it by hand
- **THEN** it is skipped, and the panel says why

### Requirement: A run that fails is told

When a run cannot launch its agent or deliver its message, the hub SHALL keep the reason in the history, record it in «Actividad» and send a push notification, whatever the schedule. A run that launched or delivered, or was skipped, SHALL send none.

#### Scenario: The machine is not connected

- **GIVEN** an automation for «mac», which is not connected
- **WHEN** its time comes
- **THEN** its history and «Actividad» say that the machine is not connected, and a push notification says so

#### Scenario: A message that could not be delivered

- **GIVEN** an automation whose message waited 24 hours for an agent that never took it
- **WHEN** the message expires
- **THEN** its run becomes an error with that reason, and a push notification says so

### Requirement: The right column lists the automations

The tab «Automatizaciones» SHALL hold every automation and the button «Nueva automatización». It SHALL list first those with a next run, the soonest on top; then those that wait for a limit; then the paused ones; and last the finished ones, the newest on top. Each row SHALL say its name, when it runs, when it runs next, what it does and where, and how its last run ended.

#### Scenario: Several automations

- **GIVEN** «Repaso nocturno» for 01:00, a one-off «Migrar» for today at 23:00, «Semanal» paused and «Informe» finished yesterday
- **WHEN** the owner opens the tab at 20:00
- **THEN** they show in the order «Migrar», «Repaso nocturno», «Semanal», «Informe»

#### Scenario: No automation yet

- **GIVEN** a hub with no automation
- **WHEN** the owner opens the tab
- **THEN** it says what an automation is for, with the button «Nueva automatización»

#### Scenario: The last run failed

- **GIVEN** an automation whose last run ended in an error
- **WHEN** the owner looks at its row
- **THEN** it says that it failed, when and why, in text and not only by its colour

### Requirement: Everything about an automation is done from its row

Each row SHALL let the owner pause or resume the automation, run it now, edit it, duplicate it, delete it after confirming, and see its history. «Duplicar» SHALL open the form of a new automation with everything of the first one; a copy of a one-off whose time passed SHALL ask for a new time. All of it SHALL work with the keyboard and with a finger.

#### Scenario: Duplicating a finished one

- **GIVEN** a one-off automation that ran yesterday
- **WHEN** the owner duplicates it, chooses a time of tomorrow and saves
- **THEN** there is a new automation for tomorrow with the same prompt and place, and the first one is still finished

#### Scenario: Deleting one

- **GIVEN** an automation with an agent of its last run at work
- **WHEN** the owner deletes it and confirms
- **THEN** it leaves the list and runs no more, and the window of that agent stays open

### Requirement: The history shows what became of each run

Opening the history of an automation SHALL show its runs, the newest first, at least the last 20: when each one was, whether it was made by hand, how it ended with its reason or warning, and whether a later run closed it. A run whose window is still open SHALL have a button that goes to it.

#### Scenario: Three nights

- **GIVEN** a nightly automation that ran on Monday, was skipped on Tuesday and failed on Wednesday
- **WHEN** the owner opens its history
- **THEN** it shows the three runs, Wednesday's on top, with the reason of the skip and of the failure

#### Scenario: Going to the agent of a run

- **GIVEN** a run whose window is open, and the panel on a phone
- **WHEN** the owner presses the button of that run
- **THEN** the drawer closes and the panel shows that window

### Requirement: One form creates and edits every automation

The form SHALL ask for the name, what the automation does («Lanzar un agente nuevo» or «Escribir a un agente abierto»), its fields, and «Cuándo»: «Una vez», «Días y hora», «Cada N horas», «Antes del reinicio semanal» or «Cron». It SHALL say in words when the automation runs next with what is chosen. A new one SHALL start launching a new agent once, with no folder nor machine chosen, and SHALL NOT be saved without them.

#### Scenario: Turning a one-off into a daily one

- **GIVEN** a one-off automation that has not run
- **WHEN** the owner edits it, chooses «Días y hora», every day at 01:00, and saves
- **THEN** it is the same automation, and now runs every day at 01:00

#### Scenario: The next run in words

- **GIVEN** the form with «Días y hora», Monday to Friday at 09:00, on a Saturday
- **WHEN** the owner looks at it
- **THEN** it says that it runs next on Monday at 09:00

#### Scenario: Choosing an agent

- **GIVEN** two connected machines with three agents open
- **WHEN** the owner chooses «Escribir a un agente abierto»
- **THEN** the form offers the three, each with its machine and its space, and no terminal

#### Scenario: Editing the message for a closed agent

- **GIVEN** an automation for an agent whose window is closed
- **WHEN** the owner opens it to edit its text and saves
- **THEN** the form shows that agent chosen, says that it will be opened again, and keeps it

### Requirement: «Una vez» suggests times from the account's limits

With «Una vez» and a machine chosen, the form SHALL offer, from the latest reading of the limits of its Claude account, the times 1 day, 12 hours and 3 hours before the weekly limit resets and the time the 5-hour limit resets, only those still to come. Choosing one SHALL only fill the date and time, which the owner can still change. With no known limits it SHALL offer none.

#### Scenario: The 5-hour window resets at 18:00

- **GIVEN** a machine whose account resets its 5-hour window at 18:00
- **WHEN** the owner chooses a folder of that machine in the form with «Una vez»
- **THEN** a suggestion offers the time of that reset, and pressing it fills it in

#### Scenario: A machine without readings

- **GIVEN** a machine with no reading of its limits
- **WHEN** the owner chooses it
- **THEN** the form offers no suggestion, and the time is typed by hand

### Requirement: Every device shows the same automations

Each change of an automation or of one of its runs SHALL reach every connected device at once, with no reload, and a device that connects SHALL get the list as it is.

#### Scenario: Created on the computer

- **GIVEN** the panel open on a phone, on the tab «Automatizaciones»
- **WHEN** the owner creates an automation on the computer
- **THEN** it shows on the phone without reloading

### Requirement: The automations and scheduled messages of before are kept

The first time the hub starts with this change it SHALL turn every scheduled message into a one-off automation with its text, place, time and result, and keep every automation as it was, with «Cerrar las ejecuciones anteriores» off. It SHALL keep a copy of both files as they were. A hub that stops in the middle, or starts again, SHALL neither lose nor repeat any.

#### Scenario: A pending scheduled message

- **GIVEN** a scheduled message for tomorrow at 03:00, saved before the update
- **WHEN** the hub is updated
- **THEN** the tab lists it as an automation for once at that time, and it runs then

#### Scenario: A result of three days ago

- **GIVEN** a scheduled message that launched 3 days ago
- **WHEN** the hub is updated
- **THEN** it shows as finished, and leaves the list 4 days later

#### Scenario: The hub stops during the change

- **GIVEN** two pending scheduled messages, and a hub that stops after saving the automations and before leaving the old file aside
- **WHEN** it starts again
- **THEN** each one is listed once
