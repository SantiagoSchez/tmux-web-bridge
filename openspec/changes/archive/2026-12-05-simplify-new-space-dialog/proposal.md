# Proposal

GitHub issue: [#131](https://github.com/SantiagoSchez/tmux-web-bridge/issues/131).

## Why

The first screen of «Nuevo espacio» and «Nueva ventana» mixes four kinds of control: the folder list, two special rows above the folders («Nueva carpeta…», «Carpeta temporal»), a ＋ in each group's header, and a footer that holds a setting («Saltarse los permisos»), a link to the settings («Carpetas…») and another way to open («Espacio vacío» or «Ventana vacía»). The owner finds it confusing. Removing a folder that is no longer wanted, or one that is gone from the disk, also means leaving the dialog for Ajustes › Carpetas.

## What Changes

- The folder list becomes the main content of the first screen, with the search field above it.
- The three ways to open that are not a folder of the list («Nueva carpeta…», «Carpeta temporal», «Espacio vacío» or «Ventana vacía») move to one row of compact buttons right under the search field. They leave the list and the footer.
- «Carpetas…» becomes a gear button in the dialog's header, labelled «Gestionar carpetas», that closes the dialog and opens Ajustes › Carpetas of that machine.
- On the first screen the footer holds only «Saltarse los permisos». The other steps (repo, new worktree, new folder) keep their footer as it is.
- Every added folder (a folder with subfolders, in its header; a loose folder, in its row) gets a «⋯» button. It opens a step with «Quitar de la lista», which takes the folder out of the machine's folders without touching the disk, as Ajustes › Carpetas does. A folder that is gone from the disk can be removed this way too. The subfolders of a folder with subfolders get no «⋯».

## Capabilities

### New Capabilities

- `new-space-dialog`: the layout of the first screen of «Nuevo espacio» and «Nueva ventana» (where each way to open sits, the header's settings button, the footer) and removing an added folder from the dialog.

### Modified Capabilities

None. `worktree-base` describes the «Nuevo worktree» step, which this change does not alter.

## Impact

- Layers: `web` (`web/src/components/Dialogs.tsx`, `web/src/components/Sheet.tsx`, `web/src/components/Folders.tsx`, `web/src/styles.css`) and, through `shared/**`, `server`: a pure helper in `shared/folders.ts` that takes one folder out of a machine's list, tested from `server/src/`. No hub code, `trello-extension` or `host-kit` change. No external service.
- Contracts: none. Removing a folder sends the existing hub settings message (`{ t: 'settings', settings: { folders } }`, typed by `HubSettings`), the one Ajustes › Carpetas already sends. No API, payload, data model or environment variable changes.
- `Sheet` gains an optional header action, used here only by this dialog.
- Documentation: the feature catalogue section on «Nuevo espacio» and a changelog entry (a flow visible to the end user).

## Non-goals

- Deleting a folder from the disk, from the dialog or anywhere else.
- Removing one subfolder of a folder with subfolders: it is a directory the hub lists by itself, not an entry of the list.
- Renaming a folder or toggling its subfolders from the dialog: Ajustes › Carpetas keeps doing that.
- Changing the repo, «Nuevo worktree» and «Nueva carpeta» steps, apart from what they share with the first screen.
- Moving «Saltarse los permisos» out of the dialogs.
