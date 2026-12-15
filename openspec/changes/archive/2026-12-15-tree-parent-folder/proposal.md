# Proposal

GitHub issue: [#197 Navegar a la carpeta superior en el árbol «Archivos»](https://github.com/SantiagoSchez/tmux-web-bridge/issues/197)

## Why

The «Archivos» tree of the right column shows the folder of the open window's pane and never goes above it. A file next to the project (a sibling folder, the repository's main checkout seen from a worktree, notes one level up) can only be reached through the explorer tab, which leaves the tree and its unfolded folders behind.

## What Changes

- A «..» row at the top of the tree shows the tree from the folder above the one shown, one level per tap, up to `/`, where it no longer shows. The folder the tree came from shows unfolded in the new tree, as it was unfolded below, and in view.
- A header button «Volver a la carpeta del proyecto», shown only while the tree shows a folder above the project folder, shows the project folder again, as it was left.
- Each project (machine and pane folder) remembers, while the panel stays open, which folder its tree shows; going to another window and back shows that folder. Each folder shown keeps its own unfolded folders and scroll, as the project folder does now.
- The header's «Nuevo fichero» creates the file in the folder the tree shows.
- The web standards stop saying that the project tree never goes above the pane folder.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tree`: the tree may show a folder above the project folder («..» and the button back), and what each project keeps includes the folder its tree shows.

## Impact

- Layers: `web` (`web/src/projectTree.ts`, `web/src/components/ProjectTree.tsx`, `web/src/components/icons.tsx`, `web/src/styles.css`) and `server` only for a pure helper in `shared/file-tree.ts` with its test in `server/src/file-tree.test.ts`.
- No contract change: `GET /api/dir` already answers each folder's `parent`, and no payload, message, stored data or environment variable changes.
- No external service.
- Docs: the project tree line of `docs/dev-standards/web-standards.md`, the changelog and the feature catalogue.

## Non-goals

- A path field, a filter or a preview in the tree: the explorer tab keeps those.
- Keeping the folder shown across reloads: like the rest of the tree's state, it lives in memory only.
- Going up from the folder pickers or the explorer tab, which already have «..».
- Any change to the server's `/api/dir`.
