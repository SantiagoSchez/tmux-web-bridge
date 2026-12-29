# task-links Specification Delta

## Purpose

The links of a task on the «Agentes» board to its GitHub issue, its Trello card, its email and its pull requests: where each one comes from, when the hub looks for it, and what the board shows when it cannot be read.

## ADDED Requirements

### Requirement: A card links to everything its task has

Every card and every detail SHALL show a link to the issue, the Trello card and the email of its task and to its pull requests, those it has and no place for the others. Each link SHALL carry its kind and its number («Issue #214», «Web #31» with its Trello board's name, «PR #231»), and its repository or board and a pull request's state in its accessible name. Pressing it SHALL open its page in a new tab and no detail. On a touch screen it SHALL take a tap in at least 44 px of height.

#### Scenario: An issue with its pull request

- **GIVEN** a task on the issue 214 of «acme/shop», whose branch has the open pull request 231
- **WHEN** the owner looks at its card
- **THEN** it shows «Issue #214» and «PR #231», and pressing the second opens `https://github.com/acme/shop/pull/231` in a new tab with the board as it was

#### Scenario: A Trello card

- **GIVEN** a task on the card 31 of the board «Web», with no pull request
- **WHEN** the owner looks at its card
- **THEN** it shows «Web #31», and nothing about a pull request

#### Scenario: A task with none

- **GIVEN** a task written by hand on a branch with no number and no pull request
- **WHEN** the owner looks at its card
- **THEN** it shows no link and leaves no gap for them

### Requirement: The hub finds the pull requests of a task's branch

For a launched task or a session on a branch of a GitHub repository, the hub SHALL look for the pull requests from that branch: the open ones, and the merged or closed ones that ended after the task was added. It SHALL look when the branch changes, when a turn ends, and every 2 minutes while a panel is connected. A change's review that records its pull request SHALL give the link when GitHub is not asked.

#### Scenario: The agent opens it

- **GIVEN** a task in «Trabajando» whose branch has no pull request
- **WHEN** its agent opens the pull request 231 and finishes its turn
- **THEN** its card shows «PR #231» without reloading

#### Scenario: An old pull request of the same branch

- **GIVEN** a session on the branch «develop», from which the pull request 90 was merged a month before the session was opened
- **WHEN** the owner looks at its card
- **THEN** it does not show «PR #90»

#### Scenario: A repository on Bitbucket

- **GIVEN** a task in a repository on Bitbucket whose change's review records the pull request 12
- **WHEN** the owner looks at its card
- **THEN** it shows «PR #12», with its Bitbucket address and no state

### Requirement: An open pull request is followed until it ends

An open pull request that a task keeps SHALL be followed until it is merged or closed, also when its branch no longer brings it and when the task is in Done.

#### Scenario: It is merged

- **GIVEN** a card with «PR #231», open
- **WHEN** it is merged on GitHub, and up to 2 minutes pass
- **THEN** the link has the icon of a merged one, and its name says so

#### Scenario: It is merged once the window is closed

- **GIVEN** a task in «Hechas» with «PR #231», open
- **WHEN** it is merged on GitHub, and up to 2 minutes pass
- **THEN** the link has the icon of a merged one, and its name says so

### Requirement: A branch with a number links its issue or its card

For a task with no issue and no card, on a branch whose name starts with a number after its prefix («feature/214-…»), the hub SHALL link the card with that number when the project keeps a Trello board, or else the repository's issue with it. It SHALL do so only once it has found that card or issue: a number that is none, or that is a pull request's, SHALL link nothing.

#### Scenario: A session opened by hand

- **GIVEN** a session in «acme/shop», which keeps no Trello board, on the branch «feature/214-avisos», and the issue 214 of that repository
- **WHEN** the owner looks at its card
- **THEN** it shows «Issue #214»

#### Scenario: A project with a Trello board

- **GIVEN** a session on the branch «feature/31-buscador» of a project whose cards are on the Trello board «Web»
- **WHEN** the owner looks at its card
- **THEN** it shows «Web #31»

#### Scenario: A number that is nothing

- **GIVEN** a session on the branch «chore/2026-limpieza» of a repository with no issue 2026
- **WHEN** the owner looks at its card
- **THEN** it shows no issue

### Requirement: A task keeps its links

A task SHALL keep the links it found when its window closes, when its machine does not answer and after the hub restarts. When its agent moves to a branch with links of its own, those SHALL take the place of the earlier ones; a branch with none SHALL leave them.

#### Scenario: A task in «Hechas»

- **GIVEN** a task with «Issue #214» and «PR #231»
- **WHEN** its window closes
- **THEN** its card shows both in «Hechas»

#### Scenario: Back to the main branch

- **GIVEN** a session whose card shows «PR #231»
- **WHEN** its agent goes back to «master», which has no pull request
- **THEN** its card still shows «PR #231»

### Requirement: What cannot be read is left out, with its reason in Ajustes

A link that cannot be looked for SHALL NOT show an error on the card nor take away what the card shows, and SHALL be looked for again later. When the GitHub token may not read a repository's pull requests, «Ajustes › GitHub» SHALL say which permission it lacks and on which repository. Without a GitHub or a Trello account, the board SHALL show the links that need none.

#### Scenario: A token without the permission

- **GIVEN** a fine-grained token that reads the issues of «acme/shop» and not its pull requests
- **WHEN** the hub looks for those of a task there
- **THEN** its card shows its issue and no pull request, and «Ajustes › GitHub» says that the token lacks «Pull requests» of reading on «acme/shop»

#### Scenario: GitHub does not answer

- **GIVEN** a card with «PR #231»
- **WHEN** GitHub does not answer the next look
- **THEN** the card still shows «PR #231»

#### Scenario: No GitHub account

- **GIVEN** a hub with no GitHub token
- **WHEN** the owner looks at the card of a task on the issue 214
- **THEN** it shows «Issue #214», and nothing about a pull request
