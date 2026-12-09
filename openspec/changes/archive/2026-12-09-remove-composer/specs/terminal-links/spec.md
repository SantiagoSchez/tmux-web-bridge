# Spec Delta

## ADDED Requirements

### Requirement: The hub reads a window's new size right away

The hub SHALL read the machine's tmux again shortly after one of its web terminals changes size, switches to another window or attaches, instead of waiting for its next poll, so the panel knows the window's new size within one call to the machine. A read the hub asks for while another is running SHALL be a new one, started after the running one ends.

#### Scenario: A split window opened on a phone

- **GIVEN** a window split into two panes whose folders both hold a `docs/notes.md`, last sized by a computer's tmux client to 120 columns, with the right pane selected
- **WHEN** the owner opens it on a phone, whose terminal is 53 columns wide, and right away taps `docs/notes.md` written in the left pane
- **THEN** the viewer opens the left pane's `docs/notes.md` without waiting for the hub's next poll

#### Scenario: A read asked for during a poll

- **GIVEN** a poll of a machine that read tmux before a web terminal changed size and has not ended yet
- **WHEN** the hub asks to read the machine again
- **THEN** the panel receives the window's new size from a read started after that poll ended
