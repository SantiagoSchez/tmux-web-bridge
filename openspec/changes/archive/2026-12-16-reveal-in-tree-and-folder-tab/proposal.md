# Proposal

GitHub issue: [#206](https://github.com/SantiagoSchez/tmux-web-bridge/issues/206).

## Why

«Abrir carpeta» exists only in the file viewer: to see a file or a folder of the «Archivos» tree in Finder, the owner has to open the file first, and a folder opened as a tab (the explorer) has no way to open in the file manager at all. Both are one click away from where the owner already is.

## What Changes

- The «Archivos» tree of the right column gets, on each row (file or folder), a button that shows the entry in its containing folder: on macOS, Finder with the entry selected; on Linux, the containing folder in the file manager. It shows only under the mouse (hover or keyboard focus), on devices with a fine pointer; touch screens never show it.
- The explorer tab of a window gets an «Abrir carpeta» button that opens the folder it shows in the file manager, inside that folder (not selected in the one above).
- Both follow the viewer's rule: with the twb extension and its native messaging helper answering in the panel's browser, the folder opens on that computer; otherwise on the machine that holds it, through the hub.
- `POST /api/files/reveal` accepts a folder, which today it refuses with 409 «Es una carpeta», and takes an optional `open` flag: open the folder itself instead of showing it in the one above.
- The panel ⇄ extension ⇄ helper reveal message takes the same optional `open` flag, and the kit's helper opens the folder itself when it gets it. An older helper or an older extension ignores the flag and shows the folder selected in the one above.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-tree`: a new requirement, each row of the tree shows its entry in its containing folder, mouse only.
- `file-explorer`: a new requirement, the explorer tab opens the folder it shows in the file manager.

## Impact

- **Layers**: `web` (the tree's rows in `ProjectTree.tsx`, the explorer tab in `Explorer.tsx`, the reveal shared with the viewer in `Files.tsx`, `localFolder.ts`, a new icon, `styles.css`); `server` (`/api/files/reveal` in `index.ts`, `revealHostFile` in `files.ts`; `shared/types.ts` and `shared/local-folder.ts`); `browser-extension` (`panel.ts` forwards the flag); `host-kit` (`twb-native-host.sh` and its test `scripts/test-native-host.sh`).
- **Contracts**:
  - `POST /api/files/reveal`: the body (`FileRef`) gains an optional `open: boolean`; a folder path now succeeds instead of answering 409. Additive: the viewer's current calls keep their behaviour.
  - `LocalRevealRequest` (panel ⇄ extension ⇄ helper): gains an optional `open: boolean`, checked by `isPanelToExt`. Additive.
  - No data model change, no new environment variable.
- **External services**: none. The kit change reaches the owner's computers only with the next release (kit update); the extension change only once the extension is reloaded.

## Non-goals

- No «Abrir carpeta» on touch screens in the tree; the viewer's button and the explorer tab's stay there.
- No reveal in the folder pickers (Ajustes › Carpetas, «Otra carpeta»), in «Ficheros cambiados» or in the explorer's file list.
- No change to how the viewer's «Abrir carpeta» behaves on a file.
- No detection of an older helper to warn that it opened the folder above instead of the folder itself.
