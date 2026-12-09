# Design

## Context

See proposal.md for the motivation. The pieces this change builds on:

- `ProjectDialog` in `web/src/components/Dialogs.tsx` holds the steps of «Nuevo espacio» and «Nueva ventana» (`ProjectStep`). The row button opens the `where` step (`NewFolderWhere`: `useExplorer` + `Explorer` + `NewFolderForm`); the ＋ of a folder with subfolders opens the `name` step (`NewFolderForm` alone). Both send `createFolder`, which refuses a folder that is already on the disk unless it sits inside a folder with subfolders.
- Picking a folder from the list goes through `open(item)`: it asks the hub for `listWorktrees` and either shows `RepoStep` (a git repo) or sends `openProject` / `newWindow` (`openHere`). The hub opens only folders of the machine's list (`pickFolder` in `server/src/actions.ts`).
- The machine's list lives in the hub's settings. `runAction` gets it as `MachineFolders`, whose `save` writes it through `settings.update`, which every device receives. Ajustes › Carpetas adds a folder from the panel with a `settings` message instead (`saveFolders`), checking the name and the path against its own copy of the list.
- The explorer writes paths as `DirListing.path`: absolute, or `~/…` under the home folder. Ajustes › Carpetas stores that same string, and `sameFolder` of `shared/folders.ts` compares entries by it.

## Goals / Non-Goals

**Goals:**

- An existing folder opens from the dialog through the same path as a folder picked from the list, repo step included, so the two never drift apart.
- The hub decides, with its current list, whether the folder is new, already an entry, or inside a folder with subfolders, and refuses what cannot be added before anything is saved.

**Non-Goals:**

- Recognising one folder written two ways (`/home/me/x` and `~/x`): entries are compared as Ajustes › Carpetas compares them.
- A way to name the added folder in this step (see the proposal's non-goals).

## Decisions

### D1. A tree action that only adds; the panel opens with its existing flow

**Context.** «Abrir esta» has to add the folder and then open it, and opening a git repo asks first where Claude starts (`RepoStep`), which needs `listWorktrees` and a choice from the owner.

**Decision.** A new `ActionOp` variant, `{ op: 'addFolder'; path: string; subfolders?: boolean }`, adds the folder to the machine's list (or finds the entry it already is) and answers `AddedFolderTarget`, a new type in `shared/types.ts`: `{ name: string; folder: string; sub?: string; group?: true }`, the folder as `openProject`, `newWindow` and `listWorktrees` take it. The panel then calls the dialog's `open()` with that folder, as if the owner had tapped it in the list. With `group`, the folder is one with subfolders (added now, or there already), which has nothing to open: the panel only reloads the list and shows it. The panel reads `group` from the answer, not from its own checkbox, since only the hub knows the list as it is.

**Alternatives.** One action that adds and opens, as `createFolder` does: it would have to skip the repo step or duplicate it in the hub. Saving from the panel with a `settings` message, as Ajustes › Carpetas does: the checks would run on the panel's copy of the list and nothing would check the disk; `sanitizeFolderList` drops a duplicate name without an error, so the open that followed would fail with an unclear message.

**Consequences.** Two round trips instead of one, and a folder added stays in the list if the owner then backs out of the repo step. That matches what Ajustes › Carpetas leaves behind, and the folder's «⋯» removes it.

### D2. How the hub matches the folder against the list

**Decision.** `addFolder` trims the path and drops a trailing `/` (as `createFolder` does with `parent`), checks it with `folderPathOk`, and then, in this order:

1. Without `subfolders`: a loose entry with the same path (`sameFolder(f, path, false)`) answers that entry, with nothing saved.
2. Without `subfolders`: when the parent of the path is the path of a folder with subfolders and the base name does not start with a dot, it answers `{ folder: parent, sub: <base name> }`, with nothing saved. A group never offers its hidden folders (`listProjects`), and `openProject` refuses a name with a leading dot, so a hidden one goes on to 4 and is added as a loose folder. `openProject` already opens that pair and refuses it when the folder is not there.
3. An entry with subfolders at the same path, with or without `subfolders`, answers it with `group`, with nothing saved. Without `subfolders` this is the owner pressing «Abrir esta» on a group's own folder: a group cannot open as a space, and the list shows it.
4. Otherwise the folder is added, named after its base name without leading dots (`~/.claude` is «claude»: a name of the list cannot start with a dot, `folderNameProblem`), with `group` when added with `subfolders`. Refused when that name fails `folderNameProblem` (the root `/`, only dots, over 100 characters), when another entry has that name, when the list holds `MAX_FOLDERS`, or when `[ -d <path> ]` fails on the machine. The name goes through `projectName`, as in `createFolder`. The messages are those of `createFolder` for the same cases.

**Alternatives.** Matching by the absolute path, resolved on the machine: it would treat `/home/me/x` and `~/x` as one, but Ajustes › Carpetas does not, and the two places would then disagree on what is already in the list.

### D3. The steps of the dialog carry where to go back to

**Decision.** `ProjectStep`'s `where` gets an optional `at`, the folder its explorer starts in (`useExplorer`'s `start`, `~` by default), and `name` gets `from: 'list' | 'where'`. «Nueva aquí…» opens `{ kind: 'name', parent, from: 'where' }`, and «Atrás» there opens `{ kind: 'where', at: parent }`; the ＋ of a folder with subfolders keeps going back to the list. The `where` step is renamed `NewFolderWhere` → `OtherFolderStep` and holds the explorer, «Incluir todas sus subcarpetas» (hidden when the folder shown is inside a folder with subfolders, read from `hubSettings` as `NewFolderForm` does), «Atrás», «Nueva aquí…» and «Abrir esta». Both buttons first call the explorer's `here()`, so a path typed and not opened is opened before it is used. The step's «Atrás», Escape and the phone's back button keep doing what they do today.

**Alternatives.** Keeping the name field under the explorer and adding «Abrir esta» beside «Crear y abrir»: the owner chose the two-action layout, and a name field that is empty for one button and required by the other is confusing.

### D4. `addFolder` is not a read-only action

It changes no tmux state, but it changes the hub's settings, and `READ_ONLY_OPS` lists only actions that read. The tree refresh after it costs one poll. It stays out of `READ_ONLY_OPS`.

## Flow

```
panel (OtherFolderStep)            hub (runAction)                        machine
  «Abrir esta»
  here() ── GET /api/dir ─────────▶ listHostDir ───────────────────────▶ ls
  action addFolder {path, sub?} ──▶ match list (D2)
                                    [ -d path ] ────────────────────────▶ test
                                    machine.save → settings.update ─────▶ (every device: settings)
  ◀── result AddedFolderTarget ────
  subfolders: listProjects ───────▶ list
  else open(item):
    action listWorktrees ─────────▶ git worktree list ──────────────────▶ git
    repo? RepoStep : action openProject | newWindow ─▶ new-session / new-window + send-keys
```

## Risks / Trade-offs

- [A folder added and then not opened, because the owner backs out of the repo step] → It shows in the list and in Ajustes › Carpetas, as one added there would; its «⋯» takes it out.
- [Two devices adding folders at the same time] → Each `save` writes the whole list, the last one winning, as `createFolder` already does. Rare for one owner, and nothing on the disk is lost.
- [The `[ -d ]` check and the save are two steps] → A folder deleted between them stays in the list marked «no está», as any added folder deleted later does.

## Migration Plan

Nothing to migrate: the list keeps the shape Ajustes › Carpetas stores. Rolling back the release removes the action and the button; folders added through it stay in the list.
