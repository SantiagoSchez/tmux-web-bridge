# Spec Delta

## MODIFIED Requirements

### Requirement: Launches without a card do not change

A launch that carries neither a card nor a GitHub issue (a new worktree from «Nuevo espacio» or «Nueva ventana», or a run of an automation) SHALL type the prompt alone into its window, as before this change.

#### Scenario: A launch without a card

- **GIVEN** «Nueva ventana» of «Local · demo» starting Claude in the new worktree «feature/12-tests» with the prompt «revisa los tests»
- **WHEN** it launches
- **THEN** the text typed into the new window is «revisa los tests» alone
