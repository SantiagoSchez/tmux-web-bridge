## ADDED Requirements

### Requirement: The kit installs the extension's helper

A machine with the extension turned on in «Ajustes › Extensión» SHALL get, with its kit, the extension's native messaging helper, registered for each Chromium browser (Chrome, Chromium, Brave, Edge) that has a profile on it, and for the twb extension only. An update with nothing new SHALL rewrite nothing. Turning the extension off, or uninstalling the kit, SHALL remove it from every browser.

#### Scenario: Turned on in a machine with Chrome and Brave

- **GIVEN** a machine with Chrome and Brave profiles and no Chromium or Edge
- **WHEN** the owner turns the extension on for it in «Ajustes › Extensión»
- **THEN** its kit registers the helper for Chrome and Brave, and for no other browser

#### Scenario: An update with nothing new

- **GIVEN** a machine whose helper is already registered
- **WHEN** its kit updates to the same release again
- **THEN** the helper's registration is left as it was and the kit reports no change for it

#### Scenario: Turned off

- **GIVEN** a machine with the helper registered for Chrome
- **WHEN** the owner turns the extension off for it in «Ajustes › Extensión»
- **THEN** the helper is no longer registered in any browser of that machine

#### Scenario: Kit uninstalled

- **GIVEN** a machine with the helper registered for Chrome
- **WHEN** the owner uninstalls its kit from the panel
- **THEN** the helper is no longer registered in any browser of that machine

### Requirement: The extension serves «Abrir carpeta» only to the panel

The extension SHALL tell the panel, in the browser where it runs, whether its helper answers, and SHALL pass «Abrir carpeta» requests to the helper only from pages of the panel's origin set in its options. A page of any other origin SHALL get no answer and SHALL open nothing.

#### Scenario: The panel with a helper that answers

- **GIVEN** the extension with the panel's address in its options and a helper that answers
- **WHEN** the owner opens the panel in that browser
- **THEN** the panel's «Abrir carpeta» opens folders on this computer

#### Scenario: Another site asks

- **GIVEN** the extension with the panel's address in its options and a helper that answers
- **WHEN** a page of another origin posts an «Abrir carpeta» request
- **THEN** the extension does not answer it and no folder opens

### Requirement: The options page says whether the helper answers

The extension's options page SHALL say whether «Abrir carpeta» can open folders on this computer: that the helper answers, or that it does not and the extension has to be turned on for this machine in «Ajustes › Extensión» with an up-to-date kit.

#### Scenario: A computer without the helper

- **GIVEN** the extension loaded on a computer whose kit has not installed its helper
- **WHEN** the owner opens the extension's options
- **THEN** they say that folders open on the file's machine, and that turning the extension on for this machine in «Ajustes › Extensión», with an up-to-date kit, opens them here
