# Design

## Context

Today the order the panel shows is two orders. The hub keeps the machines' (`server/src/order.ts`, `host-order.json`) and each machine's tmux keeps its spaces' (`@space_num`), which the panel writes with the action `orderSpaces`. `Tree.tsx` draws one `HostBlock` per machine, and every consumer of the order (`pending`, the search, the windows view, the usage strip, the shortcuts) walks machines first and `num` second.

The archived change `2026-11-30-reorder-spaces-and-windows-by-dragging` chose that in its D1, «The space order lives in `@space_num` on the machine, not in the hub», so that the shortcuts, the status bar and tmux-resurrect of each machine followed the panel. One list across machines cannot live in any single tmux. The owner chose a manual order that mixes machines, a global number and each tmux keeping its own order, so D1 no longer holds for the panel. The rest of that change stands: the drag gesture (D5), the optimistic order (D6), the windows' order in tmux (D4) and the kit's numbering (D2, D7).

The machine is also what gives the panel its launch context: «Nuevo espacio», «Otra carpeta», «Temporal», «Vacío», the agent selector and «Programar mensaje» all take it from the head that was pressed.

## Goals / Non-Goals

**Goals:**

- One list of spaces in an order the owner sets by hand, kept by the hub for every device.
- An order that survives renames, a machine out of reach, a restart of the hub and a restart of a machine's tmux.
- Every consumer of the order reads it from one function.
- Launching needs a machine only when the choice does not give it.

**Non-Goals:**

- Writing anything new to a machine's tmux, or changing the kit.
- Any order other than the manual one.
- Changing the shape of `HubStatus`.

## Decisions

### D1. The hub keeps one order of all the spaces, over deriving it from each tmux

**Context.** The list mixes machines, some of them out of reach, and every device must show the same one.

**Decision.** A store `SpaceOrder` in `server/src/space-order.ts`, built like `HostOrder`: a class over `dataDir` that writes `space-order.json` to a temporary file and renames it. It holds an ordered list of entries `{ host, name, id, created, away? }` and the machines already seen. A write that fails is logged and leaves the order in memory, as in `settings.ts`: `see` runs in the machine's `change` listener, where an error would end the hub. The next change writes the whole order again. `index.ts` calls `see(info)` on every `change` of a machine, before it broadcasts the machine, and `forget(id)` when a machine is deleted.

**Consequences.** The panel's order and a machine's tmux order can differ: the kit's prefix + Shift+N follows the second. The owner accepted this. Writing a global number into `@space_num` was discarded: `tmux-spaces.sh` renumbers 1…n at each opening and closing, so it would undo it. The device's preferences were discarded because each device would have its own order.

### D2. A space is known by its session id and creation time, then by its name

**Context.** The order must follow a rename, and must tell a closed space from one that a tmux restart took away and tmux-resurrect will bring back. A restart gives every session a new id and creation time; a rename keeps both.

**Decision.** `see` takes only connected snapshots and works in this order:

1. If the snapshot shares no `id` + `created` with the entries of that machine that are not away, the tmux is another one (or none). The machine's entries already away whose name is not in the snapshot go, and the rest become away, keeping their place.
2. Each session of the snapshot takes its entry: the one with its `id` + `created`, else the one with its name. The entry gets the current name, `id` and `created`, and stops being away.
3. On the same tmux, an entry that is neither away nor in the snapshot was closed: it goes. So does an away one whose name a renamed space has taken, or a later restart would give that space the wrong place.
4. A session with no entry goes last, in `@space_num` order (`bySpaceOrder`), except on a machine's first sight (D5).

The away entries never leave the hub: they have no number, and no device knows of them.

**Consequences.** The order holds when the hub was stopped during the rename, which `SpaceRenames` (kept in memory for the palettes) cannot do, so the two stay apart. Step 1 with nothing left not away drops nothing, so «restart, then no session, then the first session» counts as one restart. Closing a machine's last space ends its tmux and looks like a restart: a later space with that name takes its old place, which does no harm. `serverPid` was discarded as the mark of a restart: a reboot can give the same one again.

### D3. A move names the space it goes before, over sending the whole order

**Context.** `orderSpaces` sends every id and the hub refuses a list that does not match. With every machine in one list, a space opened anywhere would refuse a drag that has nothing to do with it.

**Decision.** The panel sends `{ t: 'moveSpace'; id; host; session; before: SpaceRef | null }`, by names (`null`: last). `spaceMove(msg)` in `space-order.ts` checks its shape and returns null for anything else, as `spacePaletteChoice` does. The hub answers with `result`, and with the error «La lista de espacios ha cambiado: vuelve a intentarlo» when the message is malformed or either space is not in the order. After each change it broadcasts `{ t: 'spaceOrder'; spaces: SpaceRef[] }`.

**Consequences.** Two quick moves work: each one is relative to what the panel shows after the one before, and the hub takes them in order. The panel applies the move at once and puts the previous order back when the hub refuses it, unless a broadcast already replaced it. A space out of the list (its machine out of reach) stays beside the one it was ahead of.

### D4. The number comes from one shared function, over a field the hub adds to each space

**Context.** `SessionInfo.num` is the number of the machine's tmux. The status route and the first order need it.

**Decision.** `shared/space-order.ts` holds the pure logic: `listSpaces(order, hosts)` gives `{ host, session, num }[]` and `hiddenSpaces(order, host)` how many spaces of a machine do not show. An entry whose session is in the tree is listed. One whose machine is not connected counts for the numbers and is not listed. One whose machine is connected and lacks it is skipped. A session with no entry goes last. `web/src/state.ts` exposes the result as one computed signal that the list, `pending`, the search, the windows view, the usage strip, the menus and the shortcuts read.

**Consequences.** The messages `host` and `spaceOrder` can arrive in either order with no space lost. `num` keeps its meaning and no client reads it to order again. Replacing `num` in the hub was discarded: one field would mean two things depending on who reads it.

### D5. A machine's first spaces enter at the machine's place, over joining at the end

**Context.** On the first start after the update there is no order, and the machines connect at any time.

**Decision.** For a machine not seen before, `see` inserts its spaces ahead of the first entry of a machine that comes later in `hostOrder`, or last with none, and marks it as seen. A reading without spaces does not mark it: a machine that has just restarted connects before tmux-resurrect opens its spaces, and they would join at the end. A machine added later is the last of `hostOrder`, so its spaces go last with the same rule.

**Consequences.** The first list reads as today's. A machine that connects for the first time weeks after the update enters in the middle, once.

### D6. `orderSpaces` is removed, and `hostOrder` stays

**Context.** The panel no longer reorders a machine's tmux, and nothing else calls the action.

**Decision.** Remove the action from `shared/types.ts` and `server/src/actions.ts` with its tests. `orderWindows` and its queue (`inTurn`) stay. `hostOrder` still orders the block «Máquinas», the accounts, the folders of the dialog and the status route's `machines`.

**Consequences.** From now on a machine's own numbers change only when a space opens or closes there. They keep the order last set from the panel. The host-kit standard that names `orderSpaces` is corrected.

### D7. The status route follows the panel's order and keeps `spaceNum`

**Context.** `GET /api/status` is read by programs outside the repository. Its text promises «the panel's order» for the first window and for panes of the same state.

**Decision.** `hubStatus` takes the order and sorts by `listSpaces` the panes of the same state and the first space of each machine. `spaceNum` keeps its value, the number in the machine's tmux, and the README says so.

**Consequences.** No field is renamed, removed or redefined. `spaceNum` can differ from the number on screen. Giving it the panel's number was discarded, since it would change what existing readers get with no warning.

### D8. The dialog takes a list of machines, and asks only when the choice gives none

**Context.** `ProjectDialog` takes one `d.host` and uses it in every step and action.

**Decision.** The dialog's state carries `hosts` (one for «Nueva ventana» and for a machine's «⋯», every connected one from the list's head and «Acciones») and each folder item carries its machine. The steps after the choice receive that machine, so `RepoStep`, `WorktreeStep`, `OtherFolderStep`, `FolderStep` and `NewFolderForm` work as today. With several machines, «Otra carpeta», «Temporal» and «Vacío» go through a new step `machine`, closed by «Atrás», Escape and `dialogStep` like `FolderStep`. `listProjects` goes out once per machine and each answer shows on its own. The rows, the search and what Enter opens move to the pure `shared/new-space.ts`. With one connected machine, `newSession(host)` does what it does today, the plain prompt of a machine without folders included.

**Consequences.** What to do with a folder that two machines have is D13. While a machine has not answered, Enter opens nothing and a notice says why: opening by itself seconds later, when the answers arrive, would surprise an owner who has gone on to something else. A selector of machine at the top of the dialog was discarded: it asks first for what the owner no longer wants to think about.

### D9. The agent shown is the agent launched, over one proposal per machine

**Context.** Today the selector proposes the agent last launched on the machine. With several machines the proposals can differ, and one selector shows one agent.

**Decision.** Until the owner picks one, the selector shows the proposal of a reference machine: that of the open window when it is among the dialog's, else the first of the dialog whose «Comando al abrir» starts an agent. That agent launches wherever the command starts one; the others run their command. In the step of a repository the proposal is again the folder's.

**Consequences.** An owner who uses one agent per machine may have to pick it by hand, but never launches one the dialog does not show.

### D10. The «Máquinas» block and the notice read the state the hub already has, plus `offlineSince`

**Context.** The row says «sin conexión hace 3 min», and `HostInfo` has no time. `HostMonitor` keeps `offlineSince` to itself, and clears the spaces of a machine after 60 s without connection.

**Decision.** `HostInfo` gains `offlineSince?: number` (epoch ms), present only in `error`. The notice shows while a machine is in `error` and its `sessions` are empty, so a drop shorter than the grace shows none. The count comes from `hiddenSpaces`. The preference `collapsedHosts` goes and `machinesFolded` (false by default) comes in.

**Consequences.** The time starts again when the hub restarts. A machine that is off most of the day would keep its notice at the top, so the owner can close it (D11).

### D11. The hub remembers which notices the owner closed

**Context.** The owner wants to close the notice of a machine and not see it again until that machine has connected and been lost once more. A panel that is closed while the machine comes and goes learns nothing of it, and `offlineSince` starts again with the hub, so neither the device nor that time can tell one absence from the next.

**Decision.** A store of the hub, `offline-notices.json` in the data directory, keeps the ids of the machines whose notice is closed. The message `closeOfflineNotice` (`host`) adds one, only while that machine is in `error`; a reading in `ok` takes it out, and so does deleting the machine. `connecting` and `error` leave it, so a restart of the hub keeps it. `HostInfo` gains `offlineNoticeClosed?: true`, which the hub adds where it prepares a machine for the panels, and the panel shows no notice for it. A write that fails is logged and stays in memory, as in D1.

**Consequences.** Closing it on one device closes it on all. Any reading that succeeds counts as a connection, however short.

### D12. The badge goes to the row's top right corner

**Context.** The first version put the badge at the end of the row, before the buttons. On a phone, where the buttons are always in view, it left about 110 px for the name, the folder and the change lines. The owner compared three places in an HTML sample: above the buttons, in a line of its own, and at the start of the second line.

**Decision.** The badge goes to the top right corner. On a touch screen it is above the buttons, whose drawings move down to leave it room while each button keeps the row's whole height as its target; the badge takes no press of its own. With a mouse, where the buttons show only over the row, it closes the line of the name and the lines under it take the whole width. The header of a space with several windows does the same in its single line; when a folded one runs out of room there, its state icons are cut first, and its count and attached mark stay whole.

**Consequences.** On a touch screen the badge is as wide as the buttons, so a long machine name is cut there; the «Máquinas» block has it whole. A compact row grows to hold the badge over its buttons.

### D13. A folder of several machines is one row, known by its name

**Context.** The first version gave each machine's folder a row of its own, so a project cloned on two machines showed twice. The owner asked for each project once, and for the machine to be asked after picking it, among those that have it. Nothing in `ProjectList` says that two folders are the same project: it has names and paths, and the paths differ between machines.

**Decision.** Two folders of different machines are the same row when their names match, without telling upper from lower case. `folderGroups` first joins the folders with subfolders of one name, and the folders inside them; then a folder that is left in another place joins the first row of its name that has no folder of its machine yet. Two folders of one machine never join. A row holds one place per machine, in the dialog's order; a heading whose folders all show under others is left out. A row, a «＋» or a «⋯» with one machine acts at once, and with several goes through the step `machine` of D8, which lists those machines with each path. The badge says the machine's name, or «N máquinas», of those whose disk still has the folder, the ones picking it can open it on; a folder gone from every disk names them all, beside «no está». Its «⋯» still offers the machines that lost it, to take it out of the list.

**Consequences.** Two unrelated projects with the same name share a row, and the paths in the step tell them apart. Comparing git remotes was discarded: it takes a command per folder on every machine each time the dialog opens, and leaves out the folders that are not repositories. A folder that a slow machine has can gain that machine after its row shows; picking it before that opens it on the machine the badge names. A heading left out takes its «＋» and its «⋯» with it: they are in «Nuevo espacio» of that machine's own «⋯», which lists only its folders.

### Message flow

1. A machine's reading changes: `HostMonitor` emits `change`. `SpaceOrder.see(info)` updates the order; when it changed, the hub broadcasts `spaceOrder` and then `host`.
2. A device connects: `welcome`, `spaceOrder`, `tree` and the rest as today.
3. The owner drops a space: the panel applies the order and sends `moveSpace`. `spaceMove` checks it, `SpaceOrder.move` applies it, the hub answers `result` and broadcasts `spaceOrder`.
4. A machine is deleted: `SpaceOrder.forget(id)`, then `spaceOrder` and `tree`.
5. The owner closes a machine's notice: the panel sends `closeOfflineNotice`; the hub keeps it, answers `result` and broadcasts that `host`.

This adds two stores to the hub's start and two cases to its WebSocket handler, so the change needs a boot smoke test.

## Risks / Trade-offs

- [A wrong reading of a restart loses the order set by hand] → `see` is tested as a sequence of snapshots: restart with and without a first session «0», a restore in two readings, a second restart, a rename with the hub stopped, a machine out of reach.
- [Session ids repeat across machines, and the drag finds rows by id] → the id of a dragged row is the machine plus the session, and every space row shares one parent, which `listDrag.ts` takes as the drop zone.
- [A consumer of the order is missed and still walks by machine] → a task audits every use of `num` and of `hosts.value` that flattens spaces.
- [Two-digit numbers and badges leave little room for the name in the narrowest column] → checked at 240 px and on a phone, in the detailed and compact lists.
- [The panel's number and the tmux status bar's differ inside a panel terminal] → the README says which shortcut follows which.

## Migration Plan

1. The hub starts without `space-order.json`; each machine's spaces enter at its place (D5) and the file is written.
2. No data is converted. `host-order.json`, the palettes and every `@space_num` stay as they are.
3. Going back to an earlier version needs nothing: it ignores the new file and orders by machine and `@space_num`, which this change never wrote. Coming forward again, `see` reconciles the file with what is open.
