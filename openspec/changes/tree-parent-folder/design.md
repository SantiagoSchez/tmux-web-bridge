# Design

## Context

`web/src/projectTree.ts` keeps one `ProjectTreeState` per project (unfolded folders, folder reads, scroll), keyed by `projectKey` (`<host>:<pane folder>`), with every folder path relative to the pane folder. `ProjectTree.tsx` builds a `TreeProject` from the route's pane and mounts `Project` keyed by `projectKey`, so another folder mounts a new tree scrolled where it was left. `GET /api/dir` already answers each folder's `parent` (null at `/`), written as the hub writes paths (`~/…` under the home, absolute elsewhere), and the folder's `ignored` names from the repository that holds it. The web standards say the tree never goes above the pane folder.

## Goals / Non-Goals

**Goals:**

- Going up and back costs no new read of folders already read, in either direction.
- The state of the project folder's tree is untouched while the owner browses above it.

**Non-Goals:**

- A server change, or a shared type change.
- A component test runner for `web`, which the layer does not have: the UI is checked by hand, as the web standards say.

## Decisions

### D1. A tree state per folder shown, and a pointer per project

**Context.** The tree could keep one state per project and re-key its paths each time the root moves, or keep a state per folder shown.

**Decision.** `projectTrees` stays keyed by `<host>:<folder>`, but the folder is the one the tree shows, not always the pane folder: `TreeProject.root` becomes the folder shown, and a `TreeProject` carries the pane folder as `project` beside it. A new signal `treeTops` maps each project's key (`<host>:<pane folder>`) to the folder its tree shows when that is not the pane folder. `ProjectTree` reads the pointer, builds the `TreeProject` of the folder shown, and keys `Project` by it, so the scroll of each folder shown comes back on its own. «Volver a la carpeta del proyecto» drops the pointer, which mounts the pane folder's tree as it was left.

**Consequences.** The functions of `projectTree.ts` keep working on the folder shown with no change of their own (`readFolder`, `toggleFolder`, `rereadProject`, `keepScroll`, `absolutePath`). Two projects that go up to the same folder share its state, which is what the owner sees there anyway. The «touched folder» refresh of `Project` checks the folder shown and the pane folder, as today.

### D2. Going up carries the child tree into the parent's, under the child's name

**Context.** The new tree should show the folder it came from unfolded as it was, without «Cargando…».

**Decision.** A pure function `climbTree(child, name, parent)` in `shared/file-tree.ts` takes the child folder's state (its unfolded folders and its reads, keyed by relative path), the child's name in the parent, and the parent's state if it has one, and returns the parent's: `name` unfolded, each of the child's unfolded folders and reads moved under `name/`, the child's own listing as the read of `name`, and what the parent already kept for other folders left as it was. The child's reads win over the parent's older ones under `name`. It is generic over the read type, so `shared/` does not import the web's `FolderRead`. It is tested from `server/src/file-tree.test.ts`. The parent folder itself is read by the tree as any root is (`readFolder(p, '')` on mount), and its listing gives the next `parent`.

**Alternatives.** Unfolding only the child and reading it again: simpler, but shows «Cargando…» for what is already known and loses the folders unfolded inside it.

### D3. The parent comes from the listing, written as the hub writes it

**Decision.** «..» shows once the folder shown is read, from `listing.parent`, and is hidden when it is null (`/`) or while the folder is loading or failed. The parent path is used as the hub wrote it (`~` or absolute), as the explorer's «..» does; the child's name is the last segment of the listing's `path` (`baseName` of `shared/folders.ts`). The home folder, which the hub writes `~`, is named by the last segment of the machine's `home` (`HostInfo.home`); a machine that never gave it climbs without carrying the child tree, which the new tree then reads as any folder.

**Consequences.** Above the home folder the paths turn absolute (`/home`, `/`), as in the explorer.

### D4. The folder it came from is scrolled into view

**Decision.** After climbing, the new `Project` scrolls the row of the folder it came from into view (`scrollIntoView({ block: 'nearest' })` on the row, once) instead of keeping only a stored scroll, which for a parent shown for the first time is 0. The row may not exist when the tree mounts, since the parent folder is still being read: the scroll waits for the folder's read and happens the first time the row is there. A parent shown before keeps its stored scroll unless the row is out of view.

### D5. The button back uses a new crosshair icon

**Decision.** «Volver a la carpeta del proyecto» is an `icon-btn` in `.ptree-head` before «Nuevo fichero», with a new `IconLocate` (a crosshair on the 24 px grid) and `aria-label`/`title`. The «..» row is a `.ptree-row` with the folder icon dimmed and the name «..», at depth 0, as the first `li.tree-node` of the root list. The header's «Nuevo fichero» passes the folder shown as its folder and its title says «Nuevo fichero aquí».

## Risks / Trade-offs

- [Two forms of one folder (`/home/u/shop` from the pane, `~/shop` from a listing) give two keys] → Harmless: each key holds a consistent tree; the pane folder is only ever reached through the pointer's absence, never by climbing to it.
- [A huge parent folder (`/`, `~`) reads up to 2000 entries of each kind] → The hub already bounds the listing, as for any folder.

## Migration Plan

None: the state lives in memory and starts empty on each load.
