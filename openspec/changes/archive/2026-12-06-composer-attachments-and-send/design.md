# Design

## Context

The composer's logic that can be tested lives in `shared/composer.ts` and is tested from `server/src/composer.test.ts`: `findInputBox` reads the box and its markers from the pane's rows, `composerShows` decides whether the composer covers the box, and `composerKey` routes each key. `web/src/components/Composer.tsx` draws the markers as one plain span at the start of the composer, and indents the textarea's first line by the markers' length in `ch`. `TerminalView.tsx` runs `detect` on every redraw: it hides the composer once no empty box has been found for 100 ms.

The hub names an uploaded file with `uploadName` in `server/src/index.ts` (`<yyyymmdd>-<hhmmss>-<4 hex>-<sanitised name>` under `UPLOAD_DIR`). The panel has no other way to know the original name: `POST /api/upload` only answers the path, and the marker in the box is all the composer sees, also for an upload made from another device.

Sending pastes the text, waits `SUBMIT_PAUSE_MS` (150 ms) and presses Enter (`server/src/paste.ts`). In between, the box holds the text, so `composerShows` returns null and the composer hides after 100 ms.

## Goals / Non-Goals

**Goals:**

- The icon and the label of each marker decided in pure logic, tested from `server`.
- The upload name written and read back by one module.
- The send's cover decided by the same `composerShows` that decides everything else, so a choice menu, copy mode or a scroll back still hide the composer during a send.

**Non-Goals:**

- Measuring the markers in the DOM.
- A cover for sends that do not come from the composer (the dictation into the pane, a scratchpad's paste with the composer hidden).

## Decisions

### D1. The upload name is written and read in `shared/composer.ts`

**Context:** the composer must strip the prefix the hub adds; a format written in one layer and parsed in another drifts.
**Decision:** move `uploadName` to `shared/composer.ts` as a pure function of the raw name, the date and the hex tag (the server passes `new Date()` and `randomBytes(2)`), and add `uploadedName(path)`, which returns the original name of a path under `UPLOAD_DIR`, or null for any other text. A path whose prefix was partly deleted (Claude Code deletes a path one character at a time) still returns the part that is left, never an empty name. A round-trip test pins both together.
**Consequences:** the server keeps the same file names; the test catches a change on either side.

### D2. `markerView` gives each marker its file type and label

**Decision:** `markerView(marker)` in `shared/composer.ts` returns `{ type: FileType, label, path? }`: `[Image #N]` is `image` with its text; `[Pasted text #N …]` is `file` with its text; an uploaded path is `fileType(name)` with `label` the original name and `path` the whole marker, shown on hover with a `title`. The composer renders `FileTypeIcon`'s icon by type, so it needs a small export from `icons.tsx` that takes a `FileType` instead of a name.
**Alternatives:** a new «text» icon for a collapsed paste. Rejected: the issue asks for the explorer's icons, and a pasted text is what a `.txt` file shows there, the generic file icon.

### D3. The markers' width stays in `ch`

**Context:** the textarea's first line starts after the markers; today the indent is the markers' character count in `ch`.
**Decision:** each icon is drawn in a box `2ch` wide (the icon and its gap) and one row high, so a marker takes `2 + label length` columns, plus one space between markers and after the last. The component computes the indent from the labels, as it does now.
**Alternatives:** measure the span with a layout effect. Rejected: it adds a render pass, and the monospace font already makes the width exact.
**Consequences:** the hover needs pointer events on the markers, which today let every click through to the textarea; D7 says on which devices they get them.

### D4. A held Backspace is not held back

**Decision:** `composerKey` keeps refusing repeats of ↑, ↓ and Enter from an empty composer, and lets Backspace repeat into the terminal. The textarea deletes its own text with the first repeats, and the composer is empty for the rest, which then reach Claude Code.

### D5. The send's cover is a flag of `composerShows`, held by `TerminalView`

**Context:** only `TerminalView` sees the redraws; only `Composer` knows when a send starts and how it ends.
**Decision:** `ComposerState` gains `sending`. With it set, a box holding text still counts as the composer's box; every other condition still hides the composer. `Composer` reports its send through a new prop, `onSend(phase)`, with phase `start` before the request, `sent` when the hub answers that it pressed Enter, and `over` when it did not or the request failed. `TerminalView` keeps the cover in a ref: `start` covers for up to 5 s; `sent` covers until `detect` finds the box empty or 1 s passes; `over` ends it at once. At each limit a timer runs `detect` again, so the composer steps aside even with no redraw. The 100 ms rule for a missing box still applies during the cover.
**Alternatives:** delay the Enter less, or press it in the same write as the paste. Rejected: the pause is there because Claude Code takes an Enter at the end of a paste as a new line.
**Consequences:** a hub that answers after `SEND_COVER_MS` lets the text show in the box until the answer: the spec states that limit. While the cover lasts, the keys stay in the composer; the composer counts as not empty for its keys while the send is on its way, as it does today.

### D6. The composer is never lower than the box

**Decision:** the composer's height is the larger of its own rows (capped as now) and the box's rows, so the pasted text of several lines is covered too. It also covers an empty box whose uploaded path Claude Code wraps over two rows: the composer now shows that path's short name, which no longer fills those two rows, and the box's second row would show from under it.

### D7. The markers take only the mouse, and never the send button's taps

**Context:** the markers are drawn absolutely over the composer's first row. With an icon two columns wide each, four `[Image #N]` in a phone's 53-column pane reach under the send button. With pointer events on, they took the bottom half of its taps, and the button is the only way to send on a phone. On a touch screen, a tap on a marker focused the textarea from a `pointerdown` whose default was prevented, which iOS may not take as a gesture that brings the keyboard up.
**Decision:** the markers get pointer events only on a device with a mouse (`@media (hover: hover) and (pointer: fine)`), which is the only one that has a hover to show the whole path; there a press on them focuses the textarea. On a touch screen they let every tap through, to the textarea or to the button, as before this change. The send button is positioned above the markers (`position: relative` and a `z-index`), so a mouse that clicks it over a marker reaches it too. The composer clips what reaches past its right edge (`overflow-x: clip`, which keeps the grown composer's rule above it visible): markers wider than the composer made the page scroll sideways on a phone.
**Alternatives:** cut the markers with an ellipsis at the textarea's width. Rejected: the textarea's indent counts the whole markers, so the text would start after a gap the cut markers no longer fill.

### D8. Attachments that fill the row push the text to the next row

**Context:** the textarea's first line is indented by the markers' columns. With an icon two columns wide each, markers wider than the textarea (four images in a phone's pane) put the start of the text past its right edge: the textarea scrolled sideways and the text hid under the markers.
**Decision:** `markerLayout(markers, textCols)` in `shared/composer.ts` gives the markers' columns (icon, label and a space each) and whether they need a row of their own, when they take `textCols` columns or more. `Composer` measures `textCols` from the textarea's width and the width of a column of its own font (a hidden probe of ten `0`, the unit the indent's `ch` uses; never the terminal's cell, which the WebGL renderer floors to device pixels and is narrower than `ch` on screens of pixel ratio 1 or 2), again whenever either changes size (a `ResizeObserver` on both, which also sees the font arrive), and with a row of their own pads the textarea's top by one row instead of indenting it; the line count, measured from the textarea's height, then counts that row. The line count is measured again whenever the markers' layout changes, not only when the text does.
**Alternatives:** cut the markers with an ellipsis. Rejected in D7: the indent would no longer match them.

## Risks / Trade-offs

- [A hub that answers after the 5 s limit] → the pasted text shows in the box until the answer, as it does today.
- [Claude Code empties its box more than 1 s after the Enter] → the text shows for that moment, as it does today.
- [The textarea's indent in `ch` depends on the icon box being exactly `2ch`] → the CSS sets the width in `ch`, the same unit the indent uses.
- [A held Backspace deletes an uploaded path one character at a time] → the label shrinks as Claude Code deletes it; once the path no longer matches, the box holds text and the composer steps aside until the box is empty, as it does with a single press.
