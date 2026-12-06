# side-columns Specification

## Purpose

On a wide screen, lets the owner choose how wide the list on the left and the scratchpads on the right are, by dragging their inner edge or with the keyboard, and keeps that width on each device.

## Requirements

### Requirement: Dragging a side column's inner edge changes its width

On a wide screen, the list SHALL have a draggable edge on its right side and the scratchpads on their left side. Dragging an edge with the mouse SHALL change that column's width as the pointer moves, so that the edge follows the pointer, between 240 px and 600 px. The column's default width SHALL be 340 px for the list and 320 px for the scratchpads. Phones and narrow screens SHALL have no such edge.

#### Scenario: Widening the list

- **GIVEN** a wide screen with the list unfolded at 340 px
- **WHEN** the owner drags the list's right edge 100 px to the right
- **THEN** the list is 440 px wide and the window in the middle is 100 px narrower

#### Scenario: Narrowing the scratchpads

- **GIVEN** a wide screen with the scratchpads unfolded at 320 px
- **WHEN** the owner drags the scratchpads' left edge 50 px to the right
- **THEN** the scratchpads are 270 px wide

#### Scenario: The width stops at the maximum

- **GIVEN** a wide screen of 1920 px with the list at 340 px
- **WHEN** the owner drags the list's right edge to 900 px from the left of the screen
- **THEN** the list is 600 px wide

#### Scenario: A phone has no edge to drag

- **GIVEN** a phone
- **WHEN** the owner opens the list's drawer
- **THEN** the drawer has no draggable edge and keeps its width

### Requirement: The window in the middle keeps a minimum width

The window between the two side columns SHALL never be narrower than 240 px because of their widths: a drag SHALL stop where the middle would get narrower, and when the browser window shrinks, the side columns SHALL give up width before the middle goes under 240 px.

#### Scenario: A drag stops before squeezing the window

- **GIVEN** a wide screen of 1000 px with the list at 340 px and the scratchpads at 320 px
- **WHEN** the owner drags the list's right edge to 600 px from the left of the screen
- **THEN** the list stops at 440 px and the window in the middle is 240 px wide

#### Scenario: Shrinking the browser keeps the window visible

- **GIVEN** a wide screen with the list at 600 px and the scratchpads at 600 px
- **WHEN** the owner shrinks the browser window to 1000 px
- **THEN** the window in the middle is at least 240 px wide

### Requirement: Dragging below half the minimum folds the column

Dragging a side column's edge so that the column would be narrower than 120 px SHALL fold the column into its strip, the same folded state that the fold list and fold scratchpads shortcuts reach. Dragging between 120 px and 240 px SHALL keep the column at 240 px. Dragging the strip's edge outwards past 120 px SHALL unfold the column, at the width the pointer reaches and no less than 240 px.

#### Scenario: Folding the list by dragging

- **GIVEN** a wide screen with the list unfolded at 340 px
- **WHEN** the owner drags the list's right edge to 100 px from the left of the screen
- **THEN** the list folds into its strip, as ⌘B would fold it

#### Scenario: A drag just under the minimum does not fold

- **GIVEN** a wide screen with the scratchpads unfolded
- **WHEN** the owner drags the scratchpads' left edge so that they would be 200 px wide
- **THEN** the scratchpads stay unfolded at 240 px

#### Scenario: Unfolding the strip by dragging

- **GIVEN** a wide screen with the list folded into its strip
- **WHEN** the owner drags the strip's right edge to 400 px from the left of the screen
- **THEN** the list unfolds and is 400 px wide

### Requirement: The width is kept on each device

The width of each side column SHALL be kept on the device where it was set, and SHALL survive a reload of the panel. Folding and unfolding a column SHALL keep its width: unfolding with the button or the shortcut SHALL bring it back at the width it had. A device that never changed a width SHALL use the default.

#### Scenario: The width survives a reload

- **GIVEN** the list dragged to 420 px on a computer
- **WHEN** the owner reloads the panel on that computer
- **THEN** the list is 420 px wide

#### Scenario: Each device keeps its own width

- **GIVEN** the list dragged to 420 px on one computer and never changed on another
- **WHEN** the owner opens the panel on the other computer
- **THEN** the list is 340 px wide there

#### Scenario: Unfolding brings back the last width

- **GIVEN** the scratchpads dragged to 400 px and then folded with ⌘.
- **WHEN** the owner unfolds them with ⌘.
- **THEN** the scratchpads are 400 px wide

### Requirement: A double click on the edge restores the default width

A double click on a side column's edge SHALL bring that column back to its default width, unfolding it when it is folded, and SHALL leave the other column as it is.

#### Scenario: Restoring the list's width

- **GIVEN** the list at 520 px and the scratchpads at 400 px
- **WHEN** the owner double-clicks the list's right edge
- **THEN** the list is 340 px wide and the scratchpads stay at 400 px

#### Scenario: Double-clicking the strip's edge

- **GIVEN** the scratchpads folded into their strip, last at 450 px
- **WHEN** the owner double-clicks the strip's left edge
- **THEN** the scratchpads unfold at 320 px

### Requirement: The edge works with the keyboard

Each side column's edge SHALL be reachable with Tab and SHALL be announced as a vertical separator named «Ancho de la lista» or «Ancho de los scratchpads», with its width, minimum and maximum; a folded column SHALL be announced as folded, with the width it unfolds at. With the edge of an unfolded column focused, the arrow keys SHALL widen or narrow it by 16 px in the arrow's direction, within 240 px and 600 px and without folding it; on a folded column they SHALL do nothing.

#### Scenario: Widening the list with the keyboard

- **GIVEN** the list at 340 px and its edge focused
- **WHEN** the owner presses the right arrow
- **THEN** the list is 356 px wide

#### Scenario: Widening the scratchpads with the keyboard

- **GIVEN** the scratchpads at 320 px and their edge focused
- **WHEN** the owner presses the left arrow
- **THEN** the scratchpads are 336 px wide

#### Scenario: The keyboard does not fold

- **GIVEN** the list at 240 px and its edge focused
- **WHEN** the owner presses the left arrow
- **THEN** the list stays unfolded at 240 px

#### Scenario: The keyboard leaves a folded column alone

- **GIVEN** the list folded into its strip, last at 400 px, and the strip's edge focused
- **WHEN** the owner presses the right arrow
- **THEN** the list stays folded, and its edge is announced as folded, at 400 px when it unfolds

### Requirement: The terminal fits itself once the drag ends

While a side column's edge is being dragged, the open terminal SHALL keep its size, and SHALL fit itself to the room it has once the drag ends, so that the window's tmux session is resized once per drag.

#### Scenario: One resize per drag

- **GIVEN** a window open with its terminal on a wide screen
- **WHEN** the owner drags the list's edge slowly, stopping several times, and then releases it
- **THEN** the terminal fits the new width once, after the release
