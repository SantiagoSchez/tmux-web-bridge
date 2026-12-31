# Spec Delta

## ADDED Requirements

### Requirement: A change in one tab keeps those made in the others

When the owner changes a setting of the device in one tab of the web app, the browser SHALL keep the settings changed meanwhile in its other tabs. For each setting, the last change made in any tab SHALL be the one kept. A change the browser refuses to store SHALL hold in its tab, and be stored with the next one made there.

#### Scenario: A tab open since before the change

- **GIVEN** two tabs of the web app open in one browser
- **WHEN** the owner chooses the light theme in the first one, and then folds «Máquinas» in the second one
- **THEN** a tab opened afterwards shows the light theme and «Máquinas» folded

#### Scenario: The browser refuses to store a change

- **GIVEN** two tabs of the web app open in one browser with «Silenciar mientras lo uso» on, and no room left in the browser's storage
- **WHEN** the owner turns it off in the first one, which cannot store it, and then, with room again, chooses the light theme in the second one
- **THEN** the first one still shows the switch off and does not tell the hub that the owner is there
