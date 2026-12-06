# pane-folder Specification

## Purpose

Which folder the panel takes as a pane's folder, the one its worktree, branch, OpenSpec changes, details and relative links follow: Claude Code's own folder while it runs in the pane, tmux's otherwise.

## Requirements

### Requirement: A pane running Claude Code takes Claude's folder

While Claude Code runs in a pane of a machine whose host kit publishes Claude's folder, the panel SHALL take that folder as the pane's folder, whatever folder tmux reports for the pane. The pane's worktree or branch, its active OpenSpec changes, the folder in its details and the folder its relative paths resolve against SHALL all follow it.

#### Scenario: Claude enters a worktree from a shell without job control

- **GIVEN** window 1 «claude» of «Local · shop», whose pane was started with `zsh -c 'claude; exec zsh'` in `~/Proyectos/shop` on the branch «main», so tmux reports `~/Proyectos/shop` for it
- **WHEN** Claude Code in it enters the worktree «feature-12-login» at `~/Proyectos/shop/.claude/worktrees/feature-12-login`
- **THEN** within a few seconds the window shows the worktree «feature-12-login» instead of the branch «main», and its details show the folder `~/Proyectos/shop/.claude/worktrees/feature-12-login`

#### Scenario: The worktree's OpenSpec changes

- **GIVEN** that same pane, with Claude Code in the worktree «feature-12-login», whose repository has the active change «add-login» and whose main folder has none
- **WHEN** the panel shows the window's details
- **THEN** they list the change «add-login»

#### Scenario: A relative path printed by Claude

- **GIVEN** that same pane, with Claude Code in the worktree «feature-12-login», printing `src/login.ts`, a file that exists only in the worktree
- **WHEN** the owner opens that path from the terminal
- **THEN** the panel opens `~/Proyectos/shop/.claude/worktrees/feature-12-login/src/login.ts`

#### Scenario: A subagent works in another worktree

- **GIVEN** window 1 «claude» of «Local · shop», with Claude Code in `~/Proyectos/shop` on the branch «main»
- **WHEN** a subagent of that Claude Code works in its own worktree «agent-a1» at `~/Proyectos/shop/.claude/worktrees/agent-a1`
- **THEN** the window keeps showing the branch «main» and the folder `~/Proyectos/shop`, the main session's

### Requirement: Claude's folder holds until Claude's session ends

Claude's folder SHALL stop being the pane's folder when Claude Code's session ends in it, or when the pane is reloaded («Recargar ventana»): from then on the pane's folder SHALL be the one tmux reports, until a Claude Code starts in the pane again (the one a reload resumes included) and reports its own. A Claude Code that stops without ending its session (killed, or crashed) SHALL leave its last folder as the pane's until then.

#### Scenario: Claude ends and the shell stays

- **GIVEN** the pane of window 1 «claude» of «Local · shop», with Claude Code in the worktree «feature-12-login» and the shell that started it in `~/Proyectos/shop`
- **WHEN** Claude Code ends and the shell takes the pane back
- **THEN** the window shows the branch «main» again, and its details show the folder `~/Proyectos/shop`

#### Scenario: Claude is killed without ending its session

- **GIVEN** the pane of window 1 «claude» of «Local · shop», with Claude Code in the worktree «feature-12-login» and the shell that started it in `~/Proyectos/shop`
- **WHEN** Claude Code's process is killed, so its session never ends, and the shell takes the pane back
- **THEN** the window keeps showing the worktree «feature-12-login» until the owner reloads it with «Recargar ventana»; the reload drops that folder, and the window then shows the folder the resumed Claude Code reports, or the shell's folder `~/Proyectos/shop` and the branch «main» while no Claude Code runs in it

### Requirement: A pane without Claude's folder keeps tmux's

A pane without Claude Code, and a pane of a machine whose host kit does not publish Claude's folder, SHALL keep the folder tmux reports for it, as before this change.

#### Scenario: A plain shell

- **GIVEN** window 2 «shell» of «Local · shop», with one pane running `zsh` in `~/Proyectos/shop/web`
- **WHEN** the panel shows the window
- **THEN** its folder is `~/Proyectos/shop/web`

#### Scenario: A machine with an older kit

- **GIVEN** a machine whose host kit predates this change, with Claude Code running in a pane that tmux reports in `~/Proyectos/shop`
- **WHEN** the panel shows that pane
- **THEN** its folder is `~/Proyectos/shop`, as tmux reports
