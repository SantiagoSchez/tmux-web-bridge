## ADDED Requirements

### Requirement: The kit says when a lone answer of Copilot CLI has no question

When Copilot CLI hands its model one answer to a form with several questions without saying which question it answers, the kit's hook SHALL add a note for the model to that result: how many questions the form had, that only one was answered and that Copilot CLI does not say which. It SHALL add nothing to any other result.

#### Scenario: One of three

- **GIVEN** a pane whose Copilot CLI asks at once for a database, a name and a number of copies
- **WHEN** the owner answers only the copies in the window, with 3
- **THEN** the model gets `User responded: 3` with a note that says that the form had 3 questions and that only one was answered

#### Scenario: A lone text that looks like a name

- **GIVEN** the same form, only the name answered, with «base=x»
- **WHEN** its hook runs
- **THEN** the model gets the note too

#### Scenario: Two of three

- **GIVEN** the same form, with the database and the copies answered
- **WHEN** its hook runs
- **THEN** the model gets `User responded: base=PostgreSQL, copias=3` and no note

#### Scenario: Nothing to name

- **GIVEN** a form with one question answered, or one with several questions sent with no answer, declined or cancelled
- **WHEN** its hook runs
- **THEN** the model gets no note
