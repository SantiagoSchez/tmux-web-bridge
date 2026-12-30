# agent-start Specification

## Purpose

How the hub starts an agent in a window with a text it is given: how the command and the text reach the window's shell whole, what is left of them on the machine, and when the launch counts as done or failed.

## ADDED Requirements

### Requirement: The text of a launch reaches its agent whole

When the hub opens an agent with a text (a task of the board, an automation, a scheduled message, a new worktree, a message that opens its window), the agent SHALL get that text whole, character for character, whatever its length within the hub's limits and however long the window's shell takes to start. The hub SHALL hand the whole command to the shell in a file, and SHALL type only a line under 1024 bytes that reads it.

#### Scenario: A long prompt in a shell slow to start

- **GIVEN** a machine whose shell takes 2 seconds to be ready
- **WHEN** a task with a prompt of 5600 bytes is launched there
- **THEN** the agent starts with that prompt, whole

#### Scenario: Characters the shell would read

- **GIVEN** a prompt with quotes, backslashes, `$HOME`, a command between backticks, accents and several lines
- **WHEN** it is launched
- **THEN** the agent gets it as it was written, with nothing expanded

#### Scenario: A long folder and a long hook

- **GIVEN** a launch of Antigravity whose worktree hook is a command of 3000 bytes
- **WHEN** the hub starts it
- **THEN** the line typed into the window is under 1024 bytes, and the hook and the agent run as given

#### Scenario: The agent exits

- **GIVEN** an agent the hub started with a text
- **WHEN** the owner exits it
- **THEN** its window stays, at the shell

### Requirement: The text of a launch is not left on the machine

The file that carries a launch SHALL be readable by the machine's user alone and SHALL be gone once the shell has read it. The text SHALL reach neither the shell's history nor the window's screen by being typed. A file no shell read SHALL be removed when its launch is given up, and one left by a hub that stopped SHALL be removed by a later launch once a day old. When the file cannot be written, the launch SHALL fail with the reason and type nothing.

#### Scenario: While the agent runs

- **GIVEN** a task launched with a prompt
- **WHEN** its agent is running
- **THEN** no file of the machine's temporary folder holds the prompt, and the shell's history does not have it

#### Scenario: No room for the file

- **GIVEN** a machine whose temporary folder cannot be written
- **WHEN** a task is launched there
- **THEN** the launch fails with an error that says the prompt could not be left on that machine, and nothing is typed

### Requirement: A launch is done only once its agent runs

The hub SHALL count a launch as done once it has seen the agent running in its window for a second. It SHALL fail it, with the reason, when the command ends or its window closes first, or when the shell has not read it, or the agent has not started, within 60 seconds. A worktree hook run in the window SHALL have 5 minutes of its own. A failed launch SHALL leave its window open. A command the shell has not read, or whose hook still runs, SHALL be taken back, so that its agent never starts later.

#### Scenario: The agent's command fails

- **GIVEN** a machine where `claude` is not installed
- **WHEN** a task is launched there
- **THEN** the launch fails within seconds with an error that says the command ended without starting the agent and to look at its window, which shows why

#### Scenario: The shell never reads the command

- **GIVEN** a machine whose shell hangs while it starts
- **WHEN** a task is launched there and 60 seconds pass
- **THEN** the launch fails with an error that says that window's shell did not read the command
- **AND** no agent starts if that shell gets ready later

#### Scenario: The window closes

- **WHEN** the owner closes the window of a launch before its agent starts
- **THEN** the launch fails with an error that says the window closed

#### Scenario: The worktree hook takes minutes

- **GIVEN** a launch of Antigravity whose worktree hook takes 3 minutes
- **WHEN** the hook ends and `agy` starts
- **THEN** the launch is done then, and not before

#### Scenario: The worktree hook never ends

- **GIVEN** a launch of Antigravity whose worktree hook does not end
- **WHEN** 5 minutes pass
- **THEN** the launch fails with an error that names the hook, and `agy` does not start if the hook ends later

#### Scenario: A command twb does not recognise

- **GIVEN** a machine whose «Comando al abrir» starts Claude Code through a program that tmux reports by its own name
- **WHEN** a task is launched there and 60 seconds later that program still runs
- **THEN** the launch counts as done, with a warning that says that twb has not recognised the agent in the window

### Requirement: Who asks for a launch is not left waiting

A task added or retried with «Ejecutar ya» SHALL get its answer within 25 seconds: when its agent has not started by then, the answer SHALL say that it is still being launched, and the board SHALL show how it ended. A new worktree opened from the panel whose hook runs in the window SHALL be answered once the hook runs, saying so, since the owner has the window in view. An automation or a scheduled message whose agent is still starting SHALL NOT hold the others whose time has come.

#### Scenario: A slow machine

- **GIVEN** the extension's dialog and a machine whose shell takes 40 seconds to start
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** within 25 seconds the dialog says that the task is being launched and that the board will say whether it starts
- **AND** the card goes to «Trabajando» once the agent runs, or shows the error

#### Scenario: A worktree hook from «Nuevo worktree»

- **GIVEN** a repository with a worktree hook that takes 2 minutes
- **WHEN** the owner opens a new worktree there with Antigravity from the panel
- **THEN** the panel goes to the window while the hook runs, and says that the agent starts when it ends

#### Scenario: Two automations at the same time

- **GIVEN** two automations due at 09:00, and the first one's agent takes 3 minutes to start
- **WHEN** 09:00 comes
- **THEN** the second one opens its window once the first one's command is typed, without waiting for its agent
