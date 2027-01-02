# Spec Delta

## MODIFIED Requirements

### Requirement: An unattended launch leaves on record what became of it

The hub SHALL record the run of an automation as being launched before it opens its window. A run found so when the hub starts, because the hub stopped in the middle, SHALL become an error that says so, told as any other that could not launch, and SHALL NOT be launched again. The result of an automation or a scheduled message SHALL keep the warning its launch came with.

#### Scenario: The hub stops while an automation starts

- **GIVEN** an automation whose command was typed, and the hub stops before its agent is seen
- **AND** nothing holds push notifications back
- **WHEN** the hub starts again
- **THEN** the run is in its history as an error that says the hub restarted while launching it, and a push says so

#### Scenario: An automation that starts a program twb does not recognise

- **GIVEN** an automation on a machine whose command starts a program twb does not recognise
- **WHEN** its launch counts as done
- **THEN** its history says it was launched, with the warning

#### Scenario: A scheduled message with a warning

- **GIVEN** a scheduled message whose launch counted as done with a warning
- **WHEN** the owner looks at «Programados»
- **THEN** its row says when it was launched, and the warning
