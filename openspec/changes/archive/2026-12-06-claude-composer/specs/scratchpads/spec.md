# Spec Delta

## ADDED Requirements

### Requirement: Pasting a note into the composer

When the composer of the active pane of the window open in the panel shows, a note's paste button SHALL insert the note's text into the composer at its cursor instead of typing it into the pane, and SHALL remove the note from every device unless it is pinned. The composer SHALL take the focus on a computer. When the composer does not show, the paste button SHALL type the note into the pane as before.

#### Scenario: An unpinned note into the composer

- **GIVEN** a window open on a pane where Claude Code waits, its composer showing «revisa », and the unpinned note «el test de login»
- **WHEN** the owner presses the note's paste button
- **THEN** the composer holds «revisa el test de login», Claude Code's box stays as it was, and the note disappears from every device

#### Scenario: A pinned note into the composer

- **GIVEN** a window open with its composer showing, and a pinned note
- **WHEN** the owner presses the note's paste button
- **THEN** the note's text goes into the composer and the note stays

#### Scenario: Sent from the composer with Enter

- **GIVEN** a wide screen with a window open on Claude Code waiting and its composer showing
- **WHEN** the owner pastes a note and presses Enter
- **THEN** the composer sends the note's text to Claude Code as one message

#### Scenario: A pane without a composer

- **GIVEN** a window open on a pane running a shell
- **WHEN** the owner presses a note's paste button
- **THEN** the text is typed into the pane without Enter, as before
