# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Settings › Estado makes and revokes the status token`
- TO: `### Requirement: Settings › Ruta de estado makes and revokes the status token`

## MODIFIED Requirements

### Requirement: Settings › Ruta de estado makes and revokes the status token

Settings SHALL have a section «Ruta de estado» that says whether a status token is active and since when. «Generar token» SHALL make one and show it once, with the route's address and an example request, each with a copy button. With a token active, «Generar otro» SHALL ask for confirmation and invalidate the previous one, and «Revocar» SHALL ask for confirmation and close the route at once.

#### Scenario: Generating the first token

- **GIVEN** the hub has no status token
- **WHEN** the owner opens Ajustes › Ruta de estado and taps «Generar token»
- **THEN** the section shows the token with «Copia el token ahora: no se volverá a mostrar.», the address of `GET /api/status` and an example request, and reopening the section shows only that a token is active since today

#### Scenario: Generating another token

- **GIVEN** a status token is active
- **WHEN** the owner taps «Generar otro» and confirms
- **THEN** the section shows the new token, and the previous one no longer opens the route

#### Scenario: Revoking the token

- **GIVEN** a status token is active
- **WHEN** the owner taps «Revocar» and confirms
- **THEN** the section says there is no token, and the route answers 401 to the token that was active
