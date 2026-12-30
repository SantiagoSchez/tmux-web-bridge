# Spec Delta

## MODIFIED Requirements

### Requirement: A space's and a pending pane's details

The same delay SHALL show a tooltip on the other places of the list that cut text: on a space with a single window, the details of that window under the space's full name; on a space's header, the space's full name, how many agents and terminals it has and, when the panel has several machines, its machine; on a pane button of the folded list, the details of that pane's window, marking that pane.

#### Scenario: A space with a single window

- **GIVEN** the space «Local · blog-personal-de-recetas», with a single window, shown as one row
- **WHEN** the owner rests the mouse on that row for 0.2 seconds
- **THEN** the tooltip shows «blog-personal-de-recetas» in full and the details of its window

#### Scenario: A space's header

- **GIVEN** the space «Local · shop-platform» with 4 windows with an agent and 1 with a shell, its name cut with «…» in its header
- **WHEN** the owner rests the mouse on the header for 0.2 seconds
- **THEN** the tooltip shows «shop-platform» and «4 agentes y 1 terminal»

#### Scenario: A space's header with several machines

- **GIVEN** the machines «linux-box» and «mac», and the space «shop-platform» on «linux-box» with 4 windows with an agent and 1 with a shell
- **WHEN** the owner rests the mouse on its header for 0.2 seconds
- **THEN** the tooltip shows «shop-platform», «4 agentes y 1 terminal» and «linux-box»

#### Scenario: A pane of the folded list

- **GIVEN** the list folded on a wide screen, showing 🙋 for pane 2 of window 3 «api» of «Local · backend»
- **WHEN** the owner rests the mouse on that 🙋 for 0.2 seconds
- **THEN** the tooltip shows the details of window «api», with pane 2 marked
