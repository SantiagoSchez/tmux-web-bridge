# Spec Delta

## MODIFIED Requirements

### Requirement: Each row shows its icon and a short value

Each section's row SHALL show an icon and the section's name. «Apariencia» SHALL show the theme at its right («Oscuro», «Claro» or «Sistema»), «Máquinas» how many machines the hub has, «Mensajes entre agentes» how many permissions its page lists or «Ninguna», «OpenSpec» and «Dictado» «Activado» or «Desactivado», and «Acerca de twb» the hub's version, or «Nueva: <version>» while the update check is on and has found a newer release. The other rows SHALL show no value.

#### Scenario: The values of the rows

- **GIVEN** the light theme on this device, a hub with 3 machines, OpenSpec on, dictation off and the hub on version 1.42.2 with no newer release
- **WHEN** the owner opens «Ajustes»
- **THEN** «Apariencia» shows «Claro», «Máquinas» «3», «OpenSpec» «Activado», «Dictado» «Desactivado» and «Acerca de twb» «1.42.2»

#### Scenario: A newer release

- **GIVEN** the hub on version 1.42.2 and release 1.43.0 out
- **WHEN** the owner opens «Ajustes»
- **THEN** «Acerca de twb» shows «Nueva: 1.43.0»

#### Scenario: A newer release with the check off

- **GIVEN** the hub on version 1.42.2, whose check found release 1.43.0 before the owner turned «Buscar actualizaciones» off
- **WHEN** the owner opens «Ajustes»
- **THEN** «Acerca de twb» shows «1.42.2»

#### Scenario: The permissions between agents

- **GIVEN** two spaces allowed to message each other and one orchestrator with the team permission
- **WHEN** the owner opens «Ajustes»
- **THEN** «Mensajes entre agentes» shows «2»
