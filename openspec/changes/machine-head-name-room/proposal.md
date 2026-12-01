# Proposal

GitHub issue: [#112](https://github.com/SantiagoSchez/tmux-web-bridge/issues/112).

## Why

In the side list, a machine's head puts the chevron, the status dot, the name, the state text («3 espacios», «conectando…», «sin conexión») and three buttons on one line of a 340 px sidebar. The name is the only part that shrinks, so a long machine name is cut with «…». The owner wants the whole name without a wider sidebar.

## What Changes

- The machine's head keeps only the chevron, the status dot, the name, the pending pill of a folded machine and its buttons. The state text leaves it.
- The small line under the name, today the load line, becomes the machine's line: it starts with the state and goes on with the load values when there is a reading: «3 espacios · CPU 23 % · Mem 61 % · 54 °C».
- A connected machine with no load line (the load is off, or no reading has arrived yet) shows the line with the space count alone: «3 espacios».
- A machine that is connecting or offline shows «conectando…» or «sin conexión» on that line. «sin conexión» keeps its error on hover and its tap that shows the error on a touch screen.
- A machine with one space reads «1 espacio», not «1 espacios».
- The single-machine view, headed «Espacios» without the machine's name, does not change: its line holds the load values alone, as today.

## Capabilities

### New Capabilities

- `machine-head`: what a machine's head and the line under it show in the side list: the name with its buttons, and the machine's state (its spaces, connecting or offline).

### Modified Capabilities

- `machine-stats`: the load values now follow the machine's state on the line under its name instead of making up the line alone (requirement «The list shows a machine's load under its name»).

## Impact

- Layers: `web` only (`web/src/components/Tree.tsx`, `web/src/styles.css`). No `server`, `shared`, `trello-extension` or `host-kit` change.
- No contract change: no API or websocket payload, no setting, no environment variable, no stored data.
- No external service.
- A machine without a load line gains a small second line, so its head is a few pixels taller.

## Non-goals

- Widening the sidebar or making its width adjustable.
- Wrapping a name that still does not fit on one line: it is still cut with «…».
- Moving the head's buttons («+», «Programar mensaje», «⋯») into a menu.
- Changing the single-machine view or the load detail's tooltip.
