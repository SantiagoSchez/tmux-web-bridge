# Design

## Context

See proposal.md for why. Two parts of the composer change, both in the `web` layer, with one rule of the shared key logic.

The wait after a resize lives in `detect` of `web/src/components/TerminalView.tsx`. When the composer shows and `composerShows` finds nothing, `composerHides` (`shared/composer.ts`) keeps it for up to `RESIZE_HOLD_MS` (3 s) after the terminal's last resize. Meanwhile the holding branch only moves the composer's `y` inside the terminal's screen (`Math.min(p.y, bottom - boxRows * cellH)`), so the browser does not scroll the page to the focused textarea, and leaves it drawn. The box cannot be found during the wait for two reasons. The first is the hub's report of the window's new size: `pane.top`, `pane.height` and `windowFits` use it, and over SSH it arrives about two seconds after the change, even with `refreshSoon`. The second is Claude Code's redraw at the new size. While either is missing, the composer is drawn over whatever the new screen holds at its old row, or on the last row.

Enter is decided by `composerKey` (`shared/composer.ts`), called from `onKeyDown` in `web/src/components/Composer.tsx`: `KEEP` for Enter when `touch` is set, so the textarea adds a new line. On Android the on-screen keyboard often delivers Enter while a word is still being composed: the `keydown` comes with `isComposing` (or as key 229, `Unidentified`), which `composerKey` keeps, and the line break arrives as a `beforeinput` of type `insertLineBreak`. The textarea has `enterkeyhint="enter"`.

## Goals / Non-Goals

**Goals:**

- The composer is never drawn over text that is not its box or option, and keeps the keyboard and what is typed during the wait.
- One Enter rule for every device, including an Enter delivered during a composition.

**Non-Goals:**

- Shortening the wait: it stays bounded by `RESIZE_HOLD_MS` and ends as soon as the box is found.
- Changing `cedeKey`: while the composer cedes the box to a menu, Enter is already held as a return on every device.

## Decisions

### D1. The composer waiting for its box is drawn invisible, not moved elsewhere

**Context.** The composer must keep the focus (and so the phone keyboard) and its text through the wait, and must not show over other text. **Decision.** `ComposerPlace` gets a `waiting` flag. The holding branch of `detect` sets it, while it keeps clamping `y` inside the screen. A place computed from a found box or option has it unset. `Composer` draws a waiting place with `opacity: 0` and `pointer-events: none`, so the textarea stays mounted, focused and typed into. `visibility: hidden` and `display: none` would take the focus away and close the keyboard. **Consequences.** For up to 3 seconds after a resize the owner types into a composer they cannot see. Nothing typed is lost, and the composer shows with it as soon as its box is found. A box read holding text still hides it at once, through `composerHides`, as today.

Alternatives:

- Reading a window that shows a single pane as filling the terminal, before the hub reports its size. This finds the option sooner on a phone, but places it wrong when another tmux client keeps the window at another size, as in the scenario «tmux keeps another size».
- Hiding the composer outright (unmounting it). This loses the focus, so the keyboard drops while it is opening.

### D2. Enter has one rule on every device

**Decision.** `composerKey` stops looking at the device. Enter sends with text, goes to the terminal as `\r` with the composer empty, and is kept with Shift (a new line) or Ctrl (nothing sent; the browser adds no line). Alt+Enter pastes without Enter. The `touch` field of `ComposerKeyContext` goes, and so does its use in `cedeKey`. The tests in `server/src/composer.test.ts` that expect `KEEP` for Enter on touch become the opposite cases. The textarea's `enterkeyhint` becomes `send`.

### D3. An Enter delivered during a composition is caught as the line break it inserts

**Context.** A `keydown` with `isComposing` (or key 229) cannot be told apart from a letter being composed, so `composerKey` keeps it, and the browser then inserts the line break. **Decision.** `Composer` handles `beforeinput`. When its `inputType` is `insertLineBreak` or `insertParagraph`, the event is cancelled and Enter's action runs, exactly as `onKeyDown` would run it for a plain Enter: through `cedeKey` while the composer cedes, and through `composerKey` otherwise. The exception is a line break a key accounted for. Both decisions are pure functions of `shared/composer.ts`, tested from `server/src/composer.test.ts`, and `Composer` only keeps the mark between the two events: `lineBreakMark(e, kept)` reads the `keydown`, and `lineBreakAction(mark, inputType)` decides the `beforeinput`. An Enter with Shift or Ctrl that the rules keep marks its line break as asked, also while composing, and it goes through. Another Enter the rules keep, not composing (held down from an empty composer, with Cmd), marks it as dropped: it is cancelled with no action, so a held Enter no longer fills an empty composer with new lines. A key the composer handled (its `keydown` cancelled, so no line break follows) and any other key leave no mark, so a mark never outlives its key. Pasted text arrives as `insertFromPaste` and keeps its line breaks. A plain Enter that `onKeyDown` already handled never reaches `beforeinput`, since its `keydown` was cancelled. **Consequences.** The composition's word is already committed into the textarea's value when the line break is cancelled, so the text sent is what the owner sees.

### D4. A free-text option is recognised without the rule under it

**Context.** `choiceMenu` (`shared/choices.ts`) marks an option as free text only when the rule that separates it from «Chat about this» follows it, as Claude Code 2.1.337 draws it. Claude Code 2.1.340 draws with its free-text option last, and nothing under it but the footer, has no such rule: the composer does not cover the option, and its tap area sends its number, which Claude Code types into the option when the cursor is on it. **Decision.** An option is also free text when its label is blank (a faint placeholder, which the panel reads blank) or Claude Code's placeholder «Type something» (with or without its period), or when the cursor is on it and the question's footer offers «ctrl+g to edit in Vim», which Claude Code shows there only while the cursor is on the free-text option or on the row that moves on («Submit», «Next»), which is no option. The footer is the first row after the options, past blank rows, a «↑ N more lines» row and the row that moves on of a multiple-choice question (drawn right under its free-text option), that starts with «Enter to», read together with the row after it, since a narrow pane wraps it. Claude Code also writes «ctrl+g to edit in Vim» above an input box of three lines or more: that row is no footer, so a numbered message the owner sent above such a box never gets a free-text option. **Alternatives.** The last option of a menu as free text: a permission's last option («No») is not. **Consequences.** A free-text option holding text with the cursor elsewhere still reads as an ordinary option: its tap sends its number, which moves the cursor onto it, and the composer then covers it.

### D5. Leaving a free-text option writes the composer's text into it

**Context.** Over a free-text option, the composer kept what the owner wrote as a draft of the panel: Claude Code's option stayed as it was until the owner sent, so moving to another option seemed to lose the text, and in a multiple-choice question the answer was not checked. On a computer, ↑ and ↓ moved inside the text and never to another option. **Decision.** The composer writes its text into the option, without Enter, when it leaves it: `flush()` empties the option (`clearAnswer`) and pastes the text, as sending does in a multiple-choice question, when the option holds other text, and does nothing otherwise. It runs when the composer loses the focus, and before every key the composer passes to the terminal; `TerminalView` awaits it, through the composer's registry entry (`ComposerTarget.flush`), before the keys of a tap on a menu area and of a key-bar button. A write already on its way is shared, so a blur and the tap that caused it write once, and the key follows the write. When the option cannot be emptied, the key is not sent and the composer keeps the text, with the toast of a send that fails. Over a free-text option, ↑ with the caret on the first line and ↓ on the last, with nothing selected, go to the terminal also with text (`composerKey`, new `answer`, `firstLine` and `lastLine` in its context). Every key the panel sends to the pane while a write is on its way waits for it: the terminal's keys (`onData`, the phone's input proxy, the shortcuts it translates, the tmux prefix typed there) and the tmux prefix, from the key bar and from the composer alike, which hands the keyboard to the terminal first and goes after the write, or tmux would take the write's Ctrl+E as the prefix's command. The composer's own keys for the terminal go through the same path: `TerminalView`'s `composerTerminal` sends them with `sendTyped` (Esc at once), so the composer does not wait for the write itself. A Tab that moves to another part of the question does nothing on a free-text option holding text, and the write can fill an option the screen still reads empty: over an option the composer covers, a tap on «Submit», a question tab or its arrows, and Tab and Shift+Tab from the composer (`composerKey`), send ↑ before it, whatever the screen read before the write. A send right after a write empties the option from the text the write left there, not from the screen read before it. **Alternatives.** Writing each keystroke into the option as it is typed: every key would travel to the machine and back, and the composer would fight the option's redraws. Writing only on the keys the composer passes on: a tap on another option and the key bar would still leave the text behind. **Consequences.** In a multiple-choice question, leaving an option holding text checks it, as typing into it on the terminal does. The draft still keeps the text when the composer goes without losing the focus first (another pane shown) and when the write fails.

## Risks / Trade-offs

- [The text of a composition on some keyboard is not committed when the line break is cancelled] → The send reads the textarea's value at that moment. This is checked on a real phone (Gboard and Samsung's keyboard), and recorded as an owner check.
- [Owners lose Enter as a new line on the phone] → Asked for in Issue #177. A tablet's hardware keyboard keeps Shift+Enter, and pasted text keeps its lines.
- [The composer is invisible for up to 3 s when its box never comes back, as when another client keeps the window at another size] → It then hides as before. Unlike today, it is not seen over the wrong text first.

## Migration Plan

None: no stored data or contract changes. Rolling back the web build restores the previous behaviour.
