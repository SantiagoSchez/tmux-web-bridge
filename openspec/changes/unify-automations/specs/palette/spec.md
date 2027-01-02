## RENAMED Requirements

- FROM: `### Requirement: «Acciones» runs an automation`
- TO: `### Requirement: «Acciones» runs and creates automations`

## MODIFIED Requirements

### Requirement: «Acciones» runs and creates automations

«Acciones» SHALL list «Ejecutar «‹name›»» for each automation that is not finished. Choosing it SHALL ask to confirm, and confirming SHALL run it and say the result as «Ejecutar ahora» does in the tab «Automatizaciones». «Acciones» SHALL also list «Nueva automatización», which opens its form, and «Ver las automatizaciones», which shows that tab of the right column.

#### Scenario: Running one

- **GIVEN** an automation «Repaso diario»
- **WHEN** the owner chooses «Ejecutar «Repaso diario»» and confirms
- **THEN** the automation runs and the panel says «Repaso diario» was launched

#### Scenario: The automations cannot be read

- **GIVEN** a panel that has not received the list of automations from the hub yet
- **WHEN** the owner opens «Acciones»
- **THEN** every other action shows and works

#### Scenario: Creating one

- **GIVEN** the palette open on «Acciones»
- **WHEN** the owner chooses «Nueva automatización»
- **THEN** the form of a new automation opens

#### Scenario: Seeing them with the column folded

- **GIVEN** a wide screen with the right column folded
- **WHEN** the owner chooses «Ver las automatizaciones»
- **THEN** the column unfolds on «Automatizaciones»
