# Proposal

## Why

The file viewer shows a file and can open it in a browser tab, but when the owner wants to work with it outside the panel (drag it into another app, see what sits next to it) they have to find its folder by hand in the machine's file manager. GitHub Issue #87.

## What Changes

- A new «Abrir carpeta» button in the file viewer, next to «Abrir aparte», on every device.
- It opens the file manager on the machine where the file is, not on the device that shows the panel: on macOS, Finder with the file selected (`open -R`); on Linux, the file's folder (`xdg-open`) in the machine's graphical session.
- When the machine has no graphical session (a server reached over SSH, the hub's own container), the panel says so and nothing opens.
- The panel confirms with a toast that the folder was opened on that machine, so the owner knows it worked when they are not in front of it.
- `POST /api/files/page` and the new `POST /api/files/reveal` share one request type, `FileRef`, which replaces `FilePageRequest`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `file-viewer`: adds the requirements for «Abrir carpeta».

## Impact

- Layers: `server` (a new route in `server/src/index.ts`, the script that opens the file manager in `server/src/files.ts`), `shared` (`FileRef` in `shared/types.ts`), `web` (`web/src/components/Files.tsx`).
- Contracts: new endpoint `POST /api/files/reveal`, body `FileRef` (`host`, `window?`, `pane?`, `path`), answer `{ ok: true }` or `{ error }` with 400, 404 or 409. `FilePageRequest` is renamed `FileRef` with the same fields; the body `POST /api/files/page` takes does not change.
- External services: none. On the machines, it runs `open` (macOS) or `xdg-open` (Linux), and on Linux reads the graphical session's environment from `systemctl --user show-environment`.

## Non-goals

- Opening a file manager on the device that shows the panel: a browser cannot.
- Selecting the file in the Linux file manager: the folder opens.
- Windows machines (the hub reaches macOS and Linux only).
- The button in the file explorer's folder screens or in its preview.
