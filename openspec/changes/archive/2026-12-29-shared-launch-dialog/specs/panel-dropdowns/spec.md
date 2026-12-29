# panel-dropdowns Delta

## ADDED Requirements

### Requirement: What an option adds to its name stands at the right

With a mouse, what an option of the list says after its name (the machines that have a folder, a machine's tasks in course) SHALL show at the right of its row, apart from the name and in line with that of the other options, and neither SHALL be cut. The closed drop-down SHALL show it at its right too, with a mouse and on a touch screen, in one line where a long text ends in «…». A machine with no room left SHALL show its count in the warning colour in both.

#### Scenario: The folders with a mouse

- **GIVEN** the task form open on a computer, with «shop» on two machines and «blog» only on «linux-box»
- **WHEN** the owner opens the folder drop-down
- **THEN** «shop» and «blog» stand at the left of their rows, and «2 máquinas» and «linux-box» end at the same point at the right, before the place of the tick
- **AND** no «·» joins them

#### Scenario: The closed drop-down

- **GIVEN** the task form open, with «shop» chosen, on two machines
- **WHEN** the owner looks at the folder and machine drop-downs, closed
- **THEN** «shop» and «linux-box» show at the left, and «2 máquinas» and «3/10 en curso» at the right, beside the arrow

#### Scenario: A long name with a mouse

- **GIVEN** a folder whose name and machine do not fit in one row of the list
- **WHEN** the owner opens the folder drop-down with a mouse
- **THEN** both show whole, each going on in more lines on its own side

#### Scenario: A long name in the closed drop-down

- **GIVEN** the dialog on a phone 360 px wide, with a folder of a long name that only a machine of a long name has
- **WHEN** the owner chooses it
- **THEN** the closed drop-down keeps one line, each text ends in «…» on its own side, and neither covers the other nor the arrow

#### Scenario: A machine over its limit with a mouse

- **GIVEN** «linux-box» with 12 tasks in course of 10
- **WHEN** the owner opens the machine drop-down with a mouse and chooses «linux-box»
- **THEN** «12/10 en curso» shows in the warning colour at the right, in the list and in the closed drop-down

#### Scenario: An option with only a name

- **GIVEN** the agent selector, whose options say nothing after their names
- **WHEN** the owner opens it with a mouse
- **THEN** each option shows its name and its mascot at the left, as before, and nothing at the right but the tick of the chosen one
