# Spec Delta

## MODIFIED Requirements

### Requirement: Pasting into the composer

When the composer shows and has the focus, pasted text SHALL go into the composer at its cursor and SHALL NOT reach the pane. An image or a file pasted or dropped there, with no text, SHALL be uploaded to the pane's machine and its path typed into Claude Code's box without Enter, as from the terminal, and the composer SHALL keep what it holds. On a Mac, Ctrl+V SHALL still reach Claude Code, which reads the Mac's own clipboard.

#### Scenario: Text pasted into the composer

- **GIVEN** the composer showing with «mira » typed in it, and text on the clipboard
- **WHEN** the owner presses Ctrl+V on Linux, or Cmd+V on a Mac
- **THEN** the text appears in the composer after «mira » and Claude Code's box stays as it was

#### Scenario: A screenshot pasted into the composer

- **GIVEN** the composer showing with «mira esto» typed in it, and a screenshot on the clipboard
- **WHEN** the owner pastes it
- **THEN** the image is uploaded, Claude Code turns its path into `[Image #1]`, the composer shows `[Image #1]` in the row of attachments above it and still holds «mira esto»

#### Scenario: A file dropped on the window

- **GIVEN** the composer showing with text typed in it
- **WHEN** the owner drops a PDF on the window
- **THEN** the PDF is uploaded, it shows as an attachment in the row above the composer and the typed text stays

#### Scenario: Ctrl+V on a Mac with the composer

- **GIVEN** the panel on a Mac with the composer focused
- **WHEN** the owner presses Ctrl+V
- **THEN** `^V` reaches the pane, so Claude Code reads the Mac's own clipboard as before
