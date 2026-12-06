# panel-scrollbars Specification

## Purpose

Draws the scrollbars of the panel's scrollable areas in the colours of the theme in use, instead of the browser's own, without changing how scrolling works.

## Requirements

### Requirement: Scrollbars follow the theme on a computer

On a device with a mouse, every scrollable area of the panel SHALL draw a thin scrollbar whose thumb takes the colours of the theme in use (dark or light) over a transparent track. The thumb SHALL turn more visible while the pointer is over the area, and more still while it is over the thumb where the browser allows it (Chrome and Safari). This SHALL hold in Chrome, Firefox and Safari, and SHALL change with the theme without reloading.

#### Scenario: A long list in the dark theme

- **GIVEN** a computer with the dark theme and a list longer than the screen
- **WHEN** the owner looks at the list's scrollbar
- **THEN** it is thin, with a thumb in the dark theme's colours over a transparent track

#### Scenario: Switching the theme

- **GIVEN** the scratchpads scrolled on a computer with the dark theme
- **WHEN** the owner switches to the light theme in the settings
- **THEN** the scratchpads' scrollbar takes the light theme's colours at once

#### Scenario: Hovering the area

- **GIVEN** the settings open on a computer, longer than their sheet
- **WHEN** the owner moves the pointer over the settings
- **THEN** the scrollbar's thumb turns more visible than at rest

#### Scenario: Hovering the thumb in Chrome

- **GIVEN** the settings open in Chrome on a computer, longer than their sheet
- **WHEN** the owner moves the pointer over the scrollbar's thumb
- **THEN** the thumb turns more visible than with the pointer elsewhere on the settings

### Requirement: Areas outside the themed scrollbars keep theirs

On a touch screen the panel SHALL keep the system's own scrollbar. The strips that scroll sideways without a visible scrollbar (the limits strip on a phone, the rows that scroll sideways) SHALL still show none, and the terminal SHALL keep the scrollbar it draws itself.

#### Scenario: A phone keeps its scrollbar

- **GIVEN** a phone
- **WHEN** the owner scrolls the list
- **THEN** the scrollbar is the phone's own, which hides itself when scrolling stops

#### Scenario: The limits strip stays without a scrollbar

- **GIVEN** a phone whose limits strip is wider than the screen
- **WHEN** the owner swipes the strip sideways
- **THEN** it scrolls with no scrollbar shown

#### Scenario: The terminal keeps its own scrollbar

- **GIVEN** a window open on a computer with scrollback
- **WHEN** the owner scrolls the terminal
- **THEN** the terminal's scrollbar is the one xterm draws, as before
