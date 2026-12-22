# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The dialog says when the hub cannot launch Antigravity`
- TO: `### Requirement: The dialog offers only the agents the hub launches`

## MODIFIED Requirements

### Requirement: The dialog offers only the agents the hub launches

The hub SHALL say in `ExtTargets` which agents it launches, and the dialog SHALL offer those the extension knows, no other. With a hub that says which agent each machine launches but not which agents it launches, as one older than this change does, the dialog SHALL offer Claude Code and Antigravity. With a hub that says neither, it SHALL offer only Claude Code. When an agent the extension knows is left out, the dialog SHALL say that the hub must be updated to launch it, instead of adding a task the hub would refuse or start with another agent.

#### Scenario: An up-to-date hub

- **GIVEN** a hub that launches Claude Code, Antigravity and Copilot CLI
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers the three, with no note

#### Scenario: A hub without Copilot CLI

- **GIVEN** the extension of this change and a hub that says each machine's agent but not which agents it launches
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers Claude Code and Antigravity and says that the hub must be updated to launch GitHub Copilot CLI

#### Scenario: An older hub

- **GIVEN** the extension of this change and a hub that does not say which agent each machine launches
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers only Claude Code and says that the hub must be updated to launch Antigravity and GitHub Copilot CLI

#### Scenario: An agent the extension does not know

- **GIVEN** a hub newer than the extension that launches one agent more
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers the agents the extension knows, with no note
