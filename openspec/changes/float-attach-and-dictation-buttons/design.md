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

**Alternatives.** Keeping the buttons in `WindowView`: it does not know the scrolled-back state nor the key bar's place. A group outside `.term-main`: it would cover the key bar on a phone.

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

**Decision.** `.term-actions .fab` at `opacity: 0.6`, `1` on `:hover`, `:active` and `:focus-visible`, and for the 🎤 while it records (`.rec`) or transcribes (`.busy`), colours from the existing tokens. Same 44 px size as `.fab`, so the touch target does not shrink.

## Risks / Trade-offs

- [The group covers a few cells of the terminal's bottom right corner, where Claude Code draws the right edge of its input box and its status line] → half transparent, and it goes away in copy mode, where the owner reads back.
- [A window whose pane is too short (a split on a phone) leaves little terminal under two 44 px buttons] → the group is two buttons at most (three while recording in tap mode, in a row); accepted.
