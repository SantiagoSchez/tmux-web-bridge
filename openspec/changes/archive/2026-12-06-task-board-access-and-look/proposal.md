# Proposal

GitHub issue: [#153 Acceso y aspecto de la vista de tareas](https://github.com/SantiagoSchez/tmux-web-bridge/issues/153), a follow-up of #135 and PR #139.

## Why

The «Tareas» board is two taps away, behind the «Más vistas» menu, and has no shortcut, although the owner opens it several times a day. The board looks like any other screen. The panel's drop-downs are native `<select>`s: only the closed control follows the panel's style, and the list that opens is the system's, out of place on a computer and without search on long lists such as a machine's folders.

## What Changes

- The list's top bar gets a «Tareas» button beside the bell, and the «Más vistas» menu keeps only «Vista de ventanas» and «Actividad». The bar's five buttons (the chevron, «Tareas», the bell, the connections and the settings) all take the same width.
- A new configurable panel shortcut opens the board, and closes it when it is open: ⌃⌥T on a Mac, Ctrl+Shift+L elsewhere. It is listed and changed in Ajustes › Atajos like the others, and kept per device.
- The board gets an animated background behind its columns, which keeps the columns readable and stays still when the system asks for reduced motion (`prefers-reduced-motion`). The owner chooses it among proposals shown in a self-contained HTML page before it is built.
- A drop-down component of the panel's own replaces every native `<select>` of the panel: the task form's machine and folder (and every form built on the launch fields), «Rama base», «Nuevo espacio»'s settings, Ajustes › Carpetas, Ajustes › Máquinas, the keybar settings, the automations' hours and the changes view's base branch. With a mouse it opens a list styled like the «⋯» menus, operable with the keyboard, with a search field when the list is long; on a touch screen (phone, tablet) it stays the system's native picker.

## Capabilities

### New Capabilities

- `panel-dropdowns`: how the panel's drop-downs open, look and are operated: the panel's own list with a mouse, the native picker on touch, the keyboard, the search on long lists, and where the list goes on screen.

### Modified Capabilities

- `top-bar-views`: the bar gets a «Tareas» button beside the bell, and its five buttons take one width; the «Más vistas» menu lists «Vista de ventanas» and «Actividad» only.
- `keyboard-shortcuts`: a new configurable shortcut that opens and closes the «Tareas» board, with its defaults, listed in «Atajos» and kept per device.
- `task-board`: the board opens from the bar's button and its shortcut, and has an animated background that stills with reduced motion.

## Impact

- Layers: `web` (the header, the board, the new drop-down component and its nine call sites, the shortcut's action, the styles) and `server`/`shared` (`shared/shortcuts.ts`, `fold` moved to `shared/text.ts`, and the pure logic of the drop-down in `shared/dropdown.ts`, tested from `server`). The browser extension does not change.
- Contracts: no API payload, message, environment variable or stored data changes. A new per-device preference key (`shortcuts.tasks`) joins `prefs.shortcuts`, which already holds a map by shortcut id, so no migration.
- External services: none. Trello and GitHub calls are unchanged.
- Dependencies: none new. The drop-down's list is rendered with `createPortal` of `preact/compat`, part of the `preact` package already installed.

## Non-goals

- Renaming the column «Doing» (the issue asked for «Running»; the owner decided to keep «Doing»).
- The browser extension's own dialog controls: the change covers the panel's drop-downs only.
- A custom picker on touch devices, or a multi-select drop-down.
- Making the background configurable, or giving other screens one: that is decided after the owner sees it on the board.
