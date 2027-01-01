# Spec Delta

## MODIFIED Requirements

### Requirement: The launched agent knows who launched it

The prompt a launched agent gets SHALL start with lines marked `[twb]` that name the agent that launched it, by its machine, its space and its name, and say how to answer it with `twb-agent.sh reply <id>`. That reply SHALL reach the pane that launched it, under the rules of any message. The window SHALL be named after the launch's title, cut to 30 characters, also when it starts in a worktree, and keep that name.

#### Scenario: Answering the orchestrator

- **GIVEN** «plan» has the team permission and launched the agent of launch 57
- **WHEN** that agent runs `twb-agent.sh reply 57` with a text
- **THEN** «plan» gets the text without the owner being asked

#### Scenario: Another pane answers

- **WHEN** an agent in a pane other than the one launch 57 opened runs `twb-agent.sh reply 57`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: A launch in a new worktree

- **GIVEN** «plan» launches an agent with the title «Página de pagos» and the worktree `feature/42-payments-page`
- **WHEN** its window opens and the agent works on its prompt
- **THEN** the window is named «Página de pagos» from the start and keeps that name, whichever of the three agents runs in it

#### Scenario: A title that does not fit

- **WHEN** an agent launches another with the title «Revisar la seguridad del módulo de pagos»
- **THEN** the window is named with the first 29 characters of the title and «…»

#### Scenario: Two launches with one title

- **GIVEN** «plan» launched two agents in «shop» with the title «Página de pagos», each in its own worktree
- **WHEN** an agent sends a message to «Página de pagos» of «shop» by its name
- **THEN** the hub answers 409 with the addresses of both, and a message to either address reaches that agent

#### Scenario: The task of a GitHub issue in a worktree

- **WHEN** the queue launches the task of a GitHub issue with the worktree `feature/42-payments-page`
- **THEN** its window is still named after the worktree, «feat/42-payments-page»

### Requirement: Agents learn to open others through twb

On a machine that holds an agent token, the sentence that Claude Code, Antigravity and Copilot CLI get at start SHALL also say to open another agent with `twb-agent.sh launch` instead of `ssh` or `tmux`, so that the owner can follow it. `twb-agent.sh help` SHALL print how to launch an agent, what its title is for, how to list the machines and how to ask a launch's status.

#### Scenario: A session starts

- **GIVEN** the machine holds an agent token
- **WHEN** an agent of any of the three starts in one of its panes
- **THEN** its context names `twb-agent.sh launch` as the way to open another agent

#### Scenario: A machine without a token

- **GIVEN** the machine holds no agent token
- **WHEN** an agent starts in one of its panes
- **THEN** its context says nothing about launching agents

#### Scenario: The help says what the title is for

- **WHEN** an agent runs `twb-agent.sh help`
- **THEN** it reads that the title is the new agent's name in the panel, and that it shows up to 30 characters
