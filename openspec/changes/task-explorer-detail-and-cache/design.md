# Design

## Context

See proposal.md for the motivation. The explorer (`web/src/components/TaskExplorer.tsx`) has three steps in `taskLayer` (`web/src/state.ts`): the grid (`Places`), the columns (`PlaceItems`) and the form (`TaskForm`). `web/src/backButton.ts` counts and closes them. Each step reads the hub on every mount:

- `GET /api/trello/boards` and `GET /api/github/repos` for the grid.
- `GET /api/trello/boards/:id` (lists with their open cards, each card's whole `desc`) and `GET /api/github/repos/:owner/:repo/issues` (open issues, `body` cut at 1000 characters) for the columns.

The hub reads Trello and GitHub through `TrelloService.call` and `GitHubService.call`, with a 15 s timeout, mapping 401 to a setup error and 404 to a not-found error. Routes answer errors through `itemError` (`workItemError`).

The «Tareas» layout has no `desktop`/`mobile` class (web standards), so `.layout.desktop .sheet.trello-sheet { max-width: 640px }` never reaches the form, which fills the screen. The grid's tiles are `minmax(150px, 1fr)` with `overflow-wrap: anywhere` on the name, which breaks inside words.

Markdown is rendered only by the file viewer: `renderMarkdown` and `Markdown` in `web/src/components/Files.tsx` (marked + DOMPurify, loaded on first use, links opened apart).

`shared/stale-cache.ts` already keeps values in memory with a lifetime (terminal links). It holds no persistence and no account, so the explorer cannot use it as is.

## Goals / Non-Goals

**Goals:**

- One detail payload for both origins, so the panel has one detail step.
- The cache's decisions (what to show, whether to read again, what to drop) as pure logic in `shared/`, tested from `server/`, since `web` has no test runner.

**Non-Goals:**

- Sharing the cache with the hub's own in-memory reads, or invalidating it when a task moves a card.

## Decisions

### D1. Names break at word boundaries and after separators

The tiles become `minmax(200px, 1fr)`. The name uses `overflow-wrap: break-word`, which breaks a word only when it alone does not fit a line. A `<wbr>` follows each `/`, `-`, `.` and `_`, so `acme/tmux-web-bridge` breaks into `acme/`, `tmux-`, `web-`, `bridge`. Where the breaks go is a pure function, `nameBreaks(name): string[]` in `shared/task-explorer.ts`, which splits after each separator. It is tested; the component joins the parts with `<wbr>`. The hint line is two spans with `white-space: nowrap`: «Privado» and «Actualizado hace 26 d» each stay whole, and the line breaks only at the « · » between them.

Alternative considered: `hyphens: auto`. It depends on the browser's dictionaries for `lang="es"` and cuts repository names, which are not Spanish words.

### D2. The form and the detail take the grid's width through media queries

`TaskForm`'s `Sheet` gets the class `task-form-sheet`, and the detail's `item-detail-sheet`. Under `@media (min-width: 900px)`, both get `max-width: 960px`, as `.places-sheet` has. The rule is a media query, as the web standards ask for the «Tareas» view. It also reaches the form of an Inbox task opened from the board, which is the same component, in the same view, with the same bug.

### D3. The cache lives in localStorage, decided in `shared/explorer-cache.ts`

The owner chose a cache in each device's browser that expires after one hour (issue #157). It goes under its own key, `tmux-web-bridge:explorer`, not in `prefs`: it is data read from elsewhere, can grow to hundreds of kilobytes, and must not be rewritten with every preference change.

Its shape:

```ts
interface ExplorerCacheData {
  version: 1;
  // key: 'places:trello' | 'places:github' | a place key ('trello:<board id>', 'github:<owner/name>')
  entries: Record<string, { at: number; account: string; value: unknown }>;
}
```

`shared/explorer-cache.ts` holds the logic, with no storage access:

- `readExplorerCache(raw: unknown): ExplorerCacheData`. It validates what `localStorage` gave and drops it whole for another version or a broken shape. Each entry is kept only with a numeric `at`, a string `account` and an array `value`.
- `cachedEntry(data, key, account, now, isValue): { value, at, stale } | null`. It returns null for a missing entry, one read with another account, or one whose value `isValue` refuses. `stale` is true past `EXPLORER_CACHE_TTL` (one hour).
- Guards `isBoards`, `isRepos`, `isLists` and `isIssues` narrow a kept value to `TrelloBoard[]`, `GitHubRepo[]`, `TrelloList[]` or `GitHubIssueSummary[]`. They check the fields the explorer reads, so a value from `localStorage` reaches the components narrowed, never through a cast (base standards, principle 4).
- `withEntry(data, key, account, value, now): ExplorerCacheData`. It writes the entry and keeps at most `EXPLORER_CACHE_PLACES` (30) place entries, dropping the oldest read. The two `places:` entries are never dropped.

`web/src/explorerCache.ts` reads and writes the key inside `try`/`catch`, as the web standards ask. When `setItem` throws (the quota), it keeps only the two `places:` entries and the one being written, and tries once more. If that fails too, it gives up without a toast: the explorer still works without its cache.

The account is the `member` of `TrelloInfo` and the `user` of `GitHubInfo`, which the explorer already reads. `explorerAccount(data, origin, answer)` of `shared/explorer-cache.ts` decides whose kept values show:

- The info named an account: that one. Values kept with another are not shown, and are read again.
- The info has not answered yet: none, and nothing kept shows. Another device may have changed the account, and the hub answers its info from memory or with one request.
- The info answered that the account is set up but could not name it (Trello or GitHub did not answer the hub): the account of the entry of that origin read last on this device. That is the case the cache is for: the source is down, and what the device read stays, with the reading's error over it.
- No account is set up: none.

A failed request for GitHub's info (the hub itself did not answer) counts as the third case. Trello's info is loaded by `TrelloSettings.tsx`, which leaves `trelloInfo` as it was on such a failure; the explorer does not change that.

Logging out (`logout()` of `web/src/auth.ts`) drops the key with `forgetExplorer()` of `web/src/explorerCache.ts`: it holds titles and descriptions of private boards and repositories, and a shared computer must not keep them. An expired session (`signedOut()`) is not a logout and keeps it.

A card's description and an issue's body are cut to 300 characters before they are kept. The columns show only their first line (`summary`, 240 characters), and the detail reads the whole text again. That keeps a large board to tens of kilobytes.

Alternative considered: `StaleCache` of `shared/stale-cache.ts`. It is in memory only, so a reload of the page would lose everything, and it has no notion of account. Alternative considered: IndexedDB. It is asynchronous and heavier, and the data is small once cut.

### D4. One hook reads through the cache: show at once, then read again when stale or asked

A hook in `TaskExplorer.tsx`, `useKept<T>(key, account, load, isValue, slim)`, returns `{ value, at, error, reload, loading }`. `isValue` is the guard of D3 for what is read back, and `slim` cuts the descriptions before they are kept:

- It shows the kept entry at once when `cachedEntry` gives one.
- It calls `load()` when there is none or it is `stale`. On success it writes with `withEntry` and shows the new value and `at`.
- On a failure it keeps the value and sets `error`. With no value, the step shows the error as today.
- `reload()` (the «Volver a leer» button) calls `load()` whatever the age.

`Places` uses it twice (`places:trello`, `places:github`) and `PlaceItems` once, keyed by the place. The age line under the search («Leído hace 10 min», or «No se ha podido volver a leer: <reason>») uses `ago()` of `web/src/time.ts`. The grid gets the «Volver a leer» button (`IconReload`) as the `Sheet`'s `action`, so it sits at the right of the title. The columns keep theirs beside the search.

### D5. Two detail routes answer one shared type

```ts
/** A card or an issue whole, for the explorer's detail (GET /api/trello/cards/:id/detail, GET /api/github/repos/:owner/:repo/issues/:number/detail). */
export interface WorkItemDetail {
  /** Its whole description, in Markdown. */
  body: string;
  /** Oldest first, at most 100. */
  comments: { author: string; at: string; body: string }[];
  /** Trello's attachments (files and links); GitHub issues have none of their own. */
  attachments: { name: string; url: string; at: string }[];
  /** Trello's checklists; GitHub's task lists stay inside the body's Markdown. */
  checklists: { name: string; items: { name: string; done: boolean }[] }[];
}
```

- `TrelloService.detail(cardId)` makes one call: `GET /cards/{id}` with `fields=desc`, `actions=commentCard`, `actions_limit=100`, `action_fields=data,date`, `action_memberCreator_fields=fullName,username`, `attachments=true`, `attachment_fields=name,url,date`, `checklists=all` and `checklist_fields=name,pos`. Trello gives the comments newest first, so they are reversed, and the checklists and their items are put in the board's order by `pos`. It refuses an id that is not 24 hex characters. A 404 becomes `TrelloNotFoundError` («Trello no encuentra la tarjeta»).
- `GitHubService.detail(repo, number)` reads `GET /repos/{repo}/issues/{n}` and `GET /repos/{repo}/issues/{n}/comments?per_page=100` in parallel. GitHub gives the comments oldest first. It refuses a pull request (`GitHubPullRequestError`) and a reference `parseIssueRef` rejects, and maps a 404 as `issue()` does.

The routes sit next to the explorer's others in `index.ts` and answer errors through `itemError`. Neither service caches the detail; the panel reads it when the step opens.

Alternative considered: putting the detail into the columns' payloads. Every opening would then carry every comment of every card.

### D6. The detail is a step of `taskLayer`, between the columns and the form

`taskLayer`'s explorer value gets `viewing?: ExplorerItem`. The steps read:

| Value | Shows |
|---|---|
| `{ kind: 'explorer' }` | the grid |
| `{ …, place }` | the columns |
| `{ …, place, viewing }` | the detail |
| `{ …, place, picked }` or `{ …, place, viewing, picked }` | the form |

The form's «Volver» and the back button remove `picked` first, then `viewing`, then `place`. `layers()` in `backButton.ts` counts `viewing` as one more layer. Creating the task from the detail sets `picked` and keeps `viewing`, so going back from the form returns to the detail (spec scenario «Creating the task from the detail»).

The steps from the columns on are stacked sheets, as the file viewer's screens are: `PlaceItems` stays mounted and `inert` under the detail and the form, each a `Sheet` marked `stacked`, so going back shows the columns with their search and the column scrolled to, without reading them again. The detail stays mounted under a form opened from it the same way. The element that had the focus when a step opened gets it back, with `preventScroll`, when the step closes.

Each card in the columns gets a second button (`IconExpand`, «Ver entera»), next to the card's own button rather than inside it: a button inside a button is invalid HTML. It stays usable on a card whose item is already on the board, since reading it does not add it.

The detail step (`ItemDetail`) shows the item's header from the `ExplorerItem` it was opened with, so it draws at once, and fills the rest when `WorkItemDetail` arrives. Its actions are «Abrir en Trello» or «Abrir en GitHub», and «Crear tarea». «Crear tarea» is disabled with «Ya en <column>» when the item has a task in Inbox or Doing.

### D7. Markdown moves to its own component, with images as links in the detail

`renderMarkdown` and `Markdown` move from `Files.tsx` to `web/src/components/Markdown.tsx`; the file viewer and the detail import them. With `renderMarkdown(text, { imagesAsLinks })`, DOMPurify keeps only an allowlist (`ALLOWED_TAGS`, `ALLOWED_ATTR`): the elements Markdown writes (paragraphs, headings, lists, quotes, code, tables, links, emphasis, `hr`, `br`, the checkbox of a task list) plus the plain HTML issues hold (`details`, `summary`, `kbd`, `sub`, `sup`, `b`, `i`, `u`, `s`, `span`, `div`, `img`), with `href`, `title`, `alt`, `src`, `align`, `type`, `checked`, `disabled`, `start`, `colspan`, `rowspan` and `open`. Anything else that could load a file or restyle the panel (`style` elements and attributes, `video`, `audio`, `picture`, `svg`, `iframe`, `object`, `background`, `poster`, `srcset`, `ping`) never reaches the page, whatever new way of loading a later browser adds. It returns its sanitised DOM (`RETURN_DOM`), which lives in a document of its own where nothing loads, and there: each `img` becomes `<a href="src">alt</a>` («Imagen» without alt text), or only its alt text when it already sits inside a link, so links never nest and the outer link keeps its target; an `input` that is not a checkbox is removed; and no `src` is left. That covers Markdown's `![alt](url)` and an HTML `<img>` alike, which is how GitHub's editor writes a pasted screenshot. The file viewer's call is unchanged and keeps showing images: there they are files of the machine. Links open apart as they do today.

Alternatives considered: a `Marked` instance with its own `image` renderer, which never sees HTML written inside the Markdown (marked passes it through as is); and DOMPurify's defaults with a list of forbidden tags and attributes, which leaves every way to load a file the list forgets (R3-01 of PR #160 found five).

## Risks / Trade-offs

- [A card moved by a launched task shows in its old list until the cache is read again] → The «Ya en Inbox/Doing» badge comes from the board, not the cache, so the card still cannot be added twice. «Volver a leer» or the hour fixes the list.
- [localStorage full on a device with many boards] → Kept bodies are cut to 300 characters, and at most 30 places are kept. On a quota error the place entries are dropped and the write tried once more. The explorer works without the cache.
- [The account check depends on the info answering] → While `TrelloInfo`/`GitHubInfo` has not answered, nothing kept is shown. The panel reads Trello's account when it starts, and the hub answers both from what it read in the last 10 minutes or with one request to `/members/me` or `/user`, so that wait is short next to reading a board or a repository again. When that request fails, the account the device last saw is used (D3), so a source that is down does not hide what was kept.
- [Trello attachment downloads need a Trello session in the browser] → They open in a new tab on trello.com, where the owner is signed in; the panel never fetches them.
- [A cache written by this version read by a later one with another shape] → The `version` field: `readExplorerCache` drops any other version whole.

## Migration Plan

Nothing to migrate: the cache key is new, and the first opening fills it. Rolling back leaves an unused `localStorage` key behind, which does no harm.
