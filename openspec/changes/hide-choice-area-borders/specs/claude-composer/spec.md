## ADDED Requirements

### Requirement: The areas over a choice menu show only on hover or press

The areas that take a tap over a choice menu's options, its «Submit» or «Next» row and a question's tabs and arrows SHALL show no border and no background at rest, so the menu looks as Claude Code draws it. On a device whose pointer hovers, a hovered area SHALL show a faint tint without a border; a pressed area SHALL show a stronger tint. On a touch screen a tap SHALL leave no mark once the finger lifts. A focused area SHALL keep a visible focus outline.

#### Scenario: A question at rest on a computer

- **GIVEN** a computer and Claude Code asking a question with two options, a free-text option and the tabs «Plantilla», «Cierre» and «Submit»
- **WHEN** the pointer is outside the menu
- **THEN** no border and no tint shows over the options, the «Next» row or the tabs

#### Scenario: Hovering an option with the mouse

- **GIVEN** a computer and Claude Code asking permission with 1. Yes, 2. Yes, and don't ask again, 3. No
- **WHEN** the owner moves the pointer over «3. No»
- **THEN** «3. No» shows a faint tint without a border, and the other options show nothing

#### Scenario: A tap on a phone

- **GIVEN** a phone and Claude Code asking «¿Qué frutas te gustan?» with 1. [ ] Manzana, 2. [ ] Pera, 3. [ ] Uva
- **WHEN** the owner taps «1. [ ] Manzana» and lifts the finger
- **THEN** Manzana is checked and no tint or border stays over it

#### Scenario: Keyboard focus

- **GIVEN** a computer and a choice menu on screen
- **WHEN** an area takes the keyboard focus
- **THEN** that area shows a focus outline
