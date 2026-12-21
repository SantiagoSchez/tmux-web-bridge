# Spec Delta

## MODIFIED Requirements

### Requirement: The graph scrolls and zooms with buttons

A graph SHALL scroll both ways when it does not fit, each lane's name whole and in view while it scrolls sideways. Buttons SHALL zoom out, zoom in, set 100 % and fit the graph to the width, from 25 % to 200 %, showing the zoom, in a row of their own above the graph that covers no part of it; a graph wider than the tab at 25 % SHALL fit at 25 % and scroll sideways. The zoom SHALL last while the tab is open.

#### Scenario: Fitting a wide graph on a computer

- **GIVEN** the graph of a change with twelve groups open on a computer, in a tab 1100 px wide
- **WHEN** the owner presses «Ajustar»
- **THEN** the whole graph fits the tab's width and the zoom shows its percentage

#### Scenario: Fitting a wide graph on a phone

- **GIVEN** the graph of a change with twelve groups open on a phone
- **WHEN** the owner presses «Ajustar»
- **THEN** the zoom shows 25 % and the graph's start shows, the rest reachable by scrolling sideways

#### Scenario: Back to 100 %

- **GIVEN** a graph zoomed to 40 %
- **WHEN** the owner presses «100 %»
- **THEN** the zoom shows 100 %

#### Scenario: Lane names at a small zoom

- **GIVEN** a graph at 25 % whose lane «Implementación» holds one row of groups
- **WHEN** the owner scrolls it sideways
- **THEN** «Implementación» shows whole, with no «…», at the left of its lane

#### Scenario: The buttons cover no node

- **GIVEN** a graph at 100 % taller and wider than its box, on a phone or on a computer
- **WHEN** the owner scrolls it to its bottom right end
- **THEN** its last nodes show whole and can be tapped, with the zoom buttons above the graph

#### Scenario: The buttons beside an open node

- **GIVEN** a graph that fills the tab on a phone
- **WHEN** the owner taps a node and its details open over the tab's lower half
- **THEN** the zoom buttons stay in view above the graph

### Requirement: The zoom works inside a box of fixed size

An expanded graph's box SHALL be as tall as the graph at 100 %, at most as tall as the tab below its row's head and its zoom buttons, and SHALL keep that size at any zoom. The zoom SHALL scale the nodes, the edges and the lanes inside the box, and each lane's name SHALL keep its size.

#### Scenario: A tall graph fills the tab

- **GIVEN** the tab «Cambios» with the row of «show-progress» expanded at the top of the tab, its graph at 100 % taller than the tab
- **WHEN** the tab shows
- **THEN** the graph's box reaches the bottom of the tab, with its zoom buttons in view, and its lower part is reached by scrolling the graph

#### Scenario: Zooming out keeps the box

- **GIVEN** the graph of «show-progress» expanded at 100 %, its box 640 px tall
- **WHEN** the owner presses «Ajustar» and the zoom goes to 25 %
- **THEN** the box stays 640 px tall, the lanes and their nodes shrink inside it, and each lane's name keeps its size

#### Scenario: Zooming in keeps the lane names

- **GIVEN** the same graph at 100 %
- **WHEN** the owner zooms it to 200 %
- **THEN** the nodes and the lanes double, the box keeps its height, and each lane's name keeps its size at the left of its lane
