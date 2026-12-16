# one-window-spaces Specification

## Purpose

How the panel names a space that has a single window, shown in the list as one row that is both: which name leads, in the list, the open window's header, its menu and the palette, and where the other one goes.

## Requirements

### Requirement: A one-window space leads with the window's name unless tmux named it

For a space with a single window, shown as one row, the panel SHALL lead with the window's name, the other name being the space's. When tmux names the window on its own (its automatic renaming is on, whatever the name reads: the command, «[tmux]» while scrolled back, a dead pane's mark), the panel SHALL lead with the space's name, the other name being the window's. When both names are equal, the panel SHALL show the name once. A window's name set by hand SHALL carry the pinned mark.

#### Scenario: A window named apart from its space

- **GIVEN** the space «shop» with a single window titled «Login en el móvil», whose active pane runs `claude`
- **WHEN** the panel names it
- **THEN** «Login en el móvil» leads and «shop» is the other name

#### Scenario: A shell named after its command

- **GIVEN** the space «shop» with a single window that tmux names on its own, now `zsh`, the command its active pane runs
- **WHEN** the panel names it
- **THEN** «shop» leads and «zsh» is the other name

#### Scenario: A shell scrolled back

- **GIVEN** the space «shop» with a single window that tmux names on its own, now `[tmux]` because the owner scrolled its pane back
- **WHEN** the panel names it
- **THEN** «shop» leads and «[tmux]» is the other name

#### Scenario: A name set by hand that matches the command

- **GIVEN** the space «shop» with a single window renamed by hand to `htop`, whose active pane runs `htop`, so tmux no longer names it
- **WHEN** the panel names it
- **THEN** «htop» leads, with the mark of a pinned name, and «shop» is the other name

#### Scenario: A window with the space's name

- **GIVEN** the space «shop» with a single window also named «shop»
- **WHEN** the panel names it
- **THEN** «shop» leads and there is no other name

### Requirement: The row of a one-window space shows the other name where a long title cannot hide it

The row of a space with a single window SHALL show the leading name in the large place. In the detailed list the other name SHALL start the row's second line, before the branch, worktree or folder, so a long leading name never hides it; in the condensed list, which has no second line, it SHALL lead the small line after the leading name. The row SHALL not show the other name when it is a name tmux gave, since the small line already shows the command.

#### Scenario: A window named apart, in the detailed list

- **GIVEN** the detailed list, and the space «shop» with a single window titled «Login en el móvil», whose active pane runs `claude` on the branch `feature/12-login`
- **WHEN** the list shows it
- **THEN** the row shows «Login en el móvil» in the large place with «claude» small after it, and «shop · feature/12-login» on its second line

#### Scenario: A long window name in a narrow list

- **GIVEN** the detailed list on a phone 390 px wide, and the space «shop» with a single window titled «Revisar el login de la app en el móvil»
- **WHEN** the list shows it
- **THEN** the window's name fills the first line, cut with «…» if it does not fit, and «shop» still shows at the start of the second line

#### Scenario: A shell named after its command, in the list

- **GIVEN** the detailed list, and the space «shop» with a single window that tmux names on its own, now `zsh`, in `~/work/shop`
- **WHEN** the list shows it
- **THEN** the row shows «shop» in the large place with «zsh» small after it, once, and only the folder on its second line

#### Scenario: The condensed list

- **GIVEN** the condensed list, and the space «shop» with a single window titled «Login», whose active pane runs `claude`
- **WHEN** the list shows it
- **THEN** the row shows «Login» and, small after it, «shop · claude»

### Requirement: The other name and the branch share the second line

On the second line of a one-window space's row, the other name and the branch, worktree or folder SHALL both show whole while they fit. When they do not, each SHALL keep at least half of the room, the one that needs less SHALL leave the rest to the other, and what still does not fit SHALL be cut with «…».

#### Scenario: A short space's name beside a short branch

- **GIVEN** the detailed list, and the space «shop» with a single window titled «Login en el móvil», on the branch `main`
- **WHEN** the list shows it
- **THEN** the second line reads «shop · main» from its start, with the room left over at its end, not between the names

#### Scenario: A long space's name beside a short branch

- **GIVEN** the detailed list, and the space «blog-personal-de-recetas» with a single window titled «Login», on the branch `main`, the two not fitting together
- **WHEN** the list shows it
- **THEN** «main» shows whole and the space's name takes the rest of the line, cut with «…» at its end

#### Scenario: A space's name and a branch both long

- **GIVEN** the detailed list on a phone 390 px wide, and the space «recetas-del-blog-personal» with a single window titled «Login», on the branch `feature/123-revisar-el-buscador-de-recetas`
- **WHEN** the list shows it
- **THEN** each takes about half of the line, both cut with «…»

#### Scenario: A short space's name beside a long folder

- **GIVEN** the detailed list, and the space «notes» with a single window titled «Repaso de notas», in a folder too long for the line
- **WHEN** the list shows it
- **THEN** «notes» shows whole and the folder takes the rest, cut at its start

### Requirement: The open window of a one-window space leads with the same name

When the window of a space with a single window is open, its header SHALL show the leading name as its title and the other name under it, before the machine's name when the panel shows several machines. The «tmux» tab's tooltip SHALL show the window's name.

#### Scenario: The header with several machines

- **GIVEN** the panel shows several machines, and the space «shop» of «linux-box» has a single window titled «Login en el móvil»
- **WHEN** the owner opens that window
- **THEN** its header shows «Login en el móvil» as its title and «shop · linux-box» under it

#### Scenario: The header of a window with the space's name

- **GIVEN** the panel shows a single machine, and the space «shop» has a single window also named «shop»
- **WHEN** the owner opens that window
- **THEN** its header shows «shop» as its title and nothing of the names under it

#### Scenario: The header of a shell named after its command

- **GIVEN** the panel shows a single machine, and the space «shop» has a single window that tmux names on its own, now `zsh`
- **WHEN** the owner opens that window
- **THEN** its header shows «shop» as its title and «zsh» under it

#### Scenario: The tooltip of the «tmux» tab

- **GIVEN** the window «Login en el móvil», the only one of the space «shop», open with a file's tab besides its own
- **WHEN** the owner rests the mouse on the «tmux» tab
- **THEN** its tooltip shows «Login en el móvil»

### Requirement: The menu and the palette name a one-window space as its row does

The menu «⋯» of the window of a space with a single window SHALL be titled with the leading name and give the other name, and the machine's when the panel shows several machines, as its subtitle. The palette SHALL show the leading name as the entry's title and the other name first in its small line, unless it is the window's name tmux gave.

#### Scenario: The window's menu

- **GIVEN** the panel shows a single machine, and the space «shop» has a single window titled «Login en el móvil»
- **WHEN** the owner opens its menu «⋯» from the list or from the header
- **THEN** the menu is titled «Login en el móvil», with «shop» as its subtitle

#### Scenario: The palette

- **GIVEN** the panel shows a single machine, and the space «shop» has a single window titled «Login en el móvil», whose active pane runs `claude` in `~/work/shop`
- **WHEN** the owner opens the palette
- **THEN** its entry is titled «Login en el móvil», with «shop · claude · ~/work/shop» under it
