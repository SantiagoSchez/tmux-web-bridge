# terminal-renderer Specification

## Purpose

How the panel's terminal is painted: with the GPU (WebGL) whenever the browser allows it, so that a lot of output scrolls and types smoothly, and with the browser's DOM otherwise, so that the terminal always works.

## Requirements

### Requirement: The terminal paints with WebGL when the browser allows it
When a window opens and the browser supports WebGL2, the panel's terminal SHALL paint with WebGL, on a computer and on a phone. A browser without WebGL2 SHALL get the terminal painted with the DOM, with no visible error.

#### Scenario: A browser with WebGL2
- **GIVEN** a browser that supports WebGL2
- **WHEN** the owner opens a window
- **THEN** the terminal paints with WebGL, on a computer and on a phone

#### Scenario: A browser without WebGL
- **GIVEN** a browser without WebGL2 (WebGL disabled, or no GPU support)
- **WHEN** the owner opens a window
- **THEN** the terminal works with the DOM renderer, and the panel shows no error

### Requirement: A lost WebGL context falls back to the DOM and recovers
When the browser takes the terminal's WebGL context away and does not give it back, the terminal SHALL go on painting with the DOM, showing the same screen and taking input. The panel SHALL then try WebGL again when the page is in front: at once if it already is, else when it comes back. After 3 losses in a row, it SHALL stay with the DOM; a minute painting with WebGL without a loss SHALL start the count again.

#### Scenario: The context is lost in the background
- **GIVEN** the terminal painting with WebGL on a phone
- **WHEN** the tab goes to the background, the browser drops the WebGL context, and the owner brings the tab back
- **THEN** the terminal shows the pane and takes input, and paints with WebGL again if the browser allows it

#### Scenario: The context is lost while the page is in front
- **GIVEN** the terminal painting with WebGL in a visible tab
- **WHEN** the browser drops the WebGL context and does not restore it
- **THEN** the terminal goes on with the DOM renderer and tries WebGL again right away

#### Scenario: WebGL fails again on the retry
- **GIVEN** the terminal on the DOM after losing its WebGL context
- **WHEN** WebGL cannot be started again
- **THEN** the terminal stays with the DOM renderer, with no visible error, and does not try again

#### Scenario: The context keeps being lost
- **GIVEN** a terminal that has lost its WebGL context 3 times, with less than a minute of WebGL between each loss and the next
- **WHEN** the page comes back to the front
- **THEN** the terminal stays with the DOM renderer

#### Scenario: Switching apps many times on a phone
- **GIVEN** the terminal painting with WebGL on a phone whose browser drops the WebGL context each time the tab goes to the background
- **WHEN** the owner switches to another app and back more than 3 times, each time after more than a minute on the terminal
- **THEN** the terminal paints with WebGL again each time it comes back

### Requirement: Changing spaces does not pile up WebGL contexts
When the terminal is unmounted (the owner opens a window of another space), its WebGL context SHALL be released at once, so that opening windows of different spaces any number of times keeps the terminal on WebGL and the browser never reports too many WebGL contexts.

#### Scenario: Switching spaces many times
- **GIVEN** a browser that supports WebGL2
- **WHEN** the owner opens windows of different spaces, one after another, more than 16 times
- **THEN** the terminal still paints with WebGL, and the browser's console shows no warning about too many active WebGL contexts

### Requirement: The terminal behaves the same under either renderer
With WebGL as with the DOM, the terminal SHALL keep its selection (with a mouse, and on a phone with the long press, the handles and the loupe), its links and taps, its font size and its theme: the handles and the loupe fall on the right cells, the selected text is what gets copied, and a change of font size or theme redraws the whole screen with no leftovers and with the theme's colours.

#### Scenario: Selecting on a phone under WebGL
- **GIVEN** the terminal painting with WebGL on a phone
- **WHEN** the owner selects text with a long press, drags the handles and copies
- **THEN** the handles and the loupe fall on the cells under the finger, and the copied text is the selected one

#### Scenario: Links and taps under WebGL
- **GIVEN** the terminal painting with WebGL
- **WHEN** the owner taps or clicks a link or a pane
- **THEN** the panel does what the `terminal-links` and `terminal-touch` capabilities say

#### Scenario: A font that arrives after the text is drawn
- **GIVEN** the terminal painting with WebGL before one of the panel's fonts has loaded (the symbols Claude Code draws, such as ⏺ or ⎿, or the panel's monospace font on a slow network)
- **WHEN** that font finishes loading
- **THEN** the terminal redraws what it shows with that font, as it does with the DOM, instead of keeping the fallback glyphs or boxes

#### Scenario: Changing the font size or the theme under WebGL
- **GIVEN** the terminal painting with WebGL
- **WHEN** the owner changes the terminal's font size or the panel's theme
- **THEN** the terminal redraws with the new size or the theme's colours, with no leftovers of the previous drawing
