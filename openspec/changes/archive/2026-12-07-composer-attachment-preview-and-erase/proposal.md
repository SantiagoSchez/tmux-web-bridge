# Proposal

GitHub issue: [#158](https://github.com/SantiagoSchez/tmux-web-bridge/issues/158), a bug of [PR #156](https://github.com/SantiagoSchez/tmux-web-bridge/pull/156) (Issue #151), widened with the owner's redesign of the attachments.

## Why

The composer covers Claude Code's box and draws its attachments inside its own text, at the start of the first row. That hides what the terminal did with them (with a mouse, `[Image #N]` and a file's path showed a preview on hover and opened in the viewer on a click), and a Backspace from the empty composer deletes one character of an uploaded path that is not an image, because Claude Code keeps it as plain text. Drawing the attachments inside the text also made the composer work out where its text starts after them (`markerLayout`, the field's columns measured in its font), which took three review rounds in PR #156. The owner wants the attachments out of the text: a row above the composer, each with an X that removes it. And the file types' icons are monochrome line drawings that are hard to tell apart at a terminal row's size.

## What Changes

- The attachments of Claude Code's box show as a row of attachments above the composer, outside its text: each with its type's icon, its short name and an X. The composer's text starts at its first column again.
- The X removes that attachment, whichever it is, from Claude Code's box.
- With a mouse, resting on an attachment shows the preview the terminal shows for it (the image Claude Code saved for `[Image #N]`, the file of an uploaded path), and a click opens it in the viewer. On a touch screen a tap opens the viewer. `[Pasted text #N +M lines]` has no file: no preview, nothing opens. The tooltip with the whole path goes.
- Backspace from the empty composer removes the last attachment whole, an uploaded path too, and a held Backspace removes them one per press.
- The file types' icons are drawn in colour, each type in its own colour of the theme, everywhere the panel shows them: the attachments, the file explorer and the viewer's «Ficheros cambiados».

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: «Attachment markers stay in the box» (the row above the composer, Backspace removes a whole attachment, one per press), «Attachments show with their icon and a short name» (the preview, the viewer, the tap), «The attachments leave taps to the composer» (the row never covers the composer's text or its send button, nor widens the page), «Sending the composer», «Sending with the composer empty» and «Pasting without Enter» (they place the attachments above the composer); new requirements for the X and for the keys that wait for a removal; «The text starts after the attachments» removed.
- `terminal-paste`: «Pasting into the composer» (its scenarios show a pasted or dropped file in the row above the composer).
- `file-explorer`: «Each file shows its type's icon» (each type in its own colour). The viewer's «A changed file shows its type's icon» already points at the explorer's icons and does not change.

## Impact

- Layers: `web` (the composer, the terminal view, the icons, the explorer and the viewer's list through the shared icon) and `server` only through `shared/composer.ts`, the pure logic the panel shares and the server's tests cover (`markerLayout` goes, the keys that remove an attachment come in, and a placeholder Claude Code wraps at its own space is still read as one marker). No hub route, payload, setting or environment variable changes.
- The preview and the viewer reuse what the terminal already calls: `GET /api/claude-image` for `[Image #N]` and `GET /api/files` for a path.
- No external service.

## Non-goals

- Thumbnails inside the attachments: the owner chose coloured icons, which ask the machine nothing.
- A preview of `[Pasted text #N +M lines]`, which Claude Code keeps in memory only.
- Changing what the hub pastes on an upload, or Claude Code's box.
- Other icons of the panel (folders, buttons).
