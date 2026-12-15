# Spec Delta

## ADDED Requirements

### Requirement: A folder whose space is open opens in a new window of that space

When «Nuevo espacio» opens a folder in a space and the machine already has a space named after that folder, it SHALL make no new space. It SHALL make a new window in the open space, in the folder, running the machine's command, and the panel SHALL open that window. It SHALL do so from the list, from «Abrir esta» and from «Nueva aquí…».

#### Scenario: Picking a folder whose space is open

- **GIVEN** «linux-box» with the loose folder «shop» of `~/work/shop`, not a git repo, and the space «shop» open there with one window
- **WHEN** the owner picks «shop» in «Nuevo espacio» on «linux-box»
- **THEN** the space «shop» has a second window, in `~/work/shop`, running the machine's command
- **AND** the panel shows that new window, and no other space is made

#### Scenario: A git repo opened in the folder itself

- **GIVEN** `~/work/shop` is a git repo among the machine's folders, and the space «shop» is open
- **WHEN** the owner picks «shop» in «Nuevo espacio» and chooses to start Claude in the folder itself
- **THEN** a new window of «shop» opens in `~/work/shop`, running the machine's command

#### Scenario: «Abrir esta» on a folder whose space is open

- **GIVEN** the loose folder «dotfiles» of `~/dotfiles` among the machine's folders, and the space «dotfiles» open
- **WHEN** the owner browses to `~/dotfiles` in «Otra carpeta» and presses «Abrir esta»
- **THEN** a new window of «dotfiles» opens in `~/dotfiles`, and the machine's folders are unchanged

#### Scenario: «Nueva aquí…» on a name whose space is open

- **GIVEN** the folder «proyectos» of `~/proyectos` with subfolders, `~/proyectos/blog` on the disk, and the space «blog» open
- **WHEN** the owner browses to `~/proyectos` in «Otra carpeta», presses «Nueva aquí…», types «blog» and presses «Crear y abrir»
- **THEN** a new window of «blog» opens in `~/proyectos/blog`, and no other space is made

#### Scenario: No space of that name open

- **GIVEN** the loose folder «shop» of `~/work/shop`, and no space «shop» open on the machine
- **WHEN** the owner picks «shop» in «Nuevo espacio»
- **THEN** the space «shop» is made in `~/work/shop`, running the machine's command, and the panel opens it
