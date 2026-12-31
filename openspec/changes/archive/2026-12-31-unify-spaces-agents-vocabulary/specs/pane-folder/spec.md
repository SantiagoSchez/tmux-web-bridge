# Spec Delta

## MODIFIED Requirements

### Requirement: Claude's folder holds until Claude's session ends

Claude's folder SHALL stop being the pane's folder when Claude Code's session ends in it, or when the pane is reloaded («Recargar agente»): from then on the pane's folder SHALL be the one tmux reports, until a Claude Code starts in the pane again (the one a reload resumes included) and reports its own. A Claude Code that stops without ending its session (killed, or crashed) SHALL leave its last folder as the pane's until then.

#### Scenario: Claude ends and the shell stays

- **GIVEN** the pane of window 1 «claude» of «Local · shop», with Claude Code in the worktree «feature-12-login» and the shell that started it in `~/Proyectos/shop`
- **WHEN** Claude Code ends and the shell takes the pane back
- **THEN** the window shows the branch «main» again, and its details show the folder `~/Proyectos/shop`

#### Scenario: Claude is killed without ending its session

- **GIVEN** the pane of window 1 «claude» of «Local · shop», with Claude Code in the worktree «feature-12-login» and the shell that started it in `~/Proyectos/shop`
- **WHEN** Claude Code's process is killed, so its session never ends, and the shell takes the pane back
- **THEN** the window keeps showing the worktree «feature-12-login» until the owner reloads it with «Recargar agente»; the reload drops that folder, and the window then shows the folder the resumed Claude Code reports, or the shell's folder `~/Proyectos/shop` and the branch «main» while no Claude Code runs in it
