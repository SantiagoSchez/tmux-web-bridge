# Spec Delta

## MODIFIED Requirements

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a Trello card or a GitHub issue, with its title and address), its machine, its folder (one of the machine's folders of «Nuevo espacio», whose space is opened or reused at launch), its prompt, whether it runs in a new worktree with its name and base branch, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that card or issue. A task SHALL keep when it was added and, once launched, its window.

#### Scenario: A task from an issue

- **GIVEN** the issue 42 «Arreglar el login en móvil» of «acme/shop», with the label «bug»
- **WHEN** the owner adds it for «linux-box», folder «shop», in a new worktree with base «develop»
- **THEN** the task shows the issue's title, «GitHub · acme/shop», «linux-box», the prompt «Haz el issue https://github.com/acme/shop/issues/42» and the worktree «bugfix/42-arreglar-el-login-en-movil» from «develop»

#### Scenario: A task with Antigravity

- **GIVEN** the card 12 of a Trello board
- **WHEN** the owner adds it for «linux-box», folder «shop», with Antigravity
- **THEN** the task shows Antigravity as its agent, and when the queue launches it the window starts `agy` with the prompt, which still asks first to rename the window after the card and, at the end, to mark the task done
