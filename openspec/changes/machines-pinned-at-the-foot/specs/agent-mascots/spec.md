## MODIFIED Requirements

### Requirement: The space menu chooses its mascots' palette

The menu of a space, and the window menu of a space shown as one window, SHALL offer «Colores de las mascotas», with a line icon like the other entries', not an emoji. It SHALL open a dialog with the 20 palettes, each with its number, its name and every agent's mascot drawn in it, the current one marked as selected. The mascots of a palette SHALL stay inside its box. Choosing one SHALL apply it and close the dialog, and every device showing the space SHALL see it without reloading.

#### Scenario: Choosing a palette

- **GIVEN** space «web» of `dev-box` with palette 1
- **WHEN** the owner opens its menu, taps «Colores de las mascotas» and chooses «Limón»
- **THEN** the dialog closes and the mascots of «web» use palette 7

#### Scenario: The mascots fit in their boxes

- **GIVEN** the dialog on a computer, on a tablet or on a phone 320 px wide
- **WHEN** the owner looks at the palettes
- **THEN** the three mascots of each palette show whole inside its box, and none covers another palette's

#### Scenario: Another device sees it

- **GIVEN** two devices showing space «web»
- **WHEN** the owner chooses palette 12 on the first
- **THEN** the second shows the mascots of «web» with palette 12 without reloading

#### Scenario: A one-window space

- **GIVEN** a space with one window, shown as one window
- **WHEN** the owner opens that window's menu
- **THEN** it offers «Colores de las mascotas» next to «Renombrar espacio»

#### Scenario: A screen reader in the dialog

- **GIVEN** a screen reader and space «web» with palette 7
- **WHEN** the reader goes through the dialog's palettes
- **THEN** it reads each as «Paleta <n>: <name>», such as «Paleta 7: Limón», and that one as selected
