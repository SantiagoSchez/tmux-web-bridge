# Spec Delta

## ADDED Requirements

### Requirement: The dictation is sent when it ends

Ajustes › Dictado SHALL have a setting «Enviar al terminar», kept by the hub and off until the owner turns it on. When it is on and, at the moment of typing, the pane runs Claude Code, is not in tmux's copy mode, and the kit marks it waiting (🤖) or finished (✅), the hub SHALL press Enter right after typing the dictated text, without the trailing space. Otherwise the text SHALL be typed followed by a space and without Enter.

#### Scenario: Sent with Enter

- **GIVEN** «Enviar al terminar» on and a pane where Claude Code is waiting (🤖) or finished (✅)
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests» is typed into the pane and submitted, as if the owner had pressed Enter

#### Scenario: Not sent while Claude Code works

- **GIVEN** «Enviar al terminar» on and a pane where Claude Code is working (🔨), which may be showing a permission the kit has not marked yet
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests » is typed and no Enter is pressed

#### Scenario: Not sent to a permission or a question

- **GIVEN** «Enviar al terminar» on and a pane where Claude Code asks for a permission (💬) or asks a question (🙋)
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests » is typed and no Enter is pressed, so the dialog's selected option is not accepted

#### Scenario: Not sent to a terminal

- **GIVEN** «Enviar al terminar» on and a pane running a shell, or a pane on a machine without the kit
- **WHEN** the owner dictates «borra la carpeta build»
- **THEN** «borra la carpeta build » is typed and nothing is run

#### Scenario: Not sent after Claude Code exited

- **GIVEN** «Enviar al terminar» on and a pane still marked 🤖 whose Claude Code exited without the kit clearing the mark, back at the shell
- **WHEN** the owner dictates «borra la carpeta build»
- **THEN** «borra la carpeta build » is typed and nothing is run

#### Scenario: Not sent in copy mode

- **GIVEN** «Enviar al terminar» on and a pane with Claude Code waiting, scrolled back in tmux's copy mode
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests » is typed and no Enter is pressed, so copy mode does not take it

#### Scenario: Not sent when the machine does not answer

- **GIVEN** «Enviar al terminar» on and a pane with Claude Code waiting on a machine whose poll fails right before typing
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests » is typed and no Enter is pressed, since the pane's state is not known

#### Scenario: Typed without Enter

- **GIVEN** «Enviar al terminar» off
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests » is typed into the pane and nothing is submitted

#### Scenario: Nothing understood

- **GIVEN** «Enviar al terminar» on
- **WHEN** the hub hears nothing in the recording
- **THEN** nothing is typed, no Enter is pressed, and the panel says nothing was understood

#### Scenario: Off on a hub that never set it

- **GIVEN** a hub whose settings were saved before this setting existed
- **WHEN** the owner opens Ajustes › Dictado
- **THEN** «Enviar al terminar» shows off, and dictations are typed without Enter

## REMOVED Requirements

### Requirement: Send when the dictation ends
**Reason**: Its composer scenarios and wording go with the composer (Issue #182), and OpenSpec keeps every scenario of a modified requirement: the requirement comes back, without them, as «The dictation is sent when it ends».
**Migration**: None: «The dictation is sent when it ends» keeps the rest of the behaviour unchanged.

### Requirement: Dictating into the composer
**Reason**: The composer is removed (Issue #182): no field covers Claude Code's input box, so a dictation has only the pane to go to.
**Migration**: None: the dictated text is typed into the pane, with Enter or not as «The dictation is sent when it ends» says, as it was whenever no composer showed.
