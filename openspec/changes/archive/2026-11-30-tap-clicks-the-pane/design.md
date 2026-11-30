# Design

## Context

See proposal.md (Why) for the bug. What shapes the fix:

- The panel's terminal is a real tmux client: the hub runs `tmux new-session -t <space>` in a pty and the terminal websocket carries its output and the keys (`{ t: 'i', d }`). With `mouse on` (the kit's `tmux.conf`), tmux asks the client terminal for mouse reports, so xterm's `term.modes.mouseTrackingMode` is not `'none'`, and tmux routes each report to the program that asked for the mouse or handles it itself (selecting a pane, copy mode).
- On a touch device, `bindTouch` cancels `touchend` and drops every mouse event for 800 ms after a touch (Android's compatibility events would make xterm take the focus or send a stray click). Scrolling already works by dispatching synthetic `wheel` events to `.xterm-screen`, which xterm turns into reports.
- The tap handler (`tap` of `TouchHandlers`) has three outcomes today: open the link under the finger, move the cursor of the line being typed, or bring up the keyboard on the input proxy. `atEnd` (no copy mode and no lines scrolled up by the panel) tells the live end.
- `web` has no test runner: pure logic worth a test lives in `shared/` and is tested from `server/src/` (web-standards.md, Testing).

## Goals / Non-Goals

**Goals:**

- One place that decides what a tap does, as pure logic with tests.
- The click reaches tmux exactly as a computer's click would.

**Non-Goals:**

- Changing long press, drag scrolling, the selection handles or the compatibility-event guard.

## Decisions

### D1. The panel writes the SGR mouse report itself instead of a synthetic mouse event

**Context.** A click can reach tmux two ways: dispatch synthetic `mousedown`/`mouseup` events on `.xterm-screen` and let xterm encode them (as the wheel does), or write the report bytes to the terminal websocket.

**Decision.** Write the report: `ESC [ < 0 ; col ; row M` then `ESC [ < 0 ; col ; row m` (SGR encoding, mode 1006, 1-based cell of the viewport), sent through `sendRaw` only when `term.modes.mouseTrackingMode !== 'none'`. tmux turns on SGR mode on its client terminal whenever the mouse is on; an apply task confirms it on the tmux the project runs.

**Why not synthetic events.** xterm's own `mousedown` handling also focuses its textarea and starts a selection, the guard of `bindTouch` drops mouse events right after a touch, and xterm's encoder is internal (`coreMouseService`), so its behaviour is not part of the public API.

**Consequences.** If a tmux ever asked for another encoding, the click would be misread. The check that tmux requests mode 1006 is recorded in the tasks.

### D2. What a tap does is decided by a pure function in `shared/tap.ts`

**Decision.** `shared/tap.ts` exports `tapAction({ onLink, typing, atEnd, mouse })`, returning which of open the link, move the cursor, send a click and bring up the keyboard apply, and `clickReport(col, row)`, returning the two SGR sequences. `TerminalView`'s `tap` handler gathers the inputs and carries out the result. Both are tested from `server/src/tap.test.ts`.

**Alternatives.** Keeping the branches inline in `TerminalView.tsx` leaves the new rule (keyboard only at the live end, click otherwise) without a test, since `web` has none.

### D3. A tap at the live end both clicks and brings up the keyboard

**Decision.** At the live end and not typing, the click is sent first and then the keyboard comes up, as today. Scrolled back, only the click is sent. A tap on a link or while typing sends no click; a tap with text selected keeps being handled by `bindTouch` before `tap` and only drops the selection.

**Why.** It is the owner's choice (Issue #98): scrolled back means reading, and the keyboard would cover half the screen right after tapping the sticky prompt. At the live end a click is what a computer would send there too (it selects the tapped pane of a split window), and the keyboard keeps coming up for typing.

### D4. The full height of the screen is learnt on load and on every resize, not only when typing is checked

**Context.** Whether the on-screen keyboard is up (`keyboardShown()`) compares the visual viewport's height with the tallest one seen. That tallest height was only updated when `keyboardShown()` ran, and it runs only with the input proxy focused, so right after a page load or a rotation the first height it saw was the one with the keyboard already up. Before this change that tap merely did not move the cursor; now it would also send a click to the line being typed, which the `terminal-touch` spec forbids (review round 1, R1-01).

**Decision.** The tallest height is read when the module loads and updated on every `resize` of the visual viewport, in the listener that already tells a hidden keyboard (`keyboardDismissed`). A change of width (a rotation) starts it over from the current height; `keyboardShown()` only compares.

**Consequences.** A rotation with the keyboard up starts from the shorter height until the keyboard goes away once; the listener's own `base.low` has the same limit.

### D5. A tap right after a click sends no click

**Context.** tmux takes two clicks on the same pane less than 300 ms apart as a double click (a fixed time in its code, no option in 3.8). Its default binding for a pane without the mouse enters copy mode, copies the word and leaves copy mode; a program with the mouse gets a double click. Two quick taps are usually a repeat because the first seemed not to answer (review round 1, R1-02; the owner chose to avoid it).

**Decision.** `tapAction` also takes the time since the last click the terminal sent, and sends no click when it is under `CLICK_GAP_MS` (500 ms, above tmux's 300 ms with a margin for the network). Everything else the tap does (the link, the keyboard, the cursor) stays. Only a click sent counts as the last one.

**Consequences.** Two deliberate taps on different panes within half a second select only the first; the second tap a moment later works.

## Risks / Trade-offs

- [The panel's `atEnd` does not see a jump the program makes on its own (Claude Code scrolling to the prompt after the click)] → The panel keeps treating the pane as scrolled back, so a further tap only clicks; «Ir al final» resets it, as it does today.
- [A tap now reaches programs that act on clicks anywhere in their screen] → It is the same click a computer sends there; the owner chose this over clicking only the top row.
- [In copy mode a click is handled by tmux's copy-mode bindings] → tmux's default binding for a plain click there only selects the pane; the kit adds no mouse binding.

## Migration Plan

None: the panel ships with the hub's deploy, and a reload of the page picks it up.
