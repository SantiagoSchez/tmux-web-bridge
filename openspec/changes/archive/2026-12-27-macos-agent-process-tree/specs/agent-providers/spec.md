# Spec Delta

## ADDED Requirements

### Requirement: A running agent keeps its mark whoever starts the kit

While `agy` or Copilot CLI runs in a pane, the kit SHALL keep the pane's mark, state, session and folder, on macOS as on Linux, also when the agent itself started the kit's process that checks whether it still runs (its status line or a hook).

#### Scenario: agy repaints its status line

- **GIVEN** `agy` runs in pane `%4` of `mac`, a Mac with the kit's hooks and status line for `agy`
- **WHEN** `agy` draws its status line, sends a message to the model and draws the line again several times
- **THEN** the pane keeps its mark, its session, its folder and the state of each moment, and the panel shows Antigravity's mascot in that state's pose

#### Scenario: A Copilot CLI turn with several hooks

- **GIVEN** Copilot CLI runs in pane `%6` of `mac`, a Mac with the kit's hooks for Copilot CLI
- **WHEN** the owner sends a message and Copilot CLI uses several tools and ends its turn, running the kit's hooks
- **THEN** the pane keeps its mark, its session, its folder and the state of each moment: working during the turn and finished at its end

#### Scenario: The agent exits after starting the kit

- **GIVEN** `agy` ran the kit from its status line in pane `%4` of `mac`, and the pane has its mark and state
- **WHEN** `agy` exits and the pane's shell comes back
- **THEN** within a few seconds the pane has no mark, state, session or folder of `agy`
