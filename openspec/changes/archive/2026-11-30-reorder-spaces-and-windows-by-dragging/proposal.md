# Proposal

GitHub issue: [#92 Reordenar espacios y ventanas de la lista lateral arrastrándolos](https://github.com/SantiagoSchez/tmux-web-bridge/issues/92)

## Why

The spaces of a machine are listed in the order they were created, and the windows of a space in their tmux index order. The owner cannot change either from the panel: the only way is typing tmux commands, and the space order cannot be changed at all, because the host kit renumbers every space by creation order each time one opens or closes. Machines can already be dragged, but only with a mouse, so on the phone, the panel's main device, nothing in the list can be reordered.

## What Changes

- Dragging a space up or down the list of its machine moves it there and changes its number (`@space_num`). The new order is written to the machine's tmux, so every device sees it, and the kit's shortcuts (prefix + Shift+1…9, prefix + Shift+←/→) and the panel's Ctrl+Shift+1…9 follow it.
- Dragging a window up or down inside its space moves it there and changes its tmux index. Windows keep their tmux id, so a window open in the panel stays open.
- Machines, spaces and windows are dragged the same way: with a mouse, by pressing on the row and moving it; on a touch screen, by a long press on the row, which lifts it, and then moving the finger. A tap still opens, and a swipe still scrolls the list.
- Machines, which today are dragged with a mouse only, can be dragged with a finger too.
- The «⋯» menus of a space and of a window gain «Subir», «Bajar» and «Poner arriba del todo», as the machine menu already has, so the order can be changed without dragging (keyboard, screen reader).
- The host kit keeps the order chosen: `tmux-spaces.sh renumber` numbers the spaces in their current order instead of creation order, a new space goes last, closing one moves the ones after it up a place, and tmux-resurrect restores them in that order. Machines whose kit is older lose the chosen space order the next time a space opens or closes there, until the kit is updated, and the panel does not warn about it (the owner's choice).
- New tree actions (`ActionOp`): `orderSpaces` and `orderWindows`, each carrying the full new order.

## Capabilities

### New Capabilities

- `list-order`: the order of machines, spaces and windows in the panel's side list: how the owner changes it (dragging with a mouse or a finger, the «⋯» menus), where it is kept, and how a machine keeps the order of its spaces as spaces open and close.

### Modified Capabilities

None. `keyboard-shortcuts` already says Ctrl+Shift+1…9 goes to space N; space N is now the N-th in the chosen order, which the new capability states.

## Impact

- Layers: `server` (`shared/types.ts`, `server/src/actions.ts`, a shared pure helper for moving an item in an ordered list), `web` (`web/src/components/Tree.tsx`, `web/src/menus.ts`, a reusable drag helper for the list, `web/src/styles.css`), `host-kit` (`host-kit/tmux-spaces.sh`, `host-kit/tmux.conf` comment, a new integration test script `scripts/test-spaces.sh`, wired into the layer's test command in `.claude/ka.json`).
- Contract: two new `ActionOp` variants over the app websocket (`{ op: 'orderSpaces'; sessions: string[] }`, `{ op: 'orderWindows'; session: string; windows: string[] }`). No REST endpoint, no stored data, no environment variable, no migration.
- External services: none. The order lives in each machine's tmux (session option `@space_num`, window indices), not in the hub.
- Rollout: the hub change deploys on merge; machines get the kit change at the next release, through «Actualizar el kit».

## Non-goals

- Moving a window to another space, or a space to another machine.
- Reordering panes inside a window.
- Reordering the «Pendientes» cards, the windows view (grid) or the search results: they keep following the list's order or their own priority.
- A warning on machines whose kit is too old to keep the space order.
- Keeping a space order on a machine without the host kit beyond what tmux keeps by itself (there, a new space goes last and nothing renumbers).
