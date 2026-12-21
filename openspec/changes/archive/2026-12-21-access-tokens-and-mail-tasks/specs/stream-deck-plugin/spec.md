# Spec Delta

## MODIFIED Requirements

### Requirement: The hub's address and token are set once for every key

The hub's address and an access token of «Ajustes › Tokens de acceso» (a read-only one is enough) SHALL be kept in the plugin's global settings, edited from the settings of any of its keys, and used by every key of the plugin. The token field SHALL hide what it holds, and the hint under it SHALL say where the token is made.

#### Scenario: Setting the hub on one key

- **GIVEN** the plugin has no hub set, and the owner has a «Tareas» key and a «Máquina» key
- **WHEN** the owner opens the settings of the «Tareas» key and enters the hub's address and the status token
- **THEN** both keys show what the hub answers, and the settings of the «Máquina» key show the same address

#### Scenario: Where the token is made

- **WHEN** the owner opens the settings of any key of the plugin
- **THEN** the hint says the token is made in the panel, in «Ajustes › Tokens de acceso», and that a read-only one is enough

### Requirement: The keys say when the hub cannot be read

Every key of the plugin SHALL say why it shows no status instead of looking at rest: «Configura el hub» when no address or token is set, «Token no válido» when the hub answers 401, and «Sin conexión» when the hub has not answered for 5 seconds. The keys SHALL go back to the status at the next good answer.

#### Scenario: A revoked token

- **GIVEN** the owner revokes the plugin's token in Ajustes › Tokens de acceso
- **WHEN** the plugin next asks the hub
- **THEN** every key of the plugin shows «Token no válido»

#### Scenario: The hub goes down

- **GIVEN** the keys show the hub's status
- **WHEN** the hub stops answering for 5 seconds
- **THEN** every key of the plugin shows «Sin conexión», and the status comes back at the first answer after the hub returns

#### Scenario: A plugin just installed

- **GIVEN** the plugin has no hub address or token
- **WHEN** the owner places any key of it
- **THEN** the key shows «Configura el hub»
