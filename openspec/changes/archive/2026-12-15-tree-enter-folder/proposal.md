# Proposal

## Why

Once the «Archivos» tree goes up with «..», the only way down again is «Volver a la carpeta del proyecto»: the tree cannot show another folder, such as a sibling project or a worktree beside the pane's. Issue: https://github.com/SantiagoSchez/tmux-web-bridge/issues/200

## What Changes

- Tapping a folder's name shows the tree from that folder, as «..» does with the folder above. What was unfolded and read inside it carries into the new tree, without reading it again, together with what was kept of that folder when it was shown before; for each folder, the newer read wins, and the later fold or unfold decides whether it shows unfolded. «..» merges into the folder above the same way.
- Tapping a folder's arrow or icon unfolds or folds it in place, as tapping the whole row does today, like the list view of the macOS Finder. Each zone is its own button: a finger gets the arrow and the icon together, at least as wide as the panel's tap size.
- «Volver a la carpeta del proyecto» shows whenever the tree does not show the pane's folder: above it, below it or beside it.
- Each project keeps the way from the folder shown to the pane's folder as a relative path (`shop/src`, `..`, `../blog`), in place of the way down only. «..» and entering a folder update it; when it is empty, the tree is back at the pane's folder and shows the pane's own kept tree. The folders on the way down to the pane's folder still show when hidden or ignored, dimmed.
- **BREAKING** for the owner's habit, not for any contract: tapping a folder's name no longer unfolds it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tree`: tapping a folder's name enters it and its arrow or icon unfolds it; «Folders unfold in place», «A folder is read when it first unfolds», «The tree shows the open window's project», «A button goes back to the project folder» and «The header's «Nuevo fichero» uses the folder shown» change; a requirement for entering a folder is added.

## Impact

- Layers: `web` (`web/src/projectTree.ts`, `web/src/components/ProjectTree.tsx`, `web/src/styles.css`) and `server` only through `shared/file-tree.ts` and its tests in `server/src/file-tree.test.ts`: the pure steps (the relative path after «..» or entering, the tree carried into a folder entered, the names kept on the way down) move there to be tested.
- No API, payload, stored data or environment variable changes: the tree reads folders with `GET /api/dir` as today, and its state stays in memory.
- The tree of «Ficheros cambiados», which shares the row styles, does not change.
- Docs: the project tree line of `docs/dev-standards/web-standards.md`, the feature catalogue.

## Non-goals

- Keyboard navigation of the tree (arrow keys to unfold, Enter to enter): each zone is a button, reachable with Tab.
- Typing a path to show: the tree moves one folder at a time.
- Remembering the folder shown across reloads: the tree's state stays in memory, as today.
