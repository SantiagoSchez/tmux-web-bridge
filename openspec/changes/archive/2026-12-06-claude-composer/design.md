# Design

## Context

See proposal.md for the motivation. What exists today and shapes the approach:

- `TerminalView.tsx` renders one xterm per space, showing the whole tmux window from its top left corner. On a computer, keys reach xterm's own textarea and go out through `term.onData` → `sendRaw`. On a touch device, xterm's textarea is read-only and the keyboard goes to a hidden input proxy (`bindInputProxy`), which diffs what the keyboard writes and sends each change at once.
- Text the panel types for the owner (a dictation, an uploaded path, a scratchpad note) goes through `pasteIntoPane()` of `server/src/paste.ts`: a bracketed paste from a tmux buffer and, with `submit`, an Enter on its own after 150 ms. `typeDictation()` decides the Enter with `dictationSubmits()` of `shared/dictation.ts` on a pane polled right before.
- Pure helpers the panel needs live in `shared/` and are tested from `server/src/*.test.ts` (`parseChoices` in `choices.ts`, `paneAt` and `terminalActions` in `panes.ts`, `tapAction` in `tap.ts`). `web` has no test runner.
- `paneAt()` already knows a pane's rectangle in the terminal and refuses a window that does not fit; `cellBox()` turns a buffer offset into client coordinates.

## Goals / Non-Goals

**Goals:**

- The composer lines up with Claude Code's box cell for cell and never shows over anything else.
- No path of the composer can delete or change what Claude Code's box holds, except a key the owner pressed.
- Every decision that can be unit-tested (box detection, when the composer shows, key routing) is a pure function in `shared/`.

**Non-Goals:**

- Reading Claude Code's input from anything other than the screen (no hook, no kit change).
- A composer for shells or other programs.

## Flow

```
browser (Composer)                      hub (index.ts → paste.ts)                 machine (tmux)
  │ POST /api/paste {host,pane,text,send}
  │──────────────────────────────────────▶ validate (400/404), host.refresh()
  │                                        dictationSubmits(send, pane, text)
  │                                        pasteIntoPane(exec, pane, text, {submit}) ─▶ load-buffer, paste-buffer -p
  │                                                                                  └▶ send-keys Enter (if submit)
  │◀────────────────────────────────────── { sent } or { error } (502 on a tmux failure)
  │ sent: clear the composer and its draft
  │ not sent: clear it, toast «No se ha enviado…», terminal takes the keyboard
  │ error: toast, keep the text

browser (dictation, composer showing)
  │ POST /api/dictate?host&pane&into=composer  (PCM)
  │──────────────────────────────────────▶ transcribe, clean up, type nothing
  │◀────────────────────────────────────── DictateResult { text, fallback? }
  │ insert text at the composer's cursor (or into the pane's draft if it hid meanwhile)
```

The terminal socket is unchanged: the keys the composer forwards (Esc, Tab, arrows, Ctrl+letters, Backspace) go out through `sendRaw` like any other key.

## Decisions

### D1. `findInputBox` in `shared/composer.ts` reads the box from the screen

`findInputBox(rows)` takes the rows of the active pane only, as strings (the web reader cuts each screen row to the pane's columns, cell by cell, before building the string, so a wide character of another pane never shifts the columns), and returns the lowest box found or null: `{ top, height, left, right, markers, text }`, with `top`/`left` the first cell of the text area relative to the pane (after `❯ ` or `│ > `), `height` its rows, `right` the columns the box keeps at its right (the older form's `│`), `markers` the attachment markers at its start and `text` what follows them. In the current form Claude Code wraps the text at the rule's width minus four columns (the `❯ ` gutter and two free columns at the right, seen at 48 and 100 columns): a row that long continues on the next one without a line break, so an uploaded path wrapped in a narrow box is still one marker. A typed line exactly that long followed by a real line break reads as one line, which only changes `text`, already not empty. The older form joins no rows. It recognises two forms: a row of `─` across the pane, a row starting with `❯` and a space (Claude Code 2.1.337 writes a no-break space, U+00A0), continuation rows starting with two spaces, and a closing row of `─` right after them; and the older `╭─…─╮`, `│ > … │`, `╰─…─╯`. Anything else is null, so an unknown form leaves the panel as today. A permission draws a `─` rule over its own content, but no `❯` row follows it, so it is not a box; a past prompt in the conversation starts with `❯` but has no rules around it. Which pane is active, and whether the window fits, stay with `composerShows` and the web reader (D3). Alternatives: a hook or the kit publishing the input (Claude Code exposes no such state), or reading the box over SSH with `capture-pane` (a network round trip per render, which is what the composer exists to avoid).

### D2. Placeholder text is dropped before detection, by its cell attribute

An empty box of Claude Code can show a suggestion or placeholder in faint text, which a plain string would read as typed text, hiding the composer forever. The web reader builds each row from xterm's buffer and blanks the cells written faint (`IBufferCell.isDim()`), so `findInputBox` sees an empty box. Verified on Claude Code 2.1.337 (task 3.1): the placeholder (`Try "fix lint errors"`) is written with SGR 2 (faint) and nothing else in the box is. The real screens captured then, with `capture-pane -e`, are the test fixtures under `server/src/fixtures/composer/`; the tests blank their faint cells as the reader does. The older box form no longer exists in Claude Code, so its two fixtures are written by hand from its known layout.

### D3. When the composer shows is one pure function

`composerShows(o)` in `shared/composer.ts` returns the box to cover, or null, combining what D1 finds with the pane and the panel's state: preference on, `runsClaudeCode(pane)`, not `inMode`, not scrolled back by the panel, `parseChoices` null on the pane's rows, the window fits (`windowFits` of `shared/panes.ts`, the rule `paneAt` already followed, now exported), a box found, and `text === ''`. Tested from `server/src/composer.test.ts` with the fixtures of D2. `TerminalView` evaluates it on xterm's `onRender`, at most once per animation frame, reading only the active pane's rows. It shows only after the box has stayed empty for 150 ms, and hides only after no empty box has been found for 100 ms, so the frames of a redraw neither make it flicker nor hide it while the owner types; keys typed in those 100 ms stay in the composer. A menu that appears gets the keys after that delay.

### D4. The composer never takes the box's text

**Context.** The refinement asked that text found in the box (from another device, or recalled with ↑) move into the composer and be deleted from the box. Deleting it needs keys sent to Claude Code: Backspaces counted from a screen that cannot tell a soft wrap from a newline (one too many deletes a whole `[Image #N]`, losing the attachment), or Ctrl+C, which clears the markers too. Taking it also makes two panels on the same pane race to take and delete, takes half-typed text from under a real terminal attached to the same tmux, and stops ↑ from browsing past one history entry. The owner delegated the choice; the analyst consulted recommended this option.

**Decision.** The composer never copies the box's text and never sends a deleting key on its own. It shows only while the box holds nothing after its markers (D3). While the box holds text, from any source, it hides, keeps its own text and draft, and the keys go to the terminal; it shows again when the box is empty.

**Consequences.** «Paste without Enter» and a send while Claude Code works fall out of the same rule: the pasted text fills the box and the composer steps aside, so the owner reviews it in the terminal and sends it there. Editing a recalled or foreign prompt stays as slow as today. The acceptance criterion «text typed on another device is in the composer when I open the window» is replaced (proposal.md). A later «bring the box's text into the composer» button needs a verified clear that keeps the markers; it is out of scope.

### D5. `POST /api/paste` reuses the dictation's paste and Enter rule

A new `sendComposer(host, pane, text, send)` in `server/src/paste.ts` polls the machine when `send` is set, decides with `dictationSubmits(send, pane, text)` and calls `pasteIntoPane()` with the text as is (no trailing space, unlike a dictation). The route in `index.ts`, under the dictation's section, narrows the body like the scratchpad paste route (host known, pane id `^%\d+$`, text a non-empty string within `COMPOSER_MAX_CHARS`, `send` a boolean), answers 404 for a pane gone and 502 for a tmux failure, and logs `[campo] <host> <pane>: <n> caracteres, enviado|sin enviar`, never the text. `COMPOSER_MAX_CHARS` is 20 000 and lives in `shared/composer.ts`, so the panel can refuse before sending. `PasteRequest` and `PasteResult` go in `shared/types.ts`. In the panel, `Composer` takes the text out of itself and its draft before the request and puts it back only when the request fails, before whatever was written meanwhile: the paste can empty Claude Code's box and show the composer again, from its draft, before the hub's answer arrives, and a draft cleared only on that answer would show the sent text again. While the request is on its way the composer does not count as empty for its keys, so a second Enter does not reach Claude Code (D9). Alternative: the terminal socket (`sendRaw`) with bracketed-paste escapes written by the browser; refused because the Enter must follow a fresh poll of the pane, which only the hub has.

### D6. The dictation asks for its text with `into=composer`

`/api/dictate` takes `into=composer`: it transcribes and cleans up as today, skips `typeDictation`, and returns `DictateResult`. `web/src/dictation.ts`, its only caller, decides `into` when the recording stops, from whether the composer of the dictation's pane shows. The text is inserted at the composer's cursor; if the composer hid during the transcription, it is appended to that pane's draft, which shows when the composer returns.

### D7. A composer module owns drafts and the insert target

`web/src/composer.ts` holds the drafts (`localStorage` key `tmux-web-bridge:drafts`, a map keyed `host\tpane`, apart from `prefs` so typing does not rewrite every preference; written on input, removed when empty, every access in `try`/`catch`) and a signal `composerAt: { host, pane, insert(text) } | null` that the showing composer sets. The dictation (D6) and the scratchpads' paste button read it: with a composer for the target pane, the note is inserted and then removed with the existing delete route unless pinned, and on a computer the composer takes the focus; otherwise they go to the pane as today. The component is `web/src/components/Composer.tsx`, mounted inside `.term-main` of `TerminalView`.

### D8. Placement follows xterm's cells

The composer's box comes from the cell rectangle of D1 through `cellBox()`: left and top of the box's first text cell, its width to the pane's right edge minus the box's right margin, the row height as line height, and the terminal's `FONT_FAMILY`, font size and background. The markers show as a fixed, non-editable prefix before the textarea, in the same font. With more lines than the box, the composer grows upwards keeping its bottom row, up to half the terminal's height, then scrolls. When the composer, grown to that height, could reach the 📎 and 🎤 floating over the terminal's bottom right corner, it ends 8 px before them, measured on the page (the recording's pill is wider), so its send button is never covered.

### D9. Key routing on a computer is a pure function

`composerKey(e, { empty, selection, mac, touch, prefix })` in `shared/composer.ts` returns `send`, `paste` (without Enter), `terminal` (with the sequence to send) or `keep` (the textarea handles it). Enter is `send`, or `terminal` with `\r` when the composer is empty, so the box's attachments go alone; Shift+Enter is `keep` (the textarea's new line), Alt+Enter `paste`; on a touch device Enter is `keep` and the send button sends, pressing Enter in the terminal when the composer is empty; Esc, Tab, Shift+Tab, Ctrl with a letter (off a Mac Ctrl+C and Ctrl+X only without a selection, Ctrl+A, Ctrl+V and Ctrl+Z stay, since the line moves of Claude Code's box mean nothing while the text is in the composer; on a Mac every Ctrl+letter goes, Ctrl+V included), ↑/↓ and Backspace with the composer empty go to the terminal; everything else is `keep`. The machine's tmux prefix (`prefix`, its bytes) always goes to the terminal, before the keys the composer keeps, so a Ctrl+A prefix still works off a Mac. A repeated key (`repeat`) never goes to the terminal from an empty composer: a held Backspace stops at the markers instead of deleting them, a held ↑ does not run through the history, a held Enter does not send twice. An Enter during an IME composition is `keep`. The sequences come from the keybar's `keySeq` (`shared/keybar.ts`). In `attachCustomKeyEventHandler`, a printable key without Ctrl, Alt or Meta, while the composer shows, focuses it and inserts the key instead of reaching tmux.

### D10. On a phone the keyboard goes to the composer when it shows

`focusInput()` focuses the composer instead of the input proxy when it shows. The `typing` flag of `tapAction` stays «the proxy has the keyboard», so a tap on the conversation while typing in the composer clicks the pane instead of moving Claude Code's cursor. A tap on the box hits the composer itself, which sits above the terminal. The send button sits inside the composer; a press of 500 ms or more pastes without Enter. The composer's textarea uses `autocapitalize="sentences"`, `autocorrect`, `spellcheck` and `enterkeyhint="enter"`. When the composer hides while focused, the input proxy takes the focus in the same task, so the keyboard stays up.

### D11. The preference is a per-device pref

`Prefs.composer` (boolean, `true` in `DEFAULTS`) with its toggle «Campo de texto propio» in `DeviceSettings` of `Settings.tsx`.

### D12. The key after the tmux prefix goes to the terminal

`TerminalView` hands the keyboard to the terminal (`nextKey`, with `back`: the composer had it, and `hold`) in two ways. The tmux prefix holds it: when the prefix leaves the composer (its `onTerminal` bytes equal `prefixBytes(host.prefix)`), when it is typed on the terminal while the composer shows (`ctrlSeq` of `shared/composer.ts` reads the key as `composerKey` does) and when the key bar's prefix button is tapped. A sticky Ctrl or Alt of the key bar, set while the composer shows, hands over only the next key. Handed over from the composer, the focus moves to the terminal (the input proxy on a touch device), so xterm or the proxy translates the keys with the sticky modifiers as they already do, and the redirect of letters into the composer stands aside. A hold ends when the terminal sends Enter (`\r`) or Esc (`\x1b` alone), when the composer takes the focus (a tap or a click on it), or when the composer shows again after hiding; a single key ends with the first key the terminal sends. Then the composer gets the keyboard back if it had it. While it holds, the composer has the class `aside` (dimmed). Why a hold: tmux exposes no format that says a prompt or a popup is open, and a `command-prompt` drawn on the client's last row leaves Claude Code's box on screen, so the detection cannot tell; Enter and Esc end every prompt, a confirm and the kit's popups. Claude Code's own modes (the history search after Ctrl+R) hide the composer through the detection, so a sticky modifier needs no hold. Alternatives: translating the next key in the composer, refused because it would copy xterm's key encoding; giving the keyboard back after one key, refused because the text a tmux prompt asks for went into the composer and out to Claude Code.

## Risks / Trade-offs

- [The placeholder uses an attribute other than faint] → task 3.1 checks it on real screens before the detection is written; the reader drops whatever marks it.
- [A one-key tmux binding that leaves Claude Code's box on screen (prefix+z, «n» in a confirm) keeps the hold of D12] → the composer shows dimmed, the keys go to the pane where the owner sees them, and a click or a tap on the composer, Enter or Esc gives it the keyboard back.
- [A future Claude Code draws the box differently] → `findInputBox` returns null and the panel works as today; the fixtures name the version they came from.
- [Flicker while Claude Code redraws] → hide after about 100 ms without an empty box, show after 150 ms of an empty box (D3).
- [The keyboard closes on a phone when the composer hides] → focus moves to the proxy in the same task (D10); checked on a real phone.
- [Text typed elsewhere right before a send] → the composer hides as soon as the box shows it; a send already on its way pastes after it. Accepted: the window is one render.
- [The composer's font metrics differ from xterm's cells] → same font, size and line height; checked by hand on a phone and a wide screen.

## Migration Plan

No data migration: the preference defaults on and drafts start empty. Rollback is reverting the change; `into=composer` is ignored by nobody else and `/api/paste` has no other caller.
