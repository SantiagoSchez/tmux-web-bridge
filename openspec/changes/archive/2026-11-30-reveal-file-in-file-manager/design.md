# Design

## Context

The viewer (`FileView` in `web/src/components/Files.tsx`) knows a file by its origin (host, window, pane) and the path seen in the terminal, which may be relative. The hub turns that into an absolute path with `locateFile` (`server/src/index.ts`), which tries the panes' folders and the repositories behind them through `statHostFile` (`server/src/files.ts`). Every file route runs a short POSIX script on the machine with `host.exec.shell`: locally for the hub's own machine, over SSH for the others.

An SSH command does not run inside the owner's desktop session. On macOS, `open` still reaches the logged-in user's Finder through LaunchServices. On Linux, `xdg-open` needs `DISPLAY` or `WAYLAND_DISPLAY`, and `DBUS_SESSION_BUS_ADDRESS`, which an SSH session lacks; GNOME and KDE export them into the systemd user manager's environment.

## Goals / Non-Goals

**Goals:**

- One request from the viewer, resolved exactly as the viewer resolved the file.
- A clear error on a machine without a desktop, instead of a silent nothing.

**Non-Goals:**

- Knowing in advance whether a machine has a desktop to hide the button (the owner chose to show it everywhere).

## Decisions

### D1. A route `POST /api/files/reveal` that reuses locateFile

The body is the same as `POST /api/files/page`: host, window, pane and the path as seen. The route validates it the same way, calls `locateFile`, then `revealHostFile(host, path)`. Errors go through `fileError`, so a missing file is the same 404 with the same message as in the viewer.

The two routes share one body type. `FilePageRequest` becomes `FileRef` in `shared/types.ts`, used by both routes and by `Files.tsx`; no alias of the old name stays.

Alternative: send the absolute path the viewer already shows (`abs`). Rejected: `abs` is only known once the file loaded, and a path from the browser that the hub did not resolve itself would let any absolute path be revealed without the same checks as reading it.

### D2. One script decides by uname and reports a word

`revealHostFile` in `server/src/files.ts` runs a script that prints one word:

- `Darwin`: `open -R <path>`; prints `OK`, or the error `open` wrote. The path is always absolute (`locateFile` resolves it), so it cannot be taken for an option and needs no `--`.
- Anything else: when neither `DISPLAY` nor `WAYLAND_DISPLAY` is set, read `systemctl --user show-environment` and export `DISPLAY`, `WAYLAND_DISPLAY`, `XAUTHORITY`, `DBUS_SESSION_BUS_ADDRESS`, `XDG_RUNTIME_DIR` and `XDG_CURRENT_DESKTOP` from it. Without `XAUTHORITY` a file manager started under GNOME on X11 cannot connect to the display, and since `xdg-open` runs detached the panel would still say the folder opened; `XDG_CURRENT_DESKTOP` makes `xdg-open` pick the desktop's own file manager. Still neither display → `NOGUI`. No `xdg-open` → `NOTOOL`. Otherwise start `xdg-open <folder>` detached (`setsid`, else `nohup`, else in the background alone; all input and output on `/dev/null`) and print `OK`. The script uses shell builtins for everything else (the folder is `${path%/*}`, the environment is read line by line), so it does not depend on the tools a machine has.

The route maps `NOGUI` to 409 «<machine> no tiene una sesión gráfica donde abrir la carpeta», `NOTOOL` to 409 «<machine> no tiene xdg-open», and any other output to 500 with it.

`xdg-open` runs detached because some file managers stay attached to the command that started them, and the hub's script would wait for them until its timeout.

Alternative: the freedesktop `org.freedesktop.FileManager1.ShowItems` call, which selects the file on Linux too. Rejected for now: the owner chose to open the folder on Linux, and not every file manager implements it.

Testing: `server/src/files.test.ts` runs the script locally (`shHost`, or `onlyHost` when the fake tools must be the only ones on `PATH`) with fake `uname`, `open`, `xdg-open` and `systemctl` first on `PATH`, each writing the arguments it got to a file. It checks: macOS calls `open -R` with the absolute path; Linux with the environment from `systemctl` calls `xdg-open` with the folder and gets that `DISPLAY`, `XAUTHORITY` and `XDG_CURRENT_DESKTOP`; Linux with nothing gives `NOGUI`; Linux without `xdg-open` gives `NOTOOL`.

### D3. The button in the viewer

«Abrir carpeta» sits after «Abrir aparte» (or «Descargar» for a binary file) in `.file-actions`, on every device. While the request runs the button is disabled; on success a toast says «Carpeta abierta en <máquina>», on failure an error toast carries the hub's message.

## Risks / Trade-offs

- [`xdg-open` fails after it was started detached (no file manager installed)] → The hub reports `OK` and nothing opens. Accepted: the owner is in front of the machine and sees it; the detached start is what keeps the hub from hanging.
- [A desktop that does not export its environment to systemd (an old X session started by `startx`)] → It reports `NOGUI`. Accepted; the message says what is missing.
- [Several graphical sessions of the same user] → systemd keeps one environment; the folder opens in that one.
- [`open -R` over SSH with nobody logged in on the Mac] → `open` fails and its message reaches the panel as an error.
