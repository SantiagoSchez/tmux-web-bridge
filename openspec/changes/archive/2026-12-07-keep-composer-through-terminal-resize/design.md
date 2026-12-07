# Design

## Context

See proposal.md (Why) for the bug. The parts of the code that shape the fix:

- `TerminalView` runs `detect()` on every xterm render (once per frame) and whenever the pane's geometry, the font size or the preference changes. `detect()` reads the pane's cells by the pane's rectangle (`pane.left`, `pane.top`, `pane.width`, `pane.height`) and asks `composerShows()` with `fits: windowFits(window, term.cols, term.rows)`.
- `window` and `pane` come from the hub's `HostInfo` snapshot, which `HostMonitor` builds from one `tmux list-panes -a` call per poll: every `pollIntervalMs` (1 s by default), plus an SSH round trip for a remote machine, plus the backoff after failures.
- A shown composer hides once no empty box has been found for 100 ms (`missingSince`). Hiding hands the keyboard to the terminal's input proxy on a phone (`hideComposer()`), so what the owner types next reaches Claude Code's box, and `composerShows()` then refuses a box that holds text.
- The panel's terminal sends `{ t: 'r', cols, rows }` on every xterm resize (after a 60 ms debounce of the `ResizeObserver`), and `{ t: 'sel', window, pane }` to switch window. `server/src/terminal.ts` resizes the pty or runs `switch-client`; neither makes the hub poll.
- `HostMonitor.refresh()` returns the running poll when there is one (`if (this.polling) return this.polling`).

Measured on the isolated hub at 390 px (local machine, 1 s poll): the composer was missing for 0.9 to 1.4 s after each keyboard change.

## Goals / Non-Goals

**Goals:**

- The panel learns a window's new size within one tmux call after its terminal changes it.
- During that gap a shown composer keeps the keyboard and its text.
- A choice menu is answered with a tap on its options and its tabs, and its free-text option is written, or edited, in the composer (D5 to D9).

**Non-Goals:**

- Moving the composer to the box's new place before the hub reports the new geometry. The composer stays where it was (inside the screen) for that one tmux call.
- Any change to when a composer that is not showing yet appears (the 150 ms settle stays).

## Decisions

### D1. A shown composer holds while tmux has not reported the terminal's new size

**Context.** After a resize the panel cannot tell, from its own state, where the box is: the cells are redrawn at the new size, but the pane's rectangle is the old one until the hub polls.

**Decision.** In the branch of `detect()` where a shown composer's box is missing, hide only when `composerHides()` of `shared/composer.ts` says so: after the 100 ms it already waits, and only if tmux's window, as last polled, has the terminal's size (`windowSize()` of `shared/panes.ts` against `term.cols` × `term.rows`) or the terminal last resized at least `RESIZE_HOLD_MS` (3 s) ago. `TerminalView` keeps the time of the last `term.onResize` and re-runs `detect()` when the hold ends and when the window's polled size changes.

**Alternatives.**

- Take the pane's rectangle from the terminal for a window with one shown pane. Rejected: when a computer's client keeps the window at its size, the terminal shows a part of it at an offset the panel does not know, and the panel cannot tell that case from a stale poll.
- A longer fixed grace for every missing box. Rejected: the composer would also stay over a permission or a working Claude Code for that long.

**Consequences.** A window whose size tmux never matches to the terminal (another client keeps it) holds the composer for 3 s after each resize before it hides, as the spec's «tmux keeps another size» scenario says.

### D2. A held composer stays inside the terminal's screen

**Decision.** While it holds, the composer keeps its place, moved up only as far as needed for its box's bottom to sit on the terminal screen's bottom when the screen got shorter.

**Why.** On a phone the keyboard shrinks the screen, and a focused field left below it makes the browser scroll the page to show it.

### D3. The hub reads tmux shortly after a terminal resizes, switches window or attaches

**Decision.** `HostMonitor.refreshSoon()` schedules one `refresh()` 150 ms after the last call (a debounce per machine). `openTerminal()` calls it after the pty starts, after each `r` message and after each `sel` once `switch-client` has run. 150 ms covers a keyboard animation's several resizes and the time tmux needs to resize the window.

**Alternatives.** Report the size from the pty side to the panel, or read tmux's control mode. Rejected for this fix: both add a new channel; the poll already carries every geometry the panel uses.

### D4. `refresh()` resolves with a poll started after the call

**Context.** `tick()` returns the running poll, which may have read tmux before the change that asked for a refresh.

**Decision.** `refresh()` returns the running poll followed by a new one when a poll is running, and a new poll otherwise. Several calls during one poll share the one follow-up poll.

**Consequences.** Every caller (actions, `POST /api/paste`'s check before Enter, notifications) waits for at most one more poll and reads state taken after it asked, which is what each of them assumed.

### D5. One reading of a choice menu's rows, shared with the notifications

**Context.** `parseChoices` of `shared/choices.ts` reads a menu from a pane's text (the hub's notification actions and its answer route, and `composerShows` to step aside), and returns labels and a fingerprint, not where each option sits. Captured from Claude Code v2.1.337:

```
←  ☐ Color  ☐ Frutas  ✔ Submit  →
¿Cuál es tu color favorito?
❯ 1. Rojo
     Intenso y lleno de energía.
  2. Verde
     Fresco, el color de la naturaleza.
  4. Type something.
────────────────────
  5. Chat about this
```

A multiple-choice question writes `N. [ ] label` (`[✔]` when checked), with a row `     Submit` after its last option (`     Next` when the question has more parts after it). When the cursor is on the free-text option and it is empty, Claude Code writes its placeholder faint (`ESC[2m`), the panel's rows read `❯ 4. ` (or `❯ 4. [ ] `), and the label is empty; once typed, the text replaces the placeholder and wraps onto rows indented five columns.

The row `Submit` (or `Next`) also holds the cursor (`❯    Submit`): ↑ and ↓ stop on it between the free-text option and the rule.

**Decision.** Split the menu search out of `parseChoices` into a row-level function that returns, for each option, its number, its first row, its rows (up to the next option, the rule or the row `Submit`), its label, the column the label starts at, whether the cursor is on it, for a checkbox whether it is checked, and whether it is the free-text option (the last one before the rule that sets off «Chat about this»); plus the row `Submit` (or `Next`) when there is one, and whether the cursor is on it. A menu has its cursor on an option or on that row; with it on that row the hub's `parseChoices` reads the same prompt, fingerprint included, as with the cursor on an option, instead of no prompt. It accepts an option whose label is empty (the empty free-text option the panel reads) without changing what `parseChoices` returns for the hub's captures, which keep the placeholder's text, so the notification fingerprints stay the same. `choiceMenu(rows)` exposes it to the panel.

### D6. The option areas: transparent buttons over the terminal, on every device

**Decision.** A new component in `web/src/components/` lays, over `.term-main` like the composer, one button per option over its rows and the pane's width, and one over the row `Submit` (or `Next`). It shows when `tappableMenu` of `shared/composer.ts` finds a menu in the pane's rows under the conditions the composer has (Claude Code at its live end, the window fits, not in copy mode), found again on every redraw. `tappableMenu` is `choiceMenu` refused when `findInputBox` finds an input box under the menu's last option: Claude Code draws a menu in the box's place, and a numbered message the owner sent (`❯ 1. …`, `  2. …`) reads as a menu with its cursor, above the empty box. The composer still steps aside for that reading, as it already did before this change. A press sends the option's number with `sendRaw`, as the key bar does (`Submit` sends Tab, which moves on as Enter on that row does). With the cursor on the free-text option, a digit would be typed into it, so ↑ goes first; before Tab only when the option holds text (D9). The free-text option itself is reached with ↓ or ↑ from the cursor, since its digit with the cursor already on it would be typed in: `arrowsTo(menu, index)` of `shared/choices.ts` counts the cursor's stops between, the row `Submit` included. The buttons are transparent with an outline and a tint on hover and press, so the terminal's text shows through. They sit beside `.term-box`, which is isolated (`isolation: isolate`) so that xterm's own layers, its links' one included, stay under them. A tap on them does not reach the terminal's own touch handling (no click to tmux, no scroll start), and the press keeps the focus where it is. On a computer a press then gives the keyboard to the terminal, as a click on it would. On a phone, a tap on the free-text option gives the keyboard to the input proxy within the tap, so that the composer, appearing over it afterwards, takes the keyboard as it already does from the proxy.

**Alternatives.** A bar of buttons above the key bar: rejected by the owner in favour of areas over the options themselves.

### D7. The composer over the free-text option, empty or with text

**Context.** Probed on Claude Code v2.1.337: Ctrl+E then Ctrl+U empties the free-text option on its line (the placeholder shows again), but only the row the cursor is on when the text wraps onto several; Backspace on an empty option does nothing; the chosen answer of a single-choice question gets `  ✔` at the end of its first row; a text the owner typed wraps onto rows that start at the label's column.

**Decision.** `composerShows` returns, besides the box, the free-text option the cursor is on, as an `InputBox` (its first row, its rows, `left` at the label's first column, no markers, `text` the option's text with the rows joined by a space and the ` ✔` at the end of a row dropped) with a flag `answer: { multi, question }`. `question` is the text of the nearest row with text above the menu's first option (the question's own words), which tells one question, or one part of a question, from another. `TerminalView` keys the composer by it, so moving the cursor straight from one part's free-text option to another's, which a tap on a tab does in one redraw, mounts a new composer with that option's text instead of keeping the other's. `TerminalView` places the composer there exactly as over the box; the prompt it draws is the row's start (`❯ 4. ` or `❯ 4. [ ] `), and an option area under it is not drawn. The composer starts with the option's text when it holds some, and with the answer's draft otherwise.

Sending, from the panel:

1. When the option holds text, send Ctrl+E, Ctrl+U and as many Backspaces as the text has characters plus its rows (harmless once the option is empty, and enough for a text of several lines), then wait, at most 1 s, for `detect()` to read the option empty. If it does not, paste nothing, say «No se ha podido sustituir la respuesta» and keep the composer's text.
2. Paste through `POST /api/paste` with `send: false`.
3. In a single-choice question, once the paste has answered, send Enter through the terminal. The hub presses Enter only for Claude Code waiting or finished, and a pane in a question is neither, while the panel has just seen the cursor on the option.

No route or payload changes. The rule that the composer never takes the box's text stays for the box: Claude Code's box has no key that empties it whole, and the box is what the owner sends a message from.

### D8. The answer field's draft

**Decision.** `web/src/composer.ts` keeps the drafts of answers under their own key per machine, pane and question (the box's key with `answer` and the question's text after it, `ComposerField` being `'box'` or `` `answer\t${question}` ``), and `ComposerTarget` says which of the two it edits, so `giveComposer`, `restoreComposer` and a failed send go to the field that shows.

### D9. The tabs of a question

**Context.** Probed on Claude Code v2.1.337: the tab of the part on screen is drawn with a background colour (`ESC[48;5;153m`), the others with none; Tab and → move to the next part, Shift+Tab and ← to the previous one, and neither Tab nor Shift+Tab does anything while the cursor is on a free-text option holding text, where the arrows move inside the text.

**Decision.** `questionTabs(row, highlighted)` of `shared/choices.ts` reads the tabs row (it starts with `←` and ends with `→`): each tab's columns and label, which one is current (the one whose cells `highlighted` reports with a background colour, which `TerminalView` reads from xterm's cells for that row only), and the columns of `←` and `→`. The option areas' component lays a button over each tab and each arrow. A tab sends Tab or Shift+Tab as many times as the parts between it and the current one; `→` sends Tab, `←` Shift+Tab; when the cursor is on a free-text option holding text, ↑ goes first, which leaves the option (its text stays) so that Tab moves.

### Flow after the phone keyboard comes up

```
panel                      hub (terminal.ts, host.ts)            machine's tmux
xterm fit → rows 41→19
ws { t: 'r', 53, 19 } ───► pty.resize(53, 19) ────────────────► window resized, redraw
xterm render ◄──────────── pty output ◄───────────────────────── Claude Code redraws
detect(): box missing,
window 41 rows ≠ 19 → hold
                           150 ms after the last r:
                           refreshSoon → poll: list-panes ─────► 53×19
state { host } ◄────────── broadcast
pane geometry changed → detect(): box found → composer moves over it
```

## Risks / Trade-offs

- [More `list-panes` calls on a machine] → One per burst of resizes or window switches per machine, coalesced by the debounce. A desktop column drag already resizes once per drag.
- [A composer held over a vanished box] → Bounded by the 3 s hold and ended as soon as tmux reports the new size; keys typed meanwhile stay in the composer, as during the existing 100 ms wait.
- [Claude Code changes how it draws a menu] → The areas and the answer field show only for the shapes `choiceMenu` recognises; anything else leaves the menu to the terminal, as today.
- [A tap answers at once] → A tap on an option types its number, which in a permission accepts or refuses at once, as typing the digit does and as the notification's buttons already do. The areas show only at the live end, never while scrolled back.
- [Not reproduced on a real phone] → The emulation reproduces the hide and the lost keyboard; the owner checks the fix on a real phone in the human review.
