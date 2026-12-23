# list-order Specification

## Purpose

Defines the order of the machines, spaces and windows in the panel's side list: how the owner changes it, by dragging or from the «⋯» menus, where each order is kept so every device sees it, and how a machine keeps the order of its spaces as spaces open and close.

## Requirements

### Requirement: A space is moved by dragging it

The owner SHALL be able to drag a space up or down among the spaces of its machine and drop it in a new place. Dropping it SHALL move the space there and renumber the machine's spaces 1…n in the new order, on the machine's tmux, so every device shows the new order and numbers. A space shown as a single row (one window) SHALL be dragged by that row; any other space by its header.

#### Scenario: Moving a space up

- **GIVEN** a machine with the spaces «1 api», «2 web» and «3 docs»
- **WHEN** the owner drags «docs» above «api» and drops it
- **THEN** the list shows «1 docs», «2 api», «3 web», on this device and on every other one

#### Scenario: A space stays on its machine

- **GIVEN** two machines with spaces
- **WHEN** the owner drags a space of the first machine over the second machine's spaces
- **THEN** no drop place shows there, and dropping it leaves both machines' spaces as they were

#### Scenario: Dropping where it was

- **GIVEN** a space being dragged
- **WHEN** the owner drops it back in its own place
- **THEN** nothing changes and nothing is sent to the machine

### Requirement: A window is moved by dragging it within its space

The owner SHALL be able to drag a window up or down among the windows of its space and drop it in a new place. Dropping it SHALL change the windows' tmux indices so they follow the new order, using the same set of indices the space had. The window SHALL keep its identity: a window open in the panel SHALL stay open.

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

With a mouse, a drag SHALL start when the owner presses on a row and moves it a few pixels; a click that does not move SHALL still act as a click. On a touch screen, a drag SHALL start after a long press on the row (about 400 ms) without moving, which lifts the row; a tap SHALL still act as a tap and a swipe SHALL still scroll the list. While dragging, the row SHALL show as lifted, a line SHALL show where it would land, and the list SHALL scroll when the pointer nears its top or bottom edge.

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

A machine SHALL be dragged by its header, with a mouse and on a touch screen, with the gesture of «The drag gesture», whenever the panel has more than one machine. The new order SHALL be kept by the hub and shown on every device, as before.

#### Scenario: Moving a machine with a finger

- **GIVEN** the panel with two machines, on a phone
- **WHEN** the owner long-presses the second machine's header and drags it above the first
- **THEN** the second machine is listed first, on this device and on every other one

### Requirement: The menus move spaces and windows

The «⋯» menu of a space and that of a window SHALL offer «Subir», «Bajar» and «Poner arriba del todo», which move it one place up, one place down, or to the first place among the spaces of its machine or the windows of its space. Each entry SHALL be disabled where it would not move anything. The menu of a space shown as a single row SHALL move the space.

#### Scenario: Moving a window up from its menu

- **GIVEN** a space with the windows «1 claude» and «2 server»
- **WHEN** the owner opens the menu of «server» and chooses «Subir»
- **THEN** the space lists «1 server», «2 claude»

#### Scenario: The first space cannot go up

- **GIVEN** the first space of a machine
- **WHEN** the owner opens its menu
- **THEN** «Subir» and «Poner arriba del todo» are disabled and «Bajar» is enabled

### Requirement: A machine keeps the order of its spaces

On a machine with the host kit, the spaces SHALL be numbered 1…n in their current order, not in their creation order, whenever spaces are renumbered. A new space SHALL go last; closing a space SHALL move the ones after it up one place without changing their relative order. The kit's shortcuts to space N and to the next or previous space, and the panel's Ctrl+Shift+1…9, SHALL follow this order.

#### Scenario: A new space goes last

- **GIVEN** a machine whose spaces were reordered to «1 docs», «2 api», «3 web»
- **WHEN** a new space «tests» opens
- **THEN** the spaces are «1 docs», «2 api», «3 web», «4 tests»

#### Scenario: Closing a space keeps the others' order

- **GIVEN** a machine with the spaces «1 docs», «2 api», «3 web»
- **WHEN** «docs» is closed
- **THEN** the spaces are «1 api», «2 web»

#### Scenario: The shortcut follows the order

- **GIVEN** a machine whose spaces were reordered to «1 docs», «2 api»
- **WHEN** the owner presses prefix + Shift+1 in the machine's tmux, or Ctrl+Shift+1 in the panel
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

When the order the panel sends no longer matches the spaces of the machine or the windows of the space (one was opened or closed meanwhile), the hub SHALL change nothing and SHALL answer with an error the panel shows, and the list SHALL show the machine's real order again.

#### Scenario: A window closed during the drag

- **GIVEN** a space with three windows, one of which has just closed on the machine and the panel has not heard of it yet
- **WHEN** the owner drops another window of that space in a new place
- **THEN** no window moves, the panel shows an error saying the list changed, and the list shows the space's real windows
