# Spec Delta

## MODIFIED Requirements

### Requirement: The extension is named after twb, not after Trello

The extension SHALL be listed in Chrome as «twb», with a description that says it sends Trello cards and GitHub issues to twb as Claude tasks. Its options page, its toolbar title and its messages SHALL call it «la extensión de twb». Its token SHALL be an access token of «Ajustes › Tokens de acceso», and the machines that receive it SHALL be set in a «Ajustes › Extensión» section of the panel, apart from «Ajustes › Trello», which keeps the Trello account and its prompt template.

#### Scenario: In Chrome

- **GIVEN** the extension loaded in Chrome
- **WHEN** the owner opens `chrome://extensions`
- **THEN** it is listed as «twb», and its description names Trello and GitHub

#### Scenario: In the panel's settings

- **GIVEN** the panel's settings
- **WHEN** the owner opens them
- **THEN** «Extensión» is a section of its own with the extension's machines and no token, «Tokens de acceso» holds the tokens, and «Trello» holds only the account and the prompt template

#### Scenario: Where its options send the owner

- **GIVEN** the extension with a token the hub does not accept
- **WHEN** the owner opens its options
- **THEN** they say that twb does not accept the token and to make another in «Ajustes › Tokens de acceso»

### Requirement: The dialog reports what the hub refuses

A card or an issue that already has a task in Inbox or Doing SHALL be refused with the hub's message. A hub older than the board, which still accepts the extension's token, SHALL be reported as such, and SHALL NOT be taken for a token problem. A read-only token SHALL be reported as one, and SHALL NOT be taken for an older hub.

#### Scenario: An issue already on the board

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner presses «A la cola» on it in the extension
- **THEN** the dialog says the issue already has a task in Inbox, and no task is added

#### Scenario: A hub without the board

- **GIVEN** a hub of a version before the board, which accepts the extension's token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the panel is older than the task board and has to be updated, and does not send the owner to the options for another token

#### Scenario: A read-only token

- **GIVEN** the extension set with a read-only token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the token is read-only and sends the owner to make a read-write one in «Ajustes › Tokens de acceso», and no task is added

## ADDED Requirements

### Requirement: The options page says when the token cannot add tasks

When the hub accepts the extension's token, its options page SHALL say whether the token can add tasks: connected, or connected with a read-only token that cannot add them and has to be replaced by a read-write one of «Ajustes › Tokens de acceso».

#### Scenario: A read-only token

- **GIVEN** the extension set with a read-only token
- **WHEN** the owner opens its options
- **THEN** they say that twb is connected but the token is read-only, so the extension cannot add tasks

#### Scenario: A read-write token

- **GIVEN** the extension set with a read-write token
- **WHEN** the owner opens its options
- **THEN** they say that twb is connected, with no warning
