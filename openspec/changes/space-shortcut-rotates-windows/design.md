# Design

## Context

`bindShortcuts` (`web/src/shortcuts.ts`) finds space N in `listedSpaces` by its number and opens `spaceWindow`: the active window, else the first. `hostWindow`, for Ctrl+Shift+Alt+N, uses that function too.

The side list is `Tree` (`web/src/components/Tree.tsx`). Its spaces scroll in `.tree-list`. The open window's row carries `.win-row.current`, and a folded space that holds it carries `.holds-current`; the line of a folded team carries nothing. On a phone `Tree` is also inside the drawer, which stays mounted off the screen while it is closed.

The owner decided two things on 2026-12-30: a window is one stop, and once in the space the rotation goes through the windows with no agent too.

## Goals / Non-Goals

**Goals:** reach any window of a space by repeating one shortcut, starting at an agent, and see in the list which window is open.

**Non-Goals:** the ones of the proposal.

## Decisions

### D1. The open window is the only state of the rotation

The next window is worked out from the window that is open: in the space, the one after it; out of it, the first with an agent. Nothing is remembered between presses and there is no time limit to «go on pressing». Remembering the last position per space was discarded: coming back to a space would not take the owner to its first agent, which is what was asked for.

### D2. The choice is a pure function in `shared/`

`shared/space-windows.ts` exports `spaceStop(windows, open)`: the id of the window to open, given the space's windows and the id of the open one when it is on the same machine, else null. It sorts by `index`. A window has an agent when `markedAgentOf` (`shared/agents.ts`) gives one for any of its panes, which also counts an agent that tmux reports as the shell that started it. Its test runs in `server/src/`, as those of the other modules of `shared/`. `hostWindow` keeps `spaceWindow`.

### D3. A held key counts once

The shortcut of a space ignores the events with `repeat`, after claiming them so that nothing is typed. Until now a repeat opened the same window again, which showed nothing; with the rotation it would run through the windows. The other two families do not change.

### D4. The list computes its own scroll

`Tree` moves only `scrollTop` of `.tree-list`, by what the target lacks to show whole at the nearest edge. `scrollIntoView` was discarded: it also scrolls the ancestors, that is `.tree` in a short window. A row taller than the box shows from its start. A window can open while the list still moves to another: what is in flight is stopped first, since in Firefox a smooth scroll by nothing does not stop it. In the closed drawer the list jumps with no animation, since Firefox drops a smooth scroll inside a hidden element.

The target is the first there is of: the row `.win-row.current`, the header of the `.holds-current` space, and the line of the folded team that holds the window, which gets a `data-holds-current` attribute for this.

### D5. The list follows once per opened window

An effect remembers the window it last followed (machine and window id) and acts when the open one is another and its target is drawn. On loading, the route is known before the list arrives, so it waits for the target. It also waits for the first tasks of the hub: they come in a message of their own, after the list, and nesting the teams with them moves the rows. The limits and the load of the machines, which change the height of the list, come before them. Ending the wait at the last message of the connection was discarded: it would tie the list to the order of messages it does not use. The hub's updates and a change of pane do not move the list. It is forgotten as soon as the page shows another window or none, whether or not that one has a row, so the same window opened again is followed again, as on a phone, where the list mounts anew. A list that mounts starts with nothing remembered, so unfolding the column follows the open window.

### D6. On a phone, back from the board lands on the list

The owner asked for it on 2026-12-30, once the rest was written: until now back returned to the window under the board. The phone is the layout under 900 px (`isDesktop`), as in the rest of `backButton.ts`.

The router decides it when going back lands, not when the board opens. Rebuilding the history as the board opens was discarded: Chrome on Android skips on back the entries added without a tap, and the shortcut would lose the window it returns to. When back leaves the board for a page that is not the list, the list takes that page's entry, as the button that closes the board does with the board's; when the entry under that page is the list, it goes back to it instead, so no press is left that does nothing. The window under the board is never drawn on the way. Back from a layer over the board, forward, and `closeTasks()` are not that case.

Each page keeps in its history state its place (`page`, one more than the page under it, and `fromList`), which tells going back from going forward. An entry that the app did not add, as the one of an address pasted or of a bookmark, comes with no place and is a new page: it gets one as it arrives, and so does the page the app loads at, which is the lowest. The link of the page on screen followed again is the exception: it takes the entry that was current, and gets back all its state, since that entry can be the one of a layer closed by hand and Firefox leaves it with none. `historyEntry.ts` keeps that state: every entry the app writes goes through it, and its `popstate` listener runs before the other two. In `backButton.ts` an entry with no place closes the layers it arrives over and is never taken for going back from one closed by hand. The route follows `popstate` alone, which links with a hash fire too: `hashchange` came after it and would have drawn the window. Opening the board closes the drawers, which do not show over it and took a press of their own.

A board that is the first page of the app has nothing under it, and back leaves the app, as before. A board opened again from a window that was itself opened from the board leaves the first one further down in the history, so going back from the list shows it: the list takes one entry, as with the button that closes the board.

## Risks / Trade-offs

- [The owner is used to Ctrl+Shift+N landing on the active window] → it is what was asked for, and Ctrl+N still goes straight to a window.
- [With teams, consecutive presses can jump to distant rows] → the owner chose the numbers over the visual order, and the list follows each jump.
- [Each press adds a page to the browser's history] → as every window opened today; it does not change.
