# Spec Delta

## MODIFIED Requirements

### Requirement: Transcribing indicator

From the moment a recording is sent until the text arrives or the dictation fails, the 🎤 button SHALL show a spinning ring in place of its label, on the button's normal background, and SHALL not take a tap. When the dictation ends, the button SHALL show its idle label again: 🎤. A discarded recording SHALL not show the ring.

#### Scenario: Ring while the hub transcribes

- **GIVEN** a dictation recording
- **WHEN** the owner releases the button (hold mode) or taps it (tap mode)
- **THEN** the button shows a spinning ring on its normal background, not red, and a tap on it does nothing

#### Scenario: Back to the label when the text arrives

- **GIVEN** the button showing the ring
- **WHEN** the hub returns the text and it is typed into the pane
- **THEN** the button shows 🎤 again

#### Scenario: Back to the label when the dictation fails

- **GIVEN** the button showing the ring
- **WHEN** the hub answers with an error
- **THEN** the error is shown and the button shows its idle label again

#### Scenario: Discarded recording

- **GIVEN** a dictation recording
- **WHEN** the owner discards it (sliding off the button, «✕» or Escape)
- **THEN** the button shows its idle label without showing the ring
