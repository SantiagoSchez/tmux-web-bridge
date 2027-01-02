# Spec Delta

## MODIFIED Requirements

### Requirement: A badge names the machine of each space

When the panel has more than one machine, each space SHALL show its machine's name in a badge at the top right corner of its row: the only row of a one-window space, or the header of any other. A space's window rows SHALL NOT carry it, unless hanging from one of another machine. The badge SHALL take no width from the lines under the name and, on a touch screen, SHALL sit above the row's buttons. A long name SHALL be cut with «…» and show whole on hover. With a single machine there SHALL be none.

#### Scenario: A space with one window

- **GIVEN** the machines «linux-box» and «mac», and the one-window space «shop» on «linux-box»
- **WHEN** the side list shows it, detailed or compact
- **THEN** the badge «linux-box» is at the top right corner of its row

#### Scenario: A space with several windows

- **GIVEN** the machines «linux-box» and «mac», and the space «api» on «linux-box» with two windows
- **WHEN** the side list shows it unfolded
- **THEN** its header carries the badge «linux-box», and its two window rows carry none

#### Scenario: A long space name

- **GIVEN** two machines and a space whose name does not fit beside its badge
- **WHEN** the side list shows it
- **THEN** the name is cut with «…» and the badge stays whole at the corner

#### Scenario: On a phone

- **GIVEN** two machines and the detailed list on a touch screen, where each row keeps its buttons in view
- **WHEN** the owner looks at a one-window space
- **THEN** its badge is above the buttons, its name, its folder and its change lines take all the width up to the buttons, and pressing any button does the same as without the badge

#### Scenario: A folded space in a narrow list

- **GIVEN** two machines, a touch screen, the narrowest list and a folded space whose windows are in several states
- **WHEN** the side list shows it
- **THEN** its number of windows and the mark of a connected tmux client show whole, clear of the badge and the buttons; the state icons are cut first

#### Scenario: A single machine

- **GIVEN** the hub with only «linux-box»
- **WHEN** the side list shows its spaces
- **THEN** no space carries a badge

### Requirement: A row that hangs says where it runs

A row that hangs from an orchestrator SHALL show its whole number. If its machine is not that of the agent it hangs from, it SHALL show its badge. If its space is not, it SHALL show its name in the detailed list before its branch or folder, unless that heads the row. It SHALL open its window, show its states and offer its actions as any other. When its space has no card of its own, its «⋯» menu SHALL also hold the entries of the space's menu, but for those that move it.

#### Scenario: An agent on another machine

- **GIVEN** «plan» on «linux-box», and «tests», which it opened in the space «shop» of «mac», number 4, with two windows
- **WHEN** the side list shows it detailed
- **THEN** the row of «tests» reads its number «4.2», the badge «mac», and «shop» before its branch

#### Scenario: Closing the space of an agent that hangs

- **GIVEN** «tests», the only window of its space, under «plan»
- **WHEN** the owner opens its «⋯» menu
- **THEN** it offers to rename and to close its space

#### Scenario: An agent in the space of its orchestrator

- **GIVEN** «linux-box» and «mac», and «tests», which «plan» opened in its own space «shop» of «linux-box»
- **WHEN** the side list shows it, detailed or compact
- **THEN** the row of «tests» has no badge, its name takes that room, and in the detailed list its second line is only its branch, with no «shop» and no «·»

#### Scenario: An agent in another space of the same machine

- **GIVEN** two machines, and «tests», which «plan», of the space «shop», opened in the space «api» of its own machine
- **WHEN** the side list shows it detailed
- **THEN** its row has no badge, and «api» before its branch

#### Scenario: Two spaces with the same name

- **GIVEN** «plan» in the space «shop» of «linux-box», and «tests», which it opened in the space «shop» of «mac»
- **WHEN** the side list shows it detailed
- **THEN** its row has the badge «mac», and «shop» before its branch

#### Scenario: An agent opened by one that hangs

- **GIVEN** «plan» in «shop» of «linux-box», «api», which it opened in «backend» of «mac», and «api-tests», «web» and «docs», which «api» opened in «backend», in «front» of «mac» and in «shop»
- **WHEN** the side list shows them detailed
- **THEN** «api» has the badge «mac», «api-tests» has neither badge nor space, «web» has «front» and no badge, and «docs» has the badge «linux-box» and «shop»

#### Scenario: A single machine

- **GIVEN** the hub with only «linux-box», and «plan», of «shop», which opened «tests» in «shop» and «docs» in «api»
- **WHEN** the side list shows them detailed
- **THEN** neither has a badge, only «docs» has the name of its space

#### Scenario: On a touch screen

- **GIVEN** two machines, a touch screen and «tests» on the machine of the orchestrator it hangs from
- **WHEN** the owner looks at its row
- **THEN** its name takes all the width up to the buttons, and nothing is above them

#### Scenario: The tip of a row that says no space

- **GIVEN** «tests», in the space «shop» of the orchestrator it hangs from
- **WHEN** the owner hovers its row
- **THEN** the tip says «shop» and, with more than one machine, its machine
