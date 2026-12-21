# Spec Delta

## ADDED Requirements

### Requirement: Only an access token opens the status route

`GET /api/status` SHALL answer 401 with a Spanish `error` unless its `Authorization` header is `Bearer <token>` with an active access token of «Ajustes › Tokens de acceso», read-only or read-write, in every authentication mode of the hub. A password session, a Tailscale identity or a revoked token SHALL NOT open it. In this spec, «the status token» is any such access token.

#### Scenario: No token

- **WHEN** a client asks `GET /api/status` without an `Authorization` header, from the panel with a password session
- **THEN** the hub answers 401

#### Scenario: A read-write token

- **GIVEN** the read-write token «Extensión de Chrome» is active
- **WHEN** a client asks `GET /api/status` with it
- **THEN** the hub answers 200 with the status

#### Scenario: A revoked token

- **GIVEN** the owner made a read-only token and then revoked it
- **WHEN** a client asks `GET /api/status` with it
- **THEN** the hub answers 401

## REMOVED Requirements

### Requirement: Only the status token opens the status route

**Reason**: The single status token is gone, and the extension's token now opens the status route too.
**Migration**: «Only an access token opens the status route», above.

### Requirement: The status token opens nothing else

**Reason**: The single status token is gone; what each access token opens is in `access-tokens`.
**Migration**: «A read-only token opens the status route and the extension's reads» and «An access token opens nothing of the panel» of `access-tokens`. The status token of an earlier release becomes the read-only token «Ruta de estado».

### Requirement: The hub keeps only the status token's hash

**Reason**: Every access token is kept the same way, in one file.
**Migration**: «The hub keeps only each token's hash» and «The single tokens of earlier releases move into the list» of `access-tokens`.

### Requirement: Settings › Ruta de estado makes and revokes the status token

**Reason**: «Ajustes › Tokens de acceso» replaces «Ajustes › Ruta de estado», with any number of named tokens.
**Migration**: «The owner makes named tokens with a permission», «A new token comes with what its client needs» and «Each token is revoked on its own» of `access-tokens`.
