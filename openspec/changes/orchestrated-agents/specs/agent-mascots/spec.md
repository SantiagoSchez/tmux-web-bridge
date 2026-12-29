## MODIFIED Requirements

### Requirement: The side tree's window rows put the number in a corner

The side tree's rows of windows and one-window spaces SHALL show their number over the top-left corner of the mascot, which starts the row behind it in a square box, clear of the item's edge and of the current window's bar, covering none of the mascot's marks, without making the row taller. A lone number SHALL sit in a small translucent square rounded like the item's corner; a window's whole number («2.1»), in a wider, nearly opaque label. A space's header SHALL show a lone number's square.

#### Scenario: A window row of a busy Claude Code

- **GIVEN** space 1 «shop» with windows 1 and 2, and window 2 runs Claude Code in state busy
- **WHEN** the owner looks at the side tree
- **THEN** window 2's row starts with Claude Code's mascot, in a square box, and «1.2» shows in a nearly opaque label over the mascot's top-left corner

#### Scenario: A one-window space

- **GIVEN** space 3 «api» with a single window whose `agy` is idle
- **WHEN** the owner looks at the side tree
- **THEN** the space's row shows «3» in a small translucent square at its top-left corner, and Antigravity's mascot asleep beside the name

#### Scenario: A two-digit number

- **GIVEN** window 10 of space 12 runs Claude Code in state attention
- **WHEN** the owner looks at the side tree, normal or compact
- **THEN** the label with «12.10» covers part of the top of the mascot but not the bubble of its «!», at the mascot's top right

#### Scenario: A space's header

- **GIVEN** space 2 «shop» with windows 1 and 2
- **WHEN** the owner looks at the side tree
- **THEN** the space's header shows «2» in a square the size of the one a one-window space's row shows

#### Scenario: The current window

- **GIVEN** the owner has window 1 of space 2 open, so its row carries the current window's bar on its left edge
- **WHEN** the owner looks at the side tree
- **THEN** the label with «2.1» sits clear of the bar and of the row's rounded edge

#### Scenario: A throwaway window

- **GIVEN** window 4 of space 2 is a throwaway window, drawn with a dashed outline inside its row
- **WHEN** the owner looks at the side tree
- **THEN** the label with «2.4» shows above the outline, which crosses none of its digits
