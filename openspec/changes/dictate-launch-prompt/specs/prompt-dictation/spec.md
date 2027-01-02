## Purpose

Dictating the prompt of an agent that is about to be launched, in the panel's forms and in the dialog that other programs show: where the 🎤 is, where the text goes, which settings of the hub apply, and what lets a dialog with no session dictate.

## ADDED Requirements

### Requirement: Every prompt field of a launch form has the dictation button

With dictation on in the hub, the prompt field of «Nueva tarea», of the form of a card or an issue, of an automation, of a scheduled message, of «Nuevo worktree» and of the shared launch dialog SHALL have a 🎤 button beside its label, which covers none of its text. It SHALL show the clock and the ring as the button of a window does (`dictation-button`). With dictation off there SHALL be no button.

#### Scenario: A new task on a phone

- **GIVEN** dictation on, and «Nueva tarea» open on a phone
- **WHEN** the owner presses the 🎤 of its prompt and says «añade el modo oscuro»
- **THEN** «añade el modo oscuro» is in the prompt field, and nothing is typed into any pane

#### Scenario: Dictation off

- **GIVEN** dictation off in Ajustes
- **WHEN** the owner opens «Nueva tarea»
- **THEN** its prompt field has no 🎤

#### Scenario: The voice model is still downloading

- **GIVEN** dictation on with its voice model at 40 % of its download
- **WHEN** the owner presses the 🎤 of the prompt
- **THEN** nothing is recorded, and the form says that the voice model is downloading

### Requirement: The dictation settings of the hub apply to the prompt

A dictation into a prompt SHALL follow the recording mode, the shortcut, the cleanup, the glossary and the time limit of the hub's settings, in the panel and in the shared dialog alike. «Enviar al terminar» SHALL NOT apply: the end of a dictation SHALL never launch, add or save anything.

#### Scenario: Tap mode in the shared dialog

- **GIVEN** the recording mode «Tocar y volver a tocar», and the shared dialog open in a client
- **WHEN** the owner taps the 🎤, talks for three seconds and taps it again
- **THEN** the recording stops on the second tap, and what was said is in the prompt

#### Scenario: A changed shortcut in the shared dialog

- **GIVEN** the dictation shortcut changed to Ctrl+Alt+D in «Atajos»
- **WHEN** the owner opens the shared dialog and presses Ctrl+Alt+D
- **THEN** the dialog starts to record

#### Scenario: Sending is not for forms

- **GIVEN** «Enviar al terminar» on, and «Nueva tarea» open with its folder chosen
- **WHEN** the owner dictates «revisa los tests» and the dictation ends
- **THEN** «revisa los tests» is in the prompt, the form stays open and no task is added

### Requirement: The phrases go in at the cursor

Each phrase SHALL go into the field as soon as it is heard, where the cursor was when the dictation started, or at the end of a field that never had it, and each one after the one before. A space SHALL part it from the text beside it where there is none. What the owner had written SHALL stay, selected or not, and they SHALL be able to go on writing while they dictate: no phrase SHALL enter their selection.

#### Scenario: In the middle of a text

- **GIVEN** the prompt «Arregla el login. Haz un commit.» with the cursor after «login.»
- **WHEN** the owner dictates «añade un test»
- **THEN** the prompt is «Arregla el login. añade un test Haz un commit.»

#### Scenario: A field never touched

- **GIVEN** the form of an issue, whose prompt came already written, and the owner has not pressed the field
- **WHEN** they press the 🎤 and dictate «empieza por el servidor»
- **THEN** «empieza por el servidor» is after the text that was there

#### Scenario: Writing while dictating

- **GIVEN** a dictation at the end of the prompt, with one phrase already in
- **WHEN** the owner writes «Ojo: » at the start of the prompt, and then says another phrase
- **THEN** «Ojo: » stays at the start, and the second phrase goes right after the first

#### Scenario: With part of the prompt selected

- **GIVEN** the prompt «Arregla el login.» with «el login.» selected
- **WHEN** the owner dictates «y los tests», and then types «!»
- **THEN** «y los tests» goes in after «el login.», and the «!» takes the place of «el login.» alone

### Requirement: The cleaned text replaces only what was dictated

With «Limpieza» on and at least four words dictated, the cleaned text SHALL replace the phrases of that dictation and no other character of the field. If the owner changed those phrases meanwhile, or the cleanup fails or takes longer than its limit, the phrases SHALL stay and the form SHALL say that the text was left as heard.

#### Scenario: With text before

- **GIVEN** «Limpieza» on, and the prompt «Arregla el login.»
- **WHEN** the owner dictates after it «eh pues añade, no, espera, quita el test», and the cleanup model returns «Quita el test.»
- **THEN** the prompt is «Arregla el login. Quita el test.»

#### Scenario: The dictated phrases were changed

- **GIVEN** «Limpieza» on, and a dictation of six words whose first phrase the owner corrects by hand while still talking
- **WHEN** the dictation ends and the cleanup succeeds
- **THEN** the prompt keeps the correction and the phrases, and the form says that the text was left as heard

#### Scenario: The prompt is emptied before the first phrase

- **GIVEN** «Limpieza» on, and a dictation just started in the middle of a prompt, with no phrase heard yet
- **WHEN** the owner empties the prompt, dictates six words and the cleanup succeeds
- **THEN** the prompt is the cleaned text, and the form does not say that what was dictated was changed

#### Scenario: The whole prompt selected while the text is being cleaned

- **GIVEN** «Limpieza» on, and the prompt «Antes. quita el test ahora Después.», whose «quita el test ahora» was just dictated and is being cleaned
- **WHEN** the owner selects the whole prompt, the clean text «quita el test ahora.» goes in, and they press Delete
- **THEN** the prompt is empty

#### Scenario: The cleanup takes too long

- **GIVEN** «Limpieza» on with a limit of 5 seconds, and a cleanup model that does not answer
- **WHEN** a dictation of six words ends
- **THEN** after 5 seconds the phrases stay as they were, and the form says that the text was left as heard

### Requirement: With a form open, the shortcut dictates into it

While a form with a 🎤 is open, the dictation shortcut SHALL dictate into its prompt, wherever the focus is in the form, and never into the pane behind. With two such forms open, one over the other, it SHALL be the one on top.

#### Scenario: A form over a window

- **GIVEN** a window with Claude Code open, and «Nueva tarea» open over it
- **WHEN** the owner holds the dictation shortcut, says «añade el modo oscuro» and releases it
- **THEN** «añade el modo oscuro» is in the form's prompt, and nothing is typed into Claude Code

#### Scenario: Back to the window

- **GIVEN** the same window, with the form already closed
- **WHEN** the owner holds the shortcut and says «sigue»
- **THEN** «sigue » is typed into Claude Code

### Requirement: A dictation into the pane stays the pane's under a form

A dictation into the pane that was recording when a form with a 🎤 opened over its window SHALL stay the pane's: the form's 🎤 SHALL show it as the window's does and, pressed, end it, as the next press of the shortcut does, and Escape SHALL discard it and leave the form open. Its end SHALL leave the focus in the form.

#### Scenario: The pane was being dictated to

- **GIVEN** the recording mode «Tocar y volver a tocar», and a dictation into Claude Code recording when a form opens over its window
- **WHEN** the owner presses the shortcut, and once that dictation has ended presses it again
- **THEN** the first press ends the dictation into Claude Code, and the second one starts to record into the form's prompt

#### Scenario: The form's button while the pane is dictated to

- **GIVEN** the recording mode «Tocar y volver a tocar», and a dictation into Claude Code recording when a form opens over its window
- **WHEN** the owner looks at the 🎤 of the form, taps it, and once that dictation has ended taps it again
- **THEN** the button shows the clock of the dictation into Claude Code, the first tap ends that one, and the second starts to record into the form's prompt

#### Scenario: Writing in the form as the pane's dictation ends

- **GIVEN** a computer, a dictation into Claude Code recording, and a form open over its window with the cursor in its prompt
- **WHEN** that dictation ends, and the owner types «hola» and presses Enter
- **THEN** «hola» and the line break are in the prompt, and no key reaches Claude Code

### Requirement: Discarding a dictation leaves the form open

Escape, «✕», sliding off the 🎤 or letting go of it too soon SHALL stop the recording, drop the phrase that is not in yet and keep those that are, with no cleanup. That Escape SHALL NOT close the form, and Escape while the hub finishes the dictation SHALL do nothing. Closing the form while it dictates SHALL discard the dictation too.

#### Scenario: Escape while recording

- **GIVEN** «Nueva tarea» with a dictation recording and one phrase already in its prompt
- **WHEN** the owner presses Escape
- **THEN** the recording stops, the phrase stays and the form stays open

#### Scenario: Escape while the text is being cleaned

- **GIVEN** «Nueva tarea» with a dictation just stopped and its cleanup still running
- **WHEN** the owner presses Escape
- **THEN** the form stays open, and the cleaned text goes in

#### Scenario: The form is closed while recording

- **GIVEN** the shared dialog with a dictation recording
- **WHEN** the owner presses «Cancelar»
- **THEN** the dialog closes and the microphone is released

### Requirement: A form waits for its dictation before it launches

From the press that starts a dictation into its prompt, and until the last phrase and the cleanup are in, a form SHALL NOT launch, add or save: its buttons SHALL be disabled, and Ctrl+Enter SHALL do nothing.

#### Scenario: Ctrl+Enter while the text is being cleaned

- **GIVEN** the shared dialog, with a dictation just stopped and its cleanup still running
- **WHEN** the owner presses Ctrl+Enter, and again once the cleaned text is in
- **THEN** the first press adds nothing, and the second adds the task with the cleaned text

#### Scenario: The microphone is still opening

- **GIVEN** «Nueva tarea» with its prompt written, and the browser asking whether to allow the microphone
- **WHEN** the owner has not answered it yet
- **THEN** «A la cola» and «Ejecutar ya» are disabled, and they are enabled again once the microphone is refused

### Requirement: The shared dialog dictates with a permission of its own

The hub SHALL hand a client with a read-write token, with the machines and only while dictation is on, a permission that lets the dialog dictate into its prompt. It SHALL open no other route and type into no pane, and SHALL serve only from a page of the hub. It SHALL have no expiry and SHALL outlive a restart of the hub: only revoking its access token SHALL end it. It SHALL never be written to the logs or to a file.

#### Scenario: With no session in the panel

- **GIVEN** a browser that has never signed in to the panel, and the dialog open in a client
- **WHEN** the owner dictates the prompt
- **THEN** the text goes in, and no password is asked for

#### Scenario: A dialog left open

- **GIVEN** the dialog open in a client for two days, in which the hub has restarted
- **WHEN** the owner presses the 🎤 and dictates
- **THEN** the text goes in, without closing the dialog or opening it again

#### Scenario: The permission on another route

- **GIVEN** a permission just handed to a client
- **WHEN** a request presents it to `/ws/dictate`, to `/ws/term` or to a route under `/api/`
- **THEN** the hub refuses it, as one with no credentials

#### Scenario: From another site's page

- **GIVEN** a permission just handed to a client
- **WHEN** a page of another site opens the dictation's connection with it
- **THEN** the hub refuses it

#### Scenario: The token is revoked

- **GIVEN** the dialog open in a client, whose token the owner revokes in «Tokens de acceso»
- **WHEN** they press the 🎤 of the dialog
- **THEN** nothing is transcribed, and the dialog says that its access token no longer works

### Requirement: A failed dictation is said in the form and loses nothing

When a dictation cannot start or is cut (the microphone is blocked, the connection is lost, the voice process fails), the form SHALL say why and what to do, SHALL keep all its text and SHALL let the owner dictate again.

#### Scenario: The microphone is blocked

- **GIVEN** the shared dialog on a site where the browser has the microphone blocked
- **WHEN** the owner presses the 🎤
- **THEN** the dialog says that the microphone is blocked for this site and where to allow it, and the prompt stays as it was

#### Scenario: The connection is lost

- **GIVEN** a dictation recording into «Nueva tarea», with one phrase already in
- **WHEN** the panel loses its connection to the hub
- **THEN** the phrase stays, the form says that the dictation was cut, and the 🎤 shows again
