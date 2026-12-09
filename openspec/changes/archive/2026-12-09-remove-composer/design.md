# Design

## Context

See proposal.md for why the composer and the choice areas go. What stands today:

- `web/src/components/TerminalView.tsx` reads the pane's cells on every redraw (`detectBox`) and decides from them, through `shared/composer.ts`, whether to mount `Composer.tsx` over Claude Code's box or a question's free-text option, and where `ChoiceAreas.tsx` lays its tap areas (`areasFor`, `pressArea`). Around that sit the composer's holds (`RESIZE_HOLD_MS`, `CEDE_HOLD_MS`), the removal of attachments (`removalStep`), the key routing between the composer and the terminal (`nextKey`, `armNextKey`, `releaseKeys`, `keySent`, `composerTerminal`), the letter typed in the terminal that jumps into the composer, and the attachments' hover and viewer.
- `web/src/composer.ts` registers the shown composer per pane (`composerOf`), which `dictation.ts` and `Scratchpads.tsx` ask before they type into the pane, and keeps the drafts in `localStorage` under `tmux-web-bridge:drafts`.
- `prefs.composer` (Ajustes › «Campo de texto propio») turns the composer off; off, every path above already falls back to the terminal.
- The hub serves `POST /api/paste` (`sendComposer`, `pasteRequestOf`, `composerSubmits`) only for the composer, and `POST /api/dictate?into=composer` returns the text without typing it.
- `shared/choices.ts` serves two readers: `parseChoices` (the push notifications' answer buttons and `POST /api/respond`) and `choiceMenu`, `arrowsTo`, `questionTabs` (the composer and the areas). Both go through `findMenu`.
- `shared/composer.ts` also holds `UPLOAD_DIR` and `uploadName`, which `POST /api/upload` uses, and `findInputBox`, whose answer `detect` also keeps as `boxSeen`: on a touch device, a tap while typing on the terminal that falls outside Claude Code's input box does what it does with the keyboard hidden (`tapAction`, requirement «A tap on a link or while typing sends no click» of `terminal-touch`).
- The hub's `refreshSoon` reads tmux right after a web terminal resizes, switches window or attaches. Its requirement sits in `claude-composer`, but `paneAt` (the pane under a link's cell in a split window) also depends on the window size it brings.

## Goals / Non-Goals

**Goals:**

- No code path left that reads Claude Code's screen layout to draw or place something over it.
- Every input path (keyboard, dictation, scratchpad note, paste, drop, 📎) types into the pane exactly as it does today with `prefs.composer` off.
- No dead export left in `shared/`: what only the composer and the areas used is deleted, not kept unused.

**Non-Goals:**

- Changing what the key bar sends, the touch input proxy, the tap that clicks the pane, or the notifications' answer buttons.
- Cleaning up the browser's stored data of the composer (D3).

## Decisions

### D1. The composer and the choice areas are deleted, not left behind a default-off setting

- **Context:** turning `prefs.composer` off by default would stop the failures at once with a smaller diff.
- **Decision:** delete the composer, the choice areas, the setting and all their code.
- **Consequences:**
  - A dormant path would still break with each Claude Code release, and keep its tests, specs and catalogue sections to maintain for a feature nobody uses.
  - The setting's absence is the behaviour the owner already gets with it off, so nothing is left to choose.

### D2. The hub's early read of a window's size stays, and its requirement moves to terminal-links

- **Context:** `refreshSoon` was added for the composer, which needed the window's new size to place itself.
- **Decision:** keep `refreshSoon` and its calls in `server/src/terminal.ts`, and move the requirement «The hub reads a window's new size right away» to `terminal-links`.
- **Consequences:**
  - `paneAt` decides which pane a file link of a split window belongs to from the polled window size: without the early read, a link tapped right after opening a window on a phone would resolve against the computer's size until the next poll.
  - The comments in `server/src/terminal.ts` that name the composer as the reason are rewritten to name the links.

### D3. The browser's stored composer data is left in place and ignored

- **Context:** the panel's `localStorage` holds the key `composer` inside its preferences and the drafts under `tmux-web-bridge:drafts`.
- **Decision:** the panel stops reading both and does not delete them. `prefs.ts` drops the field from its type and defaults. Stored preferences are spread over the defaults, so an old `composer` key stays in the object and is written back unread.
- **Alternatives considered:** a one-time cleanup on start. It would have to stay in the code for every device that has not loaded the panel since, to remove a few bytes on the owner's own devices.
- **Consequences:** a draft left in a device's storage is not shown again. The owner accepted losing the composer with its drafts.

### D4. What stays of shared/composer.ts moves to shared/upload.ts and shared/claude-box.ts

- **Decision:**
  - `UPLOAD_DIR` and `uploadName` move to a new `shared/upload.ts`, named for what they do, with their test in `server/src/upload.test.ts`.
  - `findInputBox` moves to a new `shared/claude-box.ts`, cut down to where the box is: its first row and its rows of text (`top`, `height`). Its tests that check where the box is found, in either form and on the screens of the fixtures, move to `server/src/claude-box.test.ts` and assert only that.
  - The text, the markers and the wrap width it also read were for the composer, and go.
  - Everything else in `shared/composer.ts` is used only by the composer and the areas. The file is deleted, along with `server/src/composer.test.ts`. `uploadedName` and the marker helpers have no other caller and go.
- **Alternatives considered:** dropping `findInputBox` as well, so the panel reads none of Claude Code's layout. A tap while typing would then move the cursor wherever it falls, and a tap on Claude Code's menu next to the box would stop reaching the menu: a behaviour of `terminal-touch` the owner keeps. Reading where the box is, to choose what a tap does, draws nothing over Claude Code.
- **Consequences:**
  - `server/src/index.ts` imports from `shared/upload.js`, and `TerminalView` from `shared/claude-box`.
  - The `server-standards.md` and `web-standards.md` lines that point at `shared/composer.ts` are removed or repointed.

### D5. shared/choices.ts keeps only what the notifications read

- **Decision:**
  - `parseChoices` and the `findMenu` it relies on stay.
  - `choiceMenu`, `arrowsTo`, `questionTabs`, the `ChoiceMenu` and `QuestionTab` types, and the fields of `MenuOption` that only they read go: the free-text flag, the columns, the row that moves on.
  - `findMenu` keeps whatever `parseChoices` needs: options, keys, labels, cursor.
- **Tests:**
  - The tests of `server/src/choices.test.ts` that check what `findMenu` finds go through `parseChoices` from now on: the options of a single and a multiple choice question, the cursor, a numbered list with no cursor, a permission. They keep covering the reader that stays.
  - The tests of the free-text option, the arrows and the tabs go.
- **Fixtures:**
  - The fixtures these tests still read move from `server/src/fixtures/composer/` to `server/src/fixtures/claude-code/`, and the rest are deleted.
  - `server/src/fixtures/screen.ts` keeps only the helpers a remaining test calls.

### D6. POST /api/paste goes, and POST /api/dictate types into the pane

- **Decision:**
  - The route `POST /api/paste`, with `sendComposer` and `pasteRequestOf` of `server/src/paste.ts`, and `PasteRequest` and `PasteResult` of `shared/types.ts`, are deleted.
  - `deliverDictation` goes: without its `into` argument it would only call `typeDictation`, which `POST /api/dictate` calls instead.
  - `POST /api/dictate` no longer reads `into`, and no longer accepts it for a panel from before the deploy: only the panel the hub serves calls it, and that panel reloads on a new build. Until it reloads, an old panel with its composer showing gets the dictation twice: typed into the pane (with Enter when «Enviar al terminar» is on and Claude Code waits) and inserted into its composer.
  - `pasteIntoPane` loses its `key` option (a menu key typed after the paste), which only `sendComposer` passed; `MenuKey` goes with it. `pasteIntoPane`, `typeDictation` and `dictationSubmits` stay.
- **Flow after the change** (panel to hub to machine):
  - Keys: the terminal (xterm, or the touch input proxy) sends bytes over the pane's websocket to the hub, which writes them to the tmux client's pty. This path is unchanged.
  - Dictation: the panel sends the recording with `POST /api/dictate?host&pane`. The hub transcribes it and types it with `pasteIntoPane`, with or without Enter as «Enviar al terminar» says.
  - A scratchpad note: the panel calls `POST /api/scratchpads/notes/:id/paste` and the hub types it with `pasteIntoPane`. This path is unchanged.
  - A paste, a drop or 📎: the panel sends `POST /api/upload`. The hub stores the file under `UPLOAD_DIR` and types its path into the pane. This path is unchanged.
- **Consequences:** `POST /api/paste` has no caller outside the panel: the browser extension calls only `/api/ext/*`. The removal is contained in the hub and the panel it serves.

### D7. TerminalView loses the key routing that only the composer needed

- **Decision:** the following go from `TerminalView`:
  - `nextKey`, `armNextKey`, `releaseKeys`, `keySent`, `holding`, `composerTerminal` and `composerInput`;
  - the letter redirected into the composer and the prefix check in the terminal's key handler;
  - the composer branch of `focusInput`.
- **What stays:**
  - The key bar's sticky Ctrl and Alt keep their own state (`next`) and send the next key to the terminal as today.
  - The prefix button sends the prefix to the terminal.
- **Removed with the composer:** `detectBox` and `ChoiceAreas.tsx`, with the hooks that only fed them (`polledSizeKey`, the 📎/🎤 measure, `screenSeen`, the removal, the attachment hover and viewer).
- **The tap's box:** with nothing else to read on every redraw, the touch tap reads the pane's rows and finds Claude Code's box (`findInputBox`) when it is tapped, instead of keeping `boxSeen` from the last redraw. The rows are read as `detect` reads them: the faint cells blank, nothing while xterm is scrolled into its own scrollback, and only for a pane that runs Claude Code.
- **Consequences:** the terminal's key handler and the key bar have one target, the terminal, so no ordering between a composer write and a key is left to get wrong.

## Risks / Trade-offs

- [Answering a question on a phone takes more taps: the arrows and Enter of the key bar, or a digit from the keyboard, instead of a tap on the option] → The key bar already holds the arrows, Enter, Tab and Esc. The notifications' answer buttons still answer a question from the lock screen.
- [The phone's on-screen keyboard types through the terminal's input proxy, with its autocorrection limits, where the composer offered a plain text field] → This is the owner's choice and today's behaviour with the setting off. Dictation covers long messages.
- [Deleting `TerminalView` code that the composer shares with the terminal by accident (focus, the input proxy, the key bar's sticky keys)] → The manual checks of tasks.md run each input path on a computer and a touch device against an isolated hub, before and after, and the typecheck flags every dangling reference.
- [A device with an open panel from before the deploy still calls `POST /api/paste`] → The panel reloads itself on a new build (`panel-build`). Until then its composer's send fails with a toast and keeps the text, as a failed send does today. A dictation from it while its composer shows is typed into the pane and also inserted into the composer (D6).

## Migration Plan

- Deploy with the next release. The hub runs the panel it serves, so the panel and the route go together.
- Rollback: deploy the previous release tag. The stored data the composer used is still there (D3), so the composer comes back as it was.
