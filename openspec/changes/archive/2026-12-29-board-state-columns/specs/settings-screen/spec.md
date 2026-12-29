## MODIFIED Requirements

### Requirement: The settings fill the phone's screen

On a phone, «Ajustes» SHALL take the whole screen, with no grip and no drag down to close it. Its list SHALL have a round close button at the top left and a large title «Ajustes» that moves into the top bar once the list scrolls past it.

#### Scenario: Opening the settings on a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner chooses «Ajustes» in the «Más» menu of the top bar
- **THEN** «Ajustes» covers the whole screen, with a close button and the large title «Ajustes»

#### Scenario: Scrolling the list

- **GIVEN** «Ajustes» open on a phone
- **WHEN** the owner scrolls the list until the large title leaves the screen
- **THEN** «Ajustes» shows small in the top bar, and the close button stays where it was

#### Scenario: No drag to close

- **GIVEN** «Ajustes» open on a phone
- **WHEN** the owner drags its top down
- **THEN** «Ajustes» stays open
