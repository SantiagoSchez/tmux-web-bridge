# Design

## Context

See proposal.md for the motivation. Today «Abrir carpeta» is one button of the file viewer (`RevealButton` in `web/src/components/Files.tsx`), with two paths:

- **On the file's machine**: `POST /api/files/reveal` (`server/src/index.ts`) finds the path with `locateFile`, which goes through `statHostFile` and throws `FileError('Es una carpeta', 409, <whole path>)` for a folder, then `revealHostFile` (`server/src/files.ts`) runs `open -R <path>` on macOS, or `xdg-open <parent>` on Linux in the graphical session read from systemd.
- **On the panel's computer**: when the twb extension said at load that its helper answers (`localFolders` of `web/src/localFolder.ts`), the panel posts `{ twb: 'panel', type: 'reveal', id, path, home? }`; `browser-extension/src/panel.ts` checks it with `isPanelToExt` (`shared/local-folder.ts`), rebuilds `{ path, home }` and sends it to the service worker, which calls the kit's helper `host-kit/twb-native-host.sh`. The helper maps the path under the local home, checks it exists, and runs `open -R` on macOS or `xdg-open <parent>` on Linux. The panel needs the whole path for it: a path that does not start with `/` is first resolved with `probeFile` (`GET /api/files?probe=1`), which, for a folder, fails with the same 409 carrying `dir`.

The tree's rows (`FolderRow`, `FileRow` in `web/src/components/ProjectTree.tsx`) know their path as `absolutePath(project, rel)`, absolute or `~/…`. The explorer tab (`ExplorerView` in `web/src/components/Explorer.tsx`) knows the folder shown as `x.at.path`, absolute or `~/…`, and its `TabPage` has an `actions` slot. A folder row already has a hover-only button, «Nuevo fichero» (`.ptree-new`), which touch screens show always.

## Goals / Non-Goals

**Goals:**

- One reveal on the panel, shared by the viewer, the tree and the explorer tab, so the choice of computer, the messages and the errors stay the same everywhere.
- Additive contracts: the viewer's current calls, an older extension and an older helper keep working.

**Non-Goals:**

- Telling the owner that an older helper opened the folder above instead of the folder itself.

## Decisions

### D1. One `open` flag on the existing reveal contracts, not a new route or message

**Context.** The explorer tab needs «open this folder itself»; the tree needs «show this entry in the folder above», which for a file is what exists and for a folder is the same gesture (`open -R`, or the parent on Linux).

**Decision.** `FileRef` as the body of `POST /api/files/reveal` and `LocalRevealRequest` gain an optional `open?: boolean`. With `open: true` and a folder, the folder opens itself (macOS `open <folder>`, Linux `xdg-open <folder>`); without it, or for a file, the entry shows in its containing folder as today. The body type becomes `FileReveal = FileRef & { open?: boolean }` in `shared/types.ts`, so `/api/files/page` and `/api/files/save` keep their `FileRef` unchanged. `isPanelToExt` accepts `open` only as a boolean or absent.

**Alternatives.** A new route (`/api/files/open-folder`) and a new helper message type (`open`): an older helper answers «no sabe hacer "open"» and the press fails on every computer until the kit updates. A flag degrades instead: an older helper or extension ignores it and shows the folder selected in its parent.

**Consequences.** The flag has to cross four hops (panel → `panel.ts` → service worker → helper); `panel.ts` rebuilds the request field by field today, so it must carry `open` explicitly. The service worker spreads `msg.req` and needs no change.

### D2. The hub reveals a folder by taking the whole path `statHostFile` already reports

**Decision.** `/api/files/reveal` keeps `locateFile`; when it throws a `FileError` with `dir`, the route takes that whole path. It then calls `revealHostFile(host, path, { open })` with the body's `open`. `revealHostFile`'s script decides on the machine, as the kit's helper does: it opens the path itself only when `open` is asked and the path is a folder (`[ -d "$p" ]`), and not a package on macOS (D6); otherwise it shows it as today, `open -R "$p"` on macOS, `xdg-open "${p%/*}"` on Linux. The rule lives in the module, where `server/src/files.test.ts` runs it, not in the untested route.

**Alternatives.** A second locate for folders (`resolvePath` plus a `-d` test): a copy of what `statHostFile` already does, against the server standards' rule that a path relative to a window is resolved as `/api/files` does.

### D3. The panel's reveal moves to `web/src/reveal.ts`

**Decision.** `revealEntry(origin, path, { open?, whole? })` in a new module `web/src/reveal.ts` chooses the computer from `localFolders`, gets the whole path (`whole` when the caller has it, as the viewer does once the hub sent the file; the path as is when it starts with `/`; otherwise from the hub's probe, `GET /api/files?probe=1` through `api`, taking the `dir` of its refusal for a folder; not `probeFile` of `Files.tsx`, which would make the two modules import each other), calls `revealHere` or `/api/files/reveal`, and resolves with the confirmation text («Carpeta abierta en <máquina>», «Carpeta abierta en este ordenador (<nombre>)»). The viewer's `RevealButton` becomes a caller of it, and so do the tree's buttons and the explorer tab's. The callers show the toast.

**Alternatives.** Exporting the helpers from `Files.tsx`, which already holds the viewer, the diff and «Ficheros cambiados»: the tree and the explorer would import a component file for non-visual logic.

### D4. The tree's button shows only with a hovering fine pointer, and stays out of the tab order elsewhere

**Decision.** Each row gets an icon button `.ptree-reveal` beside its name: for a folder, after «Nuevo fichero» inside `.ptree-folder`; for a file, the row becomes a `.ptree-file` flex container holding the existing row button and the new one (siblings, never nested). The CSS hides it with `display: none` by default and shows it only under `@media (hover: hover) and (pointer: fine)`, at opacity 0 until the row is hovered or holds the focus (`:hover`, `:focus-within`), as `.ptree-new` does with a mouse. `display: none` keeps it out of the tab order and of screen readers on touch screens. Its `aria-label` and `title` are «Mostrar <nombre> en su carpeta». A new icon, `IconReveal` (a folder with an arrow), in `icons.tsx`. While its reveal is in flight the button is disabled.

**Alternatives.** Opacity alone on touch screens (as `.ptree-new`), which would leave an invisible tap target on every row.

### D5. The explorer tab's button sits in the tab's actions and uses the folder shown

**Decision.** `ExplorerView` passes an «Abrir carpeta» button as `TabPage`'s `actions`, which calls `revealEntry(tab.origin, x.at.path, { open: true })`, disabled while no listing has arrived and while the reveal is in flight. The folder pickers embed `Explorer` without `ExplorerView`, so they get no button.

### D6. On macOS, a folder whose name has an extension is never opened itself

**Context.** On macOS, `open <path>` acts as a double click. A package (`Foo.app`, `Shop.xcodeproj`, `Fotos.photoslibrary`, `.rtfd`) is a folder to `[ -d ]` and to the explorer, but `open` launches its application. Found by the adversarial review before the pull request.

**Decision.** On macOS, both the hub's script and the kit's helper treat a folder whose last part has an extension (`*.*`, not starting with `.`) as a package: `open: true` shows it selected in the folder above (`open -R`) instead of opening it. Linux has no packages and keeps opening the folder.

**Alternatives.** Asking macOS whether the folder is a package (`mdls`, Launch Services): precise, but it cannot be tested off a Mac, and the owner chose the name rule. A plain folder with a dot in its name (`v1.2`) is shown selected instead of opened: a mild cost, never an application launched.

### Flow

```
tree row / explorer tab / viewer
  └─ revealEntry(origin, path, { open })            web/src/reveal.ts
       ├─ localFolders !== null (extension's helper answers here)
       │    ├─ path not absolute → GET /api/files?probe=1 → { path } or 409 { dir }
       │    └─ window.postMessage { twb:'panel', type:'reveal', id, path, home?, open? }
       │         → panel.ts (isPanelToExt) → chrome.runtime.sendMessage { type:'reveal', req }
       │         → background.ts → sendNativeMessage { type:'reveal', path, home?, open? }
       │         → twb-native-host.sh: open [-R] / xdg-open <folder|parent> (a Mac package: -R)
       │         ← { ok, machine } | { ok:false, error } ← revealed { id, result }
       └─ otherwise
            └─ POST /api/files/reveal { host, window?, pane?, path, open? }
                 → locateFile (file, or FileError with dir → folder)
                 → revealHostFile(host, path, { open }) over SSH: open only a folder, never a Mac package
                 ← { ok: true } | { error } (404, 409 no graphical session or no xdg-open)
```

## Risks / Trade-offs

- [An older helper or an older extension ignores `open`, so the explorer tab shows the folder selected in its parent instead of opening it] → The kit updates with each release and the extension's update badge already asks for a reload; the spec scenarios assume both are current. Noted in the changelog entry.
- [`(hover: hover) and (pointer: fine)` hides the button on a touch laptop whose primary pointer is the screen] → Such a device shows the viewer's and the explorer tab's buttons, as the phone does.
- [A folder row now shows two buttons under the mouse, narrowing the name] → Both are 28 px; the name already cuts with «…» and shows whole in its hover tip.

## Migration Plan

Nothing to migrate. The hub's part deploys with the release; the helper reaches each computer with its kit update; the extension with its reload. Rolling back is reverting the release: the flag is optional on every side.
