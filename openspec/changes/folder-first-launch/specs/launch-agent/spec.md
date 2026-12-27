# Spec Delta

## MODIFIED Requirements

### Requirement: The selector proposes the folder's last agent, else the machine's

The selector SHALL propose the agent last launched from this device in the dialog's folder; with no folder yet, the one last launched on that machine; else the machine's default agent. With several machines and no folder, the panel SHALL follow «One agent selector serves several machines» of `new-space-dialog`, and the extension the first connected machine's default. Choosing a folder SHALL move the selector until the owner picks one. Each device, and the extension, SHALL keep its own memory.

#### Scenario: The folder's last agent

- **GIVEN** the owner launched Antigravity in `~/src/api` of `dev-box` from this phone
- **WHEN** the owner opens the repo step of «Nuevo espacio» on `~/src/api` from this phone
- **THEN** the selector proposes Antigravity

#### Scenario: Another device

- **GIVEN** the owner launched Antigravity in `~/src/api` of `dev-box` from this phone, and never launched there from the computer
- **WHEN** the owner opens the repo step on `~/src/api` from the computer
- **THEN** the selector proposes the machine's default agent

#### Scenario: A folder chosen in the task form

- **GIVEN** the task form with Claude Code proposed, and the owner launched Antigravity in folder «api» from this device before
- **WHEN** the owner picks folder «api» in the form, without having touched the selector
- **THEN** the selector moves to Antigravity

#### Scenario: Several machines and no folder chosen

- **GIVEN** «Nuevo espacio» open with `dev-box`, where Claude Code was launched last, and `mac`, where Antigravity was, and a window of `mac` open
- **WHEN** the owner looks at the selector, and then opens the repo step on a folder of `dev-box` where Claude Code was launched last
- **THEN** the selector shows Antigravity first, and Claude Code in the repo step

#### Scenario: A form with no folder chosen

- **GIVEN** `dev-box`, where Claude Code was launched last, and `mac`, where Antigravity was, and a window of `mac` open
- **WHEN** the owner opens the form of a new automation, and then chooses a folder of `dev-box` where Claude Code was launched last
- **THEN** the selector shows Antigravity first, and Claude Code once the folder is chosen

#### Scenario: The extension with no folder chosen

- **GIVEN** the extension's dialog with nothing remembered, and `mac`, the first connected machine, whose «Comando al abrir» is `agy`
- **WHEN** the owner looks at the agent before choosing a folder
- **THEN** it shows Antigravity
