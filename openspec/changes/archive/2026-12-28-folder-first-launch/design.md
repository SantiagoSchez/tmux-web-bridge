# Design

## Context

See `proposal.md` for the motivation. What shapes the approach:

- `useLaunchFields` and `LaunchPlaceFields` (`web/src/components/LaunchFields.tsx`) hold the machine and the folder for the four forms of the panel, as a machine id and a folder key of that machine. The extension's `buildForm` (`browser-extension/src/content.ts`) does the same with two `<select>`.
- Both list a machine's folders with `folderChoices` (`shared/launch-choices.ts`), over `folderGroups` of `shared/launch.ts`, which takes **one** machine. «Nuevo espacio» uses another `folderGroups`, of `shared/new-space.ts`, which merges **several** machines by the folders' names (D13 of `spaces-first-list`).
- `GET /api/targets` and `GET /api/ext/targets` answer the same `ExtTargets`: the folders of each connected machine, and its `running` and `limit`. The hub cannot read the folders of a machine that is not connected.
- The panel has no test runner of its own: its logic lives in `shared/` and is tested from `server/src/`.

## Goals / Non-Goals

**Goals:**

- One implementation of the folder list, the proposal and the memory, in `shared/`, for the panel and the extension.
- The same merging as «Nuevo espacio», by calling its function.
- Nothing left of the order machine, then folder.

**Non-Goals:**

- A new widget. The folder and the machine stay as the drop-downs the forms have: the panel's searches by typing when it is long, and opens a sheet on a phone (D9); the extension's is a `<select>`.
- Any change in the hub's routes.

## Decisions

### D1. The forms' folder list is built by `folderGroups` of `shared/new-space.ts`

`shared/launch-choices.ts` gets `launchFolders(hosts, temp)`, which turns the `ExtHostTargets` of the connected machines into `MachineFolderList` and calls that function with no search. Each row becomes a `LaunchFolder`: its key, its label, its heading and its places, one per machine, each with the `TaskTarget` that machine takes and its path. Folders gone from the disk are dropped before merging, so a row holds only machines where it opens. Headings with no row are left out. «Carpeta temporal» is a row with one place per connected machine, first and without heading.

With more than one machine connected the row also has a `detail`, the machine that has it or how many do. Where an option is one text it reads «shop · mac», «shop · 2 máquinas»; the phone's sheet shows the detail apart (D9).

*Alternatives*: merging in the forms by the folder's path fails between machines with different homes, which is the normal case; merging by git remote would need a read per folder on each machine and would disagree with «Nuevo espacio».

`folderGroups` and `folderTarget` of `shared/launch.ts`, `folderChoices` and `choiceTarget` go away with their tests. `folderKey` stays: it keys the agent remembered per folder.

*Consequence*: two different projects with the same name on two machines share a row, as in «Nuevo espacio». The path under the machine field tells them apart.

### D2. The state of the form is a folder row and a machine

The hook and the dialog keep the row chosen, the machine chosen and whether the owner chose the machine by hand. The target is the place of that row on that machine; it is never stored apart, so the two cannot disagree. Choosing a row runs `machineFor(row, current, byHand, loadOf)`: the current machine when it was chosen by hand and has the row, else `leastLoaded(row, loadOf)`.

### D3. The least loaded is the smallest share of its limit

`leastLoaded` compares `running / limit`, then `running`, then the panel's order. A machine with no known load goes last. The share is what the owner reads («3/10 en curso») and respects a small limit set on a small machine.

*Alternatives*: the lowest count would send work to a machine with 2 of 2 before one with 3 of 10; the free slots would favour the machine with the largest limit whatever it is doing.

The proposal is worked out when a row is chosen or first shown. The counts under the field are live in the panel, but a machine that changes by itself while the owner reaches for the button would launch where they did not look.

### D4. The memory keeps the place, and is read by folder

`TaskLaunchMemory` of the panel and `PlaceMemory` of the extension keep `host` and the folder, and gain `name`, the row's name. `rememberedFolder(rows, memory)` finds the row that holds that machine's folder, else the row named `name`, or, in a memory from before, named as the last part of its path. The machine is only used to find the folder: it is not proposed.

*Consequences*: nothing to migrate. An earlier version ignores `name` and reads the rest, so going back a version loses nothing.

### D5. What is saved adds its own row or machine when they are missing

An edited task, automation or message starts with its row and its machine, as if chosen by hand. When its machine is not connected or lost the folder, the form adds that place to the list as it is saved, and the machine field names it «mac (sin conexión)». Leaving both untouched saves the same machine and target. Until the targets arrive, and when their request fails, the form holds that place alone, named from the machines the panel already knows, so a slow machine does not stop an edit. A saved place its machine no longer offers is marked, and the proposal ranks it last. The options `keepTarget`, `connectedOnly` and `proposeFirst` of the hook become two: `saved` (the place of what is being edited) and `first` («Nueva tarea» proposes the first folder when it remembers none).

The text kept in «Nueva tarea» keeps its folder and its machine the same way while a connected machine has them.

### D6. The scheduling form opens with nothing chosen

`openScheduled()` takes no machine for a new message, and `schedulingMachine` of `shared/space-list.ts` goes away. Opening on the machine of the open window contradicts choosing the folder first. The times suggested from the account's limits appear with the machine, whose field comes before the time in the form.

### D7. The agent and the base branch follow the place

Both already depend on the machine and the folder chosen (`agentProposal`, `proposedAgent`, the branches read from the place). They are read again when the proposal changes the machine. The remembered base branch is proposed while origin has it, on whatever machine. The saved base of what is edited is kept, marked when origin lost it, only while its own folder is chosen: on another folder it is one more remembered branch, and none is sent when the branches cannot be read. Without this, the form called «ya no está en origin» a branch the other repository never had, and the launch failed. With no folder chosen, the agent is that of the machine «Nuevo espacio» would take (`referenceMachine`): the open window's, else the first that starts an agent; the extension, which knows no open window nor whether a command starts an agent, takes the first connected machine's default agent.

### D8. No wiring change

No route, bootstrap or payload changes, so there is no boot smoke test nor payload audit. The flow of requests is the present one: the form reads the targets once, when it opens, then the branches of the chosen place, then adds the task with its machine and folder.

### D9. On a touch screen every drop-down opens the panel's own sheet

The owner tried the branch on a phone and the folder list was hard to read. The system's picker takes only text: long names broke under the group's indent, and nothing separates the folder from its machines. `Select` stops rendering `<select>`. With a fine pointer it opens the list beside the drop-down, as it is. Without one it opens a sheet with the same options and the same rules of `shared/dropdown.ts` (search, chosen option, keys), drawings included. The two presentations share the state and the keys: one component, not two copies.

- **The sheet** is `Sheet`, with its grip, its drag to close and its shade. It is drawn over whatever holds the drop-down, outside it, since an ancestor with a transform (a sheet rising or dragged) would become what `fixed` is measured from. The search field and the title stay; only the options scroll. It opens with the chosen option in the middle. While a search filters, it keeps its height, so nothing jumps under the finger. It slides in opaque and only the colour of its shade fades: the panel's other sheets fade in whole, which over a sheet of the same colour, as a form's, mixes the texts of both for a moment. It keeps a compositor layer of its own while it is open (`will-change: transform`): without it, Chrome drops that layer when the opening ends and paints a new one, and on a phone a frame shows meanwhile the options with neither the sheet's background nor the shade, over the form, which reads as a flicker. It stays above the on-screen keyboard: on Android the window shrinks by itself (`interactive-widget=resizes-content`), and on iOS it follows `visualViewport`.
- **An option** has `label`, and optionally `detail` and `warn`. `optionText` joins label and detail with « · » for whatever holds one text: the closed drop-down, the mouse list and the extension's `<select>`, which do not change. The search looks in that whole text, so a machine's name still finds its folders. The sheet puts the detail at the right, dimmed, in the warning colour with `warn` (a machine at or over its limit). A name wraps and is never cut.
- **The field's name** becomes a required property of `Select`, for the sheet's title and for the accessible name, which some drop-downs took from their `<label>` and others from `aria-label`.
- **The layer** is `openDropdown`, already one step of the back button on a touch screen, so back, Escape and a tap outside close only the sheet.
- **What goes away**: `NativeSelect`, and the touch branch of `listFollows` with the code that kept a finger's list beside its drop-down, which a sheet does not need.

*Alternatives*: the mouse list on a touch screen too, as the agent selector did with mascots, is narrower and has little height with the keyboard up. The owner chose the sheet.

## Risks / Trade-offs

- [Every drop-down of the panel changes on phones, not only those of the launch forms] → One component draws them all; the check on real screens opens each one.

- [A slow machine delays the whole list: the targets answer when every machine has, 8 s at most] → It is as today; the form says «Cargando…» meanwhile, and the machine that did not answer is named with the reason.
- [A different agent is proposed for the same folder because the machine proposed changes] → The agent remembered is per machine and folder, as in every launch dialog, and the selector sits in view under the machine.
- [Two launches in a row from two forms opened at the same time propose the same machine] → The count includes what is launching, so the next form opened already sees it. Nothing refuses a launch for its load.
- [Drop-down labels cut on a 360 px phone] → Checked in the change's own check on real screens, in the panel and the extension.

## Migration Plan

The panel changes with the hub's release, and the extension when the owner updates it. Each works with the earlier version of the other. Going back needs nothing.
