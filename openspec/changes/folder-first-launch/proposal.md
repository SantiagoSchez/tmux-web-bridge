# Proposal

## Why

The forms that launch an agent ask for the machine first and then show only that machine's folders, while «Nuevo espacio» lists the folders of every machine and asks for the machine afterwards. The owner thinks of the project, not of where it is, and only finds out that a machine is loaded after choosing it. The hub already sends each machine's tasks in course and limit with its folders, so the forms can order the choice the other way round and propose the machine with most room.

## What Changes

- The task form, «Nueva tarea», the automation form, the scheduled message form and the browser extension's dialog ask for the **folder first**, in one list with the folders of every connected machine, merged by name as «Nuevo espacio» merges them, and **then the machine**, among those that have the folder.
- The machine field shows each machine's tasks in course against its limit («3/10 en curso»), as today, and the path of the folder on the chosen one.
- The form **proposes the least loaded machine** that has the folder: the smallest share of its limit in course. A machine chosen by hand stays while it has the folder.
- What is remembered per Trello board, GitHub repository, email account and «Nueva tarea» is the **folder, no longer the machine**. A remembered folder is found on another machine when its own is not connected.
- «Carpeta temporal» is one more row of the folder list, on any connected machine.
- The scheduled message form opens with nothing chosen instead of on the machine of the open window, and suggests times once there is a machine.
- Editing an Inbox task, an automation or a scheduled message keeps its folder and its machine.
- The form names the machines whose folders are missing from the list, and why.
- On a touch screen **every drop-down of the panel opens a sheet of its own** instead of the system's picker: the folder's name and, apart, its machines or a machine's tasks in course, the group in view while it scrolls, and a search field on long lists. The owner asked for it after trying the folder list on a phone.

## Capabilities

### New Capabilities

- `launch-place`: how the launch forms of the panel and of the extension let the owner choose the folder and then the machine, which one is proposed and what is remembered.

### Modified Capabilities

- `browser-extension`: the dialog holds the folder before the machine, remembers the folder and not the machine, and offers «Carpeta temporal» once for every machine.
- `work-item-explorer`: the task form holds the folder before the machine and remembers only the folder.
- `task-board`: «Nueva tarea» and the temporary folder, in the new order and with the new memory.
- `task-queue`: the load shows in the machine field once a folder is chosen.
- `scheduled-messages`: the form opens with no machine, and suggests times once one is chosen.
- `launch-agent`: the agent a form proposes while no folder is chosen.
- `worktree-base`: «Nueva tarea» takes the base remembered for the folder on another machine, and what is edited keeps its saved base only while its folder stays chosen.
- `panel-dropdowns`: on a touch screen the drop-downs open a sheet of the panel, never the system's picker; the machine field of something saved names a machine removed since, and the folder field holds the folders of every machine.

## Non-goals

- The drop-downs with a mouse, and those of the extension's dialog, look as they do.
- The queue does not choose the machine: a task, an automation or a scheduled message keeps the machine chosen when it was saved, whatever the loads are when it launches.
- «Nuevo espacio» and «Nueva ventana» do not change: they already ask for the folder first and show the load in «¿En qué máquina?», with no machine proposed.
- The machine's load stays the count of its queue. CPU and memory do not enter into the proposal.
- The email client's dialog lives in its own repository and changes there afterwards, with the same rules. The hub already sends all it needs.
- Folders are matched by name, as in «Nuevo espacio», not by their git repository.
- A folder is not cloned or created on a machine that does not have it.

## Impact

- **Layers**: `server` (only `shared/`: `dropdown.ts`, `launch-choices.ts`, `launch.ts`, `space-list.ts` and their tests), `web` (`Select.tsx`, `LaunchFields.tsx` and its four forms, `Tree.tsx`, the drafts and the preferences) and `browser-extension` (the dialog and its memory).
- **Contracts**: none change. `GET /api/targets` and `GET /api/ext/targets` already answer each machine's folders, `running` and `limit`; `POST /api/tasks` and `POST /api/ext/tasks` keep receiving a machine and a folder. An extension with an older hub proposes the first machine in order.
- **Stored on the device**: the place remembered per board, repository or account (`taskLaunch` of the panel, `places` of the extension) gains the folder's name, optional. What earlier versions saved is still read, and an earlier version still reads what this one saves.
- **External services**: none.
- **GitHub issue**: none; the owner asked for it in the chat.
