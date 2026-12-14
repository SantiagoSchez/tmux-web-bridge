# Proposal

Issue: [#188 Ajustes a pantalla completa en el móvil y reorganizados por temas](https://github.com/SantiagoSchez/tmux-web-bridge/issues/188)

## Why

On the phone, «Ajustes» opens as a bottom sheet with a plain list of 13 sections, each with a line of explanation, and «Máquinas» mixes the list of machines with seven settings that apply to the whole hub (the list's look, the status line, the window titles, the machines' load, the update check). Finding a setting means guessing which section holds it. The owner wants the settings to look and work like those of Claude's mobile app: a full-screen list of grouped rows, each section a full-screen page, and the settings sorted by topic.

## What Changes

- On the phone, «Ajustes» takes the whole screen: no grip and no drag to close. A round close button at the top left; a large title «Ajustes» that moves into the top bar as the list scrolls.
- The sections show as rows in blocks, each row with an icon, its name and, at its right, a short value when there is one (the theme, how many machines, whether dictation is on, the version).
- Tapping a row opens the section as a full-screen page that slides in from the right, with a round back button and its own large title. Back (the button, Escape, the phone's back button) slides it out to the list; the list keeps its scroll.
- Inside every section, on the phone and on a computer, each setting is a rounded card, grouped under small labels; a page that mixes settings of this device and of every device splits them under «En este dispositivo» and «En todos los dispositivos».
- On a computer, the wide card keeps its column of sections, now in the same blocks and order, with the same icons.
- The sections are reorganised by topic:
  1. «Apariencia» (was «Dispositivo»): theme and list view (this device); one-window spaces in one row, the machines' load and its interval (every device).
  2. «Notificaciones»: push notifications, «Enviar prueba» and «Silenciar mientras lo uso» (moved from «Dispositivo»); the quiet schedule (as before).
  3. «Atajos», «Teclas»: unchanged.
  4. «Máquinas»: the list of machines, adding and editing one, and «Conexión con las máquinas». The settings for every machine leave it.
  5. «Carpetas»: unchanged.
  6. «Claude Code» (new): «Cambio automático de cuenta» with «Añadir una cuenta de Claude», «Límites en la status line» and «Título de las ventanas a partir del primer prompt», all moved from «Máquinas».
  7. «Dictado», «Automatizaciones»: unchanged.
  8. A block «Conectores»: «Trello», «GitHub», «Extensión» and «Ruta de estado» (was «Estado»).
  9. «Acerca de twb» (new): the hub's version and «Buscar actualizaciones», moved from «Máquinas».
  10. «Cuenta» (password login only, unchanged) and a red row «Cerrar sesión», which asks before it logs this device out.
- Every text that names a moved setting by its path (specs, the feature catalogue, the README, code comments) names its new section.

## Capabilities

### New Capabilities

- `settings-screen`: how «Ajustes» is laid out and navigated on a phone and on a computer, which sections it has, in which blocks and order, and the short value each row shows.

### Modified Capabilities

- `window-title`: the switch «Título de las ventanas a partir del primer prompt» lives in Ajustes › Claude Code instead of Ajustes › Máquinas.
- `account-auto-switch`: the per-machine switches and the two thresholds live in Ajustes › Claude Code.
- `claude-accounts`: «Añadir una cuenta de Claude» is in Ajustes › Claude Code; the requirement that names Ajustes › Máquinas in its title is renamed.
- `machine-stats`: the load's checkboxes and «Cada cuánto se lee» live in Ajustes › Apariencia.
- `status-api`: the tab that makes and revokes the status token is «Ruta de estado»; the requirement that names «Estado» in its title is renamed.

## Impact

- Layers: `web` (the settings screen, `Sheet`, icons, the back button, styles). `server` and `shared` only through a new pure module for the sections and their values (`shared/settings-sections.ts`), tested from `server`, and comments that name a moved path. `browser-extension` and `host-kit` are untouched: their texts name «Ajustes › Extensión», «Ajustes › Máquinas» for adding a machine and «Ajustes › Carpetas», which keep their place.
- Contracts: none. No HTTP route, websocket message, hub setting, preference or stored file changes; every setting keeps where it is saved (`HubSettings` or `prefs`).
- External services: none.
- Docs: `docs/FEATURES.md` (through `/ka:update-features`), `README.md`, and the «A new Settings section» workflow of `docs/dev-standards/web-standards.md`.

## Non-goals

- Changing what any setting does, its explanation text or where it is saved.
- An edge swipe of our own to go back: the system's back gesture already reaches the panel as the back button.
- Restyling the other sheets (connections, activity) or the dialogs.
- Changing «Ajustes» paths that keep their section («Máquinas» for adding a machine, «Carpetas», «Atajos», «Dictado», «Teclas», «Trello», «GitHub», «Extensión», «Notificaciones», «Automatizaciones», «Cuenta»).
