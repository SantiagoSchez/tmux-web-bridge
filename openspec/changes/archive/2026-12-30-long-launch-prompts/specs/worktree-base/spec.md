## MODIFIED Requirements

### Requirement: Antigravity's worktree is prepared by the hub

A launch of Antigravity in a new worktree SHALL start `agy` inside that worktree, from the chosen base, with the same branch name, place and preparation a Claude Code launch gets on that machine. Without a worktree hook, the hub SHALL create the worktree as it does for Claude Code and run `cd` into it before `agy`.

#### Scenario: Repository without a hook

- **GIVEN** a repository without a worktree hook, whose base is `master`
- **WHEN** a task with the prompt «arregla el login» is launched with Antigravity in worktree `fix-login` with base `master`
- **THEN** the hub creates the worktree under the repository's `.claude/worktrees/`, its branch `fix-login` starting at `origin/master`, and the window runs `cd` into it followed by `agy --mode auto -i` and the prompt

#### Scenario: An existing branch with the worktree's name

- **GIVEN** a repository without a worktree hook that already has the branch `fix-login`
- **WHEN** a task is launched with Antigravity in worktree `fix-login`
- **THEN** `agy` starts in the worktree of that branch, as Claude Code would

### Requirement: The worktree hook runs in Antigravity's window

With a worktree hook, a launch of Antigravity in a new worktree SHALL open its window and run that hook there as Claude Code runs it (the worktree's name and the repository folder on its input), enter the folder the hook prints and start `agy`. When a base is chosen, its branch SHALL be made first for the hook to reuse. When the hook fails, the window SHALL show its error, `agy` SHALL not start and the launch SHALL fail.

#### Scenario: Repository with a hook

- **GIVEN** a machine whose Claude Code has a hook that creates worktrees
- **WHEN** a task is launched with Antigravity in worktree `feature/14-login` with base `release/2.0`
- **THEN** a new window runs the hook, which creates the worktree from the branch `feature/14-login` made at `origin/release/2.0`, and `agy` starts in the folder the hook printed

#### Scenario: The hook fails

- **GIVEN** a machine whose worktree hook fails for worktree `feature/14-login`
- **WHEN** a task is launched there with Antigravity in that worktree
- **THEN** the task's window shows the hook's error and stays at the shell, and `agy` does not start
- **AND** the launch fails with an error that says that the hook failed and to look at its window

#### Scenario: A hook of a plugin

- **GIVEN** a machine whose worktree hook comes from a Claude Code plugin enabled in the user's settings
- **WHEN** a task is launched with Antigravity in worktree `feature/14-login`
- **THEN** the hook runs with the plugin's folder as Claude Code gives it, and `agy` starts in the folder the hook printed

#### Scenario: Claude Code keeps its own worktree

- **GIVEN** a machine whose Claude Code has a hook that creates worktrees
- **WHEN** a task is launched with Claude Code in worktree `feature/14-login`
- **THEN** the window runs `claude` with `--worktree feature/14-login`, and the hub runs no hook itself

### Requirement: Copilot CLI's worktree is prepared by the hub

A launch of Copilot CLI in a new worktree SHALL start `copilot` inside that worktree as a launch of Antigravity starts `agy` in one: made by the hub from the chosen base, with the same branch name, place and preparation a Claude Code launch gets on that machine, or by the repository's worktree hook, run in the task's window. When the hook fails, the window SHALL show its error, `copilot` SHALL not start and the launch SHALL fail.

#### Scenario: A repository without a worktree hook

- **GIVEN** a repository on `dev-box` with no worktree hook
- **WHEN** a task with the prompt «arregla el login» is launched with Copilot CLI in worktree `fix-login` with base `master`
- **THEN** the hub creates the worktree under the repository's `.claude/worktrees/`, its branch `fix-login` starting at `origin/master`, and the window runs `cd` into it followed by the line that starts Copilot CLI with the prompt

#### Scenario: A repository with a worktree hook

- **GIVEN** a repository whose settings have a worktree hook
- **WHEN** a task is launched with Copilot CLI in worktree `feature/14-login`
- **THEN** a new window runs the hook, and `copilot` starts in the folder the hook printed
