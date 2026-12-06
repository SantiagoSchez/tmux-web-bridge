# Design

## Context

The explorer lives in `web/src/components/TaskExplorer.tsx`: `Places` lists boards and repositories as two `.menu` lists, and `PlaceItems` shows a board one list at a time (the per-device preference `trelloLists`) or a repository's issues as one list, with a search over all items. Its sheet uses the class `trello-sheet` (640 px wide on a computer, a bottom sheet of up to 88 dvh on a phone). The data comes from the existing REST endpoints; none of them changes.

Settings every device shares are `HubSettings` (`shared/types.ts`), kept by `SettingsStore` (`server/src/settings.ts`), broadcast to every panel and changed with `hub.send({ t: 'settings', settings: { … } })`. `web` has no test runner: logic worth a test goes in `shared/` and is tested from `server/src/<module>.test.ts`.

## Goals / Non-Goals

**Goals:**

- The hidden boards and repositories as one hub setting, validated on load and on every patch like the others.
- The grouping of issues into label columns and the hidden/shown split as pure functions of `shared/`, with tests.
- The board of columns in CSS only (scroll snap and overflow), with no gesture code of its own.

**Non-Goals:**

- A REST endpoint or a `ServerMessage` of its own for the hidden list.
- Any drag and drop between columns.

## Flow

```
panel (TaskExplorer)                     hub (index.ts / SettingsStore)          other panels
  hide «github:acme/old»
  hubSettings.value = optimistic copy
  hub.send({ t:'settings',
    settings:{ explorerHidden:[…] } }) ──▶ SettingsStore.update()
                                          sanitizeExplorerHidden(patch, prev)
                                          save settings.json, emit 'change'
                                          broadcast { t:'settings', … } ──────────▶ hubSettings signal
  ◀──────────────────────────────────────  (same broadcast)                        re-render: tile in «Ocultos»
```

Opening a board or a repository is unchanged: `GET /api/trello/boards/:id` (lists with their cards) or `GET /api/github/repos/:owner/:repo/issues`, and the panel arranges the answer into columns.

## Decisions

### D1. The hidden list is the hub setting `explorerHidden`, replaced whole

**Context.** The issue asks for hiding shared by every device, through a small change to the hub's API. The hub already has a channel for shared settings, its validation and its broadcast.

**Decision.** `HubSettings.explorerHidden: string[]`, each entry the key of a place: `trello:<board id>` or `github:<owner>/<name>`, the same keys `taskLaunch` already uses. A patch replaces the whole list. `sanitizeExplorerHidden(raw, previous)` in `shared/task-explorer.ts` keeps only strings of either form (a Trello id of 24 hexadecimal digits; a GitHub owner and name with the rules of `shared/github.ts`), drops duplicates, keeps at most 500, and returns `previous` when the value is not an array. The store sanitises it on load (default `[]`) and in `update()`.

**Alternatives.** A REST endpoint `PUT /api/tasks/hidden`: a second way to change shared settings, against the server standards' «new hub setting» workflow. A per-device preference: the owner chose every device. Add/remove operations instead of a whole list: safer against two devices editing at the same instant, but a message type of its own for a list one person edits.

**Consequences.** A board deleted in Trello keeps its key in the list, unseen, since «Ocultos» only shows the places the accounts still reach; the cap of 500 bounds what accumulates. The hub never needs to know the board or repository names.

### D2. Labels become columns in `shared/task-explorer.ts`

**Decision.** `labelColumns(items)` takes items with `labels: { name }[]` and returns `{ label: string | null, items }[]`: one column per distinct non-empty label name, sorted by name without accents or case, each with its items in the order given (the hub's, most recently updated first), an item in every column of its labels, and a last column with `label: null` for the items without a named label, present only when one exists. The panel names that column «Sin etiqueta». A label is matched by its exact name, so «Bug» and «bug» are two columns, as on GitHub.

**Alternatives.** Sorting columns by their number of issues: the order would move as issues come and go. Grouping in the hub: the explorer would need a second endpoint for the same data.

### D3. Hidden and shown places are split in `shared/task-explorer.ts`

**Decision.** `placeKey` moves from the component to `shared/task-explorer.ts` (`placeKey(kind, id)`), and `splitHidden(places, keyOf, hidden)` returns `{ shown, hidden }`, each keeping the order given. The «Ocultos» section shows Trello boards first, then repositories.

### D4. The tiles: a CSS grid with a hide button on each

**Decision.** Each group is a `.place-grid` (`grid-template-columns: repeat(auto-fill, minmax(150px, 1fr))`, two tiles a row on a 360 px phone). A tile is a button that opens the place (name, «Privado» and «Actualizado hace …»), with a small icon button in its corner, «Ocultar» (`aria-label`), outside the opening button so the two are not nested. «Ocultos» is a `<details>` closed by default, its summary «Ocultos · N», with the same tiles whose corner button is «Mostrar» (text, as the acceptance criteria name it). Before sending, the panel checks `wsStatus` and, when the socket is not open, shows an error toast instead of hiding, since `hub.send` drops the message.

### D5. The board of columns is CSS scroll snap in a fixed-height sheet

**Decision.** The «Tareas» view's layout carries neither the `desktop` nor the `mobile` class (its own `tasks-layout`), so these rules follow the screen's width with media queries, as the web standards ask: `max-width: 600px` is a phone, `min-width: 900px` a computer. `PlaceItems` gets the sheet class `columns-sheet`: from 900 px `max-width: min(1200px, 94vw)` and `height: min(85vh, 900px)`, below it `height: 88dvh`; the sheet is a flex column with `overflow: hidden`, so the search stays on top and the board takes the rest. The grid's sheet (`places-sheet`) is at most 960 px wide from 900 px. The board `.task-columns` is a row with `overflow-x: auto` and `overscroll-behavior-x: contain`, with `scroll-snap-type: x mandatory` on a phone only (elsewhere a mouse wheel or a trackpad scrolls freely); each column is `272px` wide (Trello's width), and `calc(100% - 40px)` on a phone so the next one shows at the edge, with `scroll-snap-align: start`, a header (name and count) and its own `overflow-y: auto` list. No touch handler: the browser scrolls, and the sheet's drag-to-close only listens on its top. While the search has text, columns without a match are left out and each column keeps only its matches.

The cards keep the content of today's `ItemRow`, laid out as a card (number and title, labels, the description's first two lines, people and update, «Ya en …»); `showList` goes away, since the column says the list.

**Alternatives.** A pager with one column and arrows on the phone: more code, and the issue asks for the finger.

### D6. The per-board list preference goes away

**Decision.** `Prefs.trelloLists` and its default are removed, with the tabs that wrote it. `load()` spreads the stored object over the defaults, so an old value stays in `localStorage` unused and does no harm; no migration.

## Risks / Trade-offs

- [Two devices hide at the same instant and one patch overwrites the other] → One owner edits the list; the loss is one tile shown that can be hidden again.
- [A repository with many labels gives many columns] → The board scrolls sideways; the search narrows it. GitHub caps the issues at 100, as today.
- [An issue with several labels shows several times, and «Ya en …» must show on every copy] → Every copy is rendered from the same item and reads the board's tasks, so all show it.
- [Nested scrolling on the phone (sheet, row of columns, column)] → The sheet itself stops scrolling (`overflow: hidden`), leaving two directions that do not compete.

## Migration Plan

No data migration: a hub whose `settings.json` lacks `explorerHidden` starts with `[]`. Rolling back leaves the field in `settings.json`, which the older hub keeps unused (the store spreads saved fields over its defaults). No wiring or bootstrap change, so no boot smoke test is needed.
