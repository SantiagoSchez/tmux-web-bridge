# Design

## Context

See proposal.md (Why). The parts of the code that shape the approach:

- `Composer.tsx` routes its keydowns with `composerKey()` of `shared/composer.ts`; `/` and `@` are plain characters there (`keep`). Its `submit()` waits for an attachment removal on its way (`removed()`), empties itself and its draft, reports `onSend('start')`, calls `POST /api/paste` and reports `onSend('sent' | 'over')`; with `send: false` it then calls `onPasted()`, which hands the keyboard to the terminal (`composerPasted()` in `TerminalView`).
- `POST /api/paste` (`server/src/index.ts`) narrows its body inline and calls `sendComposer()` → `pasteIntoPane()` (`server/src/paste.ts`): `load-buffer`, `paste-buffer -p` (bracketed when the program asked for it), and with `submit` an Enter after `SUBMIT_PAUSE_MS` (150 ms), because an Enter read in the same chunk as the end of a paste can be taken as part of it. Its only caller is `Composer.tsx`.
- `TerminalView.detect()` runs on every xterm render. It shows the composer once `composerShows()` has found an empty box for 150 ms, and hides it when the box is missing (`composerHides()`), at once when the box is read holding text (`composerYields()`). While the composer's own send is on its way (`sendCover`, set by `composerSend()`), `composerShows()` keeps returning the box even when it holds the sent text.
- While the composer shows, a letter typed on the terminal (computer) is written into the composer with `setRangeText` and a synthetic `input` event (`attachCustomKeyEventHandler` in `TerminalView`). The dictation and the scratchpads insert with `setRangeText` and no event (`composerAt.insert`).
- On a touch device a tap runs `tapAction()` of `shared/tap.ts`: while the owner types on the terminal (`typing`: the input proxy focused, keyboard up, live end) it returns `cursor`, and `moveCursorTo()` sends ← and → toward the tapped cell, up to 8 rows from the cursor. Otherwise it may click the pane with `clickReport()`.
- `web` has no test runner: what deserves a test is pure logic in `shared/`, tested from `server/src/*.test.ts` (web-standards, «Testing»). `server/src/paste.test.ts` runs a real, isolated tmux.

## Goals / Non-Goals

**Goals:**

- The character reaches Claude Code as a typed key, after the text, and the keys the owner types next arrive after it, whatever the latency.
- The composer never shows again over the box between ceding and Claude Code drawing the character.
- The rule of when to cede, and the tap rule, are pure functions with tests.

**Non-Goals:**

- Reading Claude Code's menu: the panel only sends keys and clicks.
- Any change to how the composer sends with Enter or pastes with Alt+Enter.

## Flow

```
Composer (input event)            hub (POST /api/paste)                    pane
  menuCede(prev, next, caret) ─┐
  await removed()              │
  onSend('start')  (cover)     │
  POST {text, send:false, key} ├──► load-buffer, paste-buffer -p ───────► «revisa »
                               │    wait SUBMIT_PAUSE_MS
                               │    send-keys -l key ───────────────────► @
  ◄──────────────── {sent:false}
  typed meanwhile ──► onCeded(typed) ──► TerminalView: cede hold, hideComposer(),
                                         sendRaw(typed) over the terminal socket ──► src
```

With nothing to paste (the composer empty or holding only whitespace) there is no request: `onCeded()` gets the whitespace, the character and what was typed meanwhile, and `TerminalView` sends them over the terminal socket.

## Decisions

### D1. The rule of when to cede is a pure function of the text before and after one input

**Context.** `/` and `@` arrive differently by device: a keydown with the character on a computer (any layout, AltGr included), `Unidentified` keydowns and possibly a composition on Android, a synthetic `input` event when a letter typed on the terminal is redirected into the composer.

**Decision.** `menuCede(prev, next, caret, attachments)` in `shared/composer.ts` takes the composer's value before an input, its value after it, the caret after it and whether Claude Code's box holds an attachment. It answers `{ key, text }` (the character and the text before it, which is all of the text, since the caret must be at the end) when `next` is `prev` with one character inserted at the caret, that character is `/` with `prev` empty and no attachment, or `@` with `prev` empty or ending in whitespace, and the caret is at the end of `next`; otherwise null. A selection replaced by the character does not pass, because `next` is then not `prev` plus one character. Claude Code 2.1.337 opens its menu of commands only for a `/` at the start of its input (checked in task 7.1): after an attachment's marker, which comes first, the `/` would land in the box as text with no menu, so it stays in the composer.

**Alternatives.** Decide on keydown: refused, Android reports no key and layouts differ. Decide on `beforeinput` and cancel it: refused as the only path, because `beforeinput` cannot be cancelled during a composition, so a second path would be needed anyway; one path on the resulting value covers every source.

### D2. `Composer` decides on `input` and on `compositionend`, never on a paste or a drop

**Decision.** `Composer` keeps the value it last saw, and during a composition the value from before it started. On every `input` whose `inputType` is not `insertFromPaste`, `insertFromDrop` or `insertFromYank`, and on `compositionend`, it asks `menuCede(prev, el.value, el.selectionEnd, markers.length > 0)`, `prev` being the value from before the composition while one runs: an Android keyboard that opens a composition with the `@` cedes at once, not when the word ends, and a word composed with an `@` glued to it is more than one character and never cedes. When the answer is not null, it puts the value back to `text` (the character leaves the field before the next paint, which also ends the composition) and cedes (D4). A flag set synchronously keeps one character from ceding twice (by `input` and by `compositionend`), since `busy` is state. It never cedes over a question's free-text option (`answer`), while `busy`, or for a text over `COMPOSER_MAX_CHARS`, which keeps its character and gets the limit's notice. Text inserted by the dictation or a scratchpad fires no `input` event and never cedes; a letter redirected from the terminal fires a synthetic one with no `inputType` and is typing.

### D3. The hub sends the key after the paste in the same request

**Context.** A key sent over the terminal socket right after the HTTP answer can reach Claude Code close to the end of the paste, in the same read, which is the case `SUBMIT_PAUSE_MS` exists for. Checked on Claude Code 2.1.337 while capturing the fixtures (task 6.1): it opens its menus from the text before its cursor, so a `/` or an `@` arriving inside the paste opens them too; a pasted text keeps its trailing space and line break, and an `@` typed after either opens the file menu. The key stays typed anyway (the owner's decision): it opens the menu whether a version reads the text before the cursor or only typed keys.

**Decision.** `PasteRequest` gains `key?: '/' | '@'`. The route accepts it only with `send: false` and refuses any other value (400). `sendComposer(host, pane, text, send, key)` passes it to `pasteIntoPane()`, which after the paste waits `SUBMIT_PAUSE_MS` and runs `send-keys -l -t <pane> <key>`. The route's narrowing moves into `pasteRequestOf(body)` of `server/src/paste.ts`, which returns the request or the error message, so its refusals are tested without HTTP. The log line names the key, never the text. When the text to paste is empty or whitespace only (the route refuses such a text), the composer makes no request and sends the whitespace and the key itself over the terminal socket: there is no paste for the key to be read with.

**Alternatives.** The panel sends the key over the terminal socket after the answer: refused for the reason above. A new route: refused, the paste route already holds the narrowing, the limit and the log rule.

### D4. While the request is on its way the composer covers the box and keeps the owner's keys

**Context.** If the composer stepped aside before the hub answered, the letters typed next would go over the terminal socket at once and reach Claude Code before the paste and the key.

**Decision.** `Composer` cedes like a paste without Enter: it waits for `removed()` (no cede if the attachment stayed: the value gets the character back, with the notice of a send), empties itself and its draft, reports `onSend('start')`, so `composerShows()` keeps the box covered while it holds the pasted text, and calls the route. What the owner types meanwhile is kept in order: letters go into the composer's own textarea, as now, and every other key goes through `cedeKey(e, c)` of `shared/composer.ts`, which answers what `composerKey` would send to Claude Code as a key to keep (Esc, Tab, Ctrl with a letter, Backspace and the arrows with the textarea empty) and Enter as `\r` on a computer and a phone, the tmux prefix as a key for the terminal at once, and anything else (editing the letters) as the textarea's own. A kept key is recorded with the length of the textarea's text when it was pressed, and `cededKeys(text, keys)` of the same module merges the two into the bytes to send. The text is read from the textarea the cede started on, captured then: the `inputRef` it shares with every other composer points at another pane's textarea after a pane switch. The cede reports `onSend('cede')` instead of `onSend('start')`: it covers the box until the cede settles (`onCeded` or `onSend('over')`), with no `SEND_COVER_MS` limit, since past it the box holds the pasted text, the composer would hide and keys typed after would reach the pane before the held ones. The request is bounded by the hub's three tmux calls of at most 10 s each. On success the composer calls `onCeded(host, pane, typed)`, which answers whether the terminal still shows that pane (`TerminalView` keeps the open one in a ref, since `sendRaw` types into the session's active pane); only then does it send them, end the send's cover itself, in the same call that sets the cede hold (D5), so no `detect()` runs between the two with neither, and the composer empty its draft. When it answers false, the composer reports `onSend('over')` and keeps the letters in the pane's draft (`restoreComposer()` when it is no longer mounted). On failure it reports `onSend('over')` and sets its value to the text, the character and the letters typed meanwhile, in that order, with the error's notice, the kept keys dropped; if it is no longer mounted, `restoreComposer()` keeps them in the draft.

### D5. After ceding, the composer stays hidden until the box has held text

**Context.** Between the cede and the redraw that shows the character, the box still reads empty; on a slow connection that lasts longer than the 150 ms settle, and the composer would show again and take the keyboard.

**Decision.** `ComposerState` gains `ceding`: while it is set, `composerShows()` returns null for Claude Code's box (a question's option is unaffected). `TerminalView.composerCeded(host, pane, typed)`, for the pane the terminal still shows, sets a hold for it until `CEDE_HOLD_MS` (3 s, `shared/composer.ts`), hides the composer at once (`hideComposer()`, which hands the keyboard to the terminal, the input proxy on a phone) and sends `typed` with `sendRaw()`. `detect()` passes `ceding` while the hold lasts and ends it the first time `composerYields()` reads the box holding text, and runs again when the hold ends. From then on the composer shows again as today, when the box reads empty.

**Alternatives.** Reuse `sendCover`: refused, it means the opposite (keep covering the box).

### D6. While typing on the terminal, a tap outside Claude Code's box clicks

**Decision.** `TapState` gains `outsideBox`: the screen shows Claude Code's input box and the tapped row is outside it, its rules included. `tapAction()` returns `cursor` only for `typing && !outsideBox`; otherwise it goes on as with the keyboard hidden (click when tmux takes the mouse and the click gap allows, keyboard at the live end, which keeps it on the input proxy). `detect()` keeps the rows of the box `findInputBox()` finds on the pane's rows, whether it holds text or not, from the row above its text to the row below it, in screen rows; the tap handler compares the tapped row with them. A shell has no box: its taps still move the cursor.

**Alternatives.** Send a click only while the composer cedes: refused, the same tap moves the cursor wrongly with the composer turned off, and the box is what tells the line being typed from the rest.

### D7. The send button's tap area stays around the button

**Context.** Found in the human review: on a phone, a tap on the composer's text did not always bring up the keyboard. Its cause predates this change: `.composer-send::before`, the invisible extension that gives the button a 32-pixel tap target (`@media (pointer: coarse)`), is absolutely positioned while the button is not, so it is placed against `.composer` and spans the whole composer row. In touch emulation `elementFromPoint` returned the send button at every point of the composer's text, so a tap there sent an Enter (an empty composer) or the text instead of focusing the field; on a real phone, Chrome's touch adjustment sometimes picks the textarea, which is why it worked at times.

**Decision.** `.composer-send` gets `position: relative`, so its extension is centred on the button, as its comment already says. Fixed here at the owner's request.

## Risks / Trade-offs

- [Claude Code might drop a pasted text's trailing space, gluing `@` to the last word and opening no menu] → checked on 2.1.337 (task 6.1): it keeps the space and the line break.
- [Claude Code's menu might not take clicks through tmux, or only in its fullscreen view] → the tap then reaches tmux or the program as any click above the box does, harmless; the manual check records it, and the scenario is adjusted if it does not pick the row.
- [`findInputBox()` might not find the box while a menu is drawn next to it (above it in the fullscreen view)] → a fixture of the menu captured from a real Claude Code, with a test that the box is found on it; if it is not, the tap rule has no box and keeps moving the cursor, the current behaviour.
- [`/` after attachment markers might not open the command menu] → checked on 2.1.337 (task 7.1): it does not, so a `/` with an attachment in the box does not cede (D1).
- [An Android keyboard may insert `@` inside a composition and fire `compositionend` late] → decided at `compositionend`; checked on a real phone by the owner in the human review.
- [Keys typed during the request are sent after the answer, so the owner sees them appear on the terminal late on a slow connection] → accepted: the alternative reorders them.

## Migration Plan

No data. The hub serves the panel, so both change together; `key` is optional, so a panel still open from before the deploy keeps working against the new hub until it reloads. Rollback is reverting the change.
