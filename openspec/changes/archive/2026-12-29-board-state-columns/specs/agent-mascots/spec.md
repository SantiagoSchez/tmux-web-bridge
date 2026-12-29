## MODIFIED Requirements

### Requirement: The mascot moves on screen and stays still when motion is reduced

The mascot SHALL loop through its pose while it is on screen, with no request to the hub and no work while the page is hidden, faster and wider the more urgent its state: question and attention quick and large, busy at a steady beat, done and idle slow and nearly still. When the browser asks for reduced motion, it SHALL show one frame of the pose, still. So SHALL the «Agentes» board for a task in the Inbox or in Done and for a window with no agent state.

#### Scenario: A busy pane on screen

- **GIVEN** a Claude Code pane in state busy listed in the side tree
- **WHEN** the owner watches the tree for a second
- **THEN** Clawd's frame changes, and the panel sends nothing to the hub for it

#### Scenario: An urgent state moves more

- **GIVEN** a Claude Code pane in state attention and another in state idle
- **WHEN** the owner watches the tree for a few seconds
- **THEN** the calling Clawd jumps several times while the sleeping one only breathes

#### Scenario: The particles keep coming

- **GIVEN** the panel as the hub serves it, with a Claude Code pane in state idle
- **WHEN** the owner watches the tree for a minute
- **THEN** «z»s keep rising above the sleeping Clawd for the whole minute, not only in the first seconds

#### Scenario: A sleeping mascot does not distract

- **GIVEN** a Claude Code pane in state idle listed in the side tree
- **WHEN** the owner watches it for a few seconds
- **THEN** two small «z» are seen together most of the time, one above the other, never more than two, and none touches Clawd's head

#### Scenario: Two «z» on the Stream Deck key

- **GIVEN** the «Agente esperando» key showing an idle agent's mascot
- **WHEN** it steps through its four frames
- **THEN** whenever it shows two «z», a clear pixel separates them, also at a corner, so they never read as one

#### Scenario: The sparks fly at the blow after a live change

- **GIVEN** a Claude Code pane in state idle listed in the side tree
- **WHEN** it starts working while the owner watches, with no reload
- **THEN** its sparks fly only as the hammer strikes the anvil, never while the hammer is in the air

#### Scenario: Reduced motion

- **GIVEN** a browser whose system asks for reduced motion
- **WHEN** the panel shows a busy Claude Code pane
- **THEN** Clawd shows one frame of its working pose and does not move

#### Scenario: Only the tasks at work move on the board

- **GIVEN** a board with a task in the Inbox, one in Doing whose agent works and one in Done
- **WHEN** the owner watches it for a few seconds
- **THEN** only the mascot of the one in Doing moves
