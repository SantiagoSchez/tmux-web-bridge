# Design

## Context

See proposal.md for the motivation. Today:

- «Abrir carpeta» (`RevealButton` in `web/src/components/Files.tsx`) posts a `FileRef` to `POST /api/files/reveal`, and the hub runs `revealHostFile` (`server/src/files.ts`) on the file's machine over SSH: `open -R` on macOS, `xdg-open` of the folder on Linux, with the graphical session's variables read from systemd.
- The viewer already knows the file's whole path (`abs` of `useFile`, from the hub's answer), and `HostInfo.home` gives each machine's home.
- The twb extension (`browser-extension/`) has content scripts only on `https://trello.com/*` and `https://github.com/*`. It reaches the hub from its service worker, with the hub's origin granted at run time (`optional_host_permissions`, `hubPattern`). Its id is fixed by the manifest's `key`: `ocdijganloemmhainajlhcphepggaihd`.
- The kit (`host-kit/install.sh --browser-extension`, driven by «Ajustes › Extensión» through `browserExtensionScript` and `kitScript` in `server/src/kit.ts`) downloads the extension into `~/.local/share/tmux-web-bridge/browser-extension` on the machines where it is turned on. `uninstallScript` removes the kit's configuration and data folders.
- A Chromium browser launches a native messaging host from a JSON manifest in its user folder (`NativeMessagingHosts/<name>.json`), whose `path` must be absolute and whose `allowed_origins` names the extensions that may call it. Messages are UTF-8 JSON preceded by a 32-bit length in native byte order, on the host's stdin and stdout.

## Goals / Non-Goals

**Goals:**

- One flow for «Abrir carpeta» on the panel's computer, from the button to the file manager, with no change to the hub.
- A helper that follows the kit's rules: it lives in the clone, is installed and removed by `install.sh` and the uninstall script, and runs on macOS and Linux.
- The decision between the two places taken before the press, so a press never falls back silently.

**Non-Goals:**

- A long-lived connection to the helper, or any other use of it beyond opening folders.
- Changing `POST /api/files/reveal` or `revealHostFile`.

## Flow

```
panel (web)                        extension (content script panel.js,      helper (host-kit/twb-native-host.sh)
                                    service worker background.js)
  load ── {twb:'panel', hello} ──▶ panel.js
                                   panel.js ── {type:'helper'} ──▶ background
                                   background ── native {type:'ping'} ─────────▶ helper
                                   background ◀── {ok:true, machine} ─────────── helper (exits)
  ◀── {twb:'ext', ready, reveal:true, machine} ── panel.js
  «Abrir carpeta»
  ── {twb:'panel', reveal, id, path, home} ──▶ panel.js
                                   panel.js ── {type:'reveal', path, home} ──▶ background (checks sender origin)
                                   background ── native {type:'reveal', path, home} ──▶ helper
                                                                                 helper: local path, exists?,
                                                                                 open -R / xdg-open folder
                                   background ◀── {ok:true, machine} | {ok:false, error} ── helper (exits)
  ◀── {twb:'ext', revealed, id, result} ── panel.js
  toast
```

Without `ready` (no extension, an older extension, a helper that did not answer), the panel posts to `POST /api/files/reveal` as today.

## Decisions

### D1. A content script registered at run time links the panel and the extension

- **Context:** the panel's origin is whatever the owner typed in the extension's options. `externally_connectable` takes only origins fixed in the manifest and refuses patterns that match every host, so the page cannot call `chrome.runtime.sendMessage` to the extension.
- **Decision:** the service worker registers a content script `panel.js` with `chrome.scripting.registerContentScripts` for `hubPattern(hubUrl)`, the origin already granted on the options' save. It re-registers when the saved settings change (`chrome.storage.onChanged`) and on `onInstalled` (install and update), and unregisters it when the hub's permission is missing. The page and `panel.js` talk with `window.postMessage`, targeted at `location.origin`; `panel.js` answers only messages whose `source` is its own `window`, whose origin is the page's, and that the shared guard accepts. The service worker checks `sender.origin` against the saved hub's origin before it calls the helper.
- **Consequences:** a new `scripting` permission and a fourth build entry (`panel`). A page of another origin never gets the script. Any script running in the panel's own origin can ask to open an existing folder; the panel is the owner's authenticated page, and the helper never runs or opens a file.
- **Alternatives:** a static content script on `https://*/*` (every site would get it, and it needs that permission up front); `externally_connectable` with the owner's domain written in the manifest (the repository is public and the extension is the same for everyone).

### D2. The panel chooses the place at load, from the helper's answer

- **Context:** the owner chose that a browser with the extension but no working helper behaves as today.
- **Decision:** `panel.js` pings the helper through the service worker once per page, when it starts, and posts `ready` with that answer then and again each time the panel says `hello` (whichever of the two loads first); `reveal: true` only when the ping answered. The panel keeps that in a signal (`web/src/localFolder.ts`): `true` sends the press to the extension, anything else to the hub. A press that gets no answer within 10 seconds shows an error; it does not fall back to the hub.
- **Consequences:** the helper's process starts once per panel load for the ping. A helper removed while the panel is open gives an error on the next press, until the panel reloads.
- **Alternatives:** trying the helper on each press and falling back to the hub on failure, which opens the folder on a machine the owner did not expect.

### D3. The helper is a Bash script of the clone, one process per message

- **Context:** the kit is Bash and requires `jq`; everything it runs lives in the clone. A native messaging manifest's `path` must be absolute.
- **Decision:** `host-kit/twb-native-host.sh` reads one framed message (`dd` of the 4 length bytes, `od -An -tu4`, then `dd` of the body), answers one framed message built with `jq -n --arg` and exits. The service worker uses `chrome.runtime.sendNativeMessage`, which starts one process per message. The manifest's `path` is the clone's script, absolute, written by `install.sh` from `$KIT`.
- **Consequences:** no new language or binary on the machines. The manifest holds an absolute path outside `~/.tmux.conf` and `settings.json`, which the kit's rule on absolute paths does not cover; if the clone moves, the next `install.sh` rewrites it.
- **Alternatives:** a Node or Python helper (neither is guaranteed on the machines); `connectNative` with one long-lived process (state to keep and restart for two messages).

### D4. The helper translates the path; the panel sends the file's machine home

- **Context:** the hub knows the file's whole path, and `HostInfo.home` gives its machine's home; only the helper knows the local home.
- **Decision:** the panel sends `{ path, home }`: `path` is the viewer's whole path (`abs`, or `probeFile` when it is still the one typed), `home` is `HostInfo.home` of the file's machine, missing for a kit that does not publish it. The helper replaces a `home` prefix (the home itself or `home/…`) with `$HOME`, and keeps any other path as is. It checks that the result exists (`[ -e ]`) and reports a missing one with the local path written under `~` when it is under the local home. When `[ -e ]` fails, `ls -d` on the path (with `LC_ALL=C`) tells a denied access (`Operation not permitted`, the macOS privacy settings; `Permission denied`, a folder's mode) from a missing file, and the helper says that permission is missing: on macOS, that the browser needs access in System Settings › Privacy & Security › Files and Folders, since macOS attributes the helper's access to the browser that started it.
- **Consequences:** no hub change and no new endpoint. A machine whose home the panel does not know has its paths looked up as they are.
- **Alternatives:** a hub endpoint that returns the path relative to the home (a contract for one button); the translation in the panel (the panel does not know the local home).

### D5. The folder opens as the hub opens it on that system

- **Decision:** on macOS (`uname` = `Darwin`), `open -R <file>`: Finder in the folder with the file selected, as `revealHostFile` does. Otherwise `xdg-open <folder>`, detached with `setsid` or `nohup` as `revealHostFile` does, never on the file, which would start its application. The helper runs in the browser's session, so it has the session's display variables. Without `xdg-open` it answers an error that says so.
- **Consequences:** the same result on both paths for the owner; the issue's «`open` if there is no `xdg-open`» becomes «`open -R` on macOS».

### D6. The helper finds its tools beyond the browser's PATH

- **Context:** a Chrome started from the macOS Dock gives its children a minimal PATH (`/usr/bin:/bin:/usr/sbin:/sbin`), where Homebrew's `jq` is missing.
- **Decision:** the helper appends `/opt/homebrew/bin:/usr/local/bin` to `PATH`. Without `jq` it writes a fixed JSON error with `printf` (the one answer it can build without `jq`).

### D7. The kit registers the helper in each Chromium browser that has a profile

- **Decision:** the host's name is `tmux_web_bridge.host`. With the extension turned on, `install.sh` writes `NativeMessagingHosts/tmux_web_bridge.host.json` into each browser folder that exists: on Linux under `${XDG_CONFIG_HOME:-~/.config}`, `google-chrome`, `chromium`, `BraveSoftware/Brave-Browser` and `microsoft-edge`; on macOS under `~/Library/Application Support`, `Google/Chrome`, `Chromium`, `BraveSoftware/Brave-Browser` and `Microsoft Edge`. `allowed_origins` holds only `chrome-extension://ocdijganloemmhainajlhcphepggaihd/`. It compares with `jq -S` before writing and reports only a change. `--no-browser-extension` and `uninstallScript` remove that file from every one of those folders.
- **Consequences:** a browser installed after the kit's last run gets the helper at the next update or on turning the extension on again. A machine without the extension turned on never gets the helper.

### D8. The message shapes and their guards live in `shared/`

- **Decision:** `shared/types.ts` types the helper's request and answer (`LocalRevealRequest`, `LocalRevealResult`) and the page messages (`PanelToExt`, `ExtToPanel`); `shared/local-folder.ts` holds the guards that narrow a posted message (`isPanelToExt`, `isExtToPanel`) and the helper's answer (`localRevealResult`). The panel and the extension import them; they are tested from `server/src/local-folder.test.ts`.
- **Consequences:** one definition for the panel and the extension, as the extension standards ask for `/api/ext/*`.

### D9. No wiring or bootstrap change in the hub

The hub's routes and start-up are untouched, so no boot smoke test is needed. The extension's service worker gains listeners (`chrome.storage.onChanged`, `onInstalled`); they are checked in Chrome, as the extension standards say for `background.ts`.

## Risks / Trade-offs

- [The extension's new permissions need a manual reload in `chrome://extensions`] → the kit's update notice already points there; the changelog and the extension's README say it once.
- [A synced folder may not be synced yet on this computer] → the helper reports the missing file and opens nothing, as the spec asks.
- [The helper's framing in Bash depends on `dd` reading exactly the bytes asked from a pipe] → `bs=1` reads; `scripts/test-native-host.sh` frames real messages, accents included, both ways.
- [Chrome's user data folder differs from the defaults (a custom `--user-data-dir`)] → that browser gets no helper and the panel keeps opening on the file's machine; out of scope.
- [A browser folder inside shared dotfiles] → unlikely for a browser profile; the manifest is written like the kit's other files (backup not needed: the file is the kit's own).

## Migration Plan

- No data to migrate. The hub needs no deploy for the helper: the panel's part ships with the hub's release, the kit's part reaches each machine at its next update, and the extension's part at its next reload.
- Rollback: turning the extension off for a machine removes the helper; an older extension never announces it, and the panel then uses the hub.
