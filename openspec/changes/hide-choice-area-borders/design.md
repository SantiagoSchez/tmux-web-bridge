# Design: hide the choice areas at rest, and fix the composer on a phone

## Context

`ChoiceAreas` (`web/src/components/ChoiceAreas.tsx`) renders one transparent `<button class="choice-area …">` per option, «Submit»/«Next» row, tab and arrow. Its look lives in `web/src/styles.css`.

The composer (`web/src/components/Composer.tsx`) is a flex row: the textarea, then `.composer-send` aligned to the composer's bottom. Under `@media (pointer: coarse)` the button is `max(var(--cell-h), 32px)` tall, so on a phone, where a row is about 15 px, it grows upwards over the box's top rule and the conversation.

Sending goes through `POST /api/paste` to `sendComposer` (`server/src/paste.ts`), which presses Enter when `dictationSubmits` says so: Claude Code marked waiting (`claude`) or finished (`done`), never working (`busy`). The reason, written on `dictationSubmits`: a permission shows a few seconds before the kit marks it, and an Enter in that gap would accept it.

`TerminalView` hides a shown composer whose box is missing when `composerHides` (`shared/composer.ts`) says so: after 100 ms missing, once the polled window size matches the terminal (`settled`) or 3 s after the resize. On a phone the keyboard coming up resizes the terminal; once tmux has the new size, Claude Code clears its screen and draws it again. If that takes more than 100 ms the composer hides, and `hideComposer` gives the keyboard to the terminal, so the owner's next keys go to tmux. This was reproduced in headless Chrome with a stand-in Claude Code that takes 0.5 s to redraw after a resize: the answer composer hid and «morado» reached the pane. With an instant redraw it did not. That real Claude Code takes that long on a phone is inferred, not measured; the owner's check on a real phone confirms it.

See proposal.md for why each change is needed.

## Goals / Non-Goals

Goals: the choice areas keep their size and position; the send button keeps a finger-sized target; no Enter ever answers a choice menu.

Non-goals: no change to the markup of `ChoiceAreas.tsx`, to `POST /api/paste`'s shape, or to the dictation's Enter rule.

## Decisions

### D1. The choice areas have no border in any state

`.choice-area` sets `border: 0` and `background: transparent`, and `:hover` no longer sets a border colour. Removing the border, instead of making it transparent, is the simplest rule; the hit area is unchanged because the box size comes from the inline `width` and `height`. Keeping a border on hover only was rejected: the issue asks for no border at all.

### D2. The hover tint applies only under `@media (hover: hover)`

The `:hover` rule moves into `@media (hover: hover)`, as `.term-actions .fab:hover` does. On a phone, `:hover` sticks to the last tapped element until the next tap elsewhere, so an ungated hover rule would leave the tapped option tinted. `:active` stays outside the media query: it lasts only while the finger is down. A touch screen whose primary pointer hovers (a touch laptop) is not covered: the owner does not use one.

### D3. The focus outline stays

`:focus-visible` keeps its 2 px lavender outline. It shows only for keyboard focus, never on a mouse click or a tap.

### D4. The look is checked in a real browser, not with a test

The web layer has no test runner, and the areas' and the send button's looks are CSS only: a test that reads `styles.css` would restate it, a pattern the testing standards refuse. The checks are a headless Chrome on the panel with a stand-in Claude Code in an isolated tmux, reading computed styles and bounding boxes.

### D5. The send button keeps the row's height; an invisible extension takes the finger

Under `@media (pointer: coarse)` `.composer-send` keeps `height: var(--cell-h)` and its 40 px width, so it sits on the box's row like the text. A `::before` pseudo-element, absolutely positioned and centred on the button, is `max(100%, 32px)` tall and takes the taps the button would miss: a tap on it is a tap on the button, since a pseudo-element's events go to its element. Keeping the 32 px visible height and centring it on the row was rejected: it would cover both rules of the box. The textarea and the attachments are not covered by the extension, which stays within the button's columns.

### D6. While Claude Code works, Enter goes only to a screen with its input box and no menu

`composerSubmits(send, pane, text, rows)` in `shared/composer.ts` decides the composer's Enter: what `dictationSubmits` allows, plus a pane marked working (`busy`), running Claude Code, not in copy mode, whose screen, captured by the hub right before (`capture-pane -p -J`), has an input box (`findInputBox`) and no choice menu (`choiceMenu`). A permission shown before the kit marks it is a choice menu, so it gets no Enter, which keeps the reason `dictationSubmits` gives. `sendComposer` captures the screen only when the poll says `busy`, so a waiting pane costs no extra tmux call. The dictation keeps `dictationSubmits`: the owner asked for the composer only, and a dictation sent while Claude Code works was not reported. Alternatives rejected: Enter on any `busy` pane (answers an unmarked permission); reading the screen in the panel and sending a flag (the hub would trust a stale screen across the network).

### D7. The composer holds through Claude Code's redraw after a resize

`composerHides` hides a composer whose box is missing for `MISSING_HIDE_MS` only once `RESIZE_HOLD_MS` (3 s) have passed since the terminal's last resize, whether or not tmux reports the new size. The `settled` input goes: within the 3 s a composer holds even after tmux has the new size, which covers Claude Code clearing and redrawing its screen. The cost: after a resize that really removes the box (Claude Code exits), the composer stays up to 3 s over nothing, and keys typed then stay in it and its draft. Shortening the hold once settled (a second grace after settle) was rejected: it needs another timer and the time Claude Code takes on a phone is unknown.

## Risks / Trade-offs

- [A tap target that cannot be seen is harder to discover] → The options are numbered rows Claude Code already draws as choices, and the hover tint shows them on a computer.
- [D7's cause is inferred from a stand-in] → On the committed code, a stand-in that redraws 0.5 s after a resize made the composer go for about 0.8 s while the keyboard came up, with the focus on the terminal; with D7 it stays. The owner checks on a real phone before the merge.
- [D6 relies on reading Claude Code's screen] → An unknown box or menu layout reads as no box, which gives no Enter: the old behaviour, never a wrong Enter.

## Migration Plan

None: the panel and the hub ship together in the next deploy; reverting the commit restores the old behaviour.
