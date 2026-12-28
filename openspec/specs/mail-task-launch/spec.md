# mail-task-launch Specification

## Purpose
Tasks of the «Agentes» board whose origin is an email, sent by a mail client with an access token: what the hub accepts, how it tells two tasks on one email apart, and how it launches and closes them without reading or changing the email.

## Requirements

### Requirement: The hub accepts a task on an email

`POST /api/ext/tasks` SHALL accept an origin `{ kind: 'mail', account, messageId, title, url }`: the email's account address, its `Message-ID`, its subject and its address in the mail client. The account SHALL be kept in lower case and the `Message-ID` without the angle brackets around it. The machine, folder, prompt, worktree, base, agent, «Saltarse los permisos» and «Ejecutar ya» SHALL work as for a card or an issue.

#### Scenario: An email to the queue

- **GIVEN** a read-write token
- **WHEN** the mail client sends a task on the email `<abc@mail.example.com>` of `Yo@Example.com`, subject «Factura de diciembre», address `https://mail.example.com/m/abc`, for «linux-box», folder «shop», to the queue
- **THEN** the task is last in the Inbox, its account is `yo@example.com` and its `Message-ID` `abc@mail.example.com`

#### Scenario: An email run now without permissions

- **GIVEN** a read-write token
- **WHEN** the mail client sends a task on an email with «Ejecutar ya» and `skipPermissions: true`
- **THEN** the task launches at once and its agent starts skipping permissions

### Requirement: The hub refuses an email it cannot recognise

The hub SHALL answer 400 «No se reconoce el correo» to an email origin whose account is not an address (`local@domain`, no spaces, at most 254 characters), whose `Message-ID` is empty, holds control characters or is longer than 998 characters, or whose address is not an absolute `http:` or `https:` URL of at most 2048 characters; and 400 «Falta el asunto del correo» to one without a subject.

#### Scenario: A script as the address

- **WHEN** the mail client sends a task on an email whose address is `javascript:alert(1)`
- **THEN** the hub answers 400 «No se reconoce el correo» and the board gets no task

#### Scenario: An account without a domain

- **WHEN** the mail client sends a task on an email whose account is `yo`
- **THEN** the hub answers 400 «No se reconoce el correo»

#### Scenario: No subject

- **WHEN** the mail client sends a task on an email whose subject is empty
- **THEN** the hub answers 400 «Falta el asunto del correo»

### Requirement: An email has one open task per account

An email SHALL be known by its account and its `Message-ID`. A task on an email that already has one in Inbox or Doing SHALL be refused with 409 «El correo ya tiene una tarea en Inbox» (or «en Doing»). The same `Message-ID` in another account, and an email whose task is in Done, SHALL be accepted.

#### Scenario: The same email twice

- **GIVEN** the email `<abc@x>` of `yo@example.com` has a task in the Inbox
- **WHEN** the mail client sends another task on it
- **THEN** the hub answers 409 «El correo ya tiene una tarea en Inbox»

#### Scenario: The same email in another account

- **GIVEN** the email `<abc@x>` of `yo@example.com` has a task in Doing
- **WHEN** the mail client sends a task on `<abc@x>` of `otra@example.com`
- **THEN** the task is added

#### Scenario: An email whose task is done

- **GIVEN** the task of the email `<abc@x>` of `yo@example.com` is in Done
- **WHEN** the mail client sends another task on it
- **THEN** the task is added

### Requirement: An email's task needs no account of the hub

A task on an email SHALL be accepted and launched whether or not the hub has a Trello or a GitHub account, and its launch SHALL read nothing: the hub never reads the email.

#### Scenario: A hub without accounts

- **GIVEN** a hub with no Trello account and no GitHub account
- **WHEN** the mail client sends a task on an email with «Ejecutar ya»
- **THEN** the task launches

### Requirement: An email's task renames its window after the subject

When a task on an email launches, the text typed into its window SHALL start with the instruction, in Spanish, to rename the window with a summary of the title of «este correo», quoting its subject, of at most 30 characters and with no mention of a number. The instruction to mark the task done SHALL follow when the machine's kit has that command, then the task's prompt, unchanged.

#### Scenario: An email launched with its prompt

- **GIVEN** a task on the email «Factura de diciembre» with the prompt «Revisa el correo https://mail.example.com/m/abc», on a machine whose kit can mark a task done
- **WHEN** it launches
- **THEN** the typed text starts with the instruction to rename the window with a summary of the title of este correo, «Factura de diciembre», which names no number, then asks to mark the task done, and ends with «Revisa el correo https://mail.example.com/m/abc»

### Requirement: A done email task changes nothing outside the hub

When a task on an email reaches Done, the hub SHALL tell no service and SHALL add no warning to the task.

#### Scenario: Its window closes

- **GIVEN** a task on an email in Doing
- **WHEN** its window closes and the task moves to Done
- **THEN** the task shows no warning, and the hub calls neither Trello nor GitHub

### Requirement: An email's worktree is named after its subject

When the owner turns on a new worktree for an email's task in the task form, the name it proposes SHALL be `feature/` followed by the subject in kebab-case, with no number.

#### Scenario: Turning the worktree on

- **GIVEN** an Inbox task on the email «Factura de diciembre» without a worktree
- **WHEN** the owner edits it and turns the new worktree on
- **THEN** the form proposes `feature/factura-de-diciembre`
