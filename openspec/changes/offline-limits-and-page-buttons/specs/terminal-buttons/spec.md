# Spec Delta

## ADDED Requirements

### Requirement: The page buttons stay until a full-screen program may be back at its end

A full-screen program (Claude Code, an editor) does not report whether it is scrolled back. The panel SHALL keep the page buttons while that program may still be scrolled back, whatever mix of finger drags, «Página anterior» and «Página siguiente» took it there; «Ir al final» SHALL hide them. They MAY stay after the program is back at its end.

#### Scenario: Dragging up, then paging down

- **GIVEN** Claude Code open in the panel, and the owner dragged its text up with the finger by ten lines
- **WHEN** the owner taps «Página siguiente», on a terminal more than ten rows high
- **THEN** «Página anterior», «Página siguiente» and «Ir al final» still show

#### Scenario: Paging up, then dragging down

- **GIVEN** Claude Code open in the panel, and the owner tapped «Página anterior» once
- **WHEN** the owner drags the text down with the finger by fewer lines than the terminal has rows
- **THEN** the page buttons still show

#### Scenario: Back to the end with «Ir al final»

- **GIVEN** Claude Code scrolled back, with the page buttons showing
- **WHEN** the owner taps «Ir al final»
- **THEN** the page buttons hide, and the floating 📎 and 🎤 come back

#### Scenario: Only the finger

- **GIVEN** Claude Code open in the panel, and the owner dragged its text up with the finger by ten lines
- **WHEN** the owner drags it down by ten lines
- **THEN** the page buttons hide, as before this change
