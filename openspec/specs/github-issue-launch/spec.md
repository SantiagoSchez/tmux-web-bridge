# github-issue-launch Specification

## Purpose
What a Claude task launched on a GitHub issue gets from that issue (its prompt, its names and the update of the issue), and the hub's GitHub account that reads and updates the issue, so GitHub issues work as Trello cards do.

## Requirements

### Requirement: The hub keeps one GitHub account

The hub SHALL keep one GitHub personal access token, set in «Ajustes › GitHub». It SHALL check the token with GitHub before keeping it, and refuse it, keeping the one before, when GitHub does not accept it. The section SHALL show the account's user, and SHALL let the owner forget the token. The token SHALL never reach the panel, the extension or a log.

#### Scenario: A valid token

- **GIVEN** «Ajustes › GitHub» with no account
- **WHEN** the owner pastes a token GitHub accepts for the user «octocat» and saves it
- **THEN** the section shows the account of «octocat», and the token is not sent back to the panel

#### Scenario: A token GitHub refuses

- **GIVEN** «Ajustes › GitHub» with the account of «octocat»
- **WHEN** the owner saves a token GitHub answers 401 to
- **THEN** the section shows that GitHub does not accept the token, and the account of «octocat» stays

#### Scenario: Forgetting the account

- **GIVEN** «Ajustes › GitHub» with an account
- **WHEN** the owner forgets it
- **THEN** the hub no longer has a GitHub account, and a launch on an issue asks for one

### Requirement: An issue's task gets the issue's prompt

A task launched on a GitHub issue SHALL get as prompt the GitHub template of «Ajustes › GitHub», by default «Haz el issue {url}». The template SHALL replace `{url}`, `{title}`, `{number}` and `{repo}` with the issue's, and leave any other text as it is. The owner SHALL be able to edit the prompt before launching.

#### Scenario: The default template

- **GIVEN** the issue 42 of «acme/shop», titled «Arreglar el login en móvil», and the default template
- **WHEN** the launch dialog opens on it
- **THEN** its prompt is «Haz el issue https://github.com/acme/shop/issues/42»

#### Scenario: A template with every placeholder

- **GIVEN** the template «{repo}#{number}: {title} ({url})»
- **WHEN** the launch dialog opens on the issue 42 of «acme/shop»
- **THEN** its prompt is «acme/shop#42: Arreglar el login en móvil (https://github.com/acme/shop/issues/42)»

### Requirement: An issue's worktree and window are named after it

The worktree a dialog offers for an issue SHALL be `bugfix/` when one of its labels says bug, fix or issue, `feature/` otherwise, then its number and a slug of its title, within 64 characters, as for a Trello card. Its window SHALL take the worktree's name with `feat/` or `bug/` for the prefix, or the issue's title without a worktree.

#### Scenario: An issue labelled as a bug

- **GIVEN** the issue 42 «Arreglar el login en móvil» with the label «bug»
- **WHEN** the owner chooses to launch it in a new worktree
- **THEN** the worktree offered is «bugfix/42-arreglar-el-login-en-movil», and the window is named «bug/42-arreglar-el-login-en-movil»

#### Scenario: An issue without labels

- **GIVEN** the issue 7 «Añadir exportación a CSV» without labels
- **WHEN** the owner chooses to launch it in a new worktree
- **THEN** the worktree offered is «feature/7-anadir-exportacion-a-csv»

### Requirement: An issue's task renames its window after the issue

When a task is launched on a GitHub issue, the text typed into its new window SHALL start with an instruction, in Spanish, for the agent to rename its own tmux window before anything else. The instruction SHALL quote the issue's title, ask for a summary of it without its number and of at most 30 characters, and give the command that renames the window the agent runs in. The launch form's prompt SHALL follow it unchanged.

#### Scenario: An issue launched with its prompt

- **GIVEN** the issue 42 «Arreglar el login en móvil» and the prompt «Haz el issue https://github.com/acme/shop/issues/42»
- **WHEN** the owner launches it
- **THEN** the typed text starts with the instruction to rename the window with a summary of «Arreglar el login en móvil», followed by «Haz el issue https://github.com/acme/shop/issues/42»

#### Scenario: An issue launched with the prompt emptied

- **GIVEN** the issue 42 in a new worktree, with the prompt emptied
- **WHEN** the owner launches it
- **THEN** the typed text is the instruction to rename the window, alone

### Requirement: The hub takes the issue once its task runs

Once a task on an issue is running, the hub SHALL assign the issue to its account's user and comment on it that the task was launched with twb, naming its window as launched. The comment SHALL NOT name the machine or the space, which an issue of a public repository would show to anyone. A failure to assign or to comment SHALL NOT stop the task. The launch result SHALL report what was done in `ExtLaunchResult.github` and each failure as a warning, which the dialog shows.

#### Scenario: Assigned and commented

- **GIVEN** the issue 42 of «acme/shop» and an account that can write its issues
- **WHEN** a task on it launches on «linux-box» › «shop», window «bug/42-arreglar-el-login-en-movil»
- **THEN** the issue is assigned to the account's user and gets the comment «🤖 Lanzada con twb · ventana «bug/42-arreglar-el-login-en-movil»», which names neither «linux-box» nor «shop»

#### Scenario: A token that can only read

- **GIVEN** a token that can read the issue but not assign it or comment on it
- **WHEN** a task on it launches
- **THEN** the task runs, and the dialog shows a warning for the assignment and one for the comment

### Requirement: An issue the hub cannot read launches without the instruction

The hub SHALL read the issue once per launch. When it cannot read it, the task SHALL still launch, with the prompt alone and the window name of the launch form, and the launch result SHALL carry a warning saying the issue could not be read.

#### Scenario: GitHub does not answer

- **GIVEN** a launch on the issue 42 while GitHub's API answers with an error
- **WHEN** the owner launches it
- **THEN** the task starts with the prompt alone, and the dialog shows that the issue could not be read

### Requirement: Only issues of github.com are launched

The hub SHALL refuse to read or launch on a pull request, on an issue whose repository or number is not a valid GitHub one, and on a launch that names both a card and an issue. On a launch, the hub SHALL read the issue before launching anything, so a number that turns out to be a pull request launches nothing. Without a GitHub account, a launch or a read on an issue SHALL be refused with a message that points to «Ajustes › GitHub», marked as fixed in the settings.

#### Scenario: A pull request

- **GIVEN** the number 43 of «acme/shop» is a pull request
- **WHEN** the extension asks the hub for it
- **THEN** the hub answers that it is a pull request and not an issue, and launches nothing

#### Scenario: A launch on a pull request

- **GIVEN** the number 43 of «acme/shop» is a pull request
- **WHEN** a launch request names it as the issue 43 of «acme/shop»
- **THEN** the hub answers 400 saying it is a pull request and not an issue, and no window is opened on the machine

#### Scenario: No GitHub account

- **GIVEN** a hub without a GitHub account
- **WHEN** the extension opens the dialog on an issue
- **THEN** the dialog says the account is missing in «Ajustes › GitHub», the panel's section where it is added

#### Scenario: A malformed repository

- **GIVEN** a request for the issue 1 of the repository «acme/../admin»
- **WHEN** it reaches the hub
- **THEN** the hub refuses it without calling GitHub
