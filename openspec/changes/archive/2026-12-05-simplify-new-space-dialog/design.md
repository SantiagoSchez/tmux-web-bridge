# Design

## Context

`ProjectDialog` in `web/src/components/Dialogs.tsx` renders «Nuevo espacio» and, with `d.session`, «Nueva ventana». It is a small state machine of steps (`ProjectStep`: `list`, `where`, `name`, `repo`, `worktree`), each one a `Sheet`. The `list` step reads the folders with the `listProjects` action (`ProjectList`: each `SavedFolder` with `missing` and `children`) and keeps them in local state.

The machine's added folders live in the hub settings (`HubSettings.folders[hostId]`, a `SavedFolder[]`). Ajustes › Carpetas (`web/src/components/Folders.tsx`) removes one by sending the whole list without it through `hub.send({ t: 'settings', settings: { folders: { [hostId]: list } } })`; the hub broadcasts the new settings to every device. The same path may be added twice, once with subfolders and once without (`sameFolder(f, path, subfolders)` in `shared/folders.ts` tells them apart).

`Sheet` (`web/src/components/Sheet.tsx`) has a title, a subtitle and an optional `back` link above the title; its header has no room for a button today. The dialog's `menu` kind goes through the single `dialog` signal, so opening a menu replaces whatever dialog is open.

## Goals / Non-Goals

**Goals:**

- One place for each kind of control on the first screen (see `specs/new-space-dialog/spec.md`).
- Removing a folder from the dialog goes through the same settings message as Ajustes › Carpetas, with one shared rule for which entry goes.

**Non-Goals:**

- A popover or dropdown component for the panel.
- Any change to the hub's handling of the settings message.

## Decisions

### D1. The «⋯» of a folder opens a step of the dialog, not a `menu` dialog

**Context.** A `menu` dialog replaces the open dialog in the `dialog` signal. Closing it, with Escape or a tap outside, would close «Nuevo espacio» too, and the search typed before would be lost.

**Decision.** The «⋯» opens a new step, `{ kind: 'folder'; folder }`, rendered as a `Sheet` titled with the folder's name and subtitled with its path and the machine, like the repo step. It holds one menu row, «Quitar de la lista» (danger style, `IconTrash`), a line saying the folder stays on the disk, and the usual footer with «Atrás». «Atrás» and a successful removal go back to the `list` step, which keeps `query`. So do Escape, a tap outside and dragging the step down: its `Sheet` gets `back` as its `onClose`, not the dialog's `close`, or the step would lose the search for the same reason a `menu` dialog would.

**Alternatives.** A `menu` dialog that reopens «Nuevo espacio» after the choice: it loses the search, reloads the list and closes everything on Escape. An inline popover: the panel has none, and it would be a new pattern for one item.

**Consequences.** The step is the confirmation: no extra «¿Seguro?» dialog. The removal is undone by adding the folder again in Ajustes › Carpetas or with «Nueva carpeta».

### D2. `withoutFolder` in `shared/folders.ts` decides which entry goes

**Decision.** A pure `withoutFolder(list, path, subfolders): SavedFolder[] | null` returns the list without the entry `sameFolder` matches, or null when no entry matches. Both Ajustes › Carpetas and the dialog call one web helper, `removeFolder(hostId, path, subfolders)` exported from `Folders.tsx`. It checks `wsStatus` first (`hub.send` drops a message while the socket is not open, so it shows «Sin conexión con el servidor» as an error toast and returns false), reads the machine's list from `hubSettings`, calls `withoutFolder`, shows an error toast when the folder is no longer there, and otherwise sends the settings message and returns true.

**Alternatives.** Filtering by object identity, as Ajustes › Carpetas does now: the dialog's entries come from `listProjects`, not from `hubSettings`, so identity does not apply. Filtering by name: names are unique per machine today, but path plus subfolders is what `sameFolder` and the hub already use to tell entries apart.

**Consequences.** Ajustes › Carpetas gains the offline check. The rule has a unit test in `server/src/` through `shared/`, as the web standards ask for pure logic.

### D3. The dialog drops the removed folder from its own list at once

**Decision.** When `removeFolder` returns true, the dialog removes the entry from its local `ProjectList` (same `sameFolder` match) and goes back to the `list` step, without calling `listProjects` again. The hub's broadcast updates `hubSettings` for every device.

**Alternatives.** Reloading with `listProjects`: the settings message has no reply, so the reload could run before the hub applied it and show the folder again.

### D4. `Sheet` gains an optional header action

**Decision.** `Sheet` takes `action?: { label: string; icon: ComponentChildren; onClick: () => void }` and renders it as an `icon-btn` at the right of `.sheet-head`, with `aria-label` and `title` set to `label`. The first screen passes `{ label: 'Gestionar carpetas', icon: <IconGear />, onClick }`, which closes the dialog and calls `openFolderSettings(hostId)`. The header becomes a flex row with the title block taking the room left. A tap on the button moves less than the 6 px that start `dragToClose`, so the sheet's drag does not take it.

**Alternatives.** A button in the body above the search: the owner chose the header.

### D5. The row of other ways to open

**Decision.** A `.project-ways` row between the search form and the list, three `btn` buttons that wrap to a second line when the width runs out: «＋ Nueva carpeta», «⌛ Temporal», and «Vacío» or «Vacía». The visible text stays inside each accessible name (`aria-label` «Nueva carpeta», «Carpeta temporal», «Espacio vacío» or «Ventana vacía»), so voice control still finds it. «Temporal» keeps the old hint in its `title` («Para usar y tirar: se borra al cerrar el espacio» or «…la ventana»). The glyphs are `aria-hidden`.

### D6. An empty list says so

**Decision.** When the list is loaded, has no folders and no search is typed, the list shows «Esta máquina no tiene carpetas.» It happens after removing the last folder from the dialog, which stays open.

### D7. The folder step is one more layer of the phone's back button

**Context.** `web/src/backButton.ts` counts the open layers (`layers()`) and pushes a history entry for each; the phone's back button runs `closeTop()`, which sets `dialog` to null. A step inside a dialog is not a layer, so the back button closed the whole dialog from the folder step.

**Decision.** A signal `dialogStep` in `web/src/state.ts` holds how to leave the step of the open dialog that the back button closes first, or null. `FolderStep` sets it to `back` while it is mounted and clears it when it unmounts. `layers()` counts it while a dialog is open, and `closeTop()` takes it before the dialog: it sets the signal to null at once, then calls it. Clearing it first matters, because the `popstate` handler calls `closeTop()` in a loop while `layers()` counts more layers than the history depth, and the step only unmounts on the next render.

**Alternatives.** Making every step of `ProjectDialog` a layer: the repo and «Nuevo worktree» steps keep closing the whole dialog, as they did, and nobody asked to change them. Turning the step into a stacked `Sheet` with its own dialog value: a bigger change to a dialog the owner only wanted to declutter.

**Consequences.** Any later dialog step that wants the same can set `dialogStep`; the web standards say so.

## Risks / Trade-offs

- [A mistaken removal of a folder with subfolders hides every project inside it from the dialog] → The step names the folder and says the disk is untouched; adding it again in Ajustes › Carpetas restores it, subfolders setting included.
- [The row of three buttons takes two lines on a narrow phone] → It wraps instead of overflowing; checked on a 360 px viewport during the manual check.
- [Another device changes the folders while the dialog is open] → `withoutFolder` works on the current `hubSettings`, so the other device's change is kept; the dialog's own list may lag until it is reopened, as today.

## Migration Plan

None: no stored data or payload changes. A deploy of the panel is enough, and reverting it restores the old layout.
