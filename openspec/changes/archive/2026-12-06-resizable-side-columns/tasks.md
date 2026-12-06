# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/147-redimensionar-columnas-laterales-y-barras-de-scroll` (the issue's title, shortened to fit 64 characters) in its own worktree from `origin/master` with `/ka:git-worktree create`; verify with `git branch --show-current`.
  - Created through `EnterWorktree` and the plugin's hook, from `3f00f6f`; `git branch --show-current` prints the branch.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches and write one line per module saying whether they are up to date or which ones this change adds: `web/src/components/App.tsx`, `web/src/components/TerminalView.tsx`, `web/src/prefs.ts` and `web/src/styles.css` (the `web` layer has no tests: say so and name the manual checks of groups 4 and 5), and the new `shared/column-width.ts` (tests added in this change in `server/src/column-width.test.ts`).
  - `web/src/components/App.tsx`, `web/src/components/TerminalView.tsx`, `web/src/prefs.ts`, `web/src/styles.css`: no tests (the `web` layer has no test runner); the typecheck plus the manual checks of tasks 4.5 and 5.2 cover them.
  - `shared/column-width.ts`: new; tests added in this change in `server/src/column-width.test.ts`. No existing test in `server/src/` covers the layout or the scrollbars.

## 3. The width rules

- [x] 3.1 Write the failing tests in a new `server/src/column-width.test.ts` for design D1, one per behaviour of the spec `side-columns`: `dragWidth` follows the pointer between 240 and 600; stops at 600; stops at the middle's limit (1000 px screen, scratchpads 320: the list stops at 440); keeps 240 between 120 and 240; folds under 120; unfolds at the pointer's width and no less than 240. `keyWidth` widens the list with the right arrow and the scratchpads with the left one by 16, stops at 240 and 600 without folding, and gives null for another key. `storedWidth` gives the default for a missing, non-numeric or out-of-range value and keeps a valid one. Run `pnpm --filter server test` and see them fail.
  - Written one behaviour at a time, each seen failing first (the first and the `keyWidth`/`storedWidth` ones at the import, the others on their assertion). The middle's limit got its own function, `columnLimit(layout, other)`, so the test does not repeat the caller's arithmetic.
- [x] 3.2 Implement `shared/column-width.ts` (the limits as named constants, `dragWidth`, `keyWidth`, `storedWidth`, with doc comments). `pnpm --filter server test` passes; break the folding threshold once (fold under 240) and see its test fail, then restore it.
  - With the fold under 240 px, «a drag between 120 and 240 px keeps the column at 240 px» and «a drag out of the strip past 120 px unfolds…» failed; restored. `pnpm --filter server test`: 829 pass; `pnpm --filter server typecheck` and `pnpm --filter web typecheck` exit 0.
- [x] 3.3 Commit the group, with the change's OpenSpec artifacts, with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 4. Dragging the side columns

- [x] 4.1 Add `listWidth` and `padsWidth` to `Prefs` and `DEFAULTS` of `web/src/prefs.ts` (design D2), and a new `web/src/columns.ts` with the `columnDrag` signal and the reading of each column's width (`columnDrag` while it is set, else `storedWidth` of the preference). `pnpm --filter web typecheck` passes.
- [x] 4.2 Change the grid of `.layout.desktop` in `web/src/styles.css` as design D3 says (`--list-pref` / `--pads-pref`, the `minmax` tracks that keep the middle at 240 px, the folded rules unchanged), and set the two properties inline in `App.tsx`. Restructure each desktop column of `App.tsx` into a single `<aside>` whose class and children change with the fold (design D4), using `columnDrag`'s folded state while a drag is on. `pnpm --filter web typecheck` passes.
- [x] 4.3 Write `web/src/components/ColumnEdge.tsx` (design D4): the separator with its Spanish label and `aria-value*`, pointer capture, `dragWidth` on each move, the preferences written once on release, nothing on a click with no movement, the default and unfold on `dblclick`, `keyWidth` on the arrow keys of an unfolded column; mount it as the first child of both asides, and add its styles and the `column-dragging` class to `web/src/styles.css`. `pnpm --filter web typecheck` passes.
- [x] 4.4 Make `TerminalView`'s `ResizeObserver` skip while `columnDrag` is set and fit once when it clears (design D5). `pnpm --filter web typecheck` passes.
  - 4.1 to 4.4: `pnpm --filter web typecheck` exits 0 after each.
- [x] 4.5 Check the spec `side-columns` by hand against an isolated hub (its own `TMUX_TMPDIR`, `$TMUX` unset, `-L` socket and `-f /dev/null`, as the testing standards say) and the Vite dev server, in a wide viewport (1920 and 1000 px) and a phone one: each scenario of the spec, the width after a reload, the terminal fitting once after a slow drag (one resize message in the websocket), the edge with Tab and the arrows, and the fold by drag and unfold from the strip. Record what was seen.
  - Isolated hub (own tmux socket with `-f /dev/null`, fake `HOME`, port 7691) and Vite on 5191, driven with `agent-browser`, widths read from `getBoundingClientRect` and the stored prefs. At 1920 px: list 340 → 440 by drag, scratchpads 320 → 270, list stops at 600, a drag to 200 px keeps 240, to 100 px folds it (listWidth 240 kept), dragging the strip to 400 unfolds it at 400, a click with no movement changes nothing. Double click: the list back to 340 with the scratchpads untouched; on the folded scratchpads' strip, unfolded at 320. Keyboard: right arrow on the list's edge 340 → 356, left arrow on the scratchpads' 320 → 336, left arrow at 240 stays 240 unfolded; the edge is a `separator` named «Ancho de la lista» with `aria-valuenow`. Scratchpads at 400 folded and unfolded with Ctrl+Shift+. come back at 400; a reload keeps both widths. At 1000 px: the list's drag stops at 440 with the middle at 240.
  - Found and fixed: with both columns stored at 600 px, a 1000 px window left them at 145 px each and the middle at 695 (the `min()` caps of the first design D3). The grid now uses `minmax(0, var(--list-w)) minmax(240px, 1fr) minmax(0, var(--pads-w))`: 380 / 240 / 380 at 1000 px, 600 / 720 / 600 back at 1920 px; design D3 and its risk updated.
  - Terminal: with `WebSocket.prototype.send` wrapped to count `{ t: 'r' }` messages, a slow drag of the list (7 moves, 300 ms pauses) sent none during the drag and one (139 columns) after the release.
  - Phone (390 × 844): `layout mobile`, no `.column-edge` in the page.
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.
- [x] 4.7 Adversarial review R1-01: a folded column's edge keeps `aria-valuenow` at the stored width, with `aria-valuetext` «Plegada; se despliega a N px», and its arrows do nothing (design D4, scenario «The keyboard leaves a folded column alone»). Check it in the browser: fold the list, focus its edge, press the right arrow, read the attributes. `pnpm --filter web typecheck` passes.
  - With the list folded and `listWidth` 400, the right arrow on its edge left it folded at 400; the edge reads `aria-valuenow` 400 and `aria-valuetext` «Plegada; se despliega a 400 px». `pnpm --filter web typecheck` exits 0.
- [x] 4.8 Commit the fix with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.

## 5. Themed scrollbars

- [x] 5.1 Implement design D6 in `web/src/styles.css`: remove the light theme's `scrollbar-color` on `:root` and its `scrollbar-width: thin` on `.scroll` and `textarea`; add the WebKit rules and the Firefox-only block inside `@media (hover: hover) and (pointer: fine)`, with the colours from the custom properties; keep `.scroll-x` and `.limits` hiding theirs.
  - `pnpm --filter web typecheck` exits 0; the stylesheet has no `scrollbar-color` left outside the Firefox block, and `scrollbar-width` only there and on `.scroll-x` and `.limits`.
- [x] 5.2 Check the spec `panel-scrollbars` by hand in Chrome and Firefox (Safari is left for the owner's Mac, recorded as pending): both themes, the switch without reload, hover on the area and on the thumb, the terminal's own scrollbar unchanged, the limits strip on a phone viewport with no scrollbar, and a touch emulation keeping the system scrollbar. Record what was seen.
  - Headless Chrome reports no pointer (`hover: none`), and CDP cannot emulate `hover`/`pointer`; a headless Chrome 156 started by hand with `--blink-settings=primaryPointerType=4,…,primaryHoverType=2` matches `(hover: hover) and (pointer: fine)`. There: the list's scrollbar is 10 px with a rounded thumb in `--surface1` of each theme (`#51576d` dark, `#bcc0cc` light), lighter with the pointer over the thumb (screenshots); a theme switch repaints it at once. The terminal shows no native scrollbar at rest or after scrolling (tmux's copy mode takes the wheel, as before). Test strips with `.scroll-x` and with `.limits` at 390 px show no scrollbar; a plain overflowing strip gets the 10 px one.
  - The Chrome that reports no pointer stands for a touch screen: the list keeps the browser's own 15 px scrollbar and no thumb colour.
  - Firefox 159 (Playwright's, under Xvfb: in headless mode Playwright hides every scrollbar, `scrollbar-width: none` even on a new `div`): `scrollbar-width: thin`, `scrollbar-color` `--surface1` over transparent in each theme, `--surface2` with the pointer over the list. Firefox on Linux draws overlay scrollbars that hide when not scrolling, so they take no width.
  - Safari is pending for the owner, on a Mac.
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `ka scope` and the test and typecheck commands of every layer the branch touches (server for `shared/` and its test, web); report each other layer as not applicable.
  - `ka scope`: 14 paths changed. server: `pnpm --filter server test` 829 pass, `pnpm --filter server typecheck` exits 0. web: `pnpm --filter web typecheck` exits 0. browser-extension: no file of its own changes; its typecheck exits 0 all the same. host-kit: not applicable.
- [x] 6.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: exits 0, 245 sections verified, the 9 requirements of this change pending for step 7. `ka docs-check`: no dead reference. `pnpm boundaries`: no dependency violations (232 modules); its warning about TypeScript 7.0 is not from this change.

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: the web standards gain the side columns' resizable edge (`ColumnEdge`, `columnDrag`, the widths in `prefs`), the themed scrollbars (and that a new scrollable area sets neither `scrollbar-color` nor `scrollbar-width`, which would turn off the WebKit rules in Chrome), and `column-width.ts` in the list of shared logic tested from `server`; record what it changed.
  - `docs/dev-standards/web-standards.md`, «Conventions»: a bullet on the side columns (one `<aside>` with `ColumnEdge` first, `columnState`/`columnDrag`, the width preferences, `shared/column-width.ts`, the grid's `minmax` tracks, waiting on `columnDrag`) and one on the themed scrollbars (neither `scrollbar-color` nor `scrollbar-width` on a new scrollable area, the strips that hide theirs); «Testing»: `column-width.ts` in the list of shared logic tested from `server`.
  - `README.md`, the feature list: a bullet «Columnas a tu medida» before the shortcuts one. Nothing in either document went stale; `ka docs-check` passes.
- [x] 7.2 Add a changelog entry with `/ka:changelog`: the side columns can be resized by dragging their edge, and the scrollbars follow the theme (a flow visible to the end user).
  - Two entries, scope `web`, `issue: 147`: `added` for the resizable columns and `changed` for the scrollbars (two independent visible changes).
- [x] 7.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes.

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Completeness: 19/29 tasks done, the 10 open ones are the steps after this one; the 9 requirements of `side-columns` and `panel-scrollbars` have code (`shared/column-width.ts`, `web/src/components/ColumnEdge.tsx`, `web/src/columns.ts`, `App.tsx`, `TerminalView.tsx`, `styles.css`). Correctness: the numbers are covered by `server/src/column-width.test.ts`, the UI scenarios by the manual checks of 4.5 and 5.2; Safari not verified (pending for the owner). Coherence: three artifact mismatches fixed in the artifacts: task 4.2 still named the first grid's `min()` caps, design D1 did not list `columnLimit`, and D4 did not say the arrow keys start from the rendered width.
- [x] 8.2 Run `/ka:adversarial-review resizable-side-columns`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
  - Recorded as the pre-pr round on `204da67`: one REQUIRED, two suggestions, one nitpick, no QUESTION.
  - R1-01 (the keyboard requirement said nothing of a folded column, and the edge dropped `aria-valuenow` then): fixed through the spec (the requirement's folded case and the scenario «The keyboard leaves a folded column alone»), design D4 and tasks 4.7 and 4.8; `/opsx:verify` again: the new scenario has its code and its browser check, `openspec validate --strict` passes.
  - R1-02 and R1-03 wait for the evaluator with the pull request review's suggestions.
- [x] 8.3 Open the pull request with `/ka:commit --pr`.
  - PR #148; the changelog entries reference it.
- [x] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, `055b6f5`): approved, no CRITICAL or REQUIRED, R1-01 found fixed; four suggestions and two nitpicks. `ka review-rounds gate` passes.
  - `ka-evaluator`: R1-02 scored 6 and R1-03 scored 5, listed in the final comment of PR #148; R2-01 and R2-02 scored 3, dropped. None reached 8, so no follow-up was offered.

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features resizable-side-columns` to add the sections of the requirements of `side-columns` and `panel-scrollbars` to `docs/FEATURES.md`.
  - Two new H2 areas, «Columnas laterales» (seven H3, one per requirement of `side-columns`) and «Barras de scroll» (two H3, one per requirement of `panel-scrollbars`), each section with its anchor, and their two lines in the index.
- [x] 9.2 Run `ka features-check --strict`; it exits 0.
  - 254 sections verified with the change's deltas, exit 0.
- [x] 9.3 Commit the catalogue with `/ka:commit`.

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 Record that the project has no E2E suite, so this step does not apply.
  - No Playwright config and no E2E suite in the repository (`ka scope`: «the project has no E2E suite»): the step does not apply.

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - The owner takes PR #148 as good (asked in the session, 2026-12-06), after round 1 and the gate on `055b6f5`. Safari and a drag on a real computer stay on the owner's list.

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.
  - 254 sections verified, exit 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, and push the archive moves with `/ka:commit`.
- Merge the pull request with `--squash` once the platform shows the last commit, follow the `deploy` run, and offer the issue comment and the worktree removal.
