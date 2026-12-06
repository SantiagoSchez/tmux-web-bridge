# Proposal

GitHub issue: [#145 Campo de texto propio para escribir a Claude sin esperar a la red](https://github.com/SantiagoSchez/tmux-web-bridge/issues/145)

## Why

Typing into the panel is slow on a phone and on a computer: every letter travels from the browser to the hub and on to the machine, Claude Code redraws its input box, and the letter only shows when it comes back. On a phone the keyboard's autocorrection and prediction make it worse, because the input proxy has to diff what the keyboard rewrites. A text field of the panel's own, where the message is written locally and sent once, removes the round trip from typing.

## What Changes

- A **composer**: a textarea of the panel laid exactly over Claude Code's input box in the terminal, covering it, with the terminal's font, size, line height and background. It shows only while the active pane runs Claude Code and its box is detected on screen, follows the box when the lines under it change, grows upwards over the conversation up to a cap, and hides when there is no box (a permission or a menu, copy mode or scrolled back, a pane without Claude Code, a window that does not fit). In a split window it covers only the active pane's box.
- Sending pastes the whole text into the pane at once (bracketed paste) and presses Enter only when Claude Code is waiting or finished; while it works, the text is pasted without Enter and the panel says it was not sent. The owner can also paste without Enter on purpose (Alt+Enter, or a long press of the send button).
- Attachment markers (`[Image #N]`, `[Pasted text #N]`, the paths the panel uploads) stay in Claude Code's box and show fixed at the start of the composer; images and files pasted, dropped or attached from the composer go through the upload of today.
- The composer never reads nor deletes the text of Claude Code's box: it shows only while the box holds nothing after its markers, and stands aside (keys back to the terminal) while it holds text, whether pasted without Enter, recalled from the history with ↑ or typed from another device. This replaces two points of the issue's refinement, «the box's text moves into the composer and is deleted from the box» and its acceptance criterion «text typed on another device is in the composer when I open the window»: that text now shows in the box, with no composer, because no way to delete it from the box is safe for the attachment markers (see design, D4).
- Key routing on a computer: Enter sends, Shift+Enter a new line, Alt+Enter pastes without Enter; Esc, Tab, Shift+Tab, Ctrl+letters (but copy, paste and undo) and ↑/↓ with the composer empty go to the terminal; a letter typed in the terminal moves to the composer. On a phone: a tap on the box focuses the composer with autocorrection; Intro is a new line; the key bar keeps sending to the terminal.
- With the composer showing, the dictation and a scratchpad note's paste button insert their text at the composer's cursor instead of typing it into the pane.
- A draft per device, machine and pane, kept in `localStorage` until sent.
- A per-device preference «Campo de texto propio», on by default, turns it off to type straight into the terminal as today.

## Capabilities

### New Capabilities

- `claude-composer`: the panel's own text field over Claude Code's input box: when it shows and stands aside, what sending does, attachment markers, key routing, the draft and the preference that turns it off.

### Modified Capabilities

- `terminal-focus`: on a computer, opening a window gives the keyboard to the composer when it shows, instead of the terminal.
- `terminal-touch`: a tap that brings up the keyboard brings it up in the composer when it shows, and a tap outside the composer while typing in it is not a tap on the line being typed.
- `terminal-paste`: with the composer showing, pasted text goes into the composer; images and files are uploaded as today.
- `dictation`: with the composer showing, the dictated text goes into the composer, untyped, and «Enviar al terminar» does not apply.
- `scratchpads`: with the composer showing, a note's paste button inserts it into the composer and removes it unless pinned.

## Impact

- Layers: **web** (the composer, its placement, key, tap, paste and drop routing, dictation and scratchpad destinations, the preference, the draft), **server** (`POST /api/paste`, the `into=composer` mode of `POST /api/dictate`) and **shared** (`findInputBox`, the paste limit and the request types). No host-kit or browser-extension change.
- **API contract**:
  - New `POST /api/paste` with body `PasteRequest { host, pane, text, send }` and result `PasteResult { sent }`; 400 bad input or text over the limit, 404 pane gone, 502 the machine failed.
  - `POST /api/dictate` takes `into=composer`: it transcribes and cleans up as today, returns `DictateResult` and types nothing. Its only caller is `web/src/dictation.ts`.
- No data model change, no new environment variable, no payload of a message or job.
- External services: none new. The text of a message never reaches the hub's logs.

## Non-goals

- Completing `/commands` and `@files` in the composer.
- The composer in shells or in programs other than Claude Code.
- Queueing a message while Claude Code works: it is pasted without Enter.
- A button or a shortcut to open the composer: it shows whenever there is an empty box.
- Moving the text of Claude Code's box into the composer, automatically or with a button.
