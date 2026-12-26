# Spec Delta

## MODIFIED Requirements

### Requirement: «Acciones» lists the panel's actions

«Acciones» SHALL list, and run when chosen: one «Nuevo espacio», whatever the number of machines, while one is connected, «Nota rápida», «Vista de ventanas», «Actividad», «Tareas», one «Ajustes › …» per settings section and, on a computer, «Plegar la lista» and «Plegar los scratchpads». With a window open it SHALL also list «Nueva ventana en este espacio», «Ficheros cambiados» and «Explorar la carpeta de la ventana». An action with a shortcut SHALL show it.

#### Scenario: A settings section

- **GIVEN** the search open on «Acciones»
- **WHEN** the owner types «atajos» and chooses «Ajustes › Atajos»
- **THEN** the search closes and the settings open on «Atajos»

#### Scenario: The shortcut of an action

- **GIVEN** the shortcut of the quick note changed to Ctrl+Shift+N in the settings
- **WHEN** the owner looks at «Nota rápida» in «Acciones»
- **THEN** it shows Ctrl+Shift+N

#### Scenario: On a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner opens «Acciones»
- **THEN** «Plegar la lista» and «Plegar los scratchpads» are not there

#### Scenario: Several machines

- **GIVEN** two connected machines, `linux-box` and `mac-mini`, and no window open
- **WHEN** the owner types «nuevo espacio» in «Acciones»
- **THEN** it offers a single «Nuevo espacio», and choosing it opens the dialog with the folders of both machines
