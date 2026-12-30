## MODIFIED Requirements

### Requirement: An email's task renames its window after the subject

When a task on an email launches, its agent's prompt SHALL start with the instruction, in Spanish, to rename the window with a summary of the title of «este correo», quoting its subject, of at most 30 characters and with no mention of a number. The task's prompt SHALL follow it, unchanged, with no other instruction between them.

#### Scenario: An email launched with its prompt

- **GIVEN** a task on the email «Factura de diciembre» with the prompt «Revisa el correo https://mail.example.com/m/abc»
- **WHEN** it launches
- **THEN** the agent's prompt starts with the instruction to rename the window with a summary of the title of este correo, «Factura de diciembre», which names no number, and ends with «Revisa el correo https://mail.example.com/m/abc»
