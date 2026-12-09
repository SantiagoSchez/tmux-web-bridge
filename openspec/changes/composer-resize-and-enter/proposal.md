# Proposal

Issue: #177 (the composer misplaced over a question when the phone keyboard opens, and Enter in the composer sending on a phone too).

## Why

On a phone, when the keyboard comes up or goes away, the composer is drawn over the wrong text for a couple of seconds: on the terminal's last row, under «Enter to select…», while Claude Code has already drawn the question again with its free-text option a few rows higher, or in the middle of the screen while the keyboard moves. After a resize the composer waits up to 3 seconds for the hub to report the window's new size and for Claude Code to draw again, and during that wait it stays visible at its old place, only kept inside the screen. With a machine reached over SSH the new size arrives about two seconds later, so the misplaced composer is what the owner sees most of that time.

Separately, Enter on the phone's keyboard adds a new line in the composer, and sending needs a tap on the send button; on a computer Enter sends. The owner wants Enter to send on the phone too.

## What Changes

- While the composer waits for its box after a resize, it keeps its text, the focus and the keyboard, but is not drawn: it shows again over the box, or over the question's free-text option, once it is found at its new place. It never shows over other text meanwhile, also when the terminal is scrolled back during the wait. A box read holding text still makes it step aside at once, and after the 3 seconds it hides as today.
- Enter in the composer follows the same rules on every device: with text it sends, with the composer empty it goes to Claude Code, Shift+Enter adds a new line, Alt+Enter pastes without Enter. The phone keyboard's Enter key shows the send icon. An Enter the phone keyboard delivers while it is still composing a word sends too. Pasted text keeps its line breaks.
- A question whose free-text option is its last option, with no rule and no «Chat about this» under it (as Claude Code draws a question it asks itself), has its free-text option recognised: the composer covers it when the cursor is on it, and a tap on it never types its number into it. Found in the owner's trial of the branch: the composer did not show over such an option, and each tap on it typed «3».
- Over a question's free-text option, the composer's text is no longer kept as a draft of the panel when the owner leaves the option: it is written into Claude Code's option, without Enter, and stays there. It is written when the composer loses the focus and before any key or tap that the panel sends to Claude Code meanwhile (a key the composer passes on, a tap on another option, a key of the key bar). On a computer, ↑ on the composer's first line and ↓ on its last move to the next option also with text. Asked by the owner while trying the branch.

No contract changes: no API payload, websocket message, stored data or environment variable changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: «A resize of the terminal does not hide the composer» (the composer is unseen while it waits for its box) and «Typing on a phone» (Enter sends).

## Impact

- Layers: `web` (`web/src/components/TerminalView.tsx`, the wait after a resize; `web/src/components/Composer.tsx`, the composer's keys and its unseen state) and `server`, only for the shared key rule in `shared/composer.ts` and its tests in `server/src/composer.test.ts`.
- External services: none.
- Owners who used Enter for new lines on the phone lose that: a phone keyboard has no Shift+Enter. A hardware keyboard on a tablet keeps Shift+Enter.

## Non-goals

- Making the hub report a window's new size faster, or reading a single pane as filling the terminal before the hub reports it: when another tmux client keeps the window at another size, that guess places the composer wrong.
- A setting to choose between Enter sending and Enter adding a new line.
- The scratchpads' fields, whose Enter already saves.
