# Spec Delta

## ADDED Requirements

### Requirement: Copilot CLI's worktree is prepared by the hub

A launch of Copilot CLI in a new worktree SHALL start `copilot` inside that worktree as a launch of Antigravity starts `agy` in one: made by the hub from the chosen base, with the same branch name, place and preparation a Claude Code launch gets on that machine, or by the repository's worktree hook, run in the task's window. When the hook fails, the window SHALL show its error and `copilot` SHALL not start.

#### Scenario: A repository without a worktree hook

- **GIVEN** a repository on `dev-box` with no worktree hook
- **WHEN** a task with the prompt «arregla el login» is launched with Copilot CLI in worktree `fix-login` with base `master`
- **THEN** the hub creates the worktree under the repository's `.claude/worktrees/`, its branch `fix-login` starting at `origin/master`, and types `cd` into it followed by the line that starts Copilot CLI with the prompt

#### Scenario: A repository with a worktree hook

- **GIVEN** a repository whose settings have a worktree hook
- **WHEN** a task is launched with Copilot CLI in worktree `feature/14-login`
- **THEN** a new window runs the hook, and `copilot` starts in the folder the hook printed
