# Design

## Context

See proposal.md (Why) for the failure. Today `server/src/index.ts` registers `@fastify/static` on `web/dist` with a `setHeaders` that sends `public, max-age=31536000, immutable` for paths under `/assets/` and `no-cache` for everything else, the shell included. The service worker (`web/public/sw.js`) has no fetch handler and no cache, so the HTTP cache of the browser is the only place a stale shell can come from. The panel's websocket (`hub` in `web/src/ws.ts`) reconnects on its own and reports its state in the `wsStatus` signal of `web/src/state.ts`; a hub restart, which every deploy causes, closes it and a new connection opens. The `web` layer has no test runner: logic worth a test lives in `shared/` and is tested from `server/src`.

Vite writes the shell `web/dist/index.html` with one `<script type="module" src="/assets/index-<hash>.js">`, one `<link rel="stylesheet" href="/assets/index-<hash>.css">` and possibly `<link rel="modulepreload" href="/assets/…">` tags. Any change to the panel's code or styles changes at least one of those names.

## Goals / Non-Goals

**Goals:**

- No browser can bring back a shell the hub no longer serves, from the next load on.
- A panel already running another build (an old copy restored before this fix reached it, a tab left open across a deploy) replaces itself with the hub's build without losing unsaved work.

**Non-Goals:**

- Fixing a phone that already holds the stale copy without a manual clear: its old code has no check (proposal, Impact).
- Any change to the websocket protocol or the shared types.

## Flow

```
browser                                   hub
  | GET /  (restored or fresh load)          |
  |<-- index.html  Cache-Control: no-store --|   (from now on never reused)
  | panel boots: own = /assets/ names of its own page
  | ws /ws opens  -> wsStatus 'open'         |
  | GET /  cache: 'no-store'                 |
  |<-- index.html of the build served now ---|
  | served = /assets/ names of that page
  | served empty or request failed -> nothing
  | served == own -> nothing
  | served != own and not already reloaded for served:
  |    first connection since load   -> reload now
  |    later connection, page hidden -> reload now
  |    later connection, page shown  -> reload on next 'visibilitychange' to hidden
  |    anything the owner would lose (D6) -> wait until none, then the rules above
```

## Decisions

### D1. The shell is served with no-store, the rest keeps its policy

**Context.** `no-cache` lets a browser keep the shell and requires it to revalidate before use, but Chrome reuses a cached page without revalidating when it restores one (session restore, an installed app reopening its page), and only `no-store` excludes a response from that. **Decision.** `index.html`, `sw.js` and `manifest.webmanifest` get `no-store`; `/assets/` keeps `public, max-age=31536000, immutable`; every other file of `web/dist` (fonts, icons) keeps `no-cache`. The choice is a pure function `webCacheControl(path)` in a new module `server/src/web-cache.ts`, taking the file's path relative to `web/dist`, tested in `server/src/web-cache.test.ts`; `setHeaders` in `index.ts` only calls it. **Consequences.** The shell (about 1 KB) and the manifest are downloaded on every load; nothing else changes. `no-store` keeps a page out of Chrome's back/forward cache, which the panel never used: its open websocket already excludes it.

Alternatives: `no-store` for every non-hashed file, which would download the fonts on every load for no gain; a versioned query string on the shell, which the installed app's fixed `start_url` cannot carry.

### D2. A build is the set of hashed files its shell names

**Context.** The panel must tell its own build from the hub's. The hub's `VERSION` does not change for a branch deployed for a trial, and a build id injected by Vite would need a plugin and a file the hub reads. **Decision.** A build is identified by the set of `/assets/…` paths its shell references in `src` and `href` attributes. `builtFiles(html)` in a new `shared/panel-build.ts` extracts them; the panel takes its own set from its document when its entry module first runs (`document.documentElement.outerHTML`, before any dynamic import adds a link), and the hub's from the page it fetches. Both go through the same function. **Consequences.** No build step, no hub code and no protocol change; a styles-only change is caught because the stylesheet's name is in the set. A page with no `/assets/` path (the Vite dev server, an error page) gives an empty set, which never counts as another build.

### D3. The decision is pure logic in shared/

**Decision.** `shared/panel-build.ts` also holds `otherBuild(own, served)` (true only when `served` is not empty and the two sets differ), `buildKey(files)` (the sorted paths joined, used to remember a build), `reloadFor(own, served, reloadedFor)` (the key of the served build to reload for, or null when the build is the same, unknown or already reloaded for: the loop guard of D5) and `reloadWhen({ first, hidden, unsaved })` returning `'now'`, `'when-hidden'` or `'when-saved'`, where `unsaved` says the owner has something to lose (D6). They are tested in `server/src/panel-build.test.ts`, with shells shaped like Vite's output. **Consequences.** The web module only gathers inputs and acts on the answer; the rules the spec states are covered by tests although `web` has none.

### D4. The check follows `wsStatus`, in a web module of its own

**Context.** `ws.ts` is imported by `windowTabs.ts`-dependent modules; importing `windowTabs.ts` (for `editedTabs`) from `ws.ts` risks an import cycle. **Decision.** A new `web/src/panelBuild.ts`, imported by `main.tsx` before `render`, snapshots its own build at import, and runs the check from an `effect` on `wsStatus` each time it becomes `'open'`; the first such time is the first connection. The fetch is `fetch('/', { cache: 'no-store' })` with a timeout; a non-OK answer or an error ends the check. A pending reload is kept in the module (the served key); a `visibilitychange` listener, a `focusout` listener and an `effect` on the signals of D6 run it when the conditions of `reloadWhen` are met. A later check whose served page names built files but gives no build to reload for (the page's own build again, or one already reloaded for) drops the pending reload; one that cannot say (no built file, a failed request) keeps it. `ws.ts` does not change.

### D5. The loop guard lives in sessionStorage

**Decision.** Before reloading, the panel writes the served build's key under `tmux-web-bridge:reloaded-for` in `sessionStorage`, and it never reloads when that key equals the served one. Only the last build reloaded for is kept: `sessionStorage` belongs to the tab and survives its reloads, so a browser that hands back the old copy again stops after one try, and any other build, a later one or an earlier one the hub went back to (a branch trial put back on the release), gets its own reload. A loop would need the hub's page to alternate between two builds on every check, which only a hub alternating its deploys does. Access is wrapped in `try`/`catch`; when storage is unavailable the panel does not reload at all, since it could not stop a loop.

### D6. Dialogs, panels and text fields hold the reload like unsaved files

**Context.** Besides a file tab with unsaved changes, work in flight (a dictation, an upload, the files being picked) and text the owner is typing in a dialog (a prompt, «Programar mensaje», a task's launch fields), in Ajustes or in a scratchpad note has no draft and would be lost by a reload. **Decision.** The web module computes `unsaved` as: `editedTabs` not empty, or `dialog`, `sheet` or `taskLayer` (`web/src/state.ts`) not null, or `document.activeElement` a text field (`textarea`, a text-like `input`, `select` or a `contenteditable` element) that is neither the composer (`.composer-input`) nor the terminal's own input (`.term-input`, xterm's `.xterm-helper-textarea`). Work in flight holds it too: `dictating` (`web/src/dictation.ts`) not null, recording or waiting for its text; `uploading` (`web/src/upload.ts`), the count of files on their way, above 0; and `pickingFiles` (`web/src/upload.ts`), set when 📎 opens the file picker, which on a phone sends the page to the background, and cleared when the picker gives its answer (`change` or `cancel`) or the page comes back to the front. On `change` it is cleared only after `uploadFiles` has counted the files in `uploading`: Android can hand the files over with the page still in the background, and a moment with neither set would let the reload cut the upload. An `effect` on those signals and a `focusout` listener settle a pending reload when they change. **Consequences.** A dialog left open holds the reload until it closes; the composer and the terminal never hold it, since nothing typed there is lost. The rule of what holds stays out of `shared/`: it reads the DOM and the panel's signals, and `reloadWhen` takes only its result.

The window tabs themselves live in memory and a reload closes them; the owner accepted that for a reload after a hub update (nothing unsaved is lost), and keeping them across reloads is Issue #179.

Alternatives: a draft for every field (much wider than this fix); holding on any focused element (the composer or the terminal's input would hold the reload on a phone for good).

## Risks / Trade-offs

- [A reload while the owner types in the composer] → On a first connection the page has just loaded; later, the reload waits for the page to go to the background. The composer is left out of D6 on purpose: its drafts are kept on the device (`tmux-web-bridge:drafts`), and on a phone it often keeps the focus, which would hold the reload for good.
- [A scratchpad note saved on blur] → The note's save is a request started on `focusout`; a reload right after it, with the page already in the background, could cut it. The focus usually leaves a note while the page is in front, where the reload waits for the background anyway.
- [The stale phone of Issue #176 keeps its old code] → One manual clear of Chrome's cached files, written in the changelog entry; afterwards D1 and the check keep it current.
- [Vite changes the shape of its shell] → `builtFiles` reads any `src`/`href` under `/assets/`; a shell with none disables the check instead of reloading.
- [Bootstrap change] → `main.tsx` imports a new module and `index.ts` changes the static registration: the tasks include a boot smoke test of the hub, which checks the headers on its answers, and a check in a browser of the reload against a hub whose build changes.

## Migration Plan

Nothing to migrate. The fix reaches a device on its first load of the new build; rolling back the release restores the previous headers and removes the check.
