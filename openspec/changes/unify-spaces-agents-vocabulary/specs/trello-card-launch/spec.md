# Spec Delta

## MODIFIED Requirements

### Requirement: Launches without a card do not change

A launch that carries neither a card nor a GitHub issue (a new worktree from «Nuevo espacio» or «Nuevo agente», or a run of an automation) SHALL give its agent the prompt alone.

#### Scenario: A launch without a card

- **GIVEN** «Nuevo agente» of «Local · demo» starting Claude in the new worktree «feature/12-tests» with the prompt «revisa los tests»
- **WHEN** it launches
- **THEN** the agent's prompt is «revisa los tests» alone
