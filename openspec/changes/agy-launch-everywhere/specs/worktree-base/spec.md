# Spec Delta

## ADDED Requirements

### Requirement: Antigravity's worktree is prepared by the hub

A launch of Antigravity in a new worktree SHALL start `agy` inside that worktree, from the chosen base, with the same branch name, place and preparation a Claude Code launch gets on that machine. Without a worktree hook, the hub SHALL create the worktree as it does for Claude Code and type `cd` into it before `agy`.

#### Scenario: Repository without a hook

- **GIVEN** a repository without a worktree hook, whose base is `master`
- **WHEN** a task with the prompt «arregla el login» is launched with Antigravity in worktree `fix-login` with base `master`
- **THEN** the hub creates the worktree under the repository's `.claude/worktrees/`, its branch `fix-login` starting at `origin/master`, and types `cd` into it followed by `agy --mode auto -i` and the prompt

#### Scenario: An existing branch with the worktree's name

- **GIVEN** a repository without a worktree hook that already has the branch `fix-login`
- **WHEN** a task is launched with Antigravity in worktree `fix-login`
- **THEN** `agy` starts in the worktree of that branch, as Claude Code would

### Requirement: The worktree hook runs in Antigravity's window

With a worktree hook, a launch of Antigravity in a new worktree SHALL open its window and type there a line that runs that hook as Claude Code runs it (the worktree's name and the repository folder on its input), enters the folder the hook prints and starts `agy`. When a base is chosen, its branch SHALL be made first for the hook to reuse. When the hook fails, the window SHALL show its error and `agy` SHALL not start.

#### Scenario: Repository with a hook

- **GIVEN** a machine whose Claude Code has a hook that creates worktrees
- **WHEN** a task is launched with Antigravity in worktree `feature/14-login` with base `release/2.0`
- **THEN** a new window runs the hook, which creates the worktree from the branch `feature/14-login` made at `origin/release/2.0`, and `agy` starts in the folder the hook printed

#### Scenario: The hook fails

- **GIVEN** a machine whose worktree hook fails for worktree `feature/14-login`
- **WHEN** a task is launched there with Antigravity in that worktree
- **THEN** the task's window shows the hook's error and stays at the shell, and `agy` does not start

#### Scenario: A hook of a plugin

- **GIVEN** a machine whose worktree hook comes from a Claude Code plugin enabled in the user's settings
- **WHEN** a task is launched with Antigravity in worktree `feature/14-login`
- **THEN** the hook runs with the plugin's folder as Claude Code gives it, and `agy` starts in the folder the hook printed

#### Scenario: Claude Code keeps its own worktree

- **GIVEN** a machine whose Claude Code has a hook that creates worktrees
- **WHEN** a task is launched with Claude Code in worktree `feature/14-login`
- **THEN** the hub types `claude` with `--worktree feature/14-login`, as before this change, and runs no hook itself
