# Tasks

## 1. Branch

- [x] 1.1 Create `bugfix/103-maquina-desconectada-sigue-mostrando-limites-viejos` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read the tests that cover `HostMonitor` (`server/src/host.test.ts`, `server/src/reorder.test.ts`) and `server/src/limits-check.test.ts`; `web/` has no tests, so the page buttons have none. Record «tests up to date» or «tests updated/added in this change» for `server/src/host.ts` and `web/src/components/TerminalView.tsx`.
  - `server/src/host.ts`: tests up to date (none covers the error branch of `poll()`); tests added in this change (group 3).
  - `web/src/components/TerminalView.tsx`: no tests in `web/`; the count moves to `shared/scroll-back.ts`, tested in this change (group 4).
- [x] 2.2 Trace the limits bug: run `ka review-rounds escape --path server/src/host.ts --line 336 --reason "a machine unreachable past the grace keeps publishing its last statusline readings"` before group 3 changes the line, and verify it records the escape in `review.json`.
  - Recorded as E01 (commit c1cbf92, no pull request found).
- [x] 2.3 Trace the page-buttons bug: run `ka review-rounds escape --path web/src/components/TerminalView.tsx --line 1162 --reason "«Página siguiente» lowers the scroll count by a screen of rows, so it reaches zero while a full-screen program is still scrolled back"` before group 4 changes the line, and verify it records the escape in `review.json`.
  - Recorded as E02 (commit f0bf7ca, no pull request found).

## 3. A disconnected machine's limits stop counting

- [x] 3.1 Write failing tests in a new `server/src/host-offline.test.ts` (design D1), one per scenario of «A disconnected machine's statusline readings stop counting» that `HostMonitor` decides: a real `HostMonitor` on an isolated tmux (the wrapper of `server/src/reorder.test.ts`: `TMUX` unset, its own `TMUX_TMPDIR`, `-S`, `-f /dev/null`), whose wrapper exits as an unreachable ssh does while a `down` file exists; `@claude_rate_limits` holds a reading; the clock is moved with `mock.timers` (`Date` only). Assert on `snapshot.limits`: kept 30 s after the first failed poll, empty after more than a minute, back after the first good poll; a machine with no tmux server is still a reachable machine with no reading. Skipped when the machine has no tmux. See them fail for the right reason.
  - Two of the four tests failed before the fix (the readings stayed after more than a minute, and so after the machine came back the test could not tell).
- [x] 3.2 In the error branch of `poll()` in `server/src/host.ts`, publish `limits: stale ? [] : this.info.limits`; verify 3.1 passes and `pnpm --filter server test` still passes.
  - `host-offline.test.ts`: 4 pass. `pnpm --filter server test`: 628 pass, 0 fail.
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; this first commit carries the change's OpenSpec artifacts.

## 4. The page buttons stay while the program may be scrolled back

- [x] 4.1 Write failing tests in a new `server/src/scroll-back.test.ts` for the pure count of design D2 (`shared/scroll-back.ts`), one per scenario of «The page buttons stay until a full-screen program may be back at its end»: dragging up ten lines then «Página siguiente» leaves the count above zero; «Página anterior» then fewer dragged lines than the rows leaves it above zero; «Ir al final» sets it to zero; ten lines up and ten down bring it to zero; it never goes below zero. See them fail.
  - Against a copy of the old count, «dragging up ten lines, then «Página siguiente»» failed and the other four passed.
- [x] 4.2 Write `shared/scroll-back.ts` and use it in `web/src/components/TerminalView.tsx` from the `line` handler, `page` and `scrollToEnd`; verify 4.1 passes and `pnpm --filter web typecheck` passes.
  - `scroll-back.test.ts`: 5 pass. `pnpm --filter web typecheck`: no errors.
- [x] 4.3 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, a `tmux` wrapper with `-f /dev/null`, a temporary data folder), on a window running a full-screen program with the mouse on over a long text, with touch emulated: drag up, tap «Página siguiente» and see the page buttons stay; tap «Ir al final» and see them hide. Record what was run and seen here.
  - Isolated hub on its own port, `TMUX_TMPDIR` and socket, `tmux -f /dev/null` with `mouse on`, vim (`mouse=a`, alternate screen) at the end of a 600-line file; headless Chrome at 411×800 with touch emulation, driven through CDP. A 10-line drag back showed «Página anterior», «Página siguiente» and «Ir al final» (vim went from line 557 to 527 at the top); «Página siguiente» kept the three; «Ir al final» hid them. Everything stopped afterwards.
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.
- [x] 4.5 Fix of review round 1 (R1-01, escalated by the owner: a page down undoes only earlier page ups): add failing tests to `server/src/scroll-back.test.ts` for «Paging up and down, then dragging back down» (the count goes back to zero) and «Paging up, dragging up, then paging down» (it stays above zero), and for a page down with no page up left (it changes nothing); see them fail against the first version.
  - Against the state of D2 with the page down of the first version (it changed nothing), the round trip, the drag between the pages and the page down with nothing to undo failed; the other five passed. The page buttons only show once the pane is scrolled back, so the scenario starts from a drag up (spec updated to the reachable path).
- [x] 4.6 Give `scrollBack` the state of design D2 (`count` and `paged`) in `shared/scroll-back.ts`, keep it in `TerminalView.tsx` (the resets on a pane change or out of copy mode go back to the empty state, and `scrolledBack` reads `count`), and state the condition of the guarantee in the docstring (R1-02); verify `scroll-back.test.ts` passes and `pnpm --filter web typecheck` passes.
  - `scroll-back.test.ts`: 8 pass. `pnpm --filter web typecheck`: no errors.
- [x] 4.7 Repeat the check by hand of 4.3 with the fix: drag up then «Página siguiente» keeps the page buttons; a drag up, «Página anterior», «Página siguiente» and a drag down as long as the first hide them. Record what was seen here.
  - Same isolated setup as 4.3. A: 10 lines back (vim 557 → 527), «Página siguiente» kept the three buttons, «Ir al final» hid them. B: 10 lines back (vim at 539), «Página anterior» (497), «Página siguiente» (539) kept them, 10 lines dragged towards the end (569) hid them. Everything stopped afterwards.
- [x] 4.8 Commit the fix of round 1 with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.
- [x] 4.9 Fix of review round 2 (R2-01): add a failing test to `server/src/scroll-back.test.ts` for «Dragging past the end between the pages» («Página anterior», twenty lines down past the end, twenty back up, «Página siguiente»: the count stays above zero), and one that checks the invariant of design D2 against a model of a program that stops at its end, for every page size from 1 to `rows` wheel steps over all short sequences of steps; see them fail.
  - Both failed before the cap; the model found «↑ ↑ ↓ ↓ PgUp ↓ ↓ ↑ ↑ PgDn» with a one-step page, leaving the count at 0 with the program one step back. Removing the cap again makes both fail.
- [x] 4.10 Keep `paged` at or below `count` in `scrollBack` (`shared/scroll-back.ts`) and say why in its docstring; verify `scroll-back.test.ts` passes.
  - `scroll-back.test.ts`: 10 pass (the model walks every sequence of 10 steps for pages of 1 to 6 steps on a 6-row terminal).
- [x] 4.11 Commit the fix of round 2 with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 5. Checks

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass.
  - After the fix of round 2: `pnpm --filter server test`: 638 pass, 0 fail; both typechecks exit 0.
  - After the fix of round 1: `pnpm --filter server test`: 636 pass, 0 fail; both typechecks exit 0.
  - `pnpm --filter server test`: 633 pass, 0 fail; both typechecks exit 0.
- [x] 5.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check`: exit 0, with the two new requirements pending for group 8. `ka docs-check`: no dead reference.

## 6. Documentation and changelog

- [x] 6.1 Run `/ka:update-docs` for the readings a disconnected machine stops publishing and for the new `shared/scroll-back.ts` (the list of the panel's pure logic in `docs/dev-standards/web-standards.md`), and add two changelog entries with `/ka:changelog`: fixed, a switched-off machine's usage limits leave the strip after a minute (Issue #103); fixed, the page buttons no longer vanish before Claude Code is back at its end.
  - `README.md` (the usage-limits paragraph: readings of a machine unreachable for more than a minute stop counting until it is reached again) and `docs/dev-standards/web-standards.md` (`scroll-back.ts` in the list of the panel's pure logic). `server-standards.md` holds nothing the branch made false. Changelog: two `fixed` entries (scope `server` with Issue #103; scope `web`).
- [x] 6.2 Commit with `/ka:commit`.

## 7. Review loop

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - After the fix of round 2: no critical issue or warning; the seven scenarios of the page-buttons requirement have a test, D2 (with the `paged ≤ count` cap and its invariant) followed, `openspec validate --strict` passes. The decision of 7.2 still holds.
  - After the fix of round 1: no critical issue or warning; the six scenarios of the page-buttons requirement have a test in `scroll-back.test.ts`, D2 (now with `paged`) followed, `openspec validate --strict` passes. The decision of 7.2 still holds.
  - No critical issue or warning. Both requirements are implemented (`server/src/host.ts` error branch; `shared/scroll-back.ts` used from the `line` handler, `page` and `scrollToEnd` of `TerminalView.tsx`), D1 and D2 followed, `openspec validate --strict` passes. Eight of the nine scenarios have a test; «Another machine keeps publishing» rests on the existing per-machine lists of `checkLimits`, which this change does not touch. The decision of 7.2 holds.
- [x] 7.2 The adversarial review does not apply: the change touches no message or job payload (the `host` and `tree` messages keep their shape; a disconnected machine sends an empty `limits`, which a machine with no statusline already sends), no dependency wiring (`index.ts` does not change) and no migration.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
  - PR #104.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full): R1-01 QUESTION, escalated by the owner (a page down undoes only earlier page ups), and R1-02 NITPICK, fixed through the artifacts. Round 2 (incremental): R2-01 REQUIRED (a drag past the end kept pages to take back), fixed through the artifacts. Round 3 (final): no finding. `ka review-rounds gate` passed on b03c113; no suggestion to score.

## 8. Feature catalogue

- [x] 8.1 Run `/ka:update-features offline-limits-and-page-buttons` for the new `usage-limits` and `terminal-buttons` requirements.
  - New sections «Máquinas desconectadas» under «Límites de uso» and «Los botones de página no se van antes de tiempo» under «Botones sobre el terminal» in `docs/FEATURES.md`.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 177 sections verified, none pending.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. E2E

- [x] 9.1 The project has no E2E suite: this step does not apply.

## 10. Human review

- [x] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes it as good without a manual review (2026-11-30).

## 11. Before the archive

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 177 sections verified.

## Workflow follow-up

- `/opsx:archive`, `/ka:commit`, merge with the owner's yes, follow the deploy, then offer the Issue #103 comment and the worktree removal.
