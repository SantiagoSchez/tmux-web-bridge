# Design

## Context

- On a phone, `TerminalView` renders the key bar from the hub setting `keybar` (`shared/keybar.ts`). Two of its kinds, `attach` and `mic`, render `AttachButton` (`web/src/components/Attach.tsx`) and `MicButton` (`web/src/components/Mic.tsx`) with the bar's `key` class, an optional label, and the bar's `keepFocus` on `pointerdown` so the phone keyboard stays as it is.
- On a computer, `WindowView` renders a `.wv-bar` above the terminal holding only `MicButton`; there is no attach button.
- `TerminalView` already floats a group of buttons (`.fabs`: page up, page down, go to end) in the bottom right corner of `.term-main` while the pane is scrolled back (`pane.inMode || scrolledUp > 0`).
- The hub sanitises the saved key bar on read (`sanitizeKeybar`, from `SettingsStore`), skipping any button of a kind not in `SPECIALS`. Ajustes › Teclas offers as presets the default bar's buttons plus the other keys (`PRESETS`), and the description of a special comes from `SPECIALS`.
- The hub reports a pane running a Claude Code binary (named after its version) with `command: 'claude'` (`server/src/host.ts`); `dictationSubmits` in `shared/dictation.ts` already uses `command === 'claude'` as «runs Claude Code».
- After a dictation ends on a computer, the terminal takes the keyboard back (`dictationEnded` in `TerminalView`).

## Goals / Non-Goals

**Goals:**

- One place for 📎 and 🎤 on every device, over the terminal, without covering the key bar or the page buttons.
- The key bar without 📎 and 🎤, also for bars already saved.

**Non-Goals:**

- Placing the buttons next to Claude Code's own input box, or letting the owner move them.
- Any change to uploads or dictation beyond where their buttons are.

## Decisions

### D1. The floating buttons are a second group of `TerminalView`, swapped with the page buttons

**Decision.** `TerminalView` renders a `.term-actions` group, absolutely positioned in the bottom right corner of `.term-main` (the same corner as `.fabs`), with `AttachButton` above `MicButton`, both with a `fab` look. It shows exactly when `.fabs` does not (`!(pane.inMode || scrolledUp > 0)`), so the two groups never overlap. `.term-main` ends above the key bar on a phone, so the group sits over the terminal and never over the bar. In tap mode, the recording clock and ✕ that `MicButton` renders side by side stay in a row at the bottom of the group, growing to the left.

While a dictation of the pane records or transcribes, the group stays mounted when the pane is scrolled back: it then holds only the 🎤 and moves to the left of `.fabs` (`.term-actions.beside`). The 🎤 keeps its element across the switch (the 📎 is a conditional child before it), so a held press keeps its pointer capture and the clock, the ✕ and the ring stay reachable. Unmounting it would leave a held recording with no `pointerup` to send or discard it until the 4.5 min limit.

**Alternatives.** Keeping the buttons in `WindowView`: it does not know the scrolled-back state nor the key bar's place. A group outside `.term-main`: it would cover the key bar on a phone.

What the group shows is one pure function, `terminalActions` in `shared/panes.ts`: given the pane, its machine, whether it is scrolled back and the dictation in progress, it returns nothing, or whether the 📎 shows and whether the group sits beside the page buttons. It is tested from `server/src/panes.test.ts`, as the web standards ask of the panel's pure logic; `TerminalView` only renders what it returns.

### D2. «Runs Claude Code» is one shared rule

**Decision.** A new `runsClaudeCode(pane)` in `shared/panes.ts` (`pane.command === 'claude'`), used by the 📎 and by `dictationSubmits` in place of its own comparison, and tested from `server/src/panes.test.ts`. The 🎤 shows on any pane while dictation is on (Claude Code or a terminal), so it needs no rule of its own beyond copy mode; `MicButton` already renders nothing with dictation off.

**Alternatives.** The kit's state (`pane.state`), as `isClaude` in `web/src/menus.ts` does: a shell left with the icon of a Claude Code that exited would show the 📎, and a pane without the kit never would.

**Consequences.** A Claude Code run through `ssh` on another machine (the pane's command is `ssh`) shows no 📎: uploads go to the pane's own machine, which is not where that Claude Code runs either.

### D3. Saved key bars lose 📎 and 🎤 on read, without a migration

**Decision.** Remove `attach` and `mic` from `SPECIALS` and from `DEFAULT_KEYBAR`. `sanitizeKeybar` already skips a kind it does not know, so a saved bar comes back without them on the hub's next start, keeping its other buttons in order; the file is rewritten the next time the owner saves Ajustes. Ajustes › Teclas stops offering them because its presets come from `DEFAULT_KEYBAR`. The `label` prop of `AttachButton` and `MicButton` goes, since only the bar set it.

**Alternatives.** A one-time migration that rewrites the settings file: sanitising on read gives the same result for every reader, and the hub's settings file has no versioned migrations.

**Consequences.** A label the owner gave 📎 or 🎤 in the bar is lost, which the owner accepted (proposal, BREAKING).

### D4. The floating buttons keep the keyboard as the key bar did

**Decision.** Both buttons take the bar's `keepFocus` on `pointerdown` (`MicButton` already accepts `onPointerDown`; `AttachButton` gains it): on a phone the keyboard stays as it was. On a computer, the 🎤 keeps the existing return of the focus to the terminal when a dictation ends; the 📎 opens the file chooser, and the upload types the paths into the pane as today.

### D5. Half transparent until used

**Decision.** `.term-actions .fab` at `opacity: 0.6`, `1` on `:active` and `:focus-visible`, on `:hover` only where the device hovers (`@media (hover: hover)`, so a tap does not leave it opaque on a phone), and for the 🎤 while it records (`.rec`, with the ✕ next to its clock) or transcribes (`.busy`), colours from the existing tokens. Same 44 px size as `.fab`, so the touch target does not shrink.

### D6. A touch on the floating buttons never opens a drawer

**Decision.** The drawers' edge swipe (`Drawer.tsx`, `EDGE = 36` px) ignores a touch that starts inside `.term-actions`, as it ignores the selection handles. The group's right half lies within that edge, and the hold-mode 🎤 discards by sliding off it: without this, the same slide would open the scratchpads.

**Alternatives.** Moving the group more than 36 px from the edge: it would sit off the corner the page buttons use, and still be one gesture away from the drawer on a narrow screen.

## Risks / Trade-offs

- [The group covers a few cells of the terminal's bottom right corner, where Claude Code draws the right edge of its input box and its status line] → half transparent, and it goes away in copy mode, where the owner reads back.
- [A toast on a phone spans the screen 132 px above its bottom and covers the 📎 for its 3 s (6 s for an error), taking its taps] → accepted: toasts are short and can be closed; the upload's own toast is the common case, right after the 📎 was used.
- [In a split window the group floats over the window's bottom right pane, which may not be the selected one: the 📎 then floats over a shell and sends to Claude Code] → accepted: the terminal shows the whole tmux window and the group belongs to the selected pane, as the key bar does.
- [Scrolling back while the 📎's file chooser is open unmounts its input, so the chosen files may not reach the pane] → accepted: the chooser covers the panel on a phone and takes the focus on a computer, so the pane can only be scrolled back from another device meanwhile.
- [A window whose pane is too short (a split on a phone) leaves little terminal under two 44 px buttons] → the group is two buttons at most (three while recording in tap mode, in a row); accepted.
