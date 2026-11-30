# Design

## Context

See proposal.md for the motivation and specs/list-order/spec.md for the behaviour.

What the code does today:

- **Spaces.** A space is a tmux session; its number is the session option `@space_num`. `host-kit/tmux-spaces.sh renumber` sets it to 1…n in creation order (`sessions_in_order` sorts by session id), and `host-kit/tmux.conf` runs it on `session-created`, `session-closed` and when the kit loads. `goto` (prefix + Shift+1…9), `next`/`prev` (prefix + Shift+←/→) and `resurrect-save` (which reorders tmux-resurrect's save file so the sessions are recreated in that order) all use `sessions_in_order`. The hub reads `@space_num` (`server/src/host.ts`) and sorts the sessions by it, then by id; the panel's Ctrl+Shift+N (`web/src/shortcuts.ts`) looks for the session whose `num` is N.
- **Windows.** The hub lists a space's windows by `window_index`. tmux ids (`@N`) never change, and the panel's route names a window by its id.
- **Machines.** Their order is kept by the hub (`HostOrder`, `host-order.json`), changed with the `hostOrder` client message, and dragged in the list by the machine's header with a mouse only (`dragHost` in `web/src/components/Tree.tsx`, pointer events, a 6 px threshold, a `hostDrag` signal for the drop line). The machine menu moves it with `moveHost(id, index)` («before the one now at index»).
- The key bar of Ajustes already drags rows with a finger (`KeybarSettings.tsx`, pointer capture inside a sheet, edge auto-scroll), but it owns its whole area; the list must keep its taps and its scroll.
- Hub actions go over the app websocket as `ActionOp` (`shared/types.ts`), run in `runAction` (`server/src/actions.ts`); after a non-read-only action `index.ts` refreshes the machine, which broadcasts its new tree.

Flow of a drop, across layers:

```
web (Tree.tsx drag or menus.ts)          hub (index.ts → actions.ts)                  machine (tmux)
  compute the new full order
  apply it to `hosts` (optimistic)
  hub.action(host, orderSpaces|orderWindows) ──▶ read the current sessions / windows ──▶ list-sessions / list-windows
                                             compare with the order received
                                               differs → Error «La lista … ha cambiado»
                                               same    → one tmux call ──────────────────▶ set-option @space_num … ; …
                                                                                            or swap-window -d … ; …
                                             host.refresh() → broadcast `host` ─────────▶ (every device redraws)
  ◀── result ok / error (toast)
  on error: put back the host as it was, if still shown
```

## Goals / Non-Goals

**Goals:**

- One drag helper for the three kinds of rows (machine header, space header or single-row space, window row), with the mouse and the finger.
- The hub changes tmux in one command per drop, and refuses an order that no longer matches the machine.
- The kit keeps a chosen space order through renumbers and tmux-resurrect, with an integration test.

**Non-Goals:**

- Accessibility of the drag itself (keyboard dragging): the «⋯» menu entries cover it.
- Animating the other rows out of the way while dragging: a drop line is enough, as for machines today.

## Decisions

### D1. The space order lives in `@space_num` on the machine, not in the hub

**Context.** The machine order is kept by the hub, in `host-order.json`. The space order could be kept the same way, per machine.

**Decision.** The hub writes the new order into the machine's tmux as `@space_num` 1…n, one `set-option -t <session> @space_num <n>` per space, all in one tmux call separated by `;`.

**Consequences.** The machine's own shortcuts, status bar and tmux-resurrect follow the panel's order, and every device and every hub that reaches the machine sees it, as the issue asks. The kit has to stop overwriting it (D2). A machine without the kit keeps the numbers the hub wrote; a space opened there afterwards has no number and is listed last by the hub's sort.

### D2. The kit renumbers spaces in their current order

**Context.** `renumber` runs after every session is created or closed and sorts by session id, which would undo any order the hub wrote.

**Decision.** `sessions_in_order` sorts by `@space_num` (spaces without one after the rest) and then by session id; `renumber` assigns 1…n in that order. A new session has no `@space_num`, so it goes last; a closed one leaves a gap that `renumber` closes. `goto`, `next`/`prev` and `resurrect-save` keep calling `sessions_in_order`, so they follow the chosen order without changes of their own. After a restore, tmux-resurrect recreates the sessions in the saved order, so their ids grow in that order, and `renumber` (with no `@space_num` yet) numbers them as they were.

**Alternatives.** A separate `@space_order` option: two numbers for one thing. Keeping the order in a file on the machine: one more file the kit writes outside the clone, which the kit's standards keep to a fixed list.

**Consequences.** Machines with an older kit undo the order the next time a space opens or closes; the panel does not warn (the owner's choice).

### D3. The actions carry the full new order, and the hub checks it against tmux

**Decision.** Two new `ActionOp` variants: `{ op: 'orderSpaces'; sessions: string[] }` and `{ op: 'orderWindows'; session: string; windows: string[] }`. The hub validates every id with its regex, reads the machine's current spaces (`list-sessions`, without the panel's `_tw-` sessions) or the space's current windows (`list-windows -t <session>`), and runs the change only when the ids received are exactly those, in any order; otherwise it throws «La lista de espacios ha cambiado: vuelve a intentarlo» (or «… de ventanas …»). A list already in the current order changes nothing.

The reorder actions of one machine run one after another (a queue per machine in `actions.ts`): each reads tmux and computes its change from what it read, so two sent at once (two «Subir» in a row from a menu, the second computed on the panel's copy that already shows the first) would both read the order before the first and leave an order nobody asked for. `orderSpaces` writes absolute numbers, but it goes through the same queue so the order of the two kinds of action does not depend on timing either.

**Alternatives.** A move by index (`{ op: 'moveSpace'; session; index }`): smaller, but an index computed on a stale list moves the wrong place without anyone noticing. The full order matches how `hostOrder` already works and makes the stale case detectable.

### D4. Windows are reordered by swapping indices

**Decision.** A pure function `windowSwaps(current, order)` in `server/src/actions.ts` takes the windows as tmux has them (`{ id, index }`) and the wanted id order, gives the k-th window of `order` the k-th smallest current index, and returns the list of `[a, b]` swaps (selection sort over a simulated copy) that gets there. The hub runs them as one tmux call of `swap-window -d -s <session>:<a> -t <session>:<b>` separated by `;`, followed in the same call by a `select-window -t <s>:<w>` for every session whose current window is one of the space's windows.

- **Targets carry the session.** A bare window id names the window wherever it is linked, and tmux resolves it in the most recently used session that holds it: when a window is also linked into another session, an unqualified swap moves windows in that session instead (reproduced against tmux 3.8). `<session>:<window id>` pins the swap to the space.
- **Each session's window is selected again.** tmux keeps a session's current window by index, and a grouped session keeps its own by index too, so after the swaps every session of the group (the machine's client and the panel's `_tw-` terminals) shows whatever window landed on its old index; `-d` does not prevent it. Before the swaps the hub reads the current window of every session (`list-sessions -F '#{session_id}\t#{window_id}'`) and, for each one showing a window of the space, appends `select-window` of that window by id.

**Alternatives.** `move-window -b`/`-a` (tmux 3.2+): it shifts the windows after the target up by one, which leaves gaps or clashes with `renumber-windows` depending on the user's own tmux.conf. Swapping keeps exactly the indices the space had, ids included. Plain `swap-window` without `-d` selects the swapped windows, which also changes what each session shows.

**Consequences.** The grouped `_tw-` sessions share the space's windows, so they see the new order at once. A session's «last window» (`last-window`) may point to another window after a move, since `select-window` records the window that had landed on its index. The panel's terminal also re-sends its window selection when the open window's index changes, so a session the hub did not see (one created between the read and the swap) still ends up on the right window.

### D5. One list-drag helper on pointer events; touch starts with a long press

**Context.** HTML drag and drop does not start on a button in Firefox (the reason `dragHost` uses pointer events) and has no touch support on most mobile browsers. The web standards rule out component libraries.

**Decision.** `web/src/listDrag.ts` exports `startListDrag(down, item)` for a `pointerdown`, and a `listDrag` signal with the dragged item and the drop place, which `Tree.tsx` reads to fade the dragged row and draw the drop line. An item says its kind (`host`, `space` of a machine, `window` of a space) and how to find its siblings' elements in the `.tree`, so a drop place is only computed among them (a space never lands in another machine, a window never in another space). It replaces `dragHost` and its `hostDrag` signal.

- **Mouse:** as `dragHost` does today: the drag starts after 6 px; the click that follows a drag is swallowed.
- **Touch and pen:** a 400 ms timer starts on `pointerdown`. Moving more than 8 px before it fires, or lifting the finger, cancels it, so the swipe scrolls and the tap taps. When it fires the row lifts (`navigator.vibrate?.(10)` where supported) and the drag starts. While a row is lifted, a non-passive `touchmove` listener the `.tree` registers once calls `preventDefault()`, so the list does not scroll under the finger. A `contextmenu` listener on the `.tree` prevents Android's long-press menu from the `pointerdown` on a row until the release, since that menu can come at the same time as the 400 ms timer. The one click Android sends after a long press released without moving is swallowed like the mouse's, but only until the next press or 500 ms (after a drag Chrome sends none); the lift ends on the release, so the next touch scrolls and taps as usual.
- **Both:** near the top or bottom edge of the `.tree` scroller the list scrolls by a few pixels per frame, as the key bar does; `pointercancel` drops nothing; the hover tip hides while dragging; the rows carry `-webkit-touch-callout: none` and `user-select: none` on touch screens so a long press selects nothing.

**Alternatives.** A drag handle on every row (takes width from rows that are already narrow) or a «reorder mode» (more steps): the owner chose the long press. Adding the `touchmove` listener only when the row lifts: Chrome decides at `touchstart` whether a touch sequence can be cancelled, so a listener added later may not stop the scroll.

### D6. The panel applies the order at once and puts it back on failure

**Decision.** The web computes the new order with a shared pure helper `moveItem(ids, id, index)` (`shared/list-order.ts`, «before the one now at index», as `moveHost` does today, which it also uses), replaces the affected host in `hosts` with a copy whose sessions (or one session's windows, with their indices swapped as D4 does) are in that order, and sends the action. On failure `hub.action` shows the error, and the panel puts back the host it replaced if `hosts` still holds the copy it made; if a broadcast replaced it meanwhile, that broadcast is already the real state. `orderSpaces` and `orderWindows` are not read-only, so a success refreshes the machine and broadcasts its tree.

**Consequences.** The drop shows at once on the device that made it, and in about a second on the others.

### D7. The kit's space order gets an integration test of its own

**Decision.** `scripts/test-spaces.sh`, following the pattern of `scripts/test-window-title.sh`: its own `TMUX_TMPDIR`, `-L twbsp`, `-f /dev/null`, no `TMUX`/`TMUX_PANE`, a fake `HOME`, and `tmux-spaces.sh` run with `TMUX` pointing at that server, as the kit's hooks run it. It checks: a new session goes last after a reorder, closing one closes the gap, `goto N` follows the order, and `resurrect-save` writes the save file in that order. It joins the host-kit layer in `.claude/ka.json` (its `paths` and its `test` command), followed by `ka sync`.

## Risks / Trade-offs

- [A non-passive `touchmove` listener on the list makes the browser wait for it before scrolling] → the handler only reads a flag; check the scroll on a real phone at the human review.
- [Real Android and iOS long-press behaviour differs from emulation (the memory of PR #40 and Android's compat mouse events)] → the owner tries it on a real phone before approving.
- [The kit's `renumber` runs in the background (`run-shell -b`); if a space opens or closes in the same instant as a drop, `renumber` can write the order it read before the hub's] → rare, and the next drop fixes it; not worth a lock.
- [A machine with an older kit loses the chosen order silently] → accepted by the owner; the existing «kit desactualizado» notice already asks to update.
- [`swap-window` on a window linked into several user sessions (not the panel's) moves it in all of them] → the same as moving it in tmux by hand.

## Migration Plan

No data to migrate. The hub deploys on merge; it works with any kit, and the order sticks once the machine's kit is updated to the release that carries D2. Rollback: revert the merge; the `@space_num` values already written stay until the next renumber, which an older kit does by creation order.
