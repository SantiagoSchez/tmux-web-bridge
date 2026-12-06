# Spec Delta

## MODIFIED Requirements

### Requirement: Send when the dictation ends

Ajustes › Dictado SHALL have a setting «Enviar al terminar», kept by the hub and off until the owner turns it on. When it is on and, at the moment of typing, the pane runs Claude Code, is not in tmux's copy mode, and the kit marks it waiting (🤖) or finished (✅), the hub SHALL press Enter right after typing the dictated text, without the trailing space. Otherwise the text SHALL be typed followed by a space and without Enter. When the dictation goes into the composer (see «Dictating into the composer»), nothing is typed into the pane and this setting does not apply.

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

#### Scenario: Into the composer

- **GIVEN** «Enviar al terminar» on, a pane where Claude Code is waiting and its composer showing
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests» goes into the composer, nothing is typed into the pane and no Enter is pressed

## ADDED Requirements

### Requirement: Dictating into the composer

When the composer of the dictation's pane shows, the dictated text, transcribed and cleaned up as usual, SHALL go into the composer at its cursor instead of being typed into the pane, and the composer SHALL keep the focus it had. When the composer does not show, the dictation SHALL be typed into the pane as before.

#### Scenario: Dictated at the cursor

- **GIVEN** the composer holding «arregla  y súbelo» with its cursor between the two spaces
- **WHEN** the owner dictates «el test de login»
- **THEN** the composer holds «arregla el test de login y súbelo» and Claude Code's box stays as it was

#### Scenario: No composer

- **GIVEN** a pane running a shell, so no composer shows
- **WHEN** the owner dictates «lista los ficheros»
- **THEN** «lista los ficheros » is typed into the pane as before

#### Scenario: Nothing understood into the composer

- **GIVEN** the composer showing with text in it
- **WHEN** the hub hears nothing in the recording
- **THEN** the composer keeps its text unchanged and the panel says nothing was understood
