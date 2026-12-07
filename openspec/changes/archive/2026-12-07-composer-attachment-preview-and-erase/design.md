# Design

## Context

See proposal.md for the bug and the redesign. What the code does today:

- `TerminalView` registers link providers on the terminal: `fileLinkProvider` (a path: `peekFile` on hover, `openFile` on a click) and `imageLinkProvider` (`[Image #N]`: `GET /api/claude-image` gives the path of the image Claude Code saved, then the same preview and viewer). Both build the `FileOrigin` from the selected pane, and the image's path is cached for a minute (`hoverPaths`). These helpers live inside the effect that creates the terminal.
- `Composer` draws the markers (`markerView`) inside its first row, in a `.composer-markers` span; `markerLayout` and a probe in the field's font work out where the text starts after them (`text-indent`, or a row of their own). The span takes the pointer only with a fine pointer and hover; each marker has `title={v.path}`.
- With the composer empty, `composerKey` sends one Backspace to the terminal per key press, repeats included.
- The panel's keys reach the pane through a `tmux attach` client in a pty (`server/src/terminal.ts`), so a key that is the machine's tmux prefix (Ctrl+A on some) never reaches Claude Code.
- `FileTypeIcon` and `TypeIcon` (`icons.tsx`) draw a page with a mark of the type, in `currentColor`; the explorer (`Explorer.tsx`) and «Ficheros cambiados» (`Files.tsx`) use them. The theme has Catppuccin's accents in both themes (`--mauve`, `--peach`, `--yellow`, `--green`, `--red`, `--blue`, `--teal`), the light ones darkened to read on `--base`.

Checked with Claude Code 2.1.337 in an isolated tmux:

- A pasted image path becomes `[Image #N]`, which one Backspace deletes whole and the arrows cross in one step. A pasted `notas.txt` path stays as text followed by the space the hub pastes after it (`POST /api/upload` pastes `<path> `); each Backspace deletes one character, the space first, and the arrows cross it one character at a time.
- tmux's cursor (xterm's `cursorX`/`cursorY`) sits right after the box's last character, that space included, and moves back one cell per Backspace.
- With `[Image #1]`, a `notas.txt` path and its space, and `[Image #2]`: ←, 80 × Backspace, → left `[Image #1][Image #2]` with the cursor at the end; then ←, Backspace, → left `[Image #2]`. End takes the cursor to the end of the box.
- At 34 columns the same box shows `[Image #1]` and the start of the path on its first row, the rest of the path on the second (its space not visible), and `[Image #2]` alone on the third. From the end, ← puts the cursor on `[Image #2]`'s first cell, and the next ← right after `txt`, on the second row.
- Ctrl+W deleted the path and the `[Image #1]` before it at once.

## Goals / Non-Goals

**Goals:**
- The attachments live outside the composer's text, each removable on its own.
- Under a mouse, an attachment behaves like the same text in the terminal: same preview, same viewer.
- One Backspace press or one X press removes exactly one attachment, whatever kind it is, and nothing is deleted before the cursor is checked.

**Non-Goals:**
- Changing what the hub pastes or how Claude Code edits its box.
- Thumbnails inside the attachments (the owner chose coloured icons).

## Decisions

### D1. The attachments are a row above the composer, outside its text

`Composer` draws the attachments in a `.composer-attachments` row placed right above its text area and as wide as it, which grows upward over the terminal when they wrap onto more rows. Each attachment is a button with its icon, its label and an X button. The text area loses its `text-indent` and its padding for a row of markers, and `markerLayout`, the probe span and its `ResizeObserver` go, with their tests and their standards' lines.

The row covers the box's top rule and, when it is taller than a terminal row (a phone, whose targets are `--tap` high), the rows above it: the last lines of Claude Code's output stay under it while the box holds attachments. Its background is the terminal's, as the composer's. It starts at the composer's left edge with the gutter as its padding, so no piece of the rule shows before the first attachment. On a touch screen it sits on top of the send button, which grows past the composer upward, so the button always takes its tap.

Alternatives: keeping the markers inside the text (PR #156) needs the column count that cost three review rounds and cannot give each attachment its own X; a row under the composer would sit on Claude Code's status lines, which tell the owner what Claude Code is doing.

### D2. Removing an attachment seeks Claude Code's cursor to it, checks it there, then deletes

Claude Code wraps a path at any character but moves a placeholder whole to the next row when it does not fit, leaving blank cells at the end of the row above; on screen those cells cannot be told from the spaces the hub pastes after a path (checked at 34 columns: `[Image #1]`, a path and its space, and `[Image #2]` on a row of its own). Counting keys from the screen alone can therefore be one step off, and one step too many would delete the attachment before the one asked for. So a removal never deletes before the screen shows Claude Code's cursor right after the attachment's marker:

1. **Seek.** `shared/composer.ts` reads the box's markers with their cells on the pane (`markerSpans`: the rows joined as `findInputBox` joins them, a full row running on into the next, a shorter one followed by a space) and estimates the arrow keys that take the cursor from where it is to right after the marker (`seekKeys`): one step per placeholder, per other character and per space of that join. The composer sends them.
2. **Check.** While the keys of a seek may still be on their way, nothing else is sent: a seek goes in one write, so the check waits until the cursor has moved and stayed 80 ms on a cell, which means they all landed, however slow the connection. Then `afterMarker` says whether the cursor's cell is the one right after the marker's last character (the next cell of its row, or the first text cell of the next row when the marker ends its row; checked: the cursor shows on the cell of what follows it). When it is not, the composer estimates again from where the cursor is and sends the correction, up to four seeks. When the cursor has not moved two seconds after the removal started, or a seek would send nothing, or the box no longer holds that marker at that place, it sends End and gives up, having deleted nothing; End reaches Claude Code after any key still on its way.
3. **Delete.** With the cursor checked, it sends one Backspace per step of the marker (one for a placeholder, its length for a path) and End, which takes the cursor back to the end of the box.

A placeholder glued to a path (a file uploaded right after an image has no space before it) has no space to wrap at but its own, and Claude Code breaks it there: `[Image` ends one row and `#7]` starts the next. A shorter row leaves that space as a line break, a full row drops it (checked at 34 columns). The placeholders' pattern takes an optional whitespace at each of their spaces, and the marker is kept as Claude Code writes it (`markerText`), so `findInputBox` still finds the box empty after its markers and `markerSpans` gives the placeholder its first and last cells on the two rows. Seeking across a dropped space may be one step short; the check corrects it.

The spaces after a removed path stay in the box: they are whitespace Claude Code ignores, and the composer still finds the box empty after its markers. Backspace from the empty composer removes the last attachment the same way; with no attachment it is a Backspace for the terminal, as today.

Each step is decided by `removalStep` of `shared/composer.ts`, a pure function of the removal's state, the screen (the pane, the box's markers, their spans and the cursor) and the time, which returns the next state, the keys to send and when to look again; `startRemoval` begins one. Both are tested from `server/src/composer.test.ts`, with the fixtures' screens and a slow connection's timing. `TerminalView` only feeds them, since it reads the pane's rows and xterm's cursor on every redraw (`detect`), sends what they return and sets the timer: the composer asks it with `onRemove(index, marker)`, from an X or from Backspace (`composerKey` gives `{ kind: 'remove' }` from the empty composer when the box holds attachments). A removal belongs to its pane and to the marker the composer showed: a request whose marker is not the screen's at that index starts nothing, and a removal whose pane is no longer the one on screen ends with nothing more sent.

Alternatives: Ctrl+A and Ctrl+E may be the machine's tmux prefix and never reach Claude Code, and Ctrl+W deletes every marker at once (checked). Sending a counted sequence in one write (← k, Backspace n, → k) is right only while the count is, and the screen cannot always say. Changing the hub to paste a path without its space would glue the next text to the path and still leave placeholders pushed to the next row.

### D3. One removal at a time

While a removal is on its way, another request, from an X or a Backspace, is dropped. Its seek lasts at most two seconds from its first key. Once its Backspaces went, it lasts until the box shows exactly its markers less that one (a path redrawn half deleted is not the end). Two seconds after the Backspaces, a box that shows anything else also ends it, which lets the keys through again when Claude Code redraws otherwise. A box that still shows the markers it had before the Backspaces is a screen that has not caught up with them: it holds the removal up to ten seconds after them (`ERASE_WAIT_MS`), so a press on that stale screen does not erase the attachment before. A held Backspace therefore removes one attachment per repeat that comes after the last removal shows, never two in one press while the screen shows each removal within ten seconds.

While a removal is on its way, the keys the composer sends to Claude Code wait for its end, and then go in the order they came: `TerminalView` holds back the bytes of `onTerminal` (an Enter from the empty composer, an arrow, Esc, a Ctrl key), and the composer's send waits on `removed()`, a promise `TerminalView` resolves when `removalStep` ends the removal or the view goes, before it reads its text and pastes it. A key between the seek and the Backspaces would move the cursor under the check; an Enter would send the attachment being removed, and a paste would land where the seek left the cursor, between the attachments. The text area keeps taking what the owner types meanwhile, and the send takes the text as it is when it goes. They go only when the removal ended with the box showing the attachment gone: `removalStep` says so (`gone`) on the step that ends it, and `removed()` resolves with it. A removal that gave up, was cut short by another pane, or ended on a box showing something else leaves the attachment in the box (a redraw on which the box cannot be read, its `spans` null, shows nothing: with the only attachment removed, its empty list of markers would otherwise read as the box less that one), so the held bytes are dropped and the send does not go: its text stays in the composer, with a notice. The held bytes also need the removal's pane still on screen when they go: the terminal's input reaches the active pane, so after a switch they are dropped. The send names its own pane to the hub and needs no such check.

Alternatives: queueing the removals would replay a held key's repeats after the owner let go, removing more than the owner saw go. Dropping a send asked during a removal would lose the owner's Enter with nothing on screen to say so.

### D4. The attachments reuse the terminal's preview and viewer

The image-path lookup and its one-minute cache (`imagePath`, `hoverPaths`) move out of the terminal's effect to module level in `TerminalView.tsx`, so the link provider and the composer share them. `TerminalView` passes the composer `hover(e, marker)`, `leave()` and `open(marker)`. They resolve the marker with `markerView`, which gains `image` (N for `[Image #N]`): an image goes through `/api/claude-image`, then `peekFile` or `openFile`; an uploaded path goes straight to them; `[Pasted text …]` does nothing. The origin is the selected pane, the one the composer covers. The hover waits `PEEK_DELAY` and only applies with a real hover (`canHover`), as the terminal's image links do. A tap or a click on the attachment calls `open`; the X stops its own press from reaching the attachment, and keeps the keyboard where it was (`preventDefault` on its `pointerdown`).

The `title` with the path goes: the preview names the file. When the markers change, or the composer unmounts, it calls `leave()`, so a preview does not outlive an attachment removed under the mouse; `leave()` hides only a preview an attachment opened, never one of the terminal's links.

Alternatives: the composer calling `api` and `peekFile` itself would duplicate the lookup and its cache, and it does not know the window for the `FileOrigin`.

### D5. Each file type has its own colour of the theme

`TypeIcon` draws the page and its mark in the type's colour, a CSS variable per type set from the theme's accents, so both themes keep their contrast: image `--mauve`, video `--peach`, audio `--teal`, PDF `--red`, Markdown `--blue`, code `--green`, archive `--yellow`, and the generic file `--overlay1`. The page gets a light fill of the same colour (a `color-mix` with transparency) and the mark stays the type's drawing, so a type is never told only by its colour. The explorer, «Ficheros cambiados» and the attachments all draw them through `TypeIcon`, so the colour is the same everywhere. In the attachments the icon is larger than a terminal row's text (the row is not tied to the terminal's rows any more).

Alternatives: colours of their own outside the theme would need a second set for the light theme and could fall under the contrast the light accents were darkened to meet.

## Risks / Trade-offs

- [Claude Code changes how it keeps a pasted path, how its arrows cross a placeholder, or where its cursor shows] → D2 deletes only after seeing the cursor right after the marker, and gives up with End after four tries, so a press never deletes what it should not; the test fixtures record the 2.1.337 screens and cursors.
- [A removal takes a screen round trip or two before it deletes] → on a slow connection the attachment goes a moment later, and no seek is sent while another may be on its way; with a round trip over two seconds the removal gives up and deletes nothing. A send asked meanwhile goes once the removal ends, up to ten seconds later when the screen never catches up.
- [The row of attachments covers the last lines of Claude Code's output] → only while the box holds attachments, which the owner is about to send; one terminal row on a computer.
- [A key typed in the terminal itself while a removal is on its way] → it can move the cursor under the seek; the check of D2 sees it and corrects, or gives up without deleting.
- [The cursor of another pane] → the composer only covers the active pane, whose cursor is the one tmux draws.
