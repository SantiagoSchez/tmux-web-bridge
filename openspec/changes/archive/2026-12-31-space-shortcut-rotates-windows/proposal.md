# Proposal

## Why

Ctrl+Shift+1…9 opens a space at the window that was active in it, so reaching a given agent of that space takes a second shortcut, and pressing the same one again does nothing. The side list does not follow either: the open window's row can be out of sight, and the owner has to scroll to find it.

On a phone, back from the «Agentes» board opened over a window returns to that window, and the owner expects the list of spaces.

There is no GitHub issue: the owner asked for it in the chat on 2026-12-30.

## What Changes

- Ctrl+Shift+N opens space N at its first window with an agent, instead of at its active window. Pressing it again goes to the next window of the space, with an agent or without one, and round to the first after the last.
- A space with no agent still opens at its active window, and pressing again goes round its windows too.
- The side list scrolls just enough to show the row of the window that opens, from wherever it was opened. Except with a number shortcut, what is folded stays folded: the list goes to the header of the folded space or to the line of the folded team.
- On a phone, the back button leaves the «Agentes» board for the list of spaces, wherever it was opened from. The board's shortcut, and going back on a computer, still return to where it was opened.
- A number shortcut (of a window, a space or a machine) unfolds the space it goes to and what holds the row of its window. Opening a window any other way still unfolds nothing.
- «Ajustes › Atajos» changes the modifiers of the three families of number shortcuts, on each device; the numbers stay. It also says that repeating the one of a space goes round its windows.

No API, payload, data of the hub or environment variable changes. Each device keeps one more preference, whose absence means the defaults.

## Non-goals

- The kit's own shortcuts in tmux (prefix + Shift+N), Ctrl+1…9 and Ctrl+Shift+Alt+1…9 keep opening what they open.
- Changing the numbers of the shortcuts, or giving each number a key of its own.
- Going round the panes of a window: a window with several agents is one stop, opened at the pane it had selected.
- Going round a whole team: a window belongs to the space whose number its row shows, also when it hangs from an orchestrator of another space.
- Moving «Pendientes» or «Máquinas», or unfolding «Espacios» as a whole.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `keyboard-shortcuts`: which window Ctrl+Shift+N opens, what repeating it does, and the modifiers of the number shortcuts, which can be changed.
- `space-list`: the list of spaces follows the open window, and a number shortcut unfolds what holds it.
- `task-board`: where the phone's back button goes from the board.

## Impact

- Layers: `web` (`shortcuts.ts`, `router.ts`, `backButton.ts`, `historyEntry.ts`, `launch.ts`, `components/Tree.tsx`, `components/ShortcutSettings.tsx`) and `server` (a pure function in `shared/`, with its test in `server/src/`).
- External services: none.
- Documents: `README.md` and `docs/FEATURES.md` describe the shortcut.
