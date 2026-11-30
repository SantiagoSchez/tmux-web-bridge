# web standards

The conventions of the `web` layer (web/**). The principles in [base-standards.md](base-standards.md) apply first; this document adds what is specific to this layer. Keep it short and concrete: a rule here is something a reviewer can check, and something the code does not already show. What the manifests, the directory tree or the linter say is left out, where it cannot go stale.

## Stack

- UI: `preact` with `@preact/signals` for shared state and `preact/hooks` for local state. No router, store or component library.
- Terminal: `@xterm/xterm` and its `@xterm/addon-*` packages.
- Markdown in the file viewer: `marked` + `dompurify`, loaded with a dynamic `import()` the first time a Markdown file is shown.
- Build: `vite` with `@preact/preset-vite`. In dev, Vite proxies `/api` and `/ws` to the hub at `HUB_URL`. The hub serves the built panel.
- PWA: `web/public/manifest.webmanifest` and a hand-written service worker `web/public/sw.js` (plain JS, not bundled): Web Push, notification actions, no offline cache.
- Styling: one hand-written stylesheet, `web/src/styles.css`, with Catppuccin Frappé (dark) and Latte (light) as CSS custom properties. No CSS framework, preprocessor or CSS-in-JS.

## Structure

- `web/src/components/`: one PascalCase `.tsx` file per screen or feature (`Settings.tsx`, `Machines.tsx`, `TerminalView.tsx`, `Trello.tsx`…), which may hold several related components. `icons.tsx` holds the inline SVG icons; `Sheet.tsx` holds `Sheet`, the bottom sheet or centred card every dialog and side panel uses (a screen opened over another of the same flow, as in the file viewer, is a second `Sheet` marked `stacked`, with the one below `inert`, so the one below keeps its state and scroll; record the focused element when the screen opens, before the one below turns inert, and focus it again with `preventScroll` when the screen closes, as `FileViewerSheet` does); `Dialogs.tsx` holds the dialog renderer and the toasts.
- `web/src/*.ts`: camelCase modules with the non-visual logic and global signals (`state.ts`, `ws.ts`, `prefs.ts`…).
- `web/public/`: files served as is (fonts with their licences, icons, manifest, `sw.js`).
- Types and pure logic shared with the hub come from `shared/` (`../../shared/types`, `../../../shared/keybar`…), imported without a file extension.
- Named exports only; no default exports.

## Conventions

- Code, identifiers and comments are in English; every text the user sees is in Spanish (es-ES, `tú`), written inline in the JSX (there is no i18n catalogue). UI names are quoted with «» and menu paths written `Ajustes › Máquinas`. `index.html` is `lang="es"`.
- Payloads and messages exchanged with the hub use the types of `shared/types.ts` (`ClientMessage`, `ServerMessage`, `ActionOp`, `HubSettings`, `MachinesInfo`…); none is redeclared here.
- Shared state lives in module-level signals (`signal`, `computed`) exported from `state.ts`, `prefs.ts`, `router.ts` or the feature module that owns them; components read `.value` during render and re-render on change. Component-local state uses `useState`.
- `@preact/signals` skips the re-render of a component that reads a signal when its props have not changed, even when its parent re-renders. What has to redraw over time (a clock, an elapsed time) is a component that owns its own timer and state, as `RecClock` in `Mic.tsx`, never a tick in a parent that a child is expected to follow.
- Hub state signals (`hosts`, `hubSettings`, `machinesInfo`, `accountsInfo`…) are written by `ws.ts` when a `ServerMessage` arrives. A component may update one optimistically right before sending the change (as `KeybarSettings.tsx` does); the hub's broadcast then confirms it.
- One app websocket, `hub` in `ws.ts`, reconnects on its own and re-sends the view, the presence and the push endpoint. Tree actions use `hub.action<T>(hostId, op)`, which returns the result and shows a failure as an error toast; account actions use `hub.account(op)`; hub settings are changed with `hub.send({ t: 'settings', settings: { … } })`, with no reply, except one only the hub decides, which has its own message (`{ t: 'mute' }`, `{ t: 'unmute' }`; see the «A new hub setting» workflow of [server-standards.md](server-standards.md)). `hub.send` drops a message while the socket is not open: a control that shows its change before the hub confirms it checks `wsStatus` first, as the bell does.
- REST calls (`/api/*`) use `fetch`. Components call them through `api<T>(path, body?)` of `web/src/api.ts`: GET without a body, POST with a JSON one, and on a non-OK status an `Error` with the server's `error` text (and the whole answer as `data`). Never a local copy of it. Query strings are built with `URLSearchParams` or `encodeURIComponent`.
- Errors reach the user as toasts: `toast(err.message, 'error')`; confirmations as `toast('…')`. Questions and choices use the `dialog` signal (`prompt`, `confirm`, `menu`…), rendered by `Dialogs.tsx`; side panels use the `sheet` signal and the `Sheet` component.
- Per-device preferences live in `prefs` (`prefs.ts`), persisted to `localStorage` under `tmux-web-bridge:prefs` and changed with `setPref(key, value)`; settings every device shares belong to the hub (`HubSettings`). Every `localStorage` access is wrapped in `try`/`catch` (private mode).
- Routing is the hash: `#/`, `#/grid`, `#/h/<host>/w/<window>[/p/<pane>]` (tmux ids without `@`/`%`); navigate with `navigate()`, `openWindow()` and `goHome()` from `router.ts`, which keep Android's back button natural.
- A window is opened with `openWindow()`, even the one already open: on a computer it hands the terminal the keyboard (`terminalFocus` with `pane: null`), unless a `Sheet` is open. A new place that opens a window calls it and adds no `focus()` of its own; `navigate()` moves no focus.
- The pane a window works on is `paneOf(window, routePane)` of `state.ts` (the route's pane, else the active one, else the first); whatever acts on the open pane (the terminal, the scratchpads' paste) uses it instead of its own rule.
- Layout follows `isDesktop` (`prefs.ts`, `min-width: 900px`) in code and media queries in CSS (`max-width: 600px`, `hover`/`pointer`). Touch targets use `--tap` (44px).
- The window header (`.wv-head`) is a size container that cuts what overflows it, so it never widens the page. A button added to it must still fit, beside the others, in a 360 px header: give it a short form under the header's `@container (max-width: 560px)` (as the change buttons and the ± button have), or, if it may be left out, put it in `.wv-changes`, which gives up its room first. A button that does neither is cut off at the right edge, «⋯» first.
- CSS: colours, fonts, radius and safe areas come from the custom properties in `:root` (`var(--text)`, `var(--surface0)`, `var(--mono)`…), redefined for the light theme under `:root[data-theme='light']`, set by `theme.ts` (and by the inline script in `index.html` before first paint). Class names are kebab-case and set with `class`, never `className`. Inline `style` is for computed values only (positions, CSS variables such as `--per-row`).
- A row of the list that cuts text with «…» shows the whole of it on hover through `useHoverTip(key, render)` of `web/src/components/HoverTip.tsx` (after a short rest, mouse only, one tip at a time, mounted once in `App.tsx`), never a native `title`, which would show a second tooltip. `render` looks its data up again in the signals on every render, so the tip follows the hub and closes when what it describes is gone.
- Accessibility: icon-only buttons carry `aria-label` or `title`; decorative SVGs and glyphs are `aria-hidden="true"`; custom widgets set their `role` (`tablist`, `tab`, `tooltip`…); a glyph that carries meaning (the strip's `·2` of spare logins) is `aria-hidden` and its words go in a `visually-hidden` span next to it.
- HTML from content (rendered Markdown) is sanitised with DOMPurify before `dangerouslySetInnerHTML`; the only other uses are the hub's own QR SVG and that sanitised HTML.
- A `type="time"` or `type="number"` field fires `change` on every digit typed: keep its value in local state (`onInput`) and save it when the field loses focus (`onBlur`), as `QuietHoursSettings` and the thresholds of `AccountRotation.tsx` do, or the half-typed value is saved.
- A form for a task the hub launches later (an automation, a scheduled message) takes its launch fields from `web/src/components/LaunchFields.tsx`: `useLaunchFields` for the state, the folder choices and the value to save, `LaunchTargetFields` (name, machine, folder, prompt) and `LaunchOptionFields` (worktree, base branch, skipping permissions), with the form's own «when» between them.
- Fire-and-forget promises are marked with `void` (`void hub.action(…)`).
- Terminal link providers (`registerLinkProvider` in `TerminalView`) answer a tap synchronously: `linkAt()` asks every provider directly and opens the link inside the tap's gesture, so a new tab after an `await` would be blocked. Hub data a provider needs is read ahead (as `prefetchRefContext` does for every pane of the window when the terminal opens or its panes change); while that read is pending, the provider answers the mouse when it finishes, never with an early empty answer, because xterm keeps a row's answer while the mouse stays on it. A provider passes the screen cell where each link starts (`screenCell` of `web/src/fileLinks.ts`), and `TerminalView` resolves the link against the pane under it (`paneAt` of `shared/panes.ts`), not the selected one: the terminal shows the whole tmux window.
- OSC 8 hyperlinks go through `linkHandler.activate` of `createTerminal()`, with `allowNonHttpProtocols` on so that a file's path reaches it: the handler only dispatches on `hyperlinkTarget` of `shared/paths.ts` (a file opens in the viewer, a folder in the explorer, both from the pane under the link; `http:` or `https:` opens a new tab; anything else, null, opens nothing). The decision lives there, tested from `server`, not in the component: with that option on, its scheme check is the only protection against a `javascript:` target.
- Browsing a machine's folders and files is the explorer of `web/src/components/Explorer.tsx`: `openExplorer(origin, path)` opens it as a screen of the file viewer, and a picker embeds `useExplorer` and `Explorer` (as Ajustes › Carpetas and «Nueva carpeta» do). `useExplorer` takes the owner of the layer that holds it (the explorer's `FileScreen`, the `dialog` value, or the `sheet` value): its open preview is a layer of the back button of its own, in `explorerPreviews` of `web/src/fileViewer.ts`, which `closeTop()` closes before that owner (taking it out of the list at once, since the explorer drops it only on its next render), and Escape closes it first from a capture listener. Its layout follows its own width (a container query: two columns from 720 px), not `isDesktop`.
- A file's type (image, video, audio, PDF, Markdown, code, archive or a generic file) comes from `fileType` of `shared/file-types.ts`, by its name: the viewer's `fileKind` and the icons of `FileTypeIcon` (`icons.tsx`) both read it.
- The file viewer goes above the dialogs only when it is opened from one: `openFile` records `overDialog`, which `Overlays` (`App.tsx`) and `closeTop()` (`backButton.ts`) follow; otherwise a dialog opened by a shortcut (the quick note) shows over the viewer. A sheet the viewer opens over is `inert` while the viewer shows.
- Names are matched without accents or case through `fold` of `web/src/text.ts`.
- Heavy code a screen rarely needs is loaded with a dynamic `import()` (as `marked` and `dompurify` in `Files.tsx`) (to confirm).
- No formatter or linter is configured: match the surrounding style (2-space indent, single quotes, semicolons, trailing commas, long single lines).

## Forbidden patterns

- Redeclaring a hub payload or message type in `web/`: import it from `shared/types.ts`.
- Opening a second app websocket or posting raw JSON to `/ws`: go through `hub` (`action`, `account`, `send`).
- Reimplementing logic the hub also runs (sanitising settings, keybar sequences, folder names, worktree names, copy clean-up): use the `shared/` module.
- A global store, context provider or state library for shared state: use a module-level signal.
- Keeping a setting every device should share in `localStorage`, or a per-device one in `HubSettings`.
- Hard-coded colours outside `:root`: add or reuse a custom property so both themes follow (to confirm: a couple of hard-coded shadows and one `#fff` remain).
- `className`, CSS-in-JS, or a stylesheet per component: use `class` and `styles.css`.
- `dangerouslySetInnerHTML` with content that has not gone through DOMPurify.
- Showing a machine's HTML file other than from its page address (`LoadedFile.page`) in an iframe with `sandbox="allow-scripts"`: never `allow-same-origin`, never its text in the panel's own document.
- `window.alert`/`confirm`/`prompt`: use `toast()` and the `dialog` signal.
- A second folder or file browser: use the explorer (`Explorer.tsx`).
- English text in the UI, or Spanish in identifiers and comments.

## Testing

- The levels this layer tests at and where each kind of test lives, following [testing-standards.md](testing-standards.md).
- The test, typecheck and lint commands are configured in `.claude/ka.json` and listed in the «Run tests, typecheck and lint» step of [the mandatory steps](../../.claude/rules/ka-mandatory-steps.md); never copy them here, where they would go stale.
- `web` has no test runner and no tests: the typecheck is its only automated check, and `pnpm typecheck` and `pnpm test` (for the logic it shares) pass before every push.
- Pure logic the panel needs and that deserves a test lives in `shared/` and is tested from `server/src/<module>.test.ts` (`copy.ts`, `typing.ts`, `keybar.ts`, `paths.ts`, `refs.ts`, `panes.ts`, `stale-cache.ts`, `shortcuts.ts` (the panel's configurable shortcuts and the dictation's), `dictation.ts` (what the dictation shortcut does in each recording mode), `window-details.ts` and `tip-position.ts` (what the list's hover tip shows and where), `change-progress.ts` (how an OpenSpec change of a pane's repository is written in the list, the cards, the tip and the window header, its task count with the percentage done, or the percentage alone in a narrow window header), `rotation.ts` (the automatic account switch's settings and decision), `file-types.ts` (a file's type by its name)).
- A UI change is checked by hand in a browser against a running hub (`vite` dev server proxying to `HUB_URL`), on a phone-sized viewport as well as a wide one. A hub started for that with a `local` machine runs tmux on this machine: isolate it as [testing-standards.md](testing-standards.md) says, or it drives the user's real tmux server.

## Common workflows

- **A new tree action in a menu**: `shared/types.ts` (`ActionOp`) and `server/src/actions.ts` (see [server-standards.md](server-standards.md)), then `web/src/menus.ts` (or the component) calling `hub.action(host.id, { op: … })`.
- **A new hub setting with its control**: `shared/types.ts` and `server/src/settings.ts` (see [server-standards.md](server-standards.md)), then the control in the section component of `web/src/components/Settings.tsx` (or its own file), reading `hubSettings.value` and writing with `hub.send({ t: 'settings', settings: { … } })`.
- **A new per-device preference**: `web/src/prefs.ts` (a documented field of `Prefs` and its value in `DEFAULTS`), and the control in `DeviceSettings` of `web/src/components/Settings.tsx` using `setPref`.
- **A new configurable shortcut**: its id in `PANEL_SHORTCUT_IDS` of `shared/shortcuts.ts` (which gives `PanelShortcutId` and the order Ajustes › Atajos lists them in) and its entry in `PANEL_SHORTCUTS` (label, Mac and other defaults) and its action in `bindShortcuts` of `web/src/shortcuts.ts` through `matchesShortcut(e, shortcutOf(id))`. Ajustes › Atajos lists it on its own; a title that names it uses `shortcutLabel(id)`.
- **A new Settings section**: `web/src/state.ts` (`SettingsTab`), `web/src/components/Settings.tsx` (`SECTIONS` and the `SettingsSection` switch), and the section component in `web/src/components/<Feature>.tsx`; styles in `web/src/styles.css`.
- **A screen fed by a new REST endpoint**: the route and types on the server (see [server-standards.md](server-standards.md)), then `web/src/components/<Feature>.tsx` calling it through `api<T>()` (`web/src/api.ts`) and its styles in `web/src/styles.css`.
- **New hub state shown live**: a `ServerMessage` variant and its broadcast on the server, then a signal in `web/src/state.ts`, its `case` in `web/src/ws.ts`, and the component that reads it.
- **A new dialog or sheet**: a `Dialog` variant in `web/src/state.ts` rendered in `web/src/components/Dialogs.tsx`, or a value of the `sheet` signal in `web/src/state.ts` with its component mounted in `web/src/components/App.tsx`.
- **A new drawer or layer over the page on phones**: a drawer from a screen edge is an `EdgeDrawer` of `web/src/components/Drawer.tsx`, with the other edge's open signal as `other`; every layer's open signal is counted in `layers()` and closed in `closeTop()` of `web/src/backButton.ts`, so the back button closes it instead of leaving the page.
- **A new icon**: an `Icon…` component in `web/src/components/icons.tsx` (24px grid, `currentColor`, `aria-hidden`).
- **A new kind of terminal link**: the detection as pure logic in `shared/` (as `paths.ts` and `refs.ts`), tested from `server/src/<module>.test.ts`; a provider in `web/src/<kind>Links.ts` reading rows with `readRow` of `web/src/fileLinks.ts`; and its registration in `createTerminal()` of `web/src/components/TerminalView.tsx`, with the drag guard the other links use.
