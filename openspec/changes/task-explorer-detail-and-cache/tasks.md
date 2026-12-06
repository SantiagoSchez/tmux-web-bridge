# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/157-detalle-cache-y-tamanos-del-explorador-de-tareas` from `master` in its own worktree with `/ka:git-worktree create` (done: `git branch --show-current` prints it).

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/task-explorer.test.ts`, `server/src/trello.test.ts`, `server/src/github.test.ts` and `server/src/stale-cache.test.ts` and confirm they still describe the intended behaviour; write one line per module ("tests up to date" or "tests updated/added in this change"). `web` has no tests (web standards).
  - `shared/task-explorer.ts`: tests up to date; tests added in this change (`nameBreaks`).
  - `server/src/trello.ts`: tests up to date; tests added in this change (`detail`).
  - `server/src/github.ts`: tests up to date; tests added in this change (`detail`).
  - `shared/stale-cache.ts`: tests up to date; not touched (the explorer's cache is a module of its own, D3).
  - `shared/explorer-cache.ts`: new, tests added in this change.

## 3. Shared logic: name breaks and the cache's decisions

- [x] 3.1 Write the failing tests of `nameBreaks` in `server/src/task-explorer.test.ts` (D1): `acme/tmux-web-bridge` gives `acme/`, `tmux-`, `web-`, `bridge`; a name without separators is one part; separators at the end or repeated give no empty part. See them fail.
- [x] 3.2 Implement `nameBreaks` in `shared/task-explorer.ts` and see 3.1 pass.
- [x] 3.3 Write the failing tests of `shared/explorer-cache.ts` in `server/src/explorer-cache.test.ts` (D3): `readExplorerCache` drops another version, a broken shape and entries without numeric `at`, string `account` or array `value`; `cachedEntry` gives null for a missing key and for another account, and `stale` only past one hour; `withEntry` keeps at most 30 place entries, dropping the oldest read, and never drops `places:trello` or `places:github`; the guards `isBoards`, `isRepos`, `isLists` and `isIssues` take what the hub's routes give and refuse a value missing the fields the explorer reads. See them fail.
- [x] 3.4 Implement `shared/explorer-cache.ts` (`ExplorerCacheData`, `EXPLORER_CACHE_TTL`, `EXPLORER_CACHE_PLACES`, `readExplorerCache`, `cachedEntry`, `withEntry`, the four guards) and see 3.3 pass.
- [ ] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test` passes (this first commit carries the change's OpenSpec artifacts).

## 4. The hub: a card's and an issue's detail

- [ ] 4.1 Add `WorkItemDetail` to `shared/types.ts`, documented (D5).
- [ ] 4.2 Write the failing tests of `TrelloService.detail` in `server/src/trello.test.ts`, with the fake `fetch` answering like Trello's `GET /cards/{id}`: the whole `desc`, the comments reversed to oldest first with author and date, the attachments with name, url and date, the checklists with each item's `done`; the request's query (`actions=commentCard`, `actions_limit=100`, `attachments=true`, `checklists=all`) pinned as the contract; a malformed id refused before any request; a 404 as `TrelloNotFoundError`. See them fail.
- [ ] 4.3 Implement `TrelloService.detail` and see 4.2 pass.
- [ ] 4.4 Write the failing tests of `GitHubService.detail` in `server/src/github.test.ts`, with the fake `fetch` answering the issue and its comments: the whole body, the comments oldest first with login and date, no attachments and no checklists; a pull request refused with `GitHubPullRequestError`; a 404 with the issue's not-found message; a reference `parseIssueRef` rejects refused before any request. See them fail.
- [ ] 4.5 Implement `GitHubService.detail` and see 4.4 pass.
- [ ] 4.6 Add the routes `GET /api/trello/cards/:id/detail` and `GET /api/github/repos/:owner/:repo/issues/:number/detail` to `server/src/index.ts`, next to the explorer's, answering errors through `itemError`; `pnpm --filter server typecheck` passes.
- [ ] 4.7 Commit the group with `/ka:commit` once `pnpm --filter server test` passes.

## 5. The panel: whole names and the form's width

- [ ] 5.1 Tiles at `minmax(200px, 1fr)`, the name with `overflow-wrap: break-word` and its `nameBreaks` parts joined by `<wbr>`, the hint as two `nowrap` spans (D1). Check headless at 1280 and 390 px that no tile name breaks inside a word.
- [ ] 5.2 `task-form-sheet` on `TaskForm`'s `Sheet` and the `min-width: 900px` rule giving it and `item-detail-sheet` `max-width: 960px` (D2). Check headless at 1280 px that the form from the explorer and from an Inbox task is 960 px wide, and at 390 px that it is unchanged.
- [ ] 5.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 6. The panel: the cache

- [ ] 6.1 `web/src/explorerCache.ts`: read and write `tmux-web-bridge:explorer` through `readExplorerCache` and `withEntry`, every access in `try`/`catch`, and the one retry with only the `places:` entries on a quota error (D3).
- [ ] 6.2 The `useKept` hook in `TaskExplorer.tsx` (D4), used by `Places` (`places:trello`, `places:github`, with the account from `TrelloInfo.member` and `GitHubInfo.user`) and `PlaceItems` (keyed by the place), cutting kept bodies to 300 characters; the age line («Leído hace …», or «No se ha podido volver a leer: …»), the grid's «Volver a leer» as the `Sheet`'s `action`, and the columns' button reading again whatever the age.
- [ ] 6.3 Check headless against a hub with a faked Trello and GitHub that counts requests: a second opening within the hour makes no request; an entry aged past the hour in `localStorage` shows at once and is replaced; «Volver a leer» requests again; a kept entry of another account is not shown; with Trello failing, the kept columns stay with the reason.
- [ ] 6.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 7. The panel: a card or an issue whole

- [ ] 7.1 Move `renderMarkdown` and `Markdown` from `Files.tsx` to `web/src/components/Markdown.tsx`, with the `imagesAsLinks` option on its own `Marked` instance (D7); the file viewer imports them from there. Check headless that a Markdown file still renders with its images in the viewer.
- [ ] 7.2 `viewing` in `taskLayer` (`web/src/state.ts`), counted and closed in `web/src/backButton.ts`, and the form's «Volver» going back to the detail when it came from it (D6).
- [ ] 7.3 `IconExpand` in `icons.tsx`, and the «Ver entera» button on each card of the columns, beside the card's own button, usable on a card already on the board.
- [ ] 7.4 The `ItemDetail` step: the header from the `ExplorerItem`, then the body with images as links, the checklists, the attachments as links and the comments with author and date, from the new routes; «Abrir en Trello/GitHub» and «Crear tarea» (disabled with «Ya en …» when the item is on the board); the error of a failed reading in place of the content.
- [ ] 7.5 Check headless on 390 px with touch emulation and at 1280 px against the faked hub: a card whole with checklist, attachment and comments; an issue with an image shown as a link; «Crear tarea» opening the form and the back button returning to the detail, then to the columns.
- [ ] 7.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 8.1 `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [ ] 8.2 `pnpm --filter web typecheck` passes.
- [ ] 8.3 `ka scope` read; `ka features-check` and `ka docs-check` pass; `pnpm boundaries` passes (the branch changes `server/**`, `web/**` and `shared/**`). The browser-extension and host-kit layers are not touched: their commands do not apply.

## 9. Documentation and changelog
<!-- ka-step: 5 -->

- [ ] 9.1 Run `/ka:update-docs`: the web standards' Markdown line (its new component, used by the viewer and the explorer's detail), the cache key apart from `prefs`, `explorer-cache.ts` in the list of shared modules tested from `server`; the new REST endpoints where the server standards need them.
- [ ] 9.2 Run `/ka:changelog` for the user-visible changes (the detail, the cache with «Volver a leer», the whole names and the form's width).
- [ ] 9.3 Commit the group with `/ka:commit`.

## 10. Review loop
<!-- ka-step: 6 -->

- [ ] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [ ] 10.2 Run `/ka:adversarial-review task-explorer-detail-and-cache`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts.
- [ ] 10.3 Open the pull request with `/ka:commit --pr`.
- [ ] 10.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`.

## 11. Feature catalogue
<!-- ka-step: 7 -->

- [ ] 11.1 Run `/ka:update-features task-explorer-detail-and-cache`.
- [ ] 11.2 `ka features-check --strict` exits 0.
- [ ] 11.3 Commit it with `/ka:commit`.

## 12. E2E pipeline
<!-- ka-step: 8 -->

- [ ] 12.1 The project has no E2E suite: this step does not apply.

## 13. Human review
<!-- ka-step: 9 -->

- [ ] 13.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 14.1 `ka features-check --strict` exits 0 right before `/opsx:archive`.

## Workflow follow-up

- `/opsx:archive task-explorer-detail-and-cache`, `ka pr-check --archived`, and `/ka:commit` of the archive moves.
- Merge the pull request with `--squash --match-head-commit`, follow the `deploy` run, and offer the issue comment and the worktree's removal.
