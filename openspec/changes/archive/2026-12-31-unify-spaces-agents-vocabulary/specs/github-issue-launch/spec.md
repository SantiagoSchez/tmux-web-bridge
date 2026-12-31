# Spec Delta

## MODIFIED Requirements

### Requirement: The hub takes the issue once its task runs

Once a task on an issue is running, the hub SHALL assign the issue to its account's user and comment on it that the task was launched with twb, naming its window as launched. The comment SHALL NOT name the machine or the space, which an issue of a public repository would show to anyone. A failure to assign or to comment SHALL NOT stop the task. Each failure SHALL show as a warning on the task in the board.

#### Scenario: Assigned and commented

- **GIVEN** the issue 42 of «acme/shop» and an account that can write its issues
- **WHEN** a task on it launches on «linux-box» › «shop», window «bug/42-arreglar-el-login-en-movil»
- **THEN** the issue is assigned to the account's user and gets the comment «🤖 Lanzada con twb · agente «bug/42-arreglar-el-login-en-movil»», which names neither «linux-box» nor «shop»

#### Scenario: A token that can only read

- **GIVEN** a token that can read the issue but not assign it or comment on it
- **WHEN** a task on it launches
- **THEN** the task runs, and the board shows on it a warning for the assignment and one for the comment
