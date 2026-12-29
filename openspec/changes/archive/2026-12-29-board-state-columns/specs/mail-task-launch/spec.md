# mail-task-launch Specification Delta

## MODIFIED Requirements

### Requirement: An email has one open task per account

An email SHALL be known by its account and its `Message-ID`. A task on an email that already has one in Inbox or Doing SHALL be refused with 409 «El correo ya tiene una tarea en cola» (or «en marcha»). The same `Message-ID` in another account, and an email whose task is in Done, SHALL be accepted.

#### Scenario: The same email twice

- **GIVEN** the email `<abc@x>` of `yo@example.com` has a task in the Inbox
- **WHEN** the mail client sends another task on it
- **THEN** the hub answers 409 «El correo ya tiene una tarea en cola»

#### Scenario: The same email in another account

- **GIVEN** the email `<abc@x>` of `yo@example.com` has a task in Doing
- **WHEN** the mail client sends a task on `<abc@x>` of `otra@example.com`
- **THEN** the task is added

#### Scenario: An email whose task is done

- **GIVEN** the task of the email `<abc@x>` of `yo@example.com` is in Done
- **WHEN** the mail client sends another task on it
- **THEN** the task is added

### Requirement: An email's task renames its window after the subject

When a task on an email launches, the text typed into its window SHALL start with the instruction, in Spanish, to rename the window with a summary of the title of «este correo», quoting its subject, of at most 30 characters and with no mention of a number. The task's prompt SHALL follow it, unchanged, with no other instruction between them.

#### Scenario: An email launched with its prompt

- **GIVEN** a task on the email «Factura de diciembre» with the prompt «Revisa el correo https://mail.example.com/m/abc»
- **WHEN** it launches
- **THEN** the typed text starts with the instruction to rename the window with a summary of the title of este correo, «Factura de diciembre», which names no number, and ends with «Revisa el correo https://mail.example.com/m/abc»
