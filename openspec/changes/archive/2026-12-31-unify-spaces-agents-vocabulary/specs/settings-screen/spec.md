# Spec Delta

## MODIFIED Requirements

### Requirement: Each section's settings are in that section

«Máquinas» SHALL hold only the machines and «Conexión con las máquinas». The list's look and the machines' load SHALL be in «Apariencia»; the Claude accounts, their machines, the account switch, the status line's limits and the window titles in «Claude Code»; the Gemini accounts, the machines with agy and their warning thresholds in «Antigravity»; the hub's version and the update check in «Acerca de twb»; this device's notifications, with the quiet schedule, in «Notificaciones».

#### Scenario: The Claude Code section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Claude Code»
- **THEN** it shows «Cuentas de Claude», «Máquinas con Claude Code», «Cambio automático de cuenta», «Límites en la status line» and «Título de los agentes a partir del primer prompt», and «Máquinas» shows none of them

#### Scenario: The Antigravity section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Antigravity»
- **THEN** it shows «Cuentas de Gemini» with «Añadir una cuenta de Gemini», «Máquinas con agy», and «Aviso de límites» with the Gemini 5-hour and weekly thresholds

#### Scenario: The notifications section

- **GIVEN** «Ajustes» open on a device with notifications on
- **WHEN** the owner opens «Notificaciones»
- **THEN** it shows this device's notifications with «Enviar prueba» and «Silenciar mientras lo uso», and the quiet schedule

#### Scenario: The about section

- **GIVEN** a hub with the update check on
- **WHEN** the owner opens «Acerca de twb»
- **THEN** it shows the hub's version, with a link to its release notes when the release has them, and the «Buscar actualizaciones» switch
