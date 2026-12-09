# Proposal

## Why

The panel draws its own text field (the composer, the setting «Campo de texto propio») over Claude Code's input box and over the free-text option of its questions, and tap areas over the options and tabs of its questions. Both read Claude Code's screen layout to place themselves, so every change Claude Code makes to how it draws the box or a question breaks them: Claude Code 2.1.340 moved a question's free-text option last and dropped the rule above it, and PR #181, which tried to keep up, kept finding new failures that differ between a computer and a phone. The owner decided to stop drawing over Claude Code: input always goes straight to Claude Code, as it does today with the setting off. GitHub issue: [#182](https://github.com/SantiagoSchez/tmux-web-bridge/issues/182). It also resolves [#177](https://github.com/SantiagoSchez/tmux-web-bridge/issues/177), a bug of the composer.

## What Changes

- **BREAKING** (for the owner's habits, not for a contract outside the repository): the composer goes, on every device. The keyboard, on a computer or a phone, types into the terminal, as with «Campo de texto propio» off today. Gone with it:
  - the setting «Campo de texto propio» in Ajustes;
  - the send button;
  - the row of attachments, with their icon, short name, X and preview;
  - the cede of the box to Claude Code's `/` and `@` menus;
  - the draft per device and pane.
- The tap areas over a choice menu's options and over a question's tabs go: a question is answered with keys (the arrows, the digits, Enter, Tab) from the keyboard or the key bar.
- Dictation, a scratchpad note's paste button, a paste and a drop always go to the pane, as they do today when no composer shows.
- The hub's `POST /api/paste` route, which only the composer calls, is removed with its body and answer types (`PasteRequest`, `PasteResult`). `POST /api/dictate` loses its `into=composer` parameter.
- The hub keeps reading a window's new size right after a web terminal resizes, switches window or attaches. That requirement moves from `claude-composer` to `terminal-links`, where the pane under a link's cell in a split window depends on it.
- The push notifications' answer buttons keep reading a question from the pane (`parseChoices`); only the parts of `shared/choices.ts` that the composer and the areas used go.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: retired. Every requirement is removed, and the window-size one moves to `terminal-links`.
- `terminal-links`: gains «The hub reads a window's new size right away», with scenarios about a link in a split window instead of the composer.
- `terminal-focus`: the two requirements that give the focus to the terminal lose their composer scenarios and wording. OpenSpec keeps every scenario of a modified requirement, so each is removed and added back under a new name: «Opening a window on a computer gives its terminal the focus» and «Clicking the window already open gives the focus back to its terminal».
- `terminal-paste`: «Pasting into the composer» is removed.
- `terminal-touch`: «The keyboard comes up in the composer» is removed; «A tap on a link or while typing sends no click» loses its composer scenarios and wording, and comes back as «A tap on a link or on the line being typed sends no click».
- `dictation`: «Dictating into the composer» is removed; «Send when the dictation ends» loses its scenario «Into the composer», and comes back as «The dictation is sent when it ends».
- `scratchpads`: «Pasting a note into the composer» is removed.
- `panel-build`: «The panel waits for what the owner would lose» no longer names the composer, and its scenario «Typing in the composer» goes; it comes back as «The panel does not reload over what the owner would lose».

## Impact

- **Layers**: `web` (most of the change: `Composer.tsx`, `composer.ts`, `ChoiceAreas.tsx`, `TerminalView.tsx`, `Settings.tsx`, `prefs.ts`, `dictation.ts`, `Scratchpads.tsx`, `icons.tsx`, `styles.css`, `panelBuild.ts`) and `server` (`server/src/index.ts`, `server/src/paste.ts`, `shared/composer.ts` (what stays of it moves to `shared/upload.ts` and `shared/claude-box.ts`), `shared/choices.ts`, `shared/types.ts`, `shared/panel-build.ts`, their tests and fixtures). `browser-extension` and `host-kit` are untouched.
- **API contract**: `POST /api/paste` is removed; `POST /api/dictate?into=composer` is no longer accepted as a mode (the parameter is ignored). Only the panel called them, and it is served by the same hub, so no external client breaks.
- **Stored data**: the panel's `localStorage` keeps the key `composer` in its preferences and the composer's drafts; the panel stops reading them (design D3).
- **External services**: none.
- **Docs**: `docs/FEATURES.md` loses its «Campo de texto propio» area and the sections of the removed requirements; `docs/dev-standards/web-standards.md` loses its composer and choice-area lines.

## Non-goals

- The push notifications with answer buttons, and `POST /api/respond`: unchanged.
- The 📎 button and `POST /api/upload`: unchanged.
- The key bar, its sticky Ctrl and Alt and its tmux prefix button: unchanged in what they send.
- The terminal's own input on a touch device (its input proxy) and the tap that clicks the pane: unchanged.
- Any other way of drawing over Claude Code's screen: not replaced by anything.
