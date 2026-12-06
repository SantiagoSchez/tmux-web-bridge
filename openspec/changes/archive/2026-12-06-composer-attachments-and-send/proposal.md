# Proposal

GitHub issue: [#151 Adjuntos y envío del campo de texto](https://github.com/SantiagoSchez/tmux-web-bridge/issues/151).

## Why

Trying the composer (PR #150) showed three rough edges. A path the panel uploaded takes half a row of the composer (`/tmp/twb-uploads/20261017-190512-3fa2-captura.png`), and no attachment says what kind of file it is. A held Backspace stops at the empty composer and leaves the attachments, so removing them takes one press each. On sending, the text shows for a moment in Claude Code's box under the composer, because the composer steps aside as soon as the box holds the pasted text, about 150 ms before the Enter that sends it.

## What Changes

- Each attachment marker fixed at the start of the composer is drawn with the icon of its type, the same icons the file explorer uses: an image icon for `[Image #N]`, the generic file icon for `[Pasted text #N +M lines]`, and the icon of the file's type for an uploaded path.
- An uploaded path shows only the file's original name, without the upload folder and the `<date>-<time>-<hex>-` prefix the hub gives it; the whole path shows on hover. `[Image #N]` and `[Pasted text #N +M lines]` keep their text as is. Claude Code's box does not change.
- The name the hub gives an uploaded file, and the reading of the original name back from its path, live in one shared module, so the two cannot drift apart.
- A held Backspace in an empty composer keeps going to the terminal, so after emptying the text it deletes the attachments one by one. ↑, ↓ and Enter keep their one-press rule.
- While a send is on its way, the composer keeps covering Claude Code's box even though the box holds the pasted text: from the send until the hub answers, and after a sent answer until the box is found empty again, within a short limit. A text pasted without Enter, or a failed paste, ends the cover at once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: the attachment markers are drawn with an icon and a short name; a held Backspace deletes them after the text; the composer keeps covering the box while its own send is on its way.

## Impact

- Layers: `server` (`shared/composer.ts`, the upload name in `server/src/index.ts`, tests in `server/src/composer.test.ts`) and `web` (`web/src/components/Composer.tsx`, `web/src/components/TerminalView.tsx`, `web/src/styles.css`).
- No API contract, payload, data model or environment variable changes: `POST /api/upload` still answers `{ path }` and names the file in the same format; `POST /api/paste` is unchanged.
- No external service is touched.

## Non-goals

- Changing how Claude Code deletes an uploaded path: it still deletes it one character at a time, and a held Backspace now does that faster.
- Shortening `[Image #N]` or `[Pasted text #N +M lines]`, or opening an attachment from the composer.
- Changing what Claude Code's box shows.
- A send from a phone with the composer turned off, or the dictation's own paste into the pane.
