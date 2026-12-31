## MODIFIED Requirements

### Requirement: The owner chooses how many mascots jump at once

«Ajustes › Apariencia» SHALL offer, among the settings of the device, «Mascotas que saltan a la vez», a whole number from 0 to 50 that starts at 6. With 0 no mascot SHALL jump, and every card SHALL change column with a fade. The same number SHALL limit the envelopes that fly at once (`board-agent-messages`), counted apart. Any other value SHALL be refused, keeping the one there was. With «Mascotas de los agentes» off, the setting SHALL be disabled.

#### Scenario: More at once

- **GIVEN** «Mascotas que saltan a la vez» at 12 on this device
- **WHEN** ten tasks change column at once
- **THEN** the ten mascots jump

#### Scenario: None

- **GIVEN** «Mascotas que saltan a la vez» at 0 on this device
- **WHEN** a task goes from «Trabajando» to «Te esperan»
- **THEN** its card fades out of the first and into the second, on this device only

#### Scenario: A value that is not valid

- **GIVEN** «Mascotas que saltan a la vez» at 6
- **WHEN** the owner writes 80 and leaves the field
- **THEN** the panel says which values it takes, and the field is at 6 again

#### Scenario: More envelopes than the number

- **GIVEN** «Mascotas que saltan a la vez» at 2 on this device
- **WHEN** a rule lets three messages through at once, each to another agent
- **THEN** two envelopes fly, and the three messages show at their receivers
