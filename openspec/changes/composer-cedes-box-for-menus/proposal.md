# Proposal

## Why

With the composer on, Claude Code's autocomplete is lost: `/` does not open its menu of commands and skills, and `@` does not open its file menu, because the characters stay in the composer and Claude Code sees nothing until the composer sends, by then with Enter or with the owner still writing in the composer. Today the owner has to paste without Enter and type the character on the terminal, or turn the composer off. GitHub issue: [#168](https://github.com/SantiagoSchez/tmux-web-bridge/issues/168).

## What Changes

- The composer cedes Claude Code's box when the owner types the character that opens a menu: `/` with the composer empty, or `@` with the cursor at the end of the text and either nothing or whitespace before it. What was written goes into the box without Enter, the character follows as a real key, the composer steps aside and the terminal takes the keyboard, so Claude Code shows its menu and the owner goes on typing there. The composer comes back, as today, once the box is empty again.
- Anywhere else the characters stay plain text in the composer: a `/` after text (a path), an `@` glued to a word (an address) or with text after the cursor, anything over a question's free-text option, and text that was not typed (pasted into the composer, dictated, inserted from a scratchpad).
- What the owner types while the paste is on its way stays in order: it reaches the terminal after the character.
- `POST /api/paste` takes an optional `key` (`/` or `@`) that the hub sends as a key after the paste, after the same pause that already separates Enter from a paste.
- On a touch device, while the owner types on the terminal, a tap outside Claude Code's input box clicks the pane instead of moving the cursor of the line being typed, so a tap on Claude Code's menu picks the row.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: a new requirement for ceding the box to Claude Code's menus; «The paste route» takes the optional key.
- `terminal-touch`: «A tap on a link or while typing sends no click» narrows the cursor move to taps on Claude Code's input box.

## Impact

- Layers: **web** (`web/src/components/Composer.tsx`, `web/src/components/TerminalView.tsx`), **server** (`server/src/index.ts`, `server/src/paste.ts`) and its **shared** code (`shared/composer.ts`, `shared/tap.ts`, `shared/types.ts`). No host-kit or browser-extension change. No external service.
- Contracts: `PasteRequest` (body of `POST /api/paste`) gains an optional `key: '/' | '@'`; a `key` with `send: true`, or any other key, is a 400. `PasteResult` does not change. The route's only caller is the panel's composer. No message, job, data or environment variable changes.
- Behaviour visible to the owner: the composer, and taps on the terminal while typing on it on a phone.

## Non-goals

- An autocomplete of the composer's own: Claude Code's lists depend on the running session (launch options, plugins, MCP connections, the directory after `/cd`), its `@` menu holds subagents and MCP resources as well as files, these menus change often, and Claude Code tells pasted text from typed text, so a `/skill` or `@file` inserted by the composer might not take effect.
- Mirroring Claude Code's menu in the composer (forwarding the query as keys and reading the menu off the screen): the composer would have to copy and delete the box's text, which «The composer never takes the box's text» forbids, the menu marks its selected row by colour only, and the per-key delay comes back during the query.
- Ceding on an `@` in the middle of the text: moving Claude Code's cursor back with arrows after the paste is a count the code already treats as a guess (`seekKeys`, `moveCursorTo`), it breaks on a paste Claude Code collapses into `[Pasted text #N]`, and a miss leaves the text in the box where the composer cannot undo it.
- Ceding on a `/` after text: Claude Code completes `/` anywhere, but typing a path would cede the composer unasked.
- Other characters that act at the start of Claude Code's box (`!` for bash mode).
- Moving Claude Code's cursor before the paste: the paste lands where the cursor is, as with Alt+Enter.
