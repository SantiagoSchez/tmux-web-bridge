# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The first screen's footer holds only the permissions choice`
- TO: `### Requirement: The first screen's footer holds only the launch choices`

## MODIFIED Requirements

### Requirement: The first screen's footer holds only the launch choices

The footer of the first screen of «Nuevo espacio» and «Nueva ventana» SHALL hold only the agent selector and «Saltarse los permisos», and only «Saltarse los permisos» on a machine whose «Comando al abrir» starts no agent. The repo, «Nuevo worktree», «Otra carpeta» and «Nueva carpeta» steps SHALL keep a footer of their own.

#### Scenario: The footer of «Nuevo espacio»

- **GIVEN** «Nuevo espacio» open on a machine with added folders, whose «Comando al abrir» is `claude`
- **WHEN** the owner looks at its footer
- **THEN** it shows the agent selector and «Saltarse los permisos», and no button

#### Scenario: The footer on a machine without an agent command

- **GIVEN** «Nuevo espacio» open on a machine whose «Comando al abrir» is `nvim`
- **WHEN** the owner looks at its footer
- **THEN** it shows «Saltarse los permisos» and no agent selector
