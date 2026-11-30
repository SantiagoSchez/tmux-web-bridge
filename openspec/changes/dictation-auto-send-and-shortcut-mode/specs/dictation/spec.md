# Spec Delta

## Purpose

How a dictation is started, stopped and delivered to its pane: the recording mode that the 🎤 button and the dictation shortcut share, and whether the dictated text is sent with Enter.

## ADDED Requirements

### Requirement: Hold mode

With the recording mode «Mantener pulsado», the 🎤 button and the dictation shortcut SHALL record only while they are held, and releasing them SHALL stop and send. A press shorter than 300 ms SHALL discard the recording and tell the owner to hold while talking. Escape, or sliding the finger off the button before releasing, SHALL discard.

#### Scenario: Shortcut held

- **GIVEN** the recording mode «Mantener pulsado»
- **WHEN** the owner holds the dictation shortcut, talks for two seconds and releases it
- **THEN** the recording stops on the release and the hub transcribes what was said

#### Scenario: Shortcut pressed too briefly

- **GIVEN** the recording mode «Mantener pulsado»
- **WHEN** the owner presses the dictation shortcut and releases it within 300 ms
- **THEN** nothing is sent, and the panel says to hold the shortcut while talking

#### Scenario: Window loses the keyboard while held

- **GIVEN** the recording mode «Mantener pulsado» and the shortcut held while recording
- **WHEN** the browser window loses the keyboard before the shortcut is released
- **THEN** the recording stops and is sent, as if the shortcut had been released

### Requirement: Tap mode

With the recording mode «Tocar y volver a tocar», a tap on the 🎤 button or a press of the dictation shortcut SHALL start recording, and the next tap or press SHALL stop and send. Releasing the shortcut SHALL do nothing, however long it was held. «✕» or Escape SHALL discard.

#### Scenario: Shortcut pressed twice

- **GIVEN** the recording mode «Tocar y volver a tocar»
- **WHEN** the owner presses the dictation shortcut, talks for three seconds and presses it again
- **THEN** the recording stops on the second press and the hub transcribes what was said

#### Scenario: Shortcut held and released

- **GIVEN** the recording mode «Tocar y volver a tocar»
- **WHEN** the owner holds the dictation shortcut for two seconds and releases it
- **THEN** the recording goes on after the release, until the next press

#### Scenario: Escape discards

- **GIVEN** the recording mode «Tocar y volver a tocar» and a recording started with the shortcut
- **WHEN** the owner presses Escape
- **THEN** the recording is thrown away and nothing is typed into the pane

### Requirement: Send when the dictation ends

Ajustes › Dictado SHALL have a setting «Enviar al terminar», kept by the hub for every machine and device and off until the owner turns it on. When it is on, the hub SHALL press Enter in the pane right after typing the dictated text, without the trailing space it adds otherwise. When it is off, the text SHALL be typed followed by a space and without Enter.

#### Scenario: Sent with Enter

- **GIVEN** «Enviar al terminar» on and a pane running Claude Code
- **WHEN** the owner dictates «revisa los tests»
- **THEN** «revisa los tests» is typed into the pane and submitted, as if the owner had pressed Enter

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

### Requirement: Settings name the mode for the button and the shortcut

Ajustes › Dictado SHALL offer the recording mode as «Modo de grabación», with «Mantener pulsado» and «Tocar y volver a tocar», and SHALL describe how both the 🎤 button and the dictation shortcut behave in the mode chosen.

#### Scenario: Description follows the mode

- **GIVEN** Ajustes › Dictado open with «Mantener pulsado» chosen
- **WHEN** the owner chooses «Tocar y volver a tocar»
- **THEN** the description of the button and of the shortcut changes to tapping or pressing once to start and again to send
