# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/136-la-barra-lateral-muestra-la-rama-de-la-carpeta` (the issue's title, shortened to fit 64 characters) in its own worktree from `origin/master`, through the plugin's `WorktreeCreate` hook; verify with `git branch --show-current`.
  - The session started outside the repository, so `EnterWorktree` could not create it; the hook (`ka hook worktree-create`) ran with the repository as its `cwd` and did the same work (fetch, branch from `origin/master`). Its setup (`pnpm install --frozen-lockfile`) failed building `node-pty` (no `node-gyp` or compiler on this machine), so the dependencies were installed with `--ignore-scripts`; the server tests and typecheck run.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches and write one line per module saying whether they are up to date or which ones this change adds: `server/src/host.ts` (`host.test.ts`, `host-offline.test.ts`), `server/src/git.ts` (`git.test.ts`), `host-kit/tmux-window-title.sh` (`scripts/test-window-title.sh`).
  - `server/src/host.ts`: tests up to date (`host.test.ts` covers the roll-up of states, `host-offline.test.ts` the statusline readings across an outage); none covers where a pane's `path` comes from, so tests added in this change in `server/src/host-path.test.ts`.
  - `server/src/git.ts`: tests up to date (`git.test.ts` reads the folders it is given; this change does not alter it, it changes the `path` it receives).
  - `host-kit/tmux-window-title.sh`: tests up to date (`scripts/test-window-title.sh` covers notices, pauses and the SessionStart context); tests added in this change for `@claude_cwd`.
- [x] 2.2 Trace the bug: run `ka review-rounds escape --path server/src/host.ts --line 194 --reason "A pane's folder came only from tmux's pane_current_path, the folder of the foreground process group, which is the launching shell's when claude runs without job control: the panel showed the main folder's branch while Claude worked in a worktree"` before the fix changes that line.
  - Recorded as escape E01 in `review.json` (line 194 at `0a3de0e`).
- [x] 2.3 Write the question a reviewer would have needed to catch the bug into the standards of the layers that hold it with `/ka:update-docs`. The question: where does a value tmux reports for a pane come from, and does it still describe the program in the pane when that program does not lead the terminal's foreground process group? If the standards already ask it, name the section and change nothing.
  - No standard asked it. `docs/dev-standards/server-standards.md`, «Conventions»: a new bullet after the `GitScanner` one, saying what tmux's pane fields describe, that Claude's own values come first from what the kit publishes, and the question for a new use of a tmux pane field.

## 3. The kit publishes Claude's folder

- [x] 3.1 Add the failing cases to `scripts/test-window-title.sh`, against its own tmux: `start` with a payload whose `cwd` is folder A sets the pane's `@claude_cwd` to A; `tool post` with `cwd` B while the pane is `busy` (the fast path) changes it to B; `tool pre` with the same `cwd` B leaves `<pane>.cwd` untouched (its modification time does not move); `state done` with `cwd` A changes it back to A; a payload whose `cwd` is relative or empty leaves it as it was; `clear` unsets `@claude_cwd` and removes `<pane>.cwd`; a pane with no Claude state has no `@claude_cwd` after `refresh`. Run `scripts/test-window-title.sh` and see the new cases fail.
  - Seen failing: 7 checks failed before the implementation (two of them were the test's own `grep '^$'` on an empty value, fixed with a `|` sentinel; they now guard the unset).
- [x] 3.2 Implement design D3 and D4 in `host-kit/tmux-window-title.sh`: `note_cwd` (the payload's `cwd` with `jq`, absolute and without a tab or a newline, written to `$STATE_DIR/<pane>.cwd` and set as `@claude_cwd` when it changed), called from `cmd_start`, `cmd_state` and `cmd_tool` before their early returns; the fast path of `tool` compares the regex-read `cwd` with `<pane>.cwd` and exits only when they are equal; `cmd_refresh` publishes and unsets `@claude_cwd` beside `@claude_session`; `cmd_clear` and `cmd_reload` remove `<pane>.cwd`; the script's header lists the new file and option. Spanish comments, as the file has. `scripts/test-window-title.sh` passes. Break the fast path's comparison once (always exit) and see the `tool post` case fail, then restore it.
  - With the fast path always exiting, «@claude_cwd pasa al worktree» and «sigue en el worktree» failed; restored. The host-kit test command passes (`test-kit-update.sh` needs `zip`, missing on this machine: run with a Python shim first on `PATH`, outside the repository). `test-window-title.sh` fails at random with «server exited unexpectedly» when a case recreates its tmux right after `kill-server`; `master` does too (1 in 10 runs here), so it is not this change's.
- [x] 3.3 Commit the group, with the change's OpenSpec artifacts, with `/ka:commit` once the host-kit test command passes.
- [x] 3.4 Add the failing cases of design D5 to `scripts/test-window-title.sh` (adversarial review R1-01): with the pane `busy` and `@claude_cwd` at folder A, a `tool post` whose payload carries `agent_id` and `cwd` B leaves `@claude_cwd` at A; the same with the pane not busy (the slow path, through `note_cwd`) leaves it at A too. Run `scripts/test-window-title.sh` and see them fail.
  - Both failed: `@claude_cwd` went to the subagent's worktree.
- [x] 3.5 Implement design D5 in `host-kit/tmux-window-title.sh`: `note_cwd` returns without recording when the payload's top-level `agent_id` is set; the fast path of `tool` exits for a busy pane when its regex finds `"agent_id"`. `scripts/test-window-title.sh` passes; break `note_cwd`'s check once and see the slow-path case fail, then restore it.
  - With `note_cwd` reading `.cwd` whatever `agent_id` says, only the slow-path case failed; restored. The four host-kit tests pass (`zip` shimmed as in 3.2).
- [x] 3.6 Commit the fix with `/ka:commit` once the host-kit test command passes.
- [x] 3.7 Make the case «Un panel sin Claude» of `scripts/test-window-title.sh` able to fail (review round 1, R1-04): before `refresh`, set a stale `@claude_cwd` on a pane that has no Claude state, and expect `refresh` to unset it. Remove the unset of the no-state branch of `cmd_refresh` once and see the case fail, then restore it. Add the case of the scenario «Claude is killed without ending its session» (R1-02): after `start` with folder A and no `clear`, `@claude_cwd` stays at A on a `refresh`; `reload <pane>` (with `TMUX_WEB_CLAUDE_CMD=true`, so no real Claude starts) unsets it and removes `<pane>.cwd`. The host-kit standards' `@claude_cwd` bullet also says the fast path leaves for a subagent's payload (round 1 nitpick). The host-kit test command passes.
  - The stale-option case and the reload case pass; without the unset of the no-state branch of `cmd_refresh`, they and the `clear` case fail; restored. The four host-kit tests pass (`zip` shimmed).
- [x] 3.8 Commit the fix with `/ka:commit` once the host-kit test command passes.
- [x] 3.9 Reword the requirement «Claude's folder holds until Claude's session ends» and its scenario «Claude is killed without ending its session» (review round 2, R3-01): the reload drops the old folder and resumes the conversation, whose Claude Code then reports its own folder; the pane shows tmux's folder only while no Claude Code runs. No code changes: `cmd_reload` already removes `<pane>.cwd` before resuming, and the resumed session's SessionStart publishes its folder (the case of 3.7 resumes `true`, so it shows the drop). `openspec validate --strict` passes.

## 4. The hub takes Claude's folder as the pane's folder

- [x] 4.1 Write the failing test in a new `server/src/host-path.test.ts`, against a tmux of its own (as `reorder.test.ts`: `TMUX` and `TMUX_PANE` unset, its own `TMUX_TMPDIR` and socket, `-f /dev/null`; skipped without tmux): a pane started in folder A has `path` A after `refresh()`; with `@claude_cwd` set to folder B on the pane, `path` is B, and its `git` is the worktree of B when B is a linked worktree of a repository whose main folder is A; with `@claude_cwd` unset again, `path` is A. Run `pnpm --filter server test` and see it fail.
  - Seen failing on `assert.equal(p.path, worktree)`: the pane kept the repository's folder. The test waits for the pane's process to start before the first poll (until then tmux reports the creating client's folder).
- [x] 4.2 Add `@claude_cwd` to `FIELDS` in `server/src/host.ts` and build `PaneInfo.path` from it when it is set, else from `pane_current_path` (design D2); update the doc comment of `PaneInfo.path` in `shared/types.ts` to say where it comes from. `pnpm --filter server test` passes. Break it once (ignore `@claude_cwd`) and see the test fail, then restore it.
  - The run before the implementation is that break: it failed as above, and passes with it. `pnpm --filter server test`: 724 tests, 719 pass; the 5 that fail are the dictation tests of `paste.test.ts`, which fail the same on `master` on this machine: their fake Claude is a copy of `cat` named `2.1.999`, and here `cat` is the multi-call uutils coreutils binary, which refuses an unknown name. `pnpm --filter server typecheck` exits 0.
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 4.4 Cover the scenarios «The worktree's OpenSpec changes» and «A relative path printed by Claude» of `specs/pane-folder/spec.md` in `server/src/host-path.test.ts` (verify finding: they were covered only by construction, design D2): the worktree, and not the main folder, holds `.claude/ka.json` and the change `add-login`, and the pane's `changes` list it while `@claude_cwd` points there and are gone once it is unset; `paneFolders()` (`server/src/files.ts`, which relative paths resolve against) gives the worktree first. Break `path` once (ignore `@claude_cwd`) and see both fail, then restore it. `pnpm --filter server test` passes but for the dictation tests of 4.2.
  - Passes. With `path` ignoring `@claude_cwd` the test fails at `p.path` (the shop's folder instead of the worktree's); the assertions on `changes` and `paneFolders()` come after it and follow from the same `path`. `pnpm --filter server test`: 724 tests, 719 pass, the 5 dictation tests of 4.2 fail; `pnpm --filter server typecheck` exits 0.
- [x] 4.5 Commit the test with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable, and the server tests that already failed on `master` before this change.
  - `ka scope` lists the checks, not the layers; from the diff: server (`server/src/host.ts`, `server/src/host-path.test.ts`, `shared/types.ts`) and host-kit (`host-kit/tmux-window-title.sh`, `scripts/test-window-title.sh`).
  - server: `pnpm --filter server test` 724 tests, 719 pass, 5 fail: the dictation tests of `paste.test.ts`, failing the same on `master` before this change (see 4.2). `pnpm --filter server typecheck` exits 0.
  - host-kit: `scripts/test-kit-update.sh`, `scripts/test-window-title.sh`, `scripts/test-spaces.sh` and `scripts/test-statusline.sh` pass (`zip` shimmed, and `test-window-title.sh`'s random «server exited unexpectedly», as in 3.2).
  - web and trello-extension: no file of theirs changes, but they import `shared/types.ts` (a doc comment changed): `pnpm --filter web typecheck` and `pnpm --filter trello-extension typecheck` exit 0, `pnpm --filter trello-extension test` 11 pass.
  - Again after merging `origin/master` (PR #137, which renamed `trello-extension` to `browser-extension`): `pnpm --filter server test` 745 tests, 740 pass, the same 5 dictation tests fail; `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm --filter browser-extension typecheck` exit 0; `pnpm --filter browser-extension test` 15 pass; the four host-kit tests pass; `ka docs-check`, `ka features-check` (3 pending) and `pnpm boundaries` (221 modules, no violation) pass.
- [x] 5.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: exits 0, with the three requirements of `pane-folder` pending for step 7.
  - `ka docs-check`: exits 0, no dead reference.
  - `pnpm boundaries`: no dependency violations (215 modules); its warning that dependency-cruiser does not support TypeScript 7.0 is not from this change.

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs`: the host-kit standards gain `@claude_cwd` beside `@space_num` as an option the kit and the hub share, and the server standards say where `PaneInfo.path` comes from; record what it changed.
  - `docs/dev-standards/host-kit-standards.md`, «Stack»: a bullet after the shared `@space_num`, on `@claude_cwd` (where the kit takes it, its lifecycle, that the hub reads it as the pane's folder, and the fast path of the `tool` hooks).
  - `docs/dev-standards/server-standards.md`, «Conventions»: the bullet of 2.3 now says `PaneInfo.path` is `@claude_cwd`, else `pane_current_path`.
  - `README.md`: nothing stale (it says «la carpeta» of a pane without saying where it comes from, and lists no pane option).
- [x] 6.2 Add a changelog entry with `/ka:changelog`: the panel shows the worktree, branch and folder Claude Code works in, also when it was started from a shell without job control (a flow visible to the end user; the kit's part arrives with the next release).
  - One `fixed` entry, scope `server`, `issue: 136` (one user-visible change across the kit and the hub; its text says the kit has to be updated).
- [x] 6.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Completeness: the 3 requirements of `pane-folder` are implemented (`host-kit/tmux-window-title.sh` `note_cwd` and `cmd_refresh`, `server/src/host.ts` `parse`); the open tasks were the steps after this one. Correctness: one warning, two scenarios covered only by construction, fixed through tasks 4.4 and 4.5. Coherence: D1 to D4 followed; no pattern deviation.
- [x] 7.2 Run `/ka:adversarial-review pane-folder-follows-claude`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
  - Recorded as the pre-pr round on `d467310` (its categories mapped to the ones `ka` takes): no CRITICAL or REQUIRED, one QUESTION, four suggestions, one nitpick.
  - R1-01 (subagents' tool hooks move `@claude_cwd`): the owner took it as a problem, escalated; fixed through the spec (scenario «A subagent works in another worktree»), design D5 and tasks 3.4 to 3.6, re-verified, committed in `caecb85`. The host-kit standards' «A Claude Code hook» says it, with `/ka:update-docs`, as the review's missing class asked.
  - The nitpick (the proposal promised one changelog entry per layer) fixed in the proposal. R1-02 to R1-05 wait for the evaluator with the pull request review's suggestions.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
  - PR #138, after merging `origin/master` (PR #137) without conflicts and running every command of step 4 again on the result.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, `fb772bf`): R1-02 and R1-04 raised to REQUIRED, fixed in `2f21b5b` (tasks 3.7, 3.8). Round 2 (incremental, `2f21b5b`): R3-01 REQUIRED, fixed in `5540f2c` (task 3.9). Round 3 (final, `5540f2c`): approved; `ka review-rounds gate` passes.
  - `ka-evaluator`: R1-03 scored 6, listed in the final comment of PR #138; R1-05 scored 3, dropped. None reached 8, so no follow-up was offered.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features pane-folder-follows-claude` to add the sections of the requirements of `pane-folder` to `docs/FEATURES.md`.
  - New H2 area «Carpeta del panel» (and its index line) with one H3 per requirement of `pane-folder`, each with its anchor.
- [x] 8.2 Run `ka features-check --strict`; it exits 0.
  - `ka features-check --strict`: 220 sections verified with the change's deltas, exit 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 Record that the project has no E2E suite, so this step does not apply.
  - No Playwright config and no E2E suite in the repository: the step does not apply.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - The owner takes PR #138 as good (asked in the session, 2026-12-06), after the 3 automatic rounds and the gate on `5540f2c`.

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.
  - Run on `9c88523` plus the approval note: 220 sections verified, exit 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, and push the archive moves with `/ka:commit`.
- Merge the pull request with `--squash` once the platform shows the last commit, follow the `deploy` run, and offer the issue comment and the worktree removal.
