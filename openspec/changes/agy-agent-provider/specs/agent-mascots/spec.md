## Purpose

How the panel tells the agents of its panes apart at a glance: the state of an agent's pane, window or space is drawn as that agent's mascot, animated, in a pose for each state.

## ADDED Requirements

### Requirement: The panel draws an agent's state as its mascot

Wherever the panel shows the state icon of a pane, a window or a space as an element of its own, it SHALL draw the states question, attention, done, busy and idle as the mascot of the pane's agent in that state's pose: Clawd for Claude Code, and for Antigravity a mascot drawn from the arch logo `agy` shows when it starts. The ssh state SHALL keep its emoji 📡, and a pane in no state SHALL show no icon, as before.

#### Scenario: A Claude Code pane at work

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in state busy
- **WHEN** the panel lists its window in the side tree
- **THEN** the window's icon is Clawd at work, not 🔨

#### Scenario: An Antigravity pane that finished

- **GIVEN** pane `%4` of `dev-box` runs `agy` in state done
- **WHEN** the panel shows its window in the tabs, the tree and «Pendientes»
- **THEN** each shows Antigravity's mascot in the done pose, not ✅

#### Scenario: An ssh pane

- **GIVEN** pane `%5` of `dev-box` runs an ssh session the kit marks as ssh
- **WHEN** the panel lists its window
- **THEN** the window's icon is 📡, as before

### Requirement: A window and a space show the mascot of their most urgent pane

A window SHALL show the mascot of the agent of its most urgent pane, in that pane's state, and a space the mascot of its most urgent window. Between panes of the same state, the first in tmux's order SHALL decide.

#### Scenario: Two agents in one window

- **GIVEN** window «api» with pane `%1` running Claude Code in state idle and pane `%2` running `agy` in state question
- **WHEN** the panel lists window «api»
- **THEN** its icon is Antigravity's mascot asking

#### Scenario: A space

- **GIVEN** space «shop» with a window whose Claude Code is busy and another whose `agy` is idle
- **WHEN** the panel shows the space's row
- **THEN** its icon is Clawd at work

### Requirement: Each state's pose is told apart without colour

Each agent's mascot SHALL have a pose for each of the five states, and the five poses of one agent SHALL differ in their shape, not only in their colours: asking with a question mark, calling with an exclamation mark, done with a check mark, at work, and asleep with a «z».

#### Scenario: A question and an attention side by side

- **GIVEN** two `agy` panes, one in state question and one in state attention
- **WHEN** the panel shows both with its colours removed, as a grey-scale capture
- **THEN** the two mascots still differ: one carries a question mark and the other an exclamation mark

### Requirement: The mascot moves on screen and stays still when motion is reduced

The mascot SHALL loop through its pose's frames while it is on screen, with no request to the hub and no work while the page is hidden. When the browser asks for reduced motion, it SHALL show the pose's first frame, still.

#### Scenario: A busy pane on screen

- **GIVEN** a Claude Code pane in state busy listed in the side tree
- **WHEN** the owner watches the tree for a second
- **THEN** Clawd's frame changes, and the panel sends nothing to the hub for it

#### Scenario: Reduced motion

- **GIVEN** a browser whose system asks for reduced motion
- **WHEN** the panel shows a busy Claude Code pane
- **THEN** Clawd shows the first frame of its working pose and does not move

### Requirement: The mascot names its agent and state for assistive technology

Each mascot SHALL be exposed as one image whose accessible name holds the agent's name and the state's, such as «Claude Code: trabajando» or «Antigravity: pregunta», where the emoji it replaces carried only the state.

#### Scenario: A screen reader on the tree

- **GIVEN** a screen reader and an `agy` pane in state attention
- **WHEN** the reader reaches its window's row in the tree
- **THEN** it reads «Antigravity: pide atención» for the icon

### Requirement: A state with no known agent shows Clawd

A pane in an agent state whose agent the hub cannot tell (no kit mark and no agent process) SHALL show Clawd, as a kit that predates the agent mark only ran Claude Code's hooks.

#### Scenario: A pane of an older kit

- **GIVEN** a machine on a kit that marks no agent, and a pane in state done running a shell
- **WHEN** the panel lists its window
- **THEN** its icon is Clawd in the done pose

### Requirement: Places that cannot draw a mascot keep the emojis

tmux's status bar, the system notifications, the page's title and favicon, and text the panel writes as a label SHALL keep the state emojis.

#### Scenario: tmux's bar and a notification

- **GIVEN** an `agy` pane that turns to state question
- **WHEN** tmux redraws its status bar and the hub sends the push notification
- **THEN** the bar shows 🙋 for the window and the notification keeps its emoji, as for Claude Code
