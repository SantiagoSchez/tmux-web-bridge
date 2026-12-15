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

**Decision.** `projectTrees` stays keyed by `<host>:<folder>`, but the folder is the one the tree shows, not always the pane folder: `TreeProject.root` becomes the folder shown, and a `TreeProject` carries the pane folder as `project` beside it, and the way down to it as `chain` (D6). A new signal `treeTops` maps each project's key (`<host>:<pane folder>`) to the folder its tree shows and that way down, when that is not the pane folder. `ProjectTree` reads the pointer, builds the `TreeProject` of the folder shown, and keys `Project` by it, so the scroll of each folder shown comes back on its own. «Volver a la carpeta del proyecto» drops the pointer, which mounts the pane folder's tree as it was left.

**Consequences.** The functions of `projectTree.ts` keep working on the folder shown with no change of their own (`readFolder`, `toggleFolder`, `rereadProject`, `keepScroll`, `absolutePath`). Two projects that go up to the same folder share its state, which is what the owner sees there anyway. The «touched folder» refresh of `Project` checks the folder shown and the pane folder, as today.

### D2. Going up carries the child tree into the parent's, under the child's name

**Context.** The new tree should show the folder it came from unfolded as it was, without «Cargando…».

**Decision.** A pure function `climbTree(child, name, parent)` in `shared/file-tree.ts` takes the child folder's state (its unfolded folders and its reads, keyed by relative path), the child's name in the parent, and the parent's state if it has one, and returns the parent's: `name` unfolded, each of the child's unfolded folders and reads moved under `name/`, the child's own listing as the read of `name`, and what the parent already kept for other folders left as it was. The child's reads win over the parent's older ones under `name`. The read type, `FolderRead` (a listing, `{ loading: true }` or an error), moves from `web/src/projectTree.ts` to `shared/file-tree.ts`, so that `climbTree` can tell the reads apart. It is tested from `server/src/file-tree.test.ts`.

A parent shown before keeps the listing of its own folder that it read then, which `readFolder` does not read again. When that listing does not hold `name` (the child folder was made since: a new worktree beside one gone up from before), `climbTree` drops it, so the tree reads the parent's folder again when it mounts and the child's row shows. The parent folder itself is read by the tree as any root is (`readFolder(p, '')` on mount), and its listing gives the next `parent`.

A read still on its way when «..» is tapped (`{ loading: true }`) is not carried: its answer is written under the child folder's key, never the parent's, so a carried `loading` would stay for good. `climbTree` drops those reads, and the tree, when it mounts, reads every unfolded folder that has no read, as it reads its own folder; meanwhile the folder shows «Cargando…».

**Alternatives.** Unfolding only the child and reading it again: simpler, but shows «Cargando…» for what is already known and loses the folders unfolded inside it.

### D3. The parent comes from the listing, written as the hub writes it

**Decision.** «..» comes from `listing.parent` once the folder shown is read, and is hidden when that is null (`/`). While the folder is loading or could not be read (a worktree deleted on the machine, a folder without permission), the parent comes from the path the tree shows: `folderOf` of `windowTabs.ts`, or for `~` the folder above the machine's `home`, and none for `/` (or for `~` when the machine never gave its home). The parent path is used as the hub wrote it (`~` or absolute), as the explorer's «..» does; the child's name is the last segment of the listing's `path` (`baseName` of `shared/folders.ts`). The home folder, which the hub writes `~`, is named by the last segment of the machine's `home` (`HostInfo.home`); a machine that never gave it climbs without carrying the child tree, which the new tree then reads as any folder.

**Consequences.** Above the home folder the paths turn absolute (`/home`, `/`), as in the explorer.

### D4. The folder it came from is scrolled into view

**Decision.** After climbing, the new `Project` scrolls the row of the folder it came from into view (`scrollIntoView({ block: 'nearest' })` on the row, once) instead of keeping only a stored scroll, which for a parent shown for the first time is 0. The row may not exist when the tree mounts, since the parent folder is still being read: the scroll waits for the folder's read and happens the first time the row is there. A parent shown before keeps its stored scroll unless the row is out of view.

### D5. The button back uses a new crosshair icon

**Decision.** «Volver a la carpeta del proyecto» is an `icon-btn` in `.ptree-head` before «Nuevo fichero», with a new `IconLocate` (a crosshair on the 24 px grid) and `aria-label`/`title`. The «..» row is a `.ptree-row` with the folder icon dimmed and the name «..», at depth 0, as the first `li.tree-node` of the root list. The header's «Nuevo fichero» passes the folder shown as its folder and its title says «Nuevo fichero aquí».

### D6. The way down to the project folder always shows

**Context.** Going up out of a folder that git ignores or whose name starts with `.` (a worktree under `.claude/worktrees/`, ignored by the repository) would leave out the very row the tree came from, with what it carried and the scroll that waits for it.

**Decision.** `treeTops` keeps, beside the folder shown, `chain`: the path from it down to the pane folder (`shop/.claude/worktrees/feature-12-login`), built at each climb as `name/chain`, and null when a climb had no name (D3). `listingRows` takes the names to keep whatever they are (`keep`): `FolderBody` passes, for the folder at `rel`, the name of the next folder of the chain under it, if any. A kept row stays marked hidden or ignored, so it shows dimmed, as with «Mostrar ocultos». A name the folder's listing does not hold (the pane folder deleted) adds no row.

**Consequences.** Nothing else hidden or ignored shows, and a kept row is tested from `server/src/file-tree.test.ts` with the rest of `listingRows`.

## Risks / Trade-offs

- [Two forms of one folder (`/home/u/shop` from the pane, `~/shop` from a listing) give two keys] → Harmless: each key holds a consistent tree; the pane folder is only ever reached through the pointer's absence, never by climbing to it.
- [A huge parent folder (`/`, `~`) reads up to 2000 entries of each kind] → The hub already bounds the listing, as for any folder.

## Migration Plan

None: the state lives in memory and starts empty on each load.
