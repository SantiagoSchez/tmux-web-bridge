# Spec Delta

## ADDED Requirements

### Requirement: Copilot CLI is asked for paths as links

On a machine with the kit, a Copilot CLI session inside tmux SHALL get, when it starts and when it is resumed, the instruction Claude Code gets to write the files and folders it names as links with an absolute path.

#### Scenario: A new session

- **GIVEN** a Copilot CLI pane of a machine with the kit, with no message yet
- **WHEN** the owner sends the first message
- **THEN** Copilot CLI's context holds the instruction to write paths as links
