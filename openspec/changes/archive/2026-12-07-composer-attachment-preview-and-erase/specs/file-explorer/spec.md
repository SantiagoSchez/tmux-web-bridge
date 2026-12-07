# Spec Delta

## MODIFIED Requirements

### Requirement: Each file shows its type's icon

Each file in the explorer's list SHALL show an icon of its type, decided by its name's extension, ignoring letter case: image, video, audio, PDF, Markdown, code, archive, or a generic file for any other name. The icons SHALL be drawings in the style of the panel's other icons, each type in its own colour of the theme, readable in the light and the dark theme, and the generic file in a neutral one; the type SHALL also show in the drawing itself, so no type is told apart by its colour alone. Folders SHALL keep their folder icon.

#### Scenario: A folder of mixed files

- **GIVEN** a folder holding `captura.PNG`, `actual.mp4`, `nota.m4a`, `factura.pdf`, `INDICE.md`, `app.ts`, `backup.tar.gz` and `notas.txt`
- **WHEN** the explorer shows it
- **THEN** each file shows, in that order, the icon of an image, a video, an audio, a PDF, Markdown, code, an archive and a generic file, and the first seven each in a colour of their own

#### Scenario: A file with no extension

- **GIVEN** a folder holding `LICENSE`
- **WHEN** the explorer shows it
- **THEN** `LICENSE` shows the generic file icon, in the neutral colour

#### Scenario: The light theme

- **GIVEN** the panel in the light theme
- **WHEN** the explorer shows `factura.pdf` and `app.ts`
- **THEN** their icons show in two different colours that read against the light background
