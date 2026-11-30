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
- Escape discards a recording whatever modifier keys are held: with a shortcut such as Ctrl+Shift+Espacio, the owner presses Escape before letting go of Ctrl and Shift. A bare Escape outside a recording still goes to the terminal. On Windows, Ctrl+Shift+Esc opens the task manager before the browser sees it; there the owner lets go of the modifiers first or uses Escape after releasing.
- While the shortcut is held (`keyHold`), every repeat of its key is claimed from the terminal, even once a modifier is let go and the event no longer matches the shortcut, so no stray space or letter is typed into the pane.
- The «Mantén pulsado el atajo mientras hablas» toast shows only when a recording was going or the microphone was opening. When `startDictation` refused to start (the dictation not ready), its own toast is the only one.

Alternative: keep the branches inline in `dictationKeyDown`. Rejected: the web layer has no tests, so the mode logic would go untested.

The key-up of the shortcut is still claimed from the terminal in tap mode, so the release does not type into the pane.

### D2. «Enviar al terminar» is a hub setting, `dictationSend`

`HubSettings.dictationSend: boolean`, default `false`, validated in `SettingsStore.update` as a boolean like `soloSpaces`. A `settings.json` without the key reads the default. The panel shows it as a `Toggle` in Ajustes › Dictado, below «Modo de grabación».

Alternative: a per-device preference in `prefs.ts`. Rejected by the owner: every dictation setting is the hub's.

### D3. The paste helper moves to its own module and takes a submit option

`pasteText` moves from `server/src/index.ts` to `server/src/paste.ts` as `pasteIntoPane(exec, pane, text, { submit })`. With `submit`, after the paste it waits 150 ms and runs `send-keys -t <pane> Enter`. The dictation route hands the typing to `typeDictation(host, pane, text, send)` (`server/src/paste.ts`), which decides with `dictationSubmits(send, pane, text)` (`shared/dictation.ts`) and drops the trailing space when it submits. `dictationSubmits` is true only when `dictationSend` is on, the text is not empty, the pane's command is Claude Code (`claude`, what `commandName` makes of its process title), the pane is not in tmux's copy mode (`inMode`), and its state is `claude` or `done`: Claude Code with nothing to answer.

- `busy` is left out: Claude Code shows a permission or an elicitation a few seconds before its `Notification` hook marks the pane `attention` (the kit says so in `tmux-window-title.sh`), so an Enter while it works could accept a permission the owner has not seen. A dictation while Claude Code works is typed without Enter.
- `question` and `attention` are a question or a permission dialog, where Enter accepts the selected option; `ssh` and no state are a terminal or a machine without the kit, where Enter runs a command.
- Copy mode (a scroll with the mouse, `prefix [`) takes the `send-keys Enter` as its own key: the text reaches Claude Code but the Enter does not, and with a selection it overwrites the clipboard. A pane in copy mode gets the text without Enter.
- The command check covers a mark the kit left behind: Claude Code killed without its `SessionEnd` hook leaves 🤖 on a pane back at the shell.

When `send` is on, `typeDictation` first polls the host (`host.refresh()`, over SSH for a remote machine) and reads the pane with `host.findPane(pane)` after it, so the state is at most one poll old (when a tick was already running, `refresh()` waits for it instead of starting another) and not the one from before the transcription and the cleanup. A poll that fails leaves the host's status `error` and the last tick's panes: then it does not submit.

The pause is there because Claude Code reads its input in chunks: an Enter that arrives in the same read as the end of a paste can be taken as part of it and insert a new line instead of submitting. Separate `send-keys` after a short pause is what `launchTask` already does for a typed prompt. The value is checked by hand against Claude Code; no automated test covers it, since `paste.test.ts` uses `cat`, which takes the Enter either way.

Alternative: send `\r` inside the pasted buffer. Rejected: inside a bracketed paste it is a new line, not a submit.

Testing: `typeDictation` is tested in `server/src/paste.test.ts` with a real `HostMonitor` for a local machine on the isolated tmux server below. The pane runs a copy of `cat` named like a Claude Code version (`2.1.999`), so the hub sees `claude` as its command, and the test sets `@pane_icon` as the kit would. Setting 💬 after a first poll and then dictating checks that the decision reads the state after the poll. The pane writes every line it gets to a file, so the test reads exactly what reached the app: a sent dictation arrives as its text and a newline, and an unsent one, ended by the test with «X» and Enter, arrives as its text, a space and «X» (`capture-pane -N` pads every line with spaces, so it cannot show a trailing one). A failed poll is tested with a tmux wrapper that refuses `list-panes` once a flag file exists.

`server/src/paste.test.ts` starts an isolated tmux server (own `TMUX_TMPDIR`, its own socket with `-S` in a `/tmp` folder (a socket path holds about 100 characters), `-f /dev/null` through a wrapper, `TMUX` unset) with a pane running `cat`, and checks with `capture-pane` that a submitted paste produces `cat`'s echo of the line and an unsubmitted one does not.

### D4. The settings text describes button and shortcut together

The section «Botón 🎤» becomes «Modo de grabación», with the same two options. Its description and the one of «Atajo de teclado» change with the mode, so the owner reads what the shortcut does in the mode chosen.

## Risks / Trade-offs

- [The 150 ms pause is not enough on a slow SSH link and Claude Code inserts a new line] → The two tmux commands run in order over the same SSH master, so the Enter is written after the paste; the manual check runs against a remote machine as well as the local one.
- [An owner used to the hybrid shortcut finds a quick press no longer starts a recording in hold mode] → The toast says to hold the shortcut, and the settings text says how the shortcut works in each mode.
- [Auto-send submits a misheard dictation] → It is off by default and the owner turns it on knowingly; nothing is sent when nothing was heard.
- [Enter accepts a permission or runs a shell command] → Only a pane running Claude Code that the kit marks waiting or finished gets the Enter, read right before typing. A permission only opens while Claude Code works (🔨), which never gets the Enter, so the few seconds the kit takes to mark it do not matter.
- [The kit's icon lags Claude Code] → The decision follows the pane's icon, not what Claude Code shows. After the owner interrupts Claude Code with Escape or denies a permission, no hook marks it waiting, so the dictation is typed without Enter (the safe side). Claude Code's own menus (`/resume`, `/model`, the rewind picker) run no hook either: a dictation on one of them while the icon says 🤖 gets an Enter that picks the selected option. Rare, recoverable, and the owner is looking at that menu while dictating.
- [The owner dictates while Claude Code works and expects it queued] → The setting's description says it sends only when Claude Code is waiting; the owner presses Enter for that one.
- [The owner expects the Enter on a pane without the kit] → The setting's description says it sends only to Claude Code.
