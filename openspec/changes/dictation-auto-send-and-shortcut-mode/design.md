# Design

## Context

The panel records a dictation and posts the audio to `/api/dictate`. The hub transcribes it, cleans it up and types it into the pane with `pasteText` (`server/src/index.ts`): a tmux buffer loaded from stdin and pasted with `paste-buffer -p`, so Claude Code and zsh receive it as a bracketed paste. The text always ends with a space and never with Enter.

The 🎤 button already has two modes, kept by the hub as `HubSettings.dictationButton` (`'hold' | 'toggle'`). The shortcut lives in `web/src/dictation.ts` (`dictationKeyDown`, `dictationKeyUp`, `dictationBlur`) and ignores that setting: a press held for 350 ms or more stops on release, a shorter one toggles.

`web` has no test runner. Logic the panel shares with the hub lives in `shared/` and is tested from `server/src/*.test.ts`.

## Goals / Non-Goals

**Goals:**

- One place decides what a key event of the shortcut does, testable without a browser.
- The Enter after a dictation reaches Claude Code as a submit, not as a new line inside the paste.

**Non-Goals:**

- Changing how the 🎤 button handles the pointer (`HoldMic` and the toggle button in `Mic.tsx` already follow the mode).

## Decisions

### D1. The shortcut's decision is a pure function in shared/dictation.ts

`dictationKeyStep(mode, event)` takes the recording mode and what happened (`down` with whether a recording is in progress, `up` with how long the key was held) and returns `start`, `stop`, `discard-short` or `ignore`. `web/src/dictation.ts` keeps the side effects (starting the microphone, the toast, claiming the key from the terminal) and asks the function what to do. `server/src/dictation.test.ts` tests the function for both modes.

- Hold mode: `down` while idle → `start`; `up` held 300 ms or more → `stop`; `up` held less → `discard-short` (the same 300 ms and message as the button's `MIN_HOLD_MS`, which moves to `shared/dictation.ts` so both use one constant); `down` while recording (a recording started from the button) → `stop`.
- Tap mode: `down` while idle → `start`; `down` while recording → `stop`; `up` → `ignore`.
- Escape and `e.repeat` stay in `dictationKeyDown`, outside the function: they do not depend on the mode.

Alternative: keep the branches inline in `dictationKeyDown`. Rejected: the web layer has no tests, so the mode logic would go untested.

The key-up of the shortcut is still claimed from the terminal in tap mode, so the release does not type into the pane.

### D2. «Enviar al terminar» is a hub setting, `dictationSend`

`HubSettings.dictationSend: boolean`, default `false`, validated in `SettingsStore.update` as a boolean like `soloSpaces`. A `settings.json` without the key reads the default. The panel shows it as a `Toggle` in Ajustes › Dictado, below «Modo de grabación».

Alternative: a per-device preference in `prefs.ts`. Rejected by the owner: every dictation setting is the hub's.

### D3. The paste helper moves to its own module and takes a submit option

`pasteText` moves from `server/src/index.ts` to `server/src/paste.ts` as `pasteIntoPane(exec, pane, text, { submit })`. With `submit`, after the paste it waits 150 ms and runs `send-keys -t <pane> Enter`. The dictation route passes `submit: settings.value.dictationSend` and drops the trailing space when it submits. Its other callers (a path dropped on the window, a scratchpad note) keep pasting without Enter.

The pause is there because Claude Code reads its input in chunks: an Enter that arrives in the same read as the end of a paste can be taken as part of it and insert a new line instead of submitting. Separate `send-keys` after a short pause is what `launchTask` already does for a typed prompt. The value is checked by hand against Claude Code.

Alternative: send `\r` inside the pasted buffer. Rejected: inside a bracketed paste it is a new line, not a submit.

Testing: `server/src/paste.test.ts` starts an isolated tmux server (own `TMUX_TMPDIR`, its own socket with `-S` in a `/tmp` folder (a socket path holds about 100 characters), `-f /dev/null` through a wrapper, `TMUX` unset) with a pane running `cat`, and checks with `capture-pane` that a submitted paste produces `cat`'s echo of the line and an unsubmitted one does not.

### D4. The settings text describes button and shortcut together

The section «Botón 🎤» becomes «Modo de grabación», with the same two options. Its description and the one of «Atajo de teclado» change with the mode, so the owner reads what the shortcut does in the mode chosen.

## Risks / Trade-offs

- [The 150 ms pause is not enough on a slow SSH link and Claude Code inserts a new line] → The two tmux commands run in order over the same SSH master, so the Enter is written after the paste; the manual check runs against a remote machine as well as the local one.
- [An owner used to the hybrid shortcut finds a quick press no longer starts a recording in hold mode] → The toast says to hold the shortcut, and the settings text says how the shortcut works in each mode.
- [Auto-send submits a misheard dictation] → It is off by default and the owner turns it on knowingly; nothing is sent when nothing was heard.
