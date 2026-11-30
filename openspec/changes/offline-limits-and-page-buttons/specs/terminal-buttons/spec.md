# Spec Delta

## ADDED Requirements

### Requirement: The page buttons stay until a full-screen program may be back at its end

A full-screen program (Claude Code, an editor) does not report whether it is scrolled back. The panel SHALL keep the page buttons while that program may still be scrolled back, whatever mix of finger drags, «Página anterior» and «Página siguiente» took it there. «Ir al final» SHALL hide them. «Página siguiente» SHALL take back what an earlier «Página anterior» added, so that dragging down as far as the finger dragged up hides them. They MAY stay after the program is back at its end.

#### Scenario: Dragging up, then paging down

- **GIVEN** Claude Code open in the panel, and the owner dragged its text up with the finger by ten lines
- **WHEN** the owner taps «Página siguiente», on a terminal more than ten rows high
- **THEN** «Página anterior», «Página siguiente» and «Ir al final» still show

#### Scenario: Paging up, then dragging down

- **GIVEN** Claude Code open in the panel, and the owner tapped «Página anterior» once
- **WHEN** the owner drags the text down with the finger by fewer lines than the terminal has rows
- **THEN** the page buttons still show

#### Scenario: Paging up and down, then dragging back down

- **GIVEN** Claude Code open in the panel, and the owner dragged its text up with the finger by ten lines, tapped «Página anterior» once and then «Página siguiente» once
- **WHEN** the owner drags the text down by ten lines
- **THEN** the page buttons hide, and the floating 📎 and 🎤 come back

#### Scenario: Paging up, dragging up, then paging down

- **GIVEN** Claude Code open in the panel, and the owner dragged its text up with the finger by ten lines, tapped «Página anterior» once and dragged up ten more lines
- **WHEN** the owner taps «Página siguiente» once
- **THEN** the page buttons still show

#### Scenario: Dragging past the end between the pages

- **GIVEN** Claude Code scrolled back, and the owner tapped «Página anterior», dragged the text down past the program's end and dragged it back up by twenty lines
- **WHEN** the owner taps «Página siguiente»
- **THEN** the page buttons still show

#### Scenario: Back to the end with «Ir al final»

- **GIVEN** Claude Code scrolled back, with the page buttons showing
- **WHEN** the owner taps «Ir al final»
- **THEN** the page buttons hide, and the floating 📎 and 🎤 come back

#### Scenario: Only the finger

- **GIVEN** Claude Code open in the panel, and the owner dragged its text up with the finger by ten lines
- **WHEN** the owner drags it down by ten lines
- **THEN** the page buttons hide, as before this change
