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
  |    any case with unsaved file tab -> wait until none, then the rules above
```

## Decisions

### D1. The shell is served with no-store, the rest keeps its policy

**Context.** `no-cache` lets a browser keep the shell and requires it to revalidate before use, but Chrome reuses a cached page without revalidating when it restores one (session restore, an installed app reopening its page), and only `no-store` excludes a response from that. **Decision.** `index.html`, `sw.js` and `manifest.webmanifest` get `no-store`; `/assets/` keeps `public, max-age=31536000, immutable`; every other file of `web/dist` (fonts, icons) keeps `no-cache`. The choice is a pure function `webCacheControl(path)` in a new module `server/src/web-cache.ts`, taking the file's path relative to `web/dist`, tested in `server/src/web-cache.test.ts`; `setHeaders` in `index.ts` only calls it. **Consequences.** The shell (about 1 KB) and the manifest are downloaded on every load; nothing else changes. `no-store` keeps a page out of Chrome's back/forward cache, which the panel never used: its open websocket already excludes it.

Alternatives: `no-store` for every non-hashed file, which would download the fonts on every load for no gain; a versioned query string on the shell, which the installed app's fixed `start_url` cannot carry.

### D2. A build is the set of hashed files its shell names

**Context.** The panel must tell its own build from the hub's. The hub's `VERSION` does not change for a branch deployed for a trial, and a build id injected by Vite would need a plugin and a file the hub reads. **Decision.** A build is identified by the set of `/assets/…` paths its shell references in `src` and `href` attributes. `builtFiles(html)` in a new `shared/panel-build.ts` extracts them; the panel takes its own set from its document when its entry module first runs (`document.documentElement.outerHTML`, before any dynamic import adds a link), and the hub's from the page it fetches. Both go through the same function. **Consequences.** No build step, no hub code and no protocol change; a styles-only change is caught because the stylesheet's name is in the set. A page with no `/assets/` path (the Vite dev server, an error page) gives an empty set, which never counts as another build.

### D3. The decision is pure logic in shared/

**Decision.** `shared/panel-build.ts` also holds `otherBuild(own, served)` (true only when `served` is not empty and the two sets differ), `buildKey(files)` (the sorted paths joined, used to remember a build), `reloadFor(own, served, reloadedFor)` (the key of the served build to reload for, or null when the build is the same, unknown or already reloaded for: the loop guard of D5) and `reloadWhen({ first, hidden, edited })` returning `'now'`, `'when-hidden'` or `'when-saved'`. They are tested in `server/src/panel-build.test.ts`, with shells shaped like Vite's output. **Consequences.** The web module only gathers inputs and acts on the answer; the rules the spec states are covered by tests although `web` has none.

### D4. The check follows `wsStatus`, in a web module of its own

**Context.** `ws.ts` is imported by `windowTabs.ts`-dependent modules; importing `windowTabs.ts` (for `editedTabs`) from `ws.ts` risks an import cycle. **Decision.** A new `web/src/panelBuild.ts`, imported by `main.tsx` before `render`, snapshots its own build at import, and runs the check from an `effect` on `wsStatus` each time it becomes `'open'`; the first such time is the first connection. The fetch is `fetch('/', { cache: 'no-store' })` with a timeout; a non-OK answer or an error ends the check. A pending reload is kept in the module (the served key); a `visibilitychange` listener and an `effect` on `editedTabs` run it when the conditions of `reloadWhen` are met. A later check whose served page names built files but gives no build to reload for (the page's own build again, or one already reloaded for) drops the pending reload; one that cannot say (no built file, a failed request) keeps it. `ws.ts` does not change.

### D5. The loop guard lives in sessionStorage

**Decision.** Before reloading, the panel writes the served build's key under `tmux-web-bridge:reloaded-for` in `sessionStorage`, and it never reloads when that key equals the served one. `sessionStorage` belongs to the tab and survives its reloads, so a browser that hands back the old copy again stops after one try, and a later, different build still gets its own reload. Access is wrapped in `try`/`catch`; when storage is unavailable the panel does not reload at all, since it could not stop a loop.

## Risks / Trade-offs

- [A reload while the owner types in the composer] → On a first connection the page has just loaded; later, the reload waits for the page to go to the background. The composer's drafts are kept on the device anyway (`tmux-web-bridge:drafts`).
- [The stale phone of Issue #176 keeps its old code] → One manual clear of Chrome's cached files, written in the changelog entry; afterwards D1 and the check keep it current.
- [Vite changes the shape of its shell] → `builtFiles` reads any `src`/`href` under `/assets/`; a shell with none disables the check instead of reloading.
- [Bootstrap change] → `main.tsx` imports a new module and `index.ts` changes the static registration: the tasks include a boot smoke test of the hub, which checks the headers on its answers, and a check in a browser of the reload against a hub whose build changes.

## Migration Plan

Nothing to migrate. The fix reaches a device on its first load of the new build; rolling back the release restores the previous headers and removes the check.
