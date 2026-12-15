# Proposal

GitHub issue: [#198 «Abrir carpeta» en la máquina donde se usa el panel](https://github.com/SantiagoSchez/tmux-web-bridge/issues/198)

## Why

«Abrir carpeta» in the file viewer always opens the file manager of the machine that holds the file. When the owner uses the panel from another computer that has the same folder (synced under the home, or a disk mounted at the same path), the folder opens on a screen they are not looking at, or fails because that machine has no graphical session. The panel should open it on the computer in front of the owner when it can.

## What Changes

- With the twb browser extension loaded in the panel's browser and its native messaging helper installed, «Abrir carpeta» opens the folder that holds the file on the computer the browser runs on, not on the file's machine.
- The helper takes the file's whole path and its machine's home: a path under that home is looked up under the local home, any other path as is. A file missing on the local computer is reported and nothing opens anywhere.
- On macOS the helper shows the folder in Finder with the file selected (`open -R`); on Linux it opens the folder with `xdg-open`, never the file.
- At load, the extension tells the panel whether its helper answers. Without the extension, or with it but without a helper that answers (a phone, another browser, an older kit, a machine with the extension turned off), «Abrir carpeta» behaves as it does now.
- The kit, on a machine with the extension turned on in «Ajustes › Extensión», installs the helper's native messaging manifest for each Chromium browser that has a profile there (Chrome, Chromium, Brave, Edge), and removes it when the extension is turned off or the kit is uninstalled.
- The extension gets a content script on the panel's origin (registered at run time for the origin already granted) and the `nativeMessaging` and `scripting` permissions. Its options page says whether the helper answers.

Contract changes:

- New message contract between the panel page and the extension (`window.postMessage`), and between the extension and the helper (native messaging JSON). Both are typed in `shared/types.ts`.
- New permissions in the extension's manifest: `nativeMessaging`, `scripting`. The owner reloads the extension once in `chrome://extensions`.
- No HTTP endpoint, job payload, environment variable or data change. `POST /api/files/reveal` stays as is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `file-viewer`: «Abrir carpeta» opens on the panel's computer when the extension's helper answers, says when the file is not there, and keeps today's behaviour otherwise.
- `browser-extension`: the kit installs and removes the extension's helper, and the options page reports whether it answers.

## Impact

- Layers: `web` (`web/src/components/Files.tsx`, a new module for the link with the extension), `browser-extension` (manifest, a new content script for the panel, `background.ts`, `options.ts`, `logic.ts`), `host-kit` (a new helper script in `host-kit/`, `host-kit/install.sh`, the uninstall script in `server/src/kit.ts`, `scripts/test-kit-update.sh`, a new `scripts/test-native-host.sh`), `server` only through `shared/` (the message types and their guards, tested from `server/src/`).
- Harness configuration: the new test script joins the `host-kit` layer's paths and test command in `.claude/ka.json` (`ka sync`).
- External services: none. The helper runs on the owner's computer and talks only to the browser.
- Release: the kit's part reaches each machine at the next release, and the extension's new permissions need one reload in `chrome://extensions`.

## Non-goals

- Windows (a native messaging host there is registered in the registry) and WSL's Windows browser.
- Firefox and Safari, whose native messaging differs.
- Offering both places at once (this computer and the file's machine) in the panel.
- Falling back to the file's machine when the path is missing on this computer.
- «Abrir carpeta» in the explorer or the «Archivos» tree: the button stays in the file viewer.
