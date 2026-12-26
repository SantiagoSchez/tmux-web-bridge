## MODIFIED Requirements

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

## ADDED Requirements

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
