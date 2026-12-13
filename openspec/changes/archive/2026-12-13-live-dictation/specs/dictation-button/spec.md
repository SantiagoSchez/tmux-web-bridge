## MODIFIED Requirements

### Requirement: Transcribing indicator

From the moment a recording stops until the hub ends the dictation (its last phrase typed, and the cleanup done when it applies) or the dictation fails, the 🎤 button SHALL show a spinning ring in place of its label, on the button's normal background, and SHALL not take a tap. When the dictation ends, the button SHALL show its idle label again: 🎤. A discarded recording SHALL not show the ring. When the hub refuses the dictation or the connection to it is lost while the browser is still opening the microphone, the button SHALL show its idle label again, without the clock or the ring, and the microphone SHALL be closed as soon as it opens.

#### Scenario: Ring while the hub transcribes

- **GIVEN** a dictation recording
- **WHEN** the owner releases the button (hold mode) or taps it (tap mode)
- **THEN** the button shows a spinning ring on its normal background, not red, and a tap on it does nothing

#### Scenario: Back to the label when the text arrives

- **GIVEN** the button showing the ring
- **WHEN** the hub has typed the last phrase and, with «Limpieza» on, replaced the text with the cleaned one or left it as heard
- **THEN** the button shows 🎤 again

#### Scenario: Back to the label when the dictation fails

- **GIVEN** the button showing the ring
- **WHEN** the hub answers with an error, or the connection to the hub is lost
- **THEN** the error is shown and the button shows its idle label again

#### Scenario: Discarded recording

- **GIVEN** a dictation recording
- **WHEN** the owner discards it (sliding off the button, «✕» or Escape)
- **THEN** the button shows its idle label without showing the ring

#### Scenario: Refused while the microphone opens

- **GIVEN** the owner starts a dictation and the browser is still opening the microphone
- **WHEN** the hub refuses the dictation, or the connection to the hub is lost
- **THEN** the error is shown, the microphone is closed once it opens, nothing is recorded, and the button shows 🎤 without the clock or the ring
