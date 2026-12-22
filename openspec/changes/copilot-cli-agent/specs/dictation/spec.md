# Spec Delta

## MODIFIED Requirements

### Requirement: The dictation is sent when it ends

Ajustes › Dictado SHALL have a setting «Enviar al terminar», kept by the hub and off by default. When it is on, the dictation ends without being discarded, something was understood and, at that moment, the pane runs an agent (Claude Code, Antigravity or Copilot CLI) that the kit marks waiting (🤖) or finished (✅), out of tmux's copy mode, the hub SHALL press Enter right after the dictation's last text (cleaned, or the last phrase). Otherwise no Enter SHALL be pressed; each phrase stays followed by a space.

#### Scenario: Sent with Enter

- **GIVEN** «Enviar al terminar» on and a pane where Claude Code is waiting (🤖) or finished (✅)
- **WHEN** the owner dictates «revisa los tests» and the dictation ends
- **THEN** «revisa los tests» is typed into the pane and submitted, as if the owner had pressed Enter

#### Scenario: Sent to Antigravity waiting

- **GIVEN** «Enviar al terminar» on and a pane where Antigravity is waiting (🤖) or finished (✅)
- **WHEN** the owner dictates «revisa los tests» and the dictation ends
- **THEN** «revisa los tests» is typed into Antigravity's input box and submitted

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

- **GIVEN** «Enviar al terminar» on and a pane with Claude Code waiting on a machine whose poll fails right before the end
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

#### Scenario: Sent to Copilot CLI waiting

- **GIVEN** «Enviar al terminar» on and a pane where Copilot CLI is waiting (🤖) or finished (✅)
- **WHEN** the owner dictates «revisa los tests» and the dictation ends
- **THEN** «revisa los tests» is typed into Copilot CLI's input box and submitted

### Requirement: The cleanup replaces the typed text at the end

With «Limpieza» on and at least four words dictated, when the dictation ends the hub SHALL clean the whole transcript with the cleanup model. If it succeeds and the pane, read right then, runs an agent (Claude Code, Antigravity or Copilot CLI), is not in tmux's copy mode, does not ask a permission (💬) or a question (🙋), the hub SHALL empty that agent's input box before the cursor, with the agent's own keys, and type the cleaned text there. It SHALL do so without interrupting the agent.

#### Scenario: Cleaned on Claude Code waiting

- **GIVEN** «Limpieza» on and a pane where Claude Code is waiting (🤖) with an empty input box
- **WHEN** the owner dictates «eh pues revisa los tests, no, espera, el lint» and the dictation ends, and the cleanup model returns «Revisa el lint.»
- **THEN** the phrases typed while talking are replaced in the box by «Revisa el lint.»

#### Scenario: Cleaned while Claude Code works

- **GIVEN** «Limpieza» on and a pane where Claude Code is working (🔨)
- **WHEN** a dictation of five words ends and the cleanup succeeds
- **THEN** the input box holds only the cleaned text, and Claude Code goes on working

#### Scenario: Cleaned on Antigravity waiting

- **GIVEN** «Limpieza» on and a pane where Antigravity is waiting (🤖) with an empty input box
- **WHEN** the owner dictates five words and the dictation ends, and the cleanup succeeds
- **THEN** the phrases typed while talking are replaced in Antigravity's box by the cleaned text

#### Scenario: What was typed before the dictation goes too

- **GIVEN** «Limpieza» on and Claude Code waiting with «hola» already typed in its input box
- **WHEN** the owner dictates five words and the dictation ends
- **THEN** the box holds only the cleaned text

#### Scenario: Not replaced outside a ready agent

- **GIVEN** «Limpieza» on and a pane running a shell
- **WHEN** the owner dictates five words and the dictation ends
- **THEN** the phrases stay as they were typed, and the panel says the text was left as heard because the pane is not an agent ready for it

#### Scenario: Not replaced in a permission, a question or copy mode

- **GIVEN** «Limpieza» on and a pane where the agent asks a permission (💬) or a question (🙋), or is in tmux's copy mode, when the dictation ends
- **WHEN** the cleanup succeeds
- **THEN** no key is sent to empty the box, the phrases stay as they were typed, and the panel says so

#### Scenario: Cleanup fails or takes too long

- **GIVEN** «Limpieza» on and a dictation of five words to Claude Code waiting
- **WHEN** the cleanup model does not answer within the time limit of Ajustes › Dictado, or answers something unusable
- **THEN** the phrases stay as they were typed, and the panel says the text went as heard

#### Scenario: Short dictation

- **GIVEN** «Limpieza» on
- **WHEN** the owner dictates «la tercera» and the dictation ends
- **THEN** «la tercera » stays as typed and the cleanup model is not asked

#### Scenario: Without cleanup

- **GIVEN** «Limpieza» set to «Sin limpieza» and «Enviar al terminar» off
- **WHEN** a dictation of any length ends
- **THEN** the phrases stay as they were typed and nothing more is sent to the pane

#### Scenario: Cleaned on Copilot CLI waiting

- **GIVEN** «Limpieza» on and a pane where Copilot CLI is waiting (🤖) with an empty input box
- **WHEN** the owner dictates five words and the dictation ends, and the cleanup succeeds
- **THEN** the phrases typed while talking are replaced in Copilot CLI's box by the cleaned text

### Requirement: An input box with an attachment is not emptied

Before emptying an agent's input box, the hub SHALL read it from the screen. When it holds an attachment (an image or a long paste, which Claude Code shows as `[Image #n]` or `[Pasted text #n …]` in its box, Copilot CLI as `[image: …]` or `[Paste #n - …]` in its box, and Antigravity as a line `📎 … media attached` right above its box), the hub SHALL leave the box and the phrases as they are and the panel SHALL say why.

#### Scenario: Not replaced when the box holds an attachment

- **GIVEN** «Limpieza» on and Claude Code waiting with `[Pasted text #1 +30 lines]` (or `[Image #1]`) in its input box
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** no key is sent to empty the box, the attachment and the phrases stay as they were, and the panel says the text was left as heard because the box holds an attachment

#### Scenario: An attachment earlier in the conversation does not count

- **GIVEN** «Limpieza» on and Claude Code waiting with an empty input box, and `[Image #1]` in an earlier message shown above it
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** the box holds only the cleaned text

#### Scenario: An Antigravity box with a pending image

- **GIVEN** «Limpieza» on and `agy` waiting with `▸ 📎 1 media attached (file, 75 B, image/png)` right above its input box
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** no key is sent to empty the box, the attachment and the phrases stay as they were, and the panel says why

#### Scenario: An image sent earlier in an Antigravity conversation

- **GIVEN** «Limpieza» on and `agy` waiting with an empty input box, and `▸ 📎 1 image(s) (75 B)` in an earlier message shown above it
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** the box holds only the cleaned text

#### Scenario: A Copilot CLI box with a long paste

- **GIVEN** «Limpieza» on and Copilot CLI waiting with `[Paste #1 - 40 lines]` (or `[image: red.png]`) in its input box
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** no key is sent to empty the box, the attachment and the phrases stay as they were, and the panel says why
