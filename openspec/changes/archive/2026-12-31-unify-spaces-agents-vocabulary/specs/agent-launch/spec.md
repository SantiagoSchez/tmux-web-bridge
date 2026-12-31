# Spec Delta

## MODIFIED Requirements

### Requirement: The launched agent knows who launched it

The prompt a launched agent gets SHALL start with lines marked `[twb]` that name the agent that launched it, by its machine, its space and its name, and say how to answer it with `twb-agent.sh reply <id>`. That reply SHALL reach the pane that launched it, under the rules of any message. The window SHALL be named after the launch's title, or after its worktree when it has one, and keep that name.

#### Scenario: Answering the orchestrator

- **GIVEN** «plan» has the team permission and launched the agent of launch 57
- **WHEN** that agent runs `twb-agent.sh reply 57` with a text
- **THEN** «plan» gets the text without the owner being asked

#### Scenario: Another pane answers

- **WHEN** an agent in a pane other than the one launch 57 opened runs `twb-agent.sh reply 57`
- **THEN** the hub answers 409 and keeps no message
