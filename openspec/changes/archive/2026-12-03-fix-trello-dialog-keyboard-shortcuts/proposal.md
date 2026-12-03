# Proposal

## Why

Typing in the fields of the extension's «Lanzar con Claude» dialog on trello.com fires Trello's own keyboard shortcuts: keys such as `q`, `f`, `b` or `t` never reach the field, and Trello acts on them instead (`f` moves the focus to its filter). The owner cannot write the prompt or the worktree name. Reported in [Issue #129](https://github.com/SantiagoSchez/tmux-web-bridge/issues/129).

## What Changes

- While the dialog is open, no key reaches Trello's shortcuts: the dialog stops `keydown`, `keypress` and `keyup` before Trello's listeners on `document`, where today it stops only `keydown`.
- Escape still closes the dialog and Ctrl/Cmd+Enter still launches it.

## Capabilities

### New Capabilities

- `trello-launch-dialog`: how the extension's launch dialog behaves on the Trello page while it is open, starting with who gets the keyboard.

### Modified Capabilities

None.

## Impact

- Layer: `trello-extension` only (`trello-extension/src/content.ts`).
- External services: none called; the fix concerns the trello.com page the content script runs in.
- Contracts: no API payload, message payload, schema or environment variable changes.
- Shipping: the extension is rebuilt and reloaded by hand in `chrome://extensions`, as every extension change.

## Non-goals

- Changing which keys the dialog itself answers (Escape, Ctrl/Cmd+Enter).
- Keyboard handling of the card button on the board, or of the panel's Trello drawer.
