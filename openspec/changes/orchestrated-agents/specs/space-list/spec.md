# Spec Delta

## MODIFIED Requirements

### Requirement: A pending card takes one line in a short window

In a window up to 400 px high, the card of a pane SHALL take the one line it takes in the compact list, whatever the view of the list, so that it shows whole in the room «Pendientes» has there. The state of its OpenSpec changes, when it has any, SHALL go under that line, where a scroll may be needed to reach it. A message between agents and the launch of an agent SHALL keep their lines.

#### Scenario: A phone on its side

- **GIVEN** the detailed list, two panes that ask a question and a phone on its side, in a window 300 px high
- **WHEN** the owner looks at «Pendientes», without scrolling
- **THEN** the first card shows whole, in one line, and scrolling shows the second one whole

#### Scenario: A long title and an OpenSpec change

- **GIVEN** the drawer of a phone on its side, in a window 300 px high, with a card whose title does not fit beside its state and whose folder has an active OpenSpec change
- **WHEN** the owner looks at the card
- **THEN** the title is cut with «…» and shares its line with the state, and the change goes under that line

### Requirement: The pending cards fold

Pressing the title of «Pendientes» SHALL fold its cards, leaving only the title, and pressing it again SHALL unfold them. At the right of the title, folded or not, SHALL be the number of cards: the panes that wait, and the messages between agents and the launches of agents to decide. The fold SHALL be kept on each device, starting unfolded, also while nothing is pending. A new card SHALL NOT unfold it.

#### Scenario: Folding the pending cards

- **GIVEN** two panes that wait and a message between agents to answer
- **WHEN** the owner presses «Pendientes»
- **THEN** its cards hide, its title says 3, and the spaces take the room

#### Scenario: A new card while folded

- **GIVEN** «Pendientes» folded with 3 cards
- **WHEN** another pane asks a question
- **THEN** it stays folded and says 4

#### Scenario: Something pending again

- **GIVEN** «Pendientes» folded, and its last card answered, so that it went away
- **WHEN** a pane asks a question and the panel is loaded again
- **THEN** «Pendientes» shows folded and says 1

#### Scenario: A screen reader

- **GIVEN** a screen reader and «Pendientes» folded with 3 cards
- **WHEN** the reader reaches its title
- **THEN** it reads a collapsed button with «Pendientes» and 3

#### Scenario: A launch while folded

- **GIVEN** «Pendientes» folded with 3 cards
- **WHEN** an agent asks to launch another
- **THEN** it stays folded and says 4
