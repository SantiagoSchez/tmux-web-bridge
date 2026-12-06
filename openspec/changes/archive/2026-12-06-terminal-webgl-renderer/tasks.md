# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/146-pintar-el-terminal-con-el-renderer-webgl-de-xterm-js` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/tap.test.ts` (the touch rules `TerminalView` follows), `server/src/panes.test.ts` (the pane under a link or a tap), and the new `server/src/renderer.test.ts`. `web` has no tests
  - `server/src/tap.test.ts`: tests up to date (what a tap does does not depend on the renderer).
  - `server/src/panes.test.ts`: tests up to date (the pane under a cell is computed from the window's layout, not from the DOM).
  - `server/src/renderer.test.ts`: tests added in this change (3.1).

## 3. When to try WebGL, in `shared/` (D2, D3)

- [x] 3.1 Write failing tests in `server/src/renderer.test.ts` for `nextRenderer` of `shared/renderer.ts`: a first load that works paints with WebGL; one that fails stays on the DOM for good, even when the page comes to the front; a loss followed by `front` tries again; `front` while on WebGL or before any loss changes nothing; a retry that fails stays on the DOM; the third loss stays on the DOM whatever comes after. See them fail, then implement `shared/renderer.ts` (`RendererState`, `RendererEvent`, `MAX_WEBGL_LOSSES`, `INITIAL_RENDERER`, `nextRenderer`) until they pass
- [x] 3.2 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. The WebGL renderer in the terminal (D1, D3, D4, D5)

- [x] 4.1 Add `@xterm/addon-webgl` `^0.19.0` to `web/package.json` with `pnpm --filter web add @xterm/addon-webgl@^0.19.0`; verify the lockfile changes and `pnpm --filter web typecheck` passes
- [x] 4.2 In `createTerminal()` of `web/src/components/TerminalView.tsx`, right after `term.open()`: keep a `RendererState` from `INITIAL_RENDERER`, and a `step(event)` that applies `nextRenderer` and, when the state becomes `try`, loads a new `WebglAddon` inside `try`/`catch` and feeds `loaded` or `failed`. On the addon's `onContextLoss`, dispose it, feed `lost`, and feed `front` when the page is visible; on `visibilitychange` to visible, feed `front`. Guard every handler with a `disposed` flag
- [x] 4.3 In the cleanup of `createTerminal()`, before `term.dispose()`: remove the `visibilitychange` listener, call `loseContext()` of `WEBGL_lose_context` on the WebGL2 context of the canvas inside the terminal's element, and dispose the addon. Verify with `pnpm --filter web typecheck`
- [x] 4.4 Check by hand against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a `tmux -f /dev/null` wrapper, `TMUX` unset), at a phone's width with touch emulation and in a wide window, with Chrome under `agent-browser`:
  - WebGL active: `.xterm-screen` holds a `canvas` and no `.xterm-rows` content; a long output (`seq 1 5000`) scrolls; tmux's borders (`│`, `─`) join with no gaps.
  - Chrome with `--disable-webgl` (or `--disable-3d-apis`): the terminal works on the DOM, no error in the panel.
  - A forced loss (`WEBGL_lose_context.loseContext()` on the canvas from the console): after about 3 s the terminal goes on with the DOM, then tries WebGL again at once; a third loss leaves it on the DOM.
  - Switching between windows of different spaces 20 times: still WebGL, and no «Too many active WebGL contexts» in the console.
  - Under WebGL: long-press selection with handles and loupe, copying, a tap on a link and on a pane, a change of font size (Ajustes) and of theme redraw with no leftovers.

  Write what each check showed in this task. Done with headless Chrome 156 (SwiftShader WebGL2) against an isolated hub with two spaces:
  - WebGL active: `.xterm-screen` holds the WebGL2 canvas and the addon's 2D link layer, and no DOM rows; `seq 1 3000` shows whole, and the border of a split joins with no gaps. At a real device scale factor of 3 (Chrome launched with `--force-device-scale-factor=3`) the canvas is sized in device pixels and the text is sharp.
  - Chrome with `--disable-webgl --disable-webgl2`: the terminal paints with the DOM, no page error, nothing in the console.
  - Forced losses: the first, with the page visible, went back to WebGL at once; the second, with the page faked as hidden, left 41 DOM rows that showed new output from tmux, and WebGL came back on `visibilitychange` to visible; the third left the DOM for good, even after coming to the front.
  - 40 switches between the two spaces: WebGL every time, and no «Too many active WebGL contexts» in Chrome's log, read through CDP's `Log` domain (`agent-browser console` misses it). The same detector caught the warning 13 times for 20 contexts created on purpose. Without the explicit release the warning did not show either: this Chrome's garbage collector reclaimed the contexts of the unmounted terminals in time, so the release could not be seen failing here.
  - Phone (390×844, touch emulated through CDP): a long press on «beta» selected it, the loupe showed `beta` shaded with the cell under the finger outlined, the end handle fell at 75.05 px for the 75.06 px corner of the cell (the start handle's right edge at the start corner, its CSS hangs it to the left), dragging the end handle to «gamma» selected `beta gamma`, «Copiar» copied `beta gamma`, and a tap on the URL opened `https://example.com/xyz`. A tap on a pane goes through the same cell geometry (`cellAt`) and was not checked on its own.
  - Font size from 13 to 17 (the window's «⋯» menu) and the theme from dark to light and back, all with the terminal open: redrawn with no leftovers, ANSI colours and reverse video in each theme's palette.
  - Found: changing the device pixel ratio through CDP emulation while the page is open (`Emulation.setDeviceMetricsOverride`) leaves the WebGL canvas at the old ratio and the screen empty or tiny, while the 2D layer follows. The addon sizes its canvas only from a `ResizeObserver` of its device pixels, which that emulation does not fire; a real zoom also changes the CSS size, so it is expected to work, but it could not be checked headless. Recorded as a risk in the design, for the owner to check with the browser's zoom
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 5. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 5.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass. Done: 823 server tests pass, both typechecks clean
- [x] 5.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: all three apply and pass; `ka features-check` lists the four `terminal-renderer` requirements as pending for step 7; `pnpm boundaries` finds no violation and warns, as on `master`, that TypeScript 7.0 is not a compiler dependency-cruiser supports

## 6. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs`: the web standards (the renderer and its fallback in `createTerminal()`, `shared/renderer.ts` in the list of shared logic tested from `server`)
- [x] 6.2 Add a changelog entry with `/ka:changelog` (the terminal paints with WebGL, with the DOM as fallback)
- [x] 6.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 7. Review loop

<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: the four requirements are implemented (`paintWithWebgl` in `TerminalView.tsx`, `shared/renderer.ts`), the losses rule has its tests, the rest was checked by hand in 4.4; D1 to D5 followed; nothing to fix
- [x] 7.2 Run `/ka:adversarial-review terminal-webgl-renderer`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Done: recorded at e25fc44; R1-01 (REQUIRED: fonts that arrive after the first paint) and R1-02 (QUESTION, escalated by the owner: only losses in a row count) fixed through the spec delta and the design (D2, D6) in 7.2.1 to 7.2.4; the nitpick R1-03 in 7.2.3
  - [x] 7.2.1 R1-02: write failing tests in `server/src/renderer.test.ts` (a terminal that painted with WebGL for a minute between losses, the `steady` event, keeps trying WebGL after more than 3 losses; `steady` changes nothing out of `webgl`), then add `steady` and `WEBGL_STEADY_MS` to `shared/renderer.ts`
  - [x] 7.2.2 R1-02: in `paintWithWebgl`, start a `WEBGL_STEADY_MS` timer on `loaded` that feeds `steady`, and clear it on a loss and in the cleanup
  - [x] 7.2.3 R1-03: rename the test «coming to the front on WebGL, or before any loss, tries nothing» to what it checks, and make `step` load only when the mode changes to `try`
  - [x] 7.2.4 R1-01: in `paintWithWebgl`, while the addon is loaded, call its `clearTextureAtlas()` on `loadingdone` of `document.fonts`, and remove the listener in the cleanup. Check by hand against the isolated hub: a pane that prints ⏺ ⎿ ✻ on a fresh load of the window under WebGL shows them in «TWB Symbols» (no boxes, no fallback glyphs). Done, each time in a headless Chrome with a new profile opened straight on the window: with the listener disabled, the two «TWB Symbols» faces read `loaded` but the terminal still drew boxes for ⏺, ⎿ and ✻; with it, the same load drew them in «TWB Symbols»
  - [x] 7.2.5 Update the changelog entry (only losses in a row) with `/ka:changelog` and the renderer line of the web standards (fonts) with `/ka:update-docs`, run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass
- [x] 7.3 Open the pull request with `/ka:commit --pr`. Done: PR #149
- [x] 7.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: round 1 at 7b89f6d approved (R1-01 to R1-03 resolved), gate passed; the suggestion R2-01 scored 5, listed in the final review comment and answered in 10.1

## 8. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features terminal-webgl-renderer` for the new `terminal-renderer` capability. Done: new area «Pintado del terminal» with its four sections and its line in the index
- [x] 8.2 Run `ka features-check --strict` and verify that it exits 0
- [x] 8.3 Commit the catalogue with `/ka:commit`. Done: 6812d4e

## 9. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite, so this step does not apply. Record it here. Recorded: not applicable

## 10. Human review

<!-- ka-step: 9 -->

- [x] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. Answer: the owner takes it as good, without a manual review
- [x] 10.2 The owner checks, before the merge, what could not be checked headless (design, Risks): the browser's real zoom (Ctrl/Cmd + and −) on a computer, and a real phone sending the app to the background a few times with a window of Claude Code open. Deferred by the owner, who took the pull request as good: both checks stay on the owner's list of checks on real devices, after the deploy

## 11. features-check before the archive

<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0, 249 sections verified

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #146, and to remove the worktree.
