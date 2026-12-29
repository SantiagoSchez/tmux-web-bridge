# Spec Delta

## ADDED Requirements

### Requirement: A space opened for an agent goes next to that agent's

A space that twb opens for an agent's message or launch SHALL go right below the space that agent is in when it opens and the spaces already opened for it there, on any machine, unless a place waits for its name. It SHALL be placed only when it opens: the owner's later moves SHALL stay.

#### Scenario: A space opened for an agent

- **GIVEN** the list «1 plan» on «linux-box», «2 docs» on «linux-box», and an agent of «plan» that launches others
- **WHEN** twb opens for it the space «shop» on «mac» and then «api» on «linux-box»
- **THEN** the list shows «1 plan», «2 shop», «3 api», «4 docs»

#### Scenario: The owner moves it

- **GIVEN** the list «1 plan», «2 shop», «3 docs», where twb opened «shop» for an agent of «plan»
- **WHEN** the owner moves «shop» to the end and the hub restarts
- **THEN** the list shows «1 plan», «2 docs», «3 shop»

#### Scenario: The agent's space is renamed while the owner decides

- **GIVEN** the list «1 plan», «2 docs», and a launch of an agent of «plan» that waits for the owner
- **WHEN** the owner renames «plan» to «shop-plan» and accepts, and twb opens the space «shop»
- **THEN** the list shows «1 shop-plan», «2 shop», «3 docs»

## MODIFIED Requirements

### Requirement: The hub keeps one order of every machine's spaces

The hub SHALL keep the order of the spaces of every machine as one list, across its restarts, and give it to every device. A space that opens SHALL go last, unless a place waits for its name or an agent opened it. A space that closes SHALL leave the order, except a machine's only one, whose place waits as after a tmux restart. A space renamed, from the panel or in tmux, SHALL keep its place. When the order cannot be written, the hub SHALL keep running with it and write it at the next change.

#### Scenario: A new space goes last

- **GIVEN** the list «1 docs» on «linux-box» and «2 my-app» on «mac»
- **WHEN** the space «tests» opens on «linux-box»
- **THEN** the list shows «1 docs», «2 my-app», «3 tests»

#### Scenario: A space closes

- **GIVEN** the list «1 docs», «2 my-app», «3 tests»
- **WHEN** «docs» closes while its machine has other spaces open
- **THEN** the list shows «1 my-app», «2 tests»

#### Scenario: A machine's only space closes

- **GIVEN** the list «1 shop» on «linux-box», «2 my-app» on «mac», «3 api» on «linux-box»
- **WHEN** «my-app», the only space of «mac», closes, and later a space «my-app» opens on «mac»
- **THEN** the list shows «1 shop», «2 api» meanwhile, and then «1 shop», «2 my-app», «3 api»

#### Scenario: The order cannot be written

- **GIVEN** a hub that cannot write the file of the order, `space-order.json`
- **WHEN** a space opens, closes, is renamed or is moved
- **THEN** the hub keeps running and shows the new order on every device, and writes it at the first change of the order after the file can be written again

#### Scenario: A renamed space

- **GIVEN** the list «1 docs», «2 my-app», «3 tests»
- **WHEN** «docs» is renamed «manual» in its machine's tmux, also while the hub was stopped
- **THEN** the list shows «1 manual», «2 my-app», «3 tests»

#### Scenario: The hub restarts

- **GIVEN** a list the owner ordered by hand
- **WHEN** the hub restarts
- **THEN** the list shows the same order
