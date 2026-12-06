# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/154-explorador-de-tareas-en-rejilla-y-columnas` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/settings.test.ts` (the hub settings, which gain `explorerHidden`), `server/src/board-rules.test.ts` (`openTaskOf` and `columnName`, which the explorer's cards still use), and the new `server/src/task-explorer.test.ts`. `web` has no tests
  - `server/src/settings.test.ts`: tests updated in this change (3.2, the new field); the existing ones still describe the other settings.
  - `server/src/board-rules.test.ts`: tests up to date (`openTaskOf` and `columnName` keep their behaviour).
  - `server/src/task-explorer.test.ts`: tests added in this change (3.1).

## 3. Hidden places and label columns in `shared/` and the hub (D1, D2, D3)

- [x] 3.1 Write failing tests in `server/src/task-explorer.test.ts` for `shared/task-explorer.ts`: `placeKey` gives `trello:<id>` and `github:<owner>/<name>`; `sanitizeExplorerHidden` keeps well-formed keys of both kinds in order, drops malformed ones (a Trello id that is not 24 hexadecimal digits, a GitHub key without a name, a non-string), drops duplicates, keeps at most 500, and returns the previous list for a value that is not an array; `splitHidden` splits places into shown and hidden keeping their order; `labelColumns` gives one column per label name sorted without accents or case, an item in each of its labels' columns in the order given, a last `null` column only when an item has no named label, and nothing for no items. See them fail, then implement the module until they pass
- [x] 3.2 Write failing tests in `server/src/settings.test.ts`: a new hub has `explorerHidden: []`; a patch replaces the list and drops malformed keys; a malformed value in `settings.json` loads as `[]`; the list survives a restart. See them fail, then add the documented field `explorerHidden: string[]` to `HubSettings` in `shared/types.ts`, its default and its sanitising on load and in `update()` in `server/src/settings.ts`, until they pass
- [x] 3.3 Audit every producer and consumer of `HubSettings` for the new field (`rg "HubSettings"` across `server/`, `web/`, `shared/` and `browser-extension/`): the settings snapshot and broadcast of `server/src/index.ts` send the whole object; `web/src/ws.ts` stores it whole; no other place builds a full `HubSettings` literal that would now miss the field. Write what the audit found in this task
  - Producer: `SettingsStore` (`server/src/settings.ts`), the only full `HubSettings` literal (`DEFAULTS`, now with `explorerHidden: []`), sanitised on load and in `update()`.
  - Senders: `server/src/index.ts` sends `settings.value` whole in the `/ws` snapshot (line 573) and broadcasts it whole on `change` (line 404); the `{ t: 'settings' }` patch goes to `settings.update()` (line 620).
  - Consumers: `web/src/ws.ts` stores the message whole in `hubSettings`; `statsConfig` and `board.ts` read other fields. `browser-extension/` does not use `HubSettings`.
  - Patch writers in `web/` send partial patches of other fields; the new one is written only by the explorer (group 4).
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. The grid of boards and repositories with «Ocultos» (D3, D4)

- [x] 4.1 In `web/src/components/TaskExplorer.tsx`, replace the component's `placeKey` with the one of `shared/task-explorer.ts`, and render each origin group of `Places` as a `.place-grid` of tiles (a button that opens the place, with its name and its hint, and a corner icon button «Ocultar»), with the shown places only (`splitHidden` over `hubSettings.value.explorerHidden`)
- [x] 4.2 Add the folded «Ocultos · N» section (`<details>`, closed by default, absent when nothing reachable is hidden) at the end of `Places`, with the hidden Trello boards then the hidden repositories as tiles that open the place and carry a «Mostrar» button
- [x] 4.3 Hiding and showing: check `wsStatus` (an error toast when the socket is not open), update `hubSettings` optimistically and send `{ t: 'settings', settings: { explorerHidden } }` with the whole new list
- [x] 4.4 Add an «ocultar» icon to `web/src/components/icons.tsx` if none fits, and the styles of `.place-grid`, the tiles and «Ocultos» in `web/src/styles.css`, with the theme's custom properties only. Verify with `pnpm --filter web typecheck`
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass. Done together with 5.6: the grid and the columns live in the same component, `TaskExplorer.tsx`, rewritten at once

## 5. The board of columns (D2, D5, D6)

- [x] 5.1 In `PlaceItems`, build the columns: a Trello board's lists in order, each with its cards; a repository's issues through `labelColumns`, the `null` column named «Sin etiqueta». While the search has text, each column keeps only its matches and the columns without any are left out; the count under the search stays
- [x] 5.2 Render the columns as `.task-columns` with a header (name and count) and a list of cards per column, each card with what `ItemRow` shows today (number, title, labels, the description's first two lines, people and last update, «Ya en …», disabled when the item already has a task), and choosing one opens the task form as today. Remove the list tabs, `showList` and the «Esta lista no tiene tarjetas» state; an empty board or repository says so
- [x] 5.3 Remove `trelloLists` from `Prefs` and `DEFAULTS` in `web/src/prefs.ts`, and fix its JSDoc of `taskPlace`
- [x] 5.4 Styles in `web/src/styles.css`: the sheet class `columns-sheet` (wide and fixed-height on a computer, 88 dvh on a phone, a flex column that does not scroll itself), `.task-columns` with sideways scroll snap and `overscroll-behavior-x: contain`, columns of 272 px on a computer and `calc(100% - 40px)` on a phone, each scrolling its own list; remove the rules of `.trello-lists` that nothing uses any more. Verify with `pnpm --filter web typecheck`. The «Tareas» view's layout has neither the `desktop` nor the `mobile` class, so these rules use media queries (`max-width: 600px`, `min-width: 900px`); design D5 updated
- [x] 5.5 Check by hand against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, `TMUX` unset, `tmux -f /dev/null`), with Trello and GitHub answers faked or real, at a phone's width with touch emulation and in a wide window: the grid by origin; hiding a repository moves it to «Ocultos» in a second browser too; «Mostrar» puts it back in its place; a board's lists as columns in order; a repository's labels as columns alphabetically, an issue with two labels in both, «Sin etiqueta» last; a swipe on the phone stops at the next column's start; a search by «#12» leaves one card in its column; «Ya en Doing» on every copy of an issue; choosing a card opens the form, and the back button goes form → columns → grid → board. Write what each check showed in this task. Done with headless Chrome (`agent-browser`) against an isolated hub with no machines (its own port, `dataDir`, `HOME` and `TMUX_TMPDIR`, `TMUX` unset; no tmux started), whose calls to Trello and GitHub a `fetch` stand-in loaded with `tsx --import` answered with three boards, three repositories and six issues (one a pull request):
  - Grid at 390×844: Trello and GitHub tiles two per row under their origin, each with its «Ocultar» button; at 1280 px the same grid, more per row.
  - Hiding «acme/old» on the phone: it left the GitHub group, «Ocultos · 1» appeared, and `settings.json` held `["github:acme/old"]`; a second browser opened afterwards showed it under «Ocultos». «Mostrar» there emptied the list, and the first browser put «acme/old» back between «acme/shop» and «acme/web», the hub's order, with «Ocultos» gone.
  - Found and fixed: the summary's ▸ glyph is missing from the panel's font (a box) and became the chevron icon; «Mostrar» squeezed the hint and moved under the name.
  - Board «Producto»: the columns «Ideas», «Por hacer», «Doing», «Hecho» in order; «Hecho» says «Sin tarjetas».
  - Found and fixed: the phone widths did not apply, since the «Tareas» layout has no `mobile` class; with media queries each column is 318 px on a 390 px screen.
  - Phone swipe (touch emulation, `Input.dispatchTouchEvent` through CDP; `Input.synthesizeScrollGesture` moves nothing in headless Chrome): a 220 px drag left the board at 328 px, «Por hacer» aligned at the start; a 250 px drag up inside «Por hacer» scrolled that column by 310 px while the board and the sheet stayed.
  - «#12» in the search: «1 tarjeta en todo el tablero», only the column «Por hacer» with the card 12.
  - «acme/shop», with the issue 42 in Doing in `tasks.json`: columns «bug» (42, 3), «documentación» (9), «Épica» (11), «ui» (42), «Sin etiqueta» (7); no pull request 43; both copies of 42 disabled with «Ya en Doing».
  - The issue 3 opened its form; the browser's back button then showed the columns, the grid, and closed the explorer over the board.
- [x] 5.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 6. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 6.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass. Done: 894 server tests pass, both typechecks clean
- [x] 6.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: all three apply and pass; `ka features-check` lists the two new `work-item-explorer` requirements as pending for step 7 (9); `pnpm boundaries` finds no violation and warns, as on `master`, that TypeScript 7.0 is not a compiler dependency-cruiser supports

## 7. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: the server standards (the new hub setting, if a convention changes) and the web standards (`shared/task-explorer.ts` in the list of shared logic tested from `server`)
- [x] 7.2 Add a changelog entry with `/ka:changelog` (the explorer in a grid with «Ocultos» shared by every device, and the cards or issues as columns)
- [x] 7.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 8. Review loop

<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: the four requirements are implemented (`TaskExplorer.tsx`, `shared/task-explorer.ts`, `server/src/settings.ts`), the shared logic and the setting have their tests, the UI scenarios were checked by hand in 5.5; D1 to D6 followed (D5 updated during 5.4); nothing to fix
- [x] 8.2 Run `/ka:adversarial-review task-explorer-grid-and-columns`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Done: recorded at 0e0c55b; no blocker and no question; three suggestions (R1-01 to R1-03) wait for the evaluator; the two nitpicks fixed before the pull request (D4 states the 150 px tiles; the changelog splits into an `added` entry for hiding and a `changed` one for the grid and the columns)
- [x] 8.3 Open the pull request with `/ka:commit --pr`. Done: PR #155
- [x] 8.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: round 1 at 8b5c028 approved (R1-04 and R1-05 resolved, no blocker), gate passed; `ka-evaluator` scored R1-01 3, R1-02 3, R1-03 4 (dropped) and R2-01 5, listed in the final review comment; nothing reached 8

## 9. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features task-explorer-grid-and-columns` for the modified `work-item-explorer` capability. Done: «Explorador de tareas» rewrites «Los tableros y repositorios de las cuentas del panel» and «Cada tarjeta o issue con sus detalles», and adds «Tableros y repositorios ocultos en todos los dispositivos» and «Las columnas se recorren con el dedo en el móvil»
- [x] 9.2 Run `ka features-check --strict` and verify that it exits 0. Done: exit 0, 283 sections verified
- [x] 9.3 Commit the catalogue with `/ka:commit`

## 10. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite, so this step does not apply. Record it here. Recorded: not applicable

## 11. Human review

<!-- ka-step: 9 -->

- [x] 11.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. Answer: the owner takes it as good, without a manual review; the swipe on a real phone stays on the owner's list of checks on real devices

## 12. features-check before the archive

<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0, 283 sections verified

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #154, and to remove the worktree.
