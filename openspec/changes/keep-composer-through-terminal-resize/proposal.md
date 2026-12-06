# Proposal

GitHub issue: [#152 En el móvil se pierde el campo de texto](https://github.com/SantiagoSchez/tmux-web-bridge/issues/152)

## Why

On a phone the composer disappears when the on-screen keyboard comes up or goes away, and it may not show when a window opens. Reproduced on an isolated hub with touch emulation at 390 px: every change of the viewport's height hides the composer for 0.9 to 1.4 s and moves the keyboard to the terminal's input proxy. What the owner types meanwhile goes into Claude Code's box, the box then holds text, and the composer does not come back.

The cause is that the panel decides whether the window fits the terminal (`windowFits` in `composerShows`) with the pane geometry the hub last polled from tmux, once a second and later over SSH. Right after the terminal changes size, that geometry still has the old size, so the window "does not fit" and the composer hides after 100 ms. `HostMonitor.refresh()` makes it worse: called while a poll is running, it returns that poll, which read tmux before the change.

The owner asked, in the same change, for the questions Claude Code asks with a choice menu (AskUserQuestion, a permission, a plan approval). Today the composer hides while one is on screen and the owner answers on the terminal: on a phone that means the key bar's arrows and digits typed on the keyboard, and the question's free-text option («Type something.») typed character by character into the terminal, without the keyboard's autocorrection.

## What Changes

- Each option of a choice menu on screen can be tapped or clicked, on every device: the panel lays a touch area over the option's rows in the terminal, and a tap types the option's number. In a multiple-choice question the number checks or unchecks the option, and its «Submit» row goes on to the next question.
- The tabs of a question with several parts (`← ☐ Color ☐ Frutas ✔ Submit →`) take a tap or a click too: a tab moves to that part, and the arrows to the previous and the next one.
- When the cursor of a question is on its free-text option, the composer covers that option, as it covers Claude Code's empty box. If the option already holds text, the composer starts with it, so the owner edits it there; sending empties the option first and then types the new text. Sending types the text into the option and, in a single-choice question, Enter, which picks it and goes on; in a multiple-choice question the text alone, which checks it. The answer field keeps a draft of its own per pane, apart from the box's.
- The hub polls a machine again shortly after one of its web terminals changes size, switches window or attaches, so the panel gets the new geometry within one tmux round trip instead of at the next poll.
- `HostMonitor.refresh()` always resolves with a poll that started after the call, never with one already running. Every caller (actions, the paste route, notifications) gets state read after what it did.
- A composer that shows does not hide while the terminal has just changed size and tmux's window, as last polled, does not have the terminal's new size yet, for at most 3 s. It keeps its text and the keyboard, stays inside the terminal's screen, and moves to the box once the box is found at its new place.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: a resize of the terminal (the phone keyboard, a rotation, a window opened) no longer hides the composer while tmux catches up, and the composer shows over the box of a window just opened on a phone. The options of a choice menu and the tabs of a question can be tapped, the composer covers a question's free-text option (empty or with text to edit), and the answer field has a draft of its own.

## Impact

- Layers: `server` (`server/src/host.ts`, `server/src/terminal.ts`, `shared/composer.ts`, `shared/choices.ts`, `shared/panes.ts`, their tests in `server/src/`) and `web` (`web/src/components/TerminalView.tsx`, `web/src/components/Composer.tsx`, a new component for the option areas, `web/src/composer.ts`, `web/src/styles.css`).
- External services: none. Each machine gets at most one more `tmux list-panes` call per terminal resize or window switch, coalesced.
- Contracts: no change to the REST API, the websocket messages, the persisted data or the environment variables. The `HostMonitor.refresh()` contract inside the hub changes as described above.

## Non-goals

- Reading the pane geometry from tmux's control mode or pushing it from the terminal's pty instead of polling.
- Changing how tmux sizes a window shared with a computer's client (`window-size latest`).
- The composer's look, its keys or the box's drafts.
- Taking the text of Claude Code's input box into the composer: the box keeps that rule; only a question's free-text option is edited in the composer.
