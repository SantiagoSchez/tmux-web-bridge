# Spec Delta

## ADDED Requirements

### Requirement: A change in one tab keeps those made in the others

When the owner changes a setting of the device in one tab of the web app, the browser SHALL keep the settings changed meanwhile in its other tabs. For each setting, the last change made in any tab SHALL be the one kept.

#### Scenario: A tab open since before the change

- **GIVEN** two tabs of the web app open in one browser
- **WHEN** the owner chooses the light theme in the first one, and then folds «Máquinas» in the second one
- **THEN** a tab opened afterwards shows the light theme and «Máquinas» folded
