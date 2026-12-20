# Spec Delta

## MODIFIED Requirements

### Requirement: A scheduled message launches once at its time

When a scheduled message's date and time arrive, the hub SHALL launch its prompt once, as a task in a new window of its folder's space on its machine, with its options: its agent, a new worktree named after the message and its time, the worktree's base branch, and skipping permissions. The window takes the message's name, or the worktree's when it has one. The message then records that it launched, with its window.

#### Scenario: A message reaches its time

- **GIVEN** a scheduled message «Repasar tests» for Friday at 10:00 on machine `linux-box` and folder `twb`, with Claude Code and no worktree
- **WHEN** Friday 10:00 arrives
- **THEN** the hub opens one new window named «Repasar tests» in the space of `twb` on `linux-box` and launches Claude Code there with the prompt
- **AND** the message is recorded as launched, with that window
- **AND** the activity list shows the launch as coming from a scheduled message

#### Scenario: A message with a new worktree

- **GIVEN** a scheduled message «Limpieza» with Claude Code and a new worktree from base branch `master`, for 20/11 at 18:30
- **WHEN** it launches
- **THEN** Claude Code starts in a new worktree named `limpieza-20261120-1830` from `origin/master`

#### Scenario: A message with Antigravity

- **GIVEN** a scheduled message «Repasar tests» for Friday at 10:00 on machine `linux-box`, saved with Antigravity
- **WHEN** Friday 10:00 arrives
- **THEN** the new window starts `agy` with the prompt
