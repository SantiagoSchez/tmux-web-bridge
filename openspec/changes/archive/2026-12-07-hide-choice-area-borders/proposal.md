# Proposal: hide the choice areas at rest, and fix the composer on a phone

GitHub issue: [#165](https://github.com/SantiagoSchez/tmux-web-bridge/issues/165)

## Why

The tap areas that the panel lays over a choice menu (its options, its «Submit» or «Next» row, a question's tabs and arrows) draw a 1 px lavender border at all times. With a few options and tabs, Claude Code's menu ends up covered in boxes the owner never asked to see. The areas must take a tap without changing how the menu looks.

While this change was open, the owner asked for three more fixes to the composer, in the same change:

- On a phone the send button sticks out of Claude Code's box: it is taller than the box's row and grows upwards over the top rule.
- A text sent while Claude Code works is pasted without Enter, and the owner has to press Enter in the terminal. Claude Code queues a message sent while it works, so the composer can send it.
- On a phone, writing the answer to a question in the composer goes wrong: once the keyboard comes up the composer disappears, and what the owner types ends up in tmux.

## What Changes

- At rest, a choice area shows nothing: no border and no background. On a device whose pointer hovers, a hovered area shows a faint tint, and a pressed one a stronger tint, never a border. On a phone a tap leaves no mark. Keyboard focus keeps its outline.
- On a phone the send button is drawn on the box's row, no taller than it, and its tap target stays 32 px tall, centred on that row.
- Sending while Claude Code works presses Enter too, when the hub reads Claude Code's input box on the pane's screen before the paste and again right before the Enter. A permission that the kit has not marked yet replaces the box, so it still gets the text without Enter, also when it shows during the paste.
- A shown composer holds for 3 s after the terminal changes size, also after tmux has taken the new size, until Claude Code draws the box (or the question's free-text option) again. Before, it hid 100 ms after tmux took the new size, while Claude Code was still redrawing. A box that holds text (pasted without Enter, typed elsewhere) still makes it step aside at once, during the hold too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`:
  - Added: «The areas over a choice menu show only on hover or press», «The send button sits on the box's row», «Sending when the pane cannot take an Enter pastes without Enter».
  - Modified: «Sending the composer» (Enter while Claude Code works) and «A resize of the terminal does not hide the composer» (the hold covers Claude Code's redraw).
  - Removed: «Sending while Claude Code works pastes without Enter».

## Impact

- Layers: `web` (`web/src/styles.css`, `web/src/components/TerminalView.tsx` through `shared/composer.ts`) and `server` (`server/src/paste.ts`, `shared/composer.ts`). No external service.
- Contracts: `POST /api/paste` keeps its request and response; `sent` is now also true for a text sent while Claude Code works. Its only caller is the panel's composer. No message, data or environment variable changes.
- Dictation: «Enviar al terminar» keeps its rule (`dictationSubmits`): no Enter while Claude Code works.
- Documentation: the catalogue sections on tapping a choice menu, sending the composer and the composer through a resize change with the requirements.

## Non-goals

- Which rows take a tap, and what a tap sends: unchanged.
- The preference «Campo de texto propio» (Ajustes › Este dispositivo) stays per device; the owner chose to keep it.
- A dictation sent while Claude Code works: unchanged.
- The look of any other button of the panel.
