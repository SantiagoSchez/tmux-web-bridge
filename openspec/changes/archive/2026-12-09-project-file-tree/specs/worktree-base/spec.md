# Spec Delta

## MODIFIED Requirements

### Requirement: The picked branch lasts while the modal is open

The branch picked in «Ficheros cambiados» SHALL last while its tab stays open, also after opening a file's diff and going back to it, and SHALL NOT be remembered when «Ficheros cambiados» is opened again after its tab was closed.

#### Scenario: The choice lasts while the modal is open

- **GIVEN** «Ficheros cambiados» comparing with `master`, picked by the user
- **WHEN** the user opens a file's diff and goes back to the tab «Ficheros cambiados»
- **THEN** the list still compares with `master`

#### Scenario: The choice is not remembered

- **GIVEN** the user compared with `master` and closed the tab «Ficheros cambiados»
- **WHEN** the user opens «Ficheros cambiados» again in the same window
- **THEN** it compares with the branch the current one started from
