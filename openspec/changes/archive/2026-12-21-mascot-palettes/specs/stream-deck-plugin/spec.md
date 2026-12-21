## ADDED Requirements

### Requirement: The agent key draws a pane's mascot in its space's palette

An «Agente esperando» key SHALL draw the mascot of the pane it shows, waiting or at work, in the palette the hub gives for that pane, as the panel draws it. It SHALL draw its default mascot asleep in palette 1, and a pane for which the hub gives no palette, as an older hub does, in palette 1.

#### Scenario: A waiting pane of a space with a palette

- **GIVEN** the status lists a pane of Claude Code in state question with palette 12
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows Clawd in the question pose with palette 12, over the question's colour

#### Scenario: A pane at work

- **GIVEN** the status lists only a pane of Antigravity in state busy with palette 3
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows Antigravity's mascot at work with palette 3

#### Scenario: The default mascot asleep

- **GIVEN** the status lists no pane
- **WHEN** an «Agente esperando» key whose default mascot is Clawd shows it
- **THEN** the key shows Clawd asleep with palette 1

#### Scenario: An older hub

- **GIVEN** a hub whose status panes carry no palette, one of them in state attention
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows the pane's mascot in the attention pose with palette 1
