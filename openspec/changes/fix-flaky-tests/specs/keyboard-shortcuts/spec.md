# keyboard-shortcuts Specification Delta

## ADDED Requirements

### Requirement: What opens over the panel answers the keyboard as it shows

The search, a menu, a dialog and the detail of a task SHALL answer Escape from the moment they show. One that opens with the focus in a field or on a button SHALL have it there from that moment too, and SHALL never take it afterwards from a field the owner writes in. One Escape SHALL close only what was on top when it was pressed.

#### Scenario: Escape right after the search shows

- **GIVEN** the panel on a slow device
- **WHEN** the owner opens the search and presses Escape as soon as it shows
- **THEN** the search closes

#### Scenario: Writing right after the search shows

- **GIVEN** the panel on a slow device
- **WHEN** the owner opens the search and types «pagos» as soon as it shows
- **THEN** the whole word is in the search's field

#### Scenario: Escape right after a menu shows

- **GIVEN** the «Más» menu of the list's top bar, which has just shown
- **WHEN** the owner presses Escape
- **THEN** the menu closes, and the list behind it answers the next tap

#### Scenario: Writing to an agent right after its detail shows

- **GIVEN** the detail of a task whose agent finished its turn, which has just shown on a slow device
- **WHEN** the owner writes in «Escríbele algo» and presses Enter
- **THEN** the text is sent to the agent, and the detail stays open

#### Scenario: Two things open, one Escape

- **GIVEN** a dialog opened over the settings
- **WHEN** the owner presses Escape once
- **THEN** the dialog closes and the settings stay open
