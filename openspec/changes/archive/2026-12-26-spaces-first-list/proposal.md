# Proposal

## Why

The side list groups the spaces by machine, so the owner first has to remember where each agent runs to find it. The owner works by space, not by machine: the spaces should be one list, with the machine as a small badge on each one.

There is no GitHub issue: the owner asked for it in the chat and approved an HTML sample of the result.

## What Changes

- The side list shows every machine's spaces together, with no machine headers. With several machines, each space carries a badge with its machine's name at the top right corner of its row.
- The owner orders that list by hand, across machines. The hub keeps the order for every device; each machine's tmux keeps its own order and numbers.
- The spaces are numbered 1…n down the whole list, and Ctrl+Shift+1…9 goes to the space with that number on any machine. The kit's shortcuts in a machine's tmux still follow that machine's own numbers.
- A foldable «Máquinas» block at the foot of the list holds one row per machine: connection, load and its «⋯» menu. The machines are reordered there.
- A machine that lost its connection is told at the top of the list, also with the block folded, and its spaces keep their numbers. The owner can close that notice, and it does not come back until the machine connects and is lost again.
- One «Nuevo espacio» button offers the folders of every connected machine. A folder that several machines have shows once, and picking it asks in which of them. «Otra carpeta», «Temporal» and «Vacío» ask for the machine when there are several. The search's «Acciones» holds one «Nuevo espacio» too, and «Programar mensaje» becomes one button.
- **BREAKING** (panel ↔ hub WebSocket only): the action `orderSpaces` goes away, since the panel no longer renumbers a machine's tmux. The messages `moveSpace`, `spaceOrder` and `closeOfflineNotice` come in, and `HostInfo` gains `offlineSince` and `offlineNoticeClosed`. The hub serves the panel, so both change together.
- In `GET /api/status` no field changes its name or its meaning. The panes of a machine in the same state, and the first space its `link` opens, follow the new list order.

## Capabilities

### New Capabilities

- `space-list`: what the side list shows of the spaces of every machine: one list, the machine's badge, the numbers, the head with its buttons, the notice of a machine without connection and the empty list.

### Modified Capabilities

- `list-order`: the order of the spaces is one for every machine and the hub keeps it; machines are dragged by their row of the block.
- `machine-head`: a machine's head becomes its row of the «Máquinas» block.
- `machine-stats`: the load shows in that row, without the space count.
- `keyboard-shortcuts`: space N is the one with that number in the whole list.
- `palette`: one «Nuevo espacio» in «Acciones».
- `new-space-dialog`: folders of every connected machine, one row for each name, and a step that asks for the machine.
- `scheduled-messages`: one button in the list's head opens the scheduling form.
- `status-api`: panes and first window follow the panel's order across machines.
- `launch-agent`: what the selector proposes, and when it shows, in a dialog of several machines.
- `window-details`: the tooltip of a space's header names its machine.

## Non-goals

- Reordering a machine's own tmux spaces from the panel, or changing how the kit numbers them.
- Sorting the list by activity: «Pendientes» already puts first what waits for the owner.
- Grouping, filtering or hiding spaces by machine.
- Moving a space from one machine to another.
- Changing «Nueva ventana», which stays on its space's machine.

## Impact

- **server** (with `shared/`): a new store of the order (`space-order.json` in the data directory) and one of the closed notices (`offline-notices.json`), three WebSocket messages, `HostInfo.offlineSince` and `HostInfo.offlineNoticeClosed`, the order in `server/src/status.ts`, and `orderSpaces` removed from `server/src/actions.ts`.
- **web**: `Tree.tsx`, `Dialogs.tsx`, `menus.ts`, `shortcuts.ts`, `state.ts`, `actions.ts`, `Palette.tsx`, `Grid.tsx`, `LimitsBar.tsx`, the preferences and the stylesheet.
- **host-kit**, **browser-extension** and **stream-deck-plugin**: no code change.
- Documentation: `README.md`, `docs/FEATURES.md` and the server, web and host-kit standards.
- No environment variable, no external service and no change to a machine's tmux.
