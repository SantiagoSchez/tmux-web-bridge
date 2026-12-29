# list-order Specification

## Purpose

Defines how the owner changes the order of the spaces, windows and machines in the panel's side list, by dragging or from the «⋯» menus, where each order is kept so every device sees it, and how a machine's tmux numbers its own spaces as they open and close.

## Requirements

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

### Requirement: Moving a window changes nothing else in tmux

After a window is moved, every tmux session that showed one of the space's windows (the machine's own client and the panel's terminals) SHALL still show the same window. A move SHALL change only that space: another session where one of its windows is also linked SHALL keep its windows and their indices.

#### Scenario: The window on screen does not change

- **GIVEN** a space whose tmux client on the machine shows «server», and the panel's terminal of that space showing «claude»
- **WHEN** the owner moves «claude» below «logs»
- **THEN** the machine's client still shows «server» and the panel's terminal still shows «claude», and what the owner types goes to that window

#### Scenario: A window linked into another session

- **GIVEN** a space with the windows «one» and «two», where «two» is also linked into another session
- **WHEN** the owner moves «two» above «one»
- **THEN** the space lists «two», «one», and the other session keeps its windows at their indices

### Requirement: The drag gesture

With a mouse, a drag SHALL start when the owner presses on a row and moves it a few pixels; a click that does not move SHALL still act as a click. On a touch screen, a drag SHALL start after a long press on the row (about 400 ms) without moving, which lifts the row; a tap SHALL still act as a tap and a swipe SHALL still scroll the list. While dragging, the row SHALL show as lifted and a line SHALL show where it would land.

#### Scenario: A tap still opens the window

- **GIVEN** the list on a phone
- **WHEN** the owner taps a window's row
- **THEN** the window opens and nothing is dragged

#### Scenario: A swipe still scrolls

- **GIVEN** the list on a phone, longer than the screen
- **WHEN** the owner swipes up over the rows without holding first
- **THEN** the list scrolls and nothing is dragged

#### Scenario: A long press lifts the row

- **GIVEN** the list on a phone
- **WHEN** the owner holds a finger on a window's row for about 400 ms and then moves it
- **THEN** the row is lifted, follows the finger with a line where it would land, and the list does not scroll under the finger

#### Scenario: Lifting and releasing without moving

- **GIVEN** a row lifted by a long press
- **WHEN** the owner releases it without moving
- **THEN** nothing moves, the window does not open and no menu of the browser shows

#### Scenario: Dragging past the edge

- **GIVEN** a row being dragged in a list longer than the screen
- **WHEN** the pointer stays near the bottom edge of the list
- **THEN** the list scrolls down until the pointer moves away or the list ends

### Requirement: Machines are dragged the same way

A machine SHALL be dragged by its row of the «Máquinas» block, with a mouse and on a touch screen, with the gesture of «The drag gesture», whenever the panel has more than one machine. The new order SHALL be kept by the hub and shown on every device, and SHALL NOT move any space of the list.

#### Scenario: Moving a machine with a finger

- **GIVEN** the panel with two machines, on a phone
- **WHEN** the owner long-presses the second machine's row in «Máquinas» and drags it above the first
- **THEN** the second machine is listed first in «Máquinas», on this device and on every other one, and the list of spaces is as it was

#### Scenario: Moving a machine past the visible ones

- **GIVEN** eight machines, with the first five in view in «Máquinas»
- **WHEN** the owner drags the first one and holds it near the bottom edge of the block
- **THEN** the block's rows scroll until the last one, the list of spaces does not move, and the machine can be dropped last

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

### Requirement: A machine keeps the order of its spaces

On a machine with the host kit, the spaces SHALL be numbered 1…n in their current order, not in their creation order, whenever spaces are renumbered. A new space SHALL go last; closing a space SHALL move the ones after it up one place without changing their relative order. The kit's shortcuts to space N and to the next or previous space SHALL follow this order. Moving a space in the panel's list SHALL NOT change it.

#### Scenario: A new space goes last

- **GIVEN** a machine whose spaces are numbered «1 docs», «2 api», «3 web»
- **WHEN** a new space «tests» opens
- **THEN** the spaces are «1 docs», «2 api», «3 web», «4 tests»

#### Scenario: Closing a space keeps the others' order

- **GIVEN** a machine with the spaces «1 docs», «2 api», «3 web»
- **WHEN** «docs» is closed
- **THEN** the spaces are «1 api», «2 web»

#### Scenario: The shortcut follows the order

- **GIVEN** a machine whose spaces are numbered «1 docs», «2 api»
- **WHEN** the owner presses prefix + Shift+1 in the machine's tmux
- **THEN** it goes to «docs»

#### Scenario: The next space on an older tmux

- **GIVEN** a machine with tmux 3.2 or 3.3 and the spaces «api», «web» and «docs» in this order, with the owner in «web»
- **WHEN** the owner presses the kit's shortcut for the next space
- **THEN** the owner is in «docs»

### Requirement: The order survives a tmux restore

When tmux-resurrect saves and restores a machine's sessions with the kit's hooks, the spaces SHALL come back in the order they had when saved.

#### Scenario: Restoring after a restart

- **GIVEN** a machine with the spaces «1 docs», «2 api», saved by tmux-resurrect
- **WHEN** tmux restarts and tmux-resurrect restores the sessions
- **THEN** the spaces are «1 docs», «2 api»

### Requirement: A stale order is refused

When what the panel sends no longer matches what is open (the space moved, or the one it goes before, closed or was renamed meanwhile; a window of the space opened or closed), the hub SHALL change nothing and SHALL answer with an error the panel shows, and the list SHALL show the real order again.

#### Scenario: A window closed during the drag

- **GIVEN** a space with three windows, one of which has just closed on the machine and the panel has not heard of it yet
- **WHEN** the owner drops another window of that space in a new place
- **THEN** no window moves, the panel shows an error saying the list changed, and the list shows the space's real windows

#### Scenario: A space closed during the drag

- **GIVEN** the list «1 shop», «2 my-app», «3 api», where «shop» has just closed and the panel has not heard of it yet
- **WHEN** the owner drops «api» above «shop»
- **THEN** no space moves, the panel shows an error saying the list changed, and the list shows «1 my-app», «2 api»

#### Scenario: A space opened meanwhile elsewhere

- **GIVEN** the list «1 shop», «2 my-app», «3 api», and a space «docs» just opened that the panel has not heard of yet
- **WHEN** the owner drops «api» above «shop»
- **THEN** the list shows «1 api», «2 shop», «3 my-app», «4 docs»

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

### Requirement: A machine out of reach keeps its spaces' places

While a machine is not connected, its spaces SHALL keep their places in the order, and the owner SHALL still be able to move the others. Removing a machine from the hub SHALL take its spaces out of the order.

#### Scenario: The machine comes back

- **GIVEN** the order «shop» on «linux-box», «my-app» on «mac», «api» on «linux-box», with «mac» without connection
- **WHEN** «mac» connects again with «my-app» open
- **THEN** «my-app» shows between «shop» and «api»

#### Scenario: A machine removed

- **GIVEN** the list «1 shop» on «linux-box», «2 my-app» on «mac», «3 api» on «linux-box»
- **WHEN** the owner removes «mac» from the hub
- **THEN** the list shows «1 shop», «2 api»

### Requirement: The spaces keep their places through a tmux restart

When a machine's tmux starts again and its spaces come back by name, each SHALL take the place it had in the list. A space that has not come back when that tmux ends or restarts once more SHALL lose its place.

#### Scenario: A restore after a reboot

- **GIVEN** the list «1 shop» on «linux-box», «2 my-app» on «mac», «3 api» on «linux-box»
- **WHEN** «linux-box» reboots and tmux-resurrect opens «shop» and «api» again
- **THEN** the list shows «1 shop», «2 my-app», «3 api»

#### Scenario: A temporary space opened before the restore

- **GIVEN** the same list, and «linux-box» started again with only the space «0» open
- **WHEN** tmux-resurrect opens «shop» and «api» and closes «0»
- **THEN** the list shows «1 shop», «2 my-app», «3 api»

### Requirement: A machine's spaces enter the order at the machine's place

The first time the hub sees the spaces of a machine, it SHALL put them, in the machine's own order, after the spaces of the machines listed before it and ahead of those of the machines listed after it. A machine that connects with no space open SHALL count as not seen yet. So the first list after an update SHALL read as it did by machine.

#### Scenario: The first start after the update

- **GIVEN** a hub that has no order of spaces yet, with «linux-box» («1 shop», «2 api») listed before «mac» («1 my-app»)
- **WHEN** the hub starts and «mac» connects before «linux-box»
- **THEN** the list shows «1 shop», «2 api», «3 my-app»

#### Scenario: A machine that connects before its spaces open

- **GIVEN** a hub that has no order of spaces yet, with «linux-box» listed before «mac» («my-app»), and «linux-box» just restarted, with no space open
- **WHEN** both connect, and then «shop» and «api» open on «linux-box»
- **THEN** the list shows «1 shop», «2 api», «3 my-app»

#### Scenario: A machine added later

- **GIVEN** the list «1 shop», «2 my-app»
- **WHEN** the owner adds the machine «dev-box», which has the space «docs» open
- **THEN** the list shows «1 shop», «2 my-app», «3 docs»

### Requirement: A drag stays in the list of its row

While a row is dragged, the list that holds it (the spaces' or the machines') SHALL scroll, and only it, when the pointer is near its top or bottom edge, or beyond it, and has moved towards that edge since the row was pressed. A row released outside the visible part of its list SHALL stay where it was.

#### Scenario: Only the row's list scrolls

- **GIVEN** more spaces than fit, eight machines and two pending cards
- **WHEN** the owner drags a space and holds it near the bottom edge of the list of spaces
- **THEN** the spaces scroll, and the machines and the pending cards stay where they were

#### Scenario: Holding the last visible machine still

- **GIVEN** eight machines, with the first five in view in «Máquinas», on a phone
- **WHEN** the owner holds a finger still on the fifth one until it lifts, and releases it a second later
- **THEN** the block does not scroll and the machines keep their order

#### Scenario: Moving the last visible machine up

- **GIVEN** eight machines, with the first five in view in «Máquinas»
- **WHEN** the owner drags the fifth one upwards from its place
- **THEN** the block does not scroll down first, and the machine can be dropped above the others in view

#### Scenario: A space released over the machines

- **GIVEN** more spaces than fit, and a space being dragged
- **WHEN** the owner releases it over the «Máquinas» block
- **THEN** the space stays where it was, whatever spaces the list holds further down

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
