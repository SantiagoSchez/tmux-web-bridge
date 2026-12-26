# Proposal

## Why

The «Máquinas» block is the last thing of the side list and scrolls with it, so with a screenful of spaces the owner has to scroll to the end to see a machine's load or open its menu, and with many machines the block pushes the list to several screens. The owner asked for the machines to stay at the bottom of the sidebar, and for the machines, the spaces and «Pendientes» to scroll each on its own.

Trying the branch, the owner asked for two more things. «Pendientes» and «Espacios» should fold like «Máquinas», each saying how many it holds. And «Colores de las mascotas» should be put right: its entry in the menus is an emoji among line icons, and on a computer the mascots of each palette spill over the palettes beside it.

## What Changes

- The «Máquinas» block stays at the bottom of the side list, always in view, whatever the number of spaces and wherever their list is scrolled.
- Unfolded, the block grows upwards with its machines up to five rows. With more, the rest are reached by scrolling inside the block.
- «Pendientes» stays at the top, always in view, and grows with its cards up to a third of the side list's height. With more, its cards scroll under its title.
- «Espacios» takes the room between both and scrolls on its own, with the notices of machines out of reach at its top. They used to go above «Pendientes».
- On a screen too short for everything, the spaces keep at least half of the height, or a quarter while something is pending, and the machines' block shows fewer rows and scrolls.
- The hub's version stays under the block, in view too, except in a window up to 400 px high (a phone on its side), which leaves it out: Ajustes tells it.
- «Pendientes» and «Espacios» fold and unfold by pressing their title, and each shows at its right, folded or not, how many it holds: the panes and messages that wait, and the spaces of the list. Each device remembers both folds, and both start unfolded.
- With «Espacios» folded, its head, its buttons and the notices of machines out of reach stay, «Máquinas» stays at the bottom, and «Pendientes» may take up to three fifths of the height.
- «Colores de las mascotas» has the palette icon of the panel's set in the menus, and its dialog is wide enough for the mascots of each palette to stay inside their box.
- Dragging a row scrolls the list that holds it, and only it. A row dropped outside the visible part of its list stays where it was.

## Non-goals

- What a machine's row shows, its menu, and when the block shows (not with a single connected machine) do not change.
- A new pending card does not unfold «Pendientes»: the owner folded it, and its number, the notifications and the app's own count still tell.
- The palettes, their colours and how a choice is kept do not change.
- The fold of the block keeps its place in each device's preferences and still starts unfolded.
- The order of the cards of «Pendientes» does not change, nor what they show, but for a window up to 400 px high, where a pane's card takes one line, as in the compact list.
- Neither the number of rows nor the share of each list is a setting.
- The folded sidebar (the strip) does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `machine-head`: the block stays in view at the bottom of the side list and shows at most five machines at once.
- `space-list`: «Pendientes» and the spaces scroll each on its own, with the notices of machines out of reach at the top of the spaces; both fold and tell how many they hold.
- `agent-messaging`: on a device with «Pendientes» folded, a message that waits shows as one more in its number, until it is unfolded.
- `agent-mascots`: the palette dialog keeps every mascot inside its palette's box, and its menu entry has an icon of the panel's set.
- `list-order`: a drag scrolls the list of the dragged row and drops only on its visible part.
- `hub-version`: the footer with the version and the branch does not show in a window up to 400 px high.

## Impact

- Layers: `web` (`web/src/components/Tree.tsx`, `web/src/menus.ts`, `web/src/prefs.ts`, `web/src/listDrag.ts`, `web/src/styles.css`) and `server` for the pure logic of the drag in `shared/list-order.ts` with its test in `server/src/list-order.test.ts`.
- The side list is one component on a computer's sidebar, a phone's home and a phone's drawer, so the three change alike.
- Contracts: none. No API, websocket message, stored data or environment variable changes.
- External services: none.
- GitHub issue: none; the owner asked for it in the chat.
