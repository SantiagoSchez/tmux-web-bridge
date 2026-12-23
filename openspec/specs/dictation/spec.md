# dictation Specification

## Purpose

How a dictation is started, stopped and delivered to its pane: the recording mode that the 🎤 button and the dictation shortcut share, and whether the dictated text is sent with Enter.

## Requirements

### Requirement: Hold mode

With the recording mode «Mantener pulsado», the 🎤 button and the dictation shortcut SHALL record only while they are held, and releasing them SHALL stop and send. A press shorter than 300 ms SHALL discard the recording and tell the owner to hold while talking. Escape, even with the shortcut's modifier keys held, or sliding the finger off the button before releasing, SHALL discard. The repeats of the held shortcut's key SHALL NOT reach the terminal.

#### Scenario: Shortcut held

- **GIVEN** the recording mode «Mantener pulsado»
- **WHEN** the owner holds the dictation shortcut, talks for two seconds and releases it
- **THEN** the recording stops on the release and the hub transcribes what was said

#### Scenario: Shortcut pressed too briefly

- **GIVEN** the recording mode «Mantener pulsado»
- **WHEN** the owner presses the dictation shortcut and releases it within 300 ms
- **THEN** nothing is sent, and the panel says to hold the shortcut while talking

#### Scenario: Short press while the dictation is not ready

- **GIVEN** the recording mode «Mantener pulsado» and the voice model still downloading
- **WHEN** the owner presses the dictation shortcut and releases it within 300 ms
- **THEN** the panel says only that the voice model is downloading, not to hold the shortcut

#### Scenario: Escape while the shortcut is held

- **GIVEN** the recording mode «Mantener pulsado» and the shortcut Ctrl+Shift+Espacio held while recording
- **WHEN** the owner presses Escape without letting go of Ctrl and Shift
- **THEN** the recording is thrown away, and the later release of the shortcut sends nothing

#### Scenario: Window loses the keyboard while held

- **GIVEN** the recording mode «Mantener pulsado» and the shortcut held while recording
- **WHEN** the browser window loses the keyboard before the shortcut is released
- **THEN** the recording stops and is sent, as if the shortcut had been released

### Requirement: Tap mode

With the recording mode «Tocar y volver a tocar», a tap on the 🎤 button or a press of the dictation shortcut SHALL start recording, and the next tap or press SHALL stop and send. Releasing the shortcut SHALL do nothing, however long it was held. «✕» or Escape, with or without modifier keys held, SHALL discard.

#### Scenario: Shortcut pressed twice

- **GIVEN** the recording mode «Tocar y volver a tocar»
- **WHEN** the owner presses the dictation shortcut, talks for three seconds and presses it again
- **THEN** the recording stops on the second press and the hub types the rest of what was said

#### Scenario: Shortcut held and released

- **GIVEN** the recording mode «Tocar y volver a tocar»
- **WHEN** the owner holds the dictation shortcut for two seconds and releases it
- **THEN** the recording goes on after the release, until the next press

#### Scenario: Escape discards

- **GIVEN** the recording mode «Tocar y volver a tocar» and a recording started with the shortcut
- **WHEN** the owner presses Escape before pausing
- **THEN** the recording is thrown away and nothing is typed into the pane

### Requirement: The dictation is sent when it ends

Ajustes › Dictado SHALL have a setting «Enviar al terminar», kept by the hub and off by default. When it is on, the dictation ends without being discarded, something was understood and, at that moment, the pane runs an agent (Claude Code, Antigravity or Copilot CLI) the kit marks waiting (🤖) or finished (✅), out of tmux's copy mode, the hub SHALL press Enter right after the last text (cleaned, or the last phrase). Otherwise no Enter SHALL be pressed; each phrase stays followed by a space.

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

### Requirement: Settings name the mode for the button and the shortcut

Ajustes › Dictado SHALL offer the recording mode as «Modo de grabación», with «Mantener pulsado» and «Tocar y volver a tocar», and SHALL describe how both the 🎤 button and the dictation shortcut behave in the mode chosen.

#### Scenario: Description follows the mode

- **GIVEN** Ajustes › Dictado open with «Mantener pulsado» chosen
- **WHEN** the owner chooses «Tocar y volver a tocar»
- **THEN** the description of the button and of the shortcut changes to tapping or pressing once to start and again to send

### Requirement: Phrases are typed while the owner talks

While a dictation records, the hub SHALL type each phrase into the pane as soon as the owner pauses after it and the phrase is transcribed, followed by a space, without waiting for the dictation to end. A pause SHALL be about half a second of silence; a phrase with no pause SHALL be cut after 20 seconds. Silence alone SHALL type nothing.

#### Scenario: Two phrases with a pause

- **GIVEN** a dictation recording into a pane
- **WHEN** the owner says «revisa los tests», pauses for a second and goes on talking
- **THEN** «revisa los tests » is in the pane while the owner is still talking, before the dictation ends

#### Scenario: Last phrase on stop

- **GIVEN** a dictation recording into a pane, with one phrase already typed
- **WHEN** the owner says «y luego el lint» and stops the dictation without pausing first
- **THEN** «y luego el lint » is typed after the first phrase once the recording stops

#### Scenario: Long phrase without a pause

- **GIVEN** a dictation recording into a pane
- **WHEN** the owner talks for 30 seconds without pausing
- **THEN** the first part is typed after about 20 seconds, and the rest when the owner pauses or stops

#### Scenario: Silence

- **GIVEN** a dictation recording into a pane
- **WHEN** the owner stops it without having said anything
- **THEN** nothing is typed, and the panel says nothing was understood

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

### Requirement: A phrase that cannot be typed ends the dictation

When a phrase cannot be transcribed or typed (the pane closed, the machine stopped answering), the hub SHALL end the dictation with an error and keep running. The phrases already typed SHALL stay, and nothing more SHALL be typed, cleaned or sent.

#### Scenario: Phrase cannot be typed

- **GIVEN** a dictation recording into a pane, with one phrase already typed
- **WHEN** the pane closes, or its machine stops answering, before the next phrase is typed
- **THEN** the hub ends the dictation and keeps serving the other panes and devices, the panel shows the error and its 🎤 again, and no later phrase, cleanup or Enter is sent

### Requirement: Discarding keeps what was typed

Discarding a dictation (Escape, «✕», sliding off the 🎤, or letting go of it too soon) SHALL stop the recording and drop the phrase not yet typed. The phrases already typed SHALL stay in the pane, and neither the cleanup nor Enter SHALL follow.

#### Scenario: Discarded after two phrases

- **GIVEN** a dictation recording into Claude Code waiting, with «Limpieza» and «Enviar al terminar» on, and two phrases already typed
- **WHEN** the owner presses Escape in the middle of a third phrase
- **THEN** the two phrases stay in the input box as typed, the third is not typed, and nothing is cleaned or sent

#### Scenario: Connection lost

- **GIVEN** a dictation recording, with one phrase already typed
- **WHEN** the panel loses its connection to the hub
- **THEN** the hub stops the dictation as if it were discarded, the typed phrase stays, and the panel says the dictation was cut

#### Scenario: Connection lost while the hub finishes

- **GIVEN** «Limpieza» and «Enviar al terminar» on, and a dictation to Claude Code waiting that the owner has just stopped, its cleanup still running
- **WHEN** the panel loses its connection to the hub
- **THEN** the hub neither empties the box nor presses Enter, the phrases stay as they were typed, and the panel says the dictation was cut

### Requirement: The voice model does not weigh on the rest of the hub

With dictation on, the hub SHALL keep the voice model and the pause detector in a process of their own, apart from the one that polls the machines and serves the panel, whose memory SHALL stay as with dictation off. That process SHALL end when dictation is turned off, and whenever the hub ends, however it ends.

#### Scenario: Idle hub with dictation ready

- **GIVEN** a hub with its machines connected and nobody using the panel
- **WHEN** dictation is on and ready
- **THEN** the process that polls the machines takes about the same memory and CPU as with dictation off

#### Scenario: Dictation turned off

- **GIVEN** dictation on and ready
- **WHEN** the owner turns it off in Ajustes › Dictado
- **THEN** the voice process ends and its memory is free

#### Scenario: Turned off while the model loads

- **GIVEN** dictation just turned on, its voice model still loading
- **WHEN** the owner turns it off
- **THEN** the voice process ends, and dictation stays off

#### Scenario: The hub is stopped or killed

- **GIVEN** dictation on, its voice model loading, ready or transcribing
- **WHEN** the hub is stopped, or its process is killed
- **THEN** no voice process is left running

### Requirement: Dictation comes back when its voice process ends

When the voice process ends unexpectedly, the hub SHALL keep serving everything else, SHALL end each dictation in progress with an error, the phrases already transcribed typed and kept, with no cleanup and no Enter, and SHALL start the process again on its own. It SHALL wait before each start, longer after each consecutive failure, up to a minute. Until the model is ready again, dictation SHALL say that it is not ready.

#### Scenario: The voice process ends during a dictation

- **GIVEN** a dictation recording into a pane, with one phrase already typed
- **WHEN** the voice process is killed
- **THEN** the dictation ends with an error, the typed phrase stays with no cleanup and no Enter, and the panels, terminals and polls go on

#### Scenario: The system runs out of memory

- **GIVEN** a hub installed as a systemd service or in Docker, with dictation ready
- **WHEN** the system kills the voice process for lack of memory
- **THEN** the hub keeps running, its panels and terminals still open, and loads the model again

#### Scenario: Ready again without the owner doing anything

- **GIVEN** a voice process that was ready and has just been killed
- **WHEN** a few seconds pass
- **THEN** the hub has loaded the model in a new process, and the owner can dictate again

#### Scenario: Dictating while it comes back

- **GIVEN** a voice process that ended and has not loaded its model again
- **WHEN** the owner presses the 🎤 or the dictation shortcut
- **THEN** nothing is recorded, and the panel says that the voice process ended and is starting again, or that the model is loading

#### Scenario: It ends again and again

- **GIVEN** a voice process that ends every time it loads the model
- **WHEN** the hub starts it again
- **THEN** each wait is longer than the one before, up to a minute, and the hub goes on polling and serving the panel meanwhile

#### Scenario: Turned off while waiting

- **GIVEN** a voice process that ended, the hub waiting to start it again
- **WHEN** the owner turns dictation off
- **THEN** it is not started again

### Requirement: Turned on during a download, dictation shows it

While the voice models download, dictation turned off and on again SHALL say that they are downloading, with the progress of that download, and SHALL not start another one.

#### Scenario: Turned off and on during the download

- **GIVEN** dictation turned on for the first time, its voice models half downloaded
- **WHEN** the owner turns it off and on again
- **THEN** the panel says that the voice model is downloading and how much of it has arrived, and dictation gets ready when that download ends
