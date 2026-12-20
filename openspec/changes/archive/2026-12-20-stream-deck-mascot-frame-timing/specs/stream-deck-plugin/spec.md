## ADDED Requirements

### Requirement: Every frame of the agent key lasts as on the panel

Each of the four frames an «Agente esperando» key shows SHALL last a quarter of its pose's tempo, evenly and in order, as on the panel: the key SHALL be drawn again when its frame changes, and sent to the Stream Deck app only when its image changes.

#### Scenario: Every frame of the key lasts as long as on the panel

- **GIVEN** an «Agente esperando» key shows Antigravity at work, whose pose takes 640 ms for its four frames
- **WHEN** the owner watches it for a few cycles
- **THEN** the key shows each frame for 160 ms, give or take the timer's delay, in order, none skipped or repeated, as the panel's mascot at work does

#### Scenario: Two keys in different poses keep their own pace

- **GIVEN** one «Agente esperando» key shows a pane in state question, whose pose takes 720 ms, and another shows a pane at work, whose pose takes 640 ms
- **WHEN** both are on screen
- **THEN** each changes its frame every quarter of its own pose's tempo, and a key is sent to the app only when its image changes

#### Scenario: No timer once the keys are gone

- **GIVEN** the only «Agente esperando» key on screen is removed from the Stream Deck
- **WHEN** time passes
- **THEN** the plugin draws nothing more for it and keeps no timer running
