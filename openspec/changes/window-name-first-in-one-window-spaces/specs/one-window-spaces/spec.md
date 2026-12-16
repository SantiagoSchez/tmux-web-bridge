# Spec Delta

## Purpose

How the panel presents a space that has a single window, shown in the list as one row that is both: which name leads, in the list and in the open window's header.

## ADDED Requirements

### Requirement: The row of a one-window space leads with the window's name

The row of a space with a single window, shown as one row, SHALL show the window's name in the large place, with the mark of a pinned name when the window has one. In the detailed list the space's name SHALL start the row's second line, before the branch, worktree or folder, so a long window name never hides it. In the condensed list, which has no second line, it SHALL lead the small line after the window's name. When both names are equal, the name SHALL show once, in the large place.

#### Scenario: A window named apart from its space

- **GIVEN** the detailed list, and the space «shop» with a single window titled «Login en el móvil», whose active pane runs `claude` on the branch `feature/12-login`, shown as one row
- **WHEN** the list shows it
- **THEN** the row shows «Login en el móvil» in the large place with «claude» small after it, and «shop · feature/12-login» on its second line

#### Scenario: A long window name in a narrow list

- **GIVEN** the detailed list on a phone 390 px wide, and the space «shop» with a single window titled «Revisar el login de la app en el móvil», shown as one row
- **WHEN** the list shows it
- **THEN** the window's name fills the first line, cut with «…» if it does not fit, and «shop» still shows at the start of the second line

#### Scenario: A window with the space's name

- **GIVEN** the detailed list, and the space «shop» with a single window also named «shop», whose active pane runs `zsh` in `~/work/shop`, shown as one row
- **WHEN** the list shows it
- **THEN** the row shows «shop» once, in the large place, «zsh» small after it, and only the folder on its second line

#### Scenario: A name set by hand

- **GIVEN** the space «shop» with a single window renamed by hand to «deploy», shown as one row
- **WHEN** the list shows it
- **THEN** «deploy» shows in the large place with the mark of a pinned name, and «shop» shows as the space's name

#### Scenario: The condensed list

- **GIVEN** the condensed list, and the space «shop» with a single window titled «Login», whose active pane runs `claude`, shown as one row
- **WHEN** the list shows it
- **THEN** the row shows «Login» and, small after it, «shop · claude»

### Requirement: The header of a one-window space's window leads with the window's name

When the window of a space with a single window, shown as one row, is open, its header SHALL show the window's name as its title, with the mark of a pinned name when it has one, and the space's name in the line under it, before the machine's name when the panel shows several machines. When the window and the space have the same name, the header SHALL show that name once, as its title.

#### Scenario: The header of a window named apart from its space

- **GIVEN** the panel shows several machines, and the space «shop» of «linux-box» has a single window titled «Login en el móvil»
- **WHEN** the owner opens that window
- **THEN** its header shows «Login en el móvil» as its title and «shop · linux-box» under it

#### Scenario: The header of a window with the space's name

- **GIVEN** the panel shows a single machine, and the space «shop» has a single window also named «shop»
- **WHEN** the owner opens that window
- **THEN** its header shows «shop» as its title and nothing of the names under it
