# Design

## Context

The «Archivos» tree (`web/src/components/ProjectTree.tsx`, state in `web/src/projectTree.ts`) shows a pane's folder or a folder above it. `treeTops` keeps, per machine and pane folder, the folder shown and `chain`, the way down from it to the pane's folder (null when unknown); `projectTrees` keeps per machine and folder shown what was unfolded, read and scrolled. «..» moves the tree into the parent's with `climbTree` (`shared/file-tree.ts`), and `keptNames` keeps the next folder of the chain visible when hidden or ignored. A folder row is one button that unfolds or folds it; the `.ptree-folder` wrapper adds the «Nuevo fichero» button beside it. Web layer only, plus pure logic in `shared/` tested from `server/`; no request, payload or stored data changes, no wiring or bootstrap change.

## Goals / Non-Goals

**Goals:**

- Enter any folder of the tree by its name, and unfold or fold it by its arrow or icon.
- One model for where the tree is relative to the pane's folder, above, below or beside, so «..», entering and the button back agree.
- What is known inside a folder is not read again when entering it.

**Non-Goals:**

- Keyboard navigation inside the tree, a path field, persisting the folder shown.

## Decisions

### D1. The project keeps the relative path from the folder shown to the pane's folder

`treeTops` keeps `{ folder, toPane }`, where `toPane` is the relative path from the folder shown to the pane's folder: `shop/src` (the pane's folder is below), `..` or `../..` (it is above), `../blog` (beside), null when unknown (a climb from `~` whose real name the machine never gave). It replaces `chain`, which only covered the folder above. Two pure steps in `shared/file-tree.ts`:

- `pathUp(toPane, name)`: after «..» from a folder called `name`. A leading `..` segment is dropped (`../x` → `x`, `..` → `''`); otherwise `name` goes in front (`x` → `name/x`, `''` → `name`).
- `pathInto(toPane, name)`: after entering the folder `name`. A leading `name` segment is dropped (`name/x` → `x`, `name` → `''`); otherwise `..` goes in front (`''` → `..`, `x` → `../x`, `../y` → `../../y`).

Null stays null in both. When the result is `''` the tree is at the pane's folder: the `treeTops` entry is deleted, so the tree shows the pane's folder by its own path and key (`host:<pane folder>`) and finds the state kept there. This matters because the folder shown is written as the hub writes it (`~/projects/shop`) while the pane's folder is absolute (`/home/u/projects/shop`): comparing paths would need the home folder, comparing the relative path does not.

Alternative considered: keep the folder shown only and compare it with the pane's folder by path. Rejected: `~` against an absolute path needs the machine's home, unknown in some cases, and the hidden folders on the way down (`keptNames`) need the way anyway.

`isAbove` becomes `isElsewhere`: `toPane !== ''`, true also while unknown. `keptNames(toPane, rel)` moves to `shared/file-tree.ts` and gives the next segment under `rel` only when `toPane` does not start with `..`: a folder beside or below the pane's has no way down to keep.

### D2. Entering merges the folder's subtree with what was kept of it, the newer read winning

`enterTree(tree, rel, target)` in `shared/file-tree.ts`, the counterpart of `climbTree`: when `tree` holds a listing of `rel`, the new tree takes the subtree under `rel`, its unfolded folders and reads re-based (`rel/x` → `x`, `rel` itself → `''`), reads still on their way dropped, as `climbTree` drops them, and merges it with the target's kept state: of a folder read in both, the newer read, and of a folder unfolded or folded in both, the later fold or unfold. When `tree` has no listing of `rel` (never unfolded, or failed), the target's kept state is used as it is, or none, and the tree reads its folder on mount. The scroll is the target's, or 0.

Neither side is newer by itself: the subtree is newer after «Volver a mirar» above, the kept state after a file was created inside the folder and the owner left it with «Volver a la carpeta del proyecto», which carries nothing up. So a listing read carries the time it was read (`at`, set by `list` in `web/src/projectTree.ts`, in `FolderRead`), and each folder keeps the newer of its two reads. In the same way each tree keeps when each of its folders was last unfolded or folded (`toggled` in `TreeView`, set by `toggleFolder`, and for the folder a climb comes from, by the climb), and of a folder both trees know, the later of the two decides whether it shows unfolded. A folder neither tree ever unfolded or folded by hand shows unfolded when either has it unfolded. A plain union of the unfolded folders was tried first: it reopened a folder the owner had just folded in the other tree.

«Volver a mirar» forgets what the folded folders held, so each is read again when it unfolds (`rereadProject`). A merge must not bring those reads back from the other tree, however many moves later. So a tree keeps, by the path of each folder «Volver a mirar» read again, when it did (`forgot` in `TreeView`; `rereadProject` sets `''`, the folder shown, to the time it starts), and a listing read of a folder older than the time of that folder or of a folder above it is forgotten. A merge moves both maps to the target's paths, like `toggled` (going up, the child's paths under its name; entering, the tree's paths inside the folder entered, and a path above it, `''` included, onto `''`), keeps the later time of each path, and drops every read the merged map forgets, from either tree. Entering a folder the tree above has no listing of applies the same filter to what was kept of it. A first version kept one time per tree: going up twice lost the child's, and older copies came back.

`climbTree` merges the same way, the child's tree moved under its name: the newer read and the later fold or unfold of each folder; the folder it comes from is unfolded at the time of the climb. Its earlier rule, the child's reads over the parent's copy, assumed the child was read since; entering a nested folder (`blog/src` from `~/projects`) and going up twice breaks that, as the tree of `~/projects/blog` may be older than the copy of it in `~/projects`. A parent's own listing that lacks the child's name still goes, so the tree reads it again (a folder made since).

### D3. A folder row holds two buttons: the arrow and icon, and the name

The row's `.ptree-folder` wrapper holds a `.ptree-toggle` button (the indent, the arrow and the icon; `aria-expanded`, `aria-label` «Desplegar <nombre>» or «Plegar <nombre>») and the `.ptree-row` button with the name, whose accessible name stays the visible name. The hover tip with the folder's path stays on the name, with no native title beside it, which would show a second tip. To a finger (`pointer: coarse`), the toggle is at least `var(--tap)` wide past its indent. Under the mouse each button lights on its own, so the two zones show; untouched, the row looks as it does today. File rows and «..» do not change, and nor do the lines: they hang from `li.tree-node`, and the arrow keeps its place.

Alternative considered: double tap to enter, single tap to unfold. Rejected: a double tap zooms on phones and gives no sign it exists.

### D4. After entering, the tree shows the scroll kept for that folder

Entering mounts the tree of the folder entered (the component is keyed by folder shown), scrolled where that folder was left, or at the top. No row to reveal: unlike «..», the owner looks at the folder's contents, not at where they came from.

## Risks / Trade-offs

- Tapping a folder's name no longer unfolds it: a habit changes. The arrow and icon zone is the size of a fingertip on phones, and the row's look does not change.
- A `toPane` of null (a climb from `~` with no home name) never returns to the pane's folder by «..» or entering; the button back still does.
- A folder entered shows its contents as read before, which may be stale; «Volver a mirar» reads it again, as everywhere in the tree.
