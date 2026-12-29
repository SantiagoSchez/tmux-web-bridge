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

### Requirement: A window is moved by dragging it within its space

The owner SHALL be able to drag a window up or down among the windows of its space and drop it in a new place. Dropping it SHALL change the windows' tmux indices so they follow the new order, using the same set of indices the space had. The window SHALL keep its identity: a window open in the panel SHALL stay open. A row dropped above another SHALL go right before it, also with windows between them that the card does not show. A row that hangs from an orchestrator SHALL NOT be dragged.

#### Scenario: Moving a window down

- **GIVEN** a space with the windows «1 claude», «2 server» and «3 logs», and «claude» open in the panel
- **WHEN** the owner drags «claude» below «logs» and drops it
- **THEN** the space lists «1 server», «2 logs», «3 claude», tmux's indices match, and «claude» is still open in the panel

#### Scenario: Two moves in a row

- **GIVEN** a space with the windows «1 a», «2 b» and «3 c»
- **WHEN** the owner chooses «Bajar» on «a» and, before the first move is done, «Bajar» on «a» again
- **THEN** the space lists «1 b», «2 c», «3 a», as the panel showed after the second choice

#### Scenario: A window stays in its space

- **GIVEN** a window being dragged
- **WHEN** the owner moves it over another space's windows
- **THEN** no drop place shows there, and dropping it leaves every space's windows as they were

#### Scenario: A row that hangs from an orchestrator

- **GIVEN** «tests», under the agent that opened it
- **WHEN** the owner drags its row
- **THEN** nothing is lifted and no order changes

#### Scenario: A window that hangs between two others

- **GIVEN** a space with the windows «1 plan», «2 tests», «3 logs» and «4 docs», «tests» hanging from «plan»
- **WHEN** the owner drags «docs» between «plan» and «logs»
- **THEN** its card shows «plan», «docs» and «logs» in that order, with «tests» under «plan»

### Requirement: The menus move spaces and windows

The «⋯» menu of a space and that of a window SHALL offer «Subir», «Bajar» and «Poner arriba del todo», which move it one place up, one place down, or to the first place of the whole list of spaces, whatever their machine, or of the windows of its space. Each entry SHALL be disabled where it would not move anything. The menu of a space shown as a single row SHALL move the space. Places the list does not show SHALL NOT count. A row that hangs from an orchestrator SHALL offer «Separar» instead.

#### Scenario: Moving a window up from its menu

- **GIVEN** a space with the windows «1 claude» and «2 server»
- **WHEN** the owner opens the menu of «server» and chooses «Subir»
- **THEN** the space lists «1 server», «2 claude»

#### Scenario: The first space cannot go up

- **GIVEN** the first space of the list
- **WHEN** the owner opens its menu
- **THEN** «Subir» and «Poner arriba del todo» are disabled and «Bajar» is enabled

#### Scenario: Moving up past another machine's space

- **GIVEN** the list «1 shop» on «linux-box» and «2 my-app» on «mac»
- **WHEN** the owner opens the menu of «my-app» and chooses «Subir»
- **THEN** the list shows «1 my-app», «2 shop»

#### Scenario: Moving up past a space without a card

- **GIVEN** the list «1 plan», «2 shop» and «3 docs», «shop» without a card because its only window hangs from «plan»
- **WHEN** the owner opens the menu of «docs» and chooses «Subir»
- **THEN** «docs» shows above «plan», as number 1

### Requirement: A space is dragged to any place of the list

The owner SHALL be able to drag a space up or down the whole list and drop it anywhere, also among the spaces of another machine. Every device SHALL show the new order and numbers. The space SHALL stay on its machine, and the move SHALL NOT change anything in any machine's tmux. A space shown as a single row (one window) SHALL be dragged by that row; any other space by its header. The rows that hang in it SHALL move with it on the screen, and their own spaces SHALL keep their order.

#### Scenario: Moving a space up

- **GIVEN** the list «1 api», «2 web» and «3 docs»
- **WHEN** the owner drags «docs» above «api» and drops it
- **THEN** the list shows «1 docs», «2 api», «3 web», on this device and on every other one

#### Scenario: Among another machine's spaces

- **GIVEN** the list «1 shop» and «2 api» on «linux-box» and «3 my-app» on «mac»
- **WHEN** the owner drags «my-app» between «shop» and «api»
- **THEN** the list shows «1 shop», «2 my-app», «3 api», and «my-app» still runs on «mac»

#### Scenario: The machine's own numbers

- **GIVEN** «api» numbered 1 and «web» numbered 2 in the tmux of «linux-box»
- **WHEN** the owner drags «web» above «api» in the panel
- **THEN** the tmux of «linux-box» still numbers «api» 1 and «web» 2

#### Scenario: Dropping where it was

- **GIVEN** a space being dragged
- **WHEN** the owner drops it back in its own place
- **THEN** nothing changes and nothing is sent to the hub

#### Scenario: Moving an orchestrator's space

- **GIVEN** the list «1 plan», «2 shop» and «3 docs», the only window of «shop» hanging from «plan»
- **WHEN** the owner drags «plan» below «docs»
- **THEN** the list shows «2 docs» and «3 plan», with «1» under «plan»
