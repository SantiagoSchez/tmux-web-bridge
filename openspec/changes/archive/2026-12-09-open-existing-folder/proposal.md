# Proposal

GitHub issue: [#174](https://github.com/SantiagoSchez/tmux-web-bridge/issues/174)

## Why

In «Nuevo espacio» and «Nueva ventana», the «Nueva carpeta» button opens an explorer of the machine, but the explorer only chooses where a new folder goes: its one button, «Crear y abrir», asks for a new name, and the hub refuses a folder that is already on the disk. To open a space in a folder that exists and is not in the machine's list, the owner has to leave the dialog for Ajustes › Carpetas, add it there and come back.

## What Changes

- The button of the first screen's row is renamed from «Nueva carpeta» to «Otra carpeta»: it no longer only makes folders.
- Its explorer step offers two actions on the folder it shows:
  - «Abrir esta» takes the folder as it is. It becomes one of the machine's folders, as if added in Ajustes › Carpetas, and then opens as a folder picked from the list does (a repo asks where Claude starts; from «Nueva ventana», in a new window of that space). With «Incluir todas sus subcarpetas» checked it is only added, as one with subfolders, and the dialog goes back to the list, where it shows as a group. A folder already in the list, or one inside a folder with subfolders, is opened without changing the list.
  - «Nueva aquí…» asks for the name of a new folder inside the one shown, as «Crear y abrir» does today, and its «Atrás» goes back to the explorer on that folder.
- The hub gets a new tree action, `addFolder`, that adds an existing folder of the machine to its folders (or finds the entry it already is) and answers the folder to open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `new-space-dialog`: the row's button is «Otra carpeta»; a new requirement for opening an existing folder from its explorer step and for «Nueva aquí…».
- `file-explorer`: the folder picker of «Nuevo espacio» is called «Otra carpeta», and it has two confirming buttons, both on the folder the explorer shows.

## Impact

- Layers: `server` (`server/src/actions.ts`, `server/src/actions.test.ts`, the shared contract in `shared/types.ts`) and `web` (`web/src/components/Dialogs.tsx`). No external service.
- Contract: a new variant of `ActionOp` in `shared/types.ts`, `{ op: 'addFolder'; path: string; subfolders?: boolean }`, answered with the folder to open (`{ folder, sub? }`) or, with `subfolders`, `{ folder }` and nothing to open. Its only producer is the web panel; the browser extension does not send tree actions. No payload, environment variable or stored format changes: the folder goes into the machine's list in the shape Ajustes › Carpetas already stores.
- User-visible flow: the button's name and the explorer step of «Nuevo espacio» and «Nueva ventana».

## Non-goals

- Choosing the name of the added folder in this step. It takes the folder's own name, as Ajustes › Carpetas proposes by default; a name already taken is refused with a message, and Ajustes › Carpetas keeps renaming folders.
- Opening a folder without adding it to the machine's list. The hub keeps opening only folders of the list.
- Changing the ＋ of a folder with subfolders in the list, which still makes a new folder inside it.
- Changing Ajustes › Carpetas.
