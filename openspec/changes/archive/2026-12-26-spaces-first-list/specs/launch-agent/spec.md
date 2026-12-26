# Spec Delta

## MODIFIED Requirements

### Requirement: The selector proposes the folder's last agent, else the machine's

The selector SHALL propose the agent last launched from this device in the dialog's folder; with no folder yet, the one last launched from it on that machine; else, the machine's default agent. With several machines and no folder chosen, the dialog SHALL follow «One agent selector serves several machines» of `new-space-dialog`. Choosing a folder in a form SHALL move the selector to its agent until the owner picks one by hand. Each device SHALL keep its own memory, as SHALL the extension.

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

### Requirement: A session dialog on a machine without an agent command shows no selector

«Nuevo espacio», «Nueva ventana», the repo step, «Otra carpeta», «Nueva carpeta» and «Temporal» on a machine whose «Comando al abrir» starts no agent (another program, or empty for only the shell) SHALL show no agent selector and SHALL type that command as it is. While «Nuevo espacio» offers several machines, it SHALL show the selector if any of them starts an agent. «Nuevo worktree» and the task, automation and scheduled message forms SHALL always offer the selector.

#### Scenario: A machine that opens nvim

- **GIVEN** `dev-box`, whose «Comando al abrir» is `nvim`
- **WHEN** the owner opens «Nuevo espacio» and opens folder «shop»
- **THEN** the dialog shows no agent selector and the hub types `nvim`

#### Scenario: Several machines, one of them without an agent

- **GIVEN** «Nuevo espacio» open with `dev-box`, whose «Comando al abrir» is `nvim`, and `mac`, whose command is `claude`
- **WHEN** the owner opens folder «shop» of `dev-box`, which is not a git repository
- **THEN** the dialog shows the agent selector, and the hub types `nvim`
