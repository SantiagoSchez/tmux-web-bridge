# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/141-poner-a-cada-ventana-un-titulo-a-partir-del-primer` from `master` in its own worktree with `/ka:git-worktree create`; verify with `git branch --show-current` in the worktree.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `scripts/test-window-title.sh` and confirm its cases still describe `state`, `start`, `tool` and `task-done`; write one line saying "tests up to date" or "tests updated/added in this change".
  - `scripts/test-window-title.sh`: tests up to date; the cases of `prompt` are added in this change (3.1).
- [x] 2.2 Read `scripts/test-kit-update.sh` (the hooks and settings `expect` lines) and confirm they still hold with the `UserPromptSubmit` hook calling `prompt`; write the same one line.
  - `scripts/test-kit-update.sh`: tests up to date (no line checks `UserPromptSubmit`); the permission rule's lines are added in this change (4.1).
- [x] 2.3 Read `server/src/settings.test.ts`, `server/src/host.test.ts`, `server/src/actions.test.ts` (the `renameWindow` cases) and `server/src/kit.test.ts`, and confirm they still describe the intended behaviour; write one line per module.
  - `server/src/settings.test.ts`: tests up to date; `windowTitles` cases added in this change (5.1).
  - `server/src/host.test.ts`: tests up to date; the option writes and `@name_auto` cases added in this change (5.1).
  - `server/src/actions.test.ts`: tests up to date; it had no `renameWindow` case, one is added in this change (5.1).
  - `server/src/kit.test.ts`: tests up to date; the uninstall of the rule is tested end to end in `scripts/test-kit-update.sh` (4.1).

## 3. Kit: the title from the first prompt

- [x] 3.1 Add the failing cases to `scripts/test-window-title.sh`, with helpers that pipe `SessionStart` and `UserPromptSubmit` JSON into `start` and `prompt` and capture stdout: the instruction once after `startup` (and `@name_pinned 1`, `@name_auto 1` on the window, 🔨 on the pane); nothing on the second prompt; nothing on a window pinned with `rename`; nothing with `@twb_window_titles_off 1`; nothing after `resume`; nothing for a lone `/model`, then the instruction on the next prompt; again after `clear` on a generated title; nothing after `clear` once `rename` renamed it by hand. Run the script and see the new cases fail.
- [x] 3.2 Implement `prompt` in `host-kit/tmux-window-title.sh` (design D2 to D5): `start` reads `source` and sets or removes `<pane>.title`; `clear` removes it; `prompt` joins the `PAYLOAD` and `lock` lists, runs `state busy`, decides under the lock, builds the JSON with `jq -n --arg`, prints only that JSON on stdout; `cmd_rename` unsets `@name_auto` in both branches. Update the script's usage header and its `*)` usage line. Verify `scripts/test-window-title.sh` passes.
- [x] 3.3 Point `UserPromptSubmit` in `host-kit/claude-hooks.json` at `prompt "<project>"` instead of `state busy`; verify the existing `expect` lines of `scripts/test-kit-update.sh` about the hooks still pass.
- [x] 3.4 Update «A Claude Code hook» in `docs/dev-standards/host-kit-standards.md` (design D2: a context hook that also changes state does it under the lock, in the one command of its event, printing only the JSON) and its testing line on `scripts/test-window-title.sh`; verify with `ka docs-check`.
- [x] 3.5 Commit the group with `/ka:commit` once `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh` passes. This first commit also carries the change's OpenSpec artifacts.

## 4. Kit: the permission to rename

- [x] 4.1 Add the failing `expect` lines to `scripts/test-kit-update.sh`: after the install, `.permissions.allow` holds `Bash(tmux rename-window:*)` once and the marker exists; a re-install leaves `settings.json` unchanged; with the rule removed by hand, an update does not add it back; the uninstall removes a rule the kit added and keeps the others; on the fresh install, a rule already in the settings before the kit survives the uninstall and gets no marker. Run the script and see them fail.
- [x] 4.2 Implement it in `host-kit/install.sh` (design D8) in the `jq` step that merges the hooks, inside the `--skip-claude` guard, writing the marker only after the settings are written; add the rule and the marker to the header's list of what the kit touches. Verify the new install `expect` lines pass.
- [x] 4.3 Implement the removal in `uninstallScript` of `server/src/kit.ts` (design D8): read the marker before `~/.config/tmux-web-bridge/` is removed, remove the rule and an `allow` or `permissions` left empty, leave a shared `settings.json` with its `LEFT=` line. Verify the uninstall `expect` lines pass and `pnpm --filter server test` (which runs `kit.test.ts`) passes.
- [x] 4.4 Add the rule and the marker to the list of what the kit touches in «Structure» of `docs/dev-standards/host-kit-standards.md`; verify with `ka docs-check`.
- [x] 4.5 Commit the group with `/ka:commit` once `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Hub: the setting and the generated-title mark

- [x] 5.1 Write the failing tests: in `server/src/settings.test.ts`, `windowTitles` is `true` by default, `update()` keeps only a boolean, and a new store reads it back from the file; in `server/src/host.test.ts`, the pure function that decides the global option writes (design D6) writes `@twb_window_titles_off 1` when the setting is off and tmux lacks it, `0` when it is on and tmux holds `1`, nothing otherwise and nothing without rows, and keeps the `@claude_limits_in_status` cases; a polled line through the exported `parse` gives a window with `@name_pinned 1` and `@name_auto 1` as not pinned, and one with only `@name_pinned 1` as pinned; in `server/src/actions.test.ts`, `renameWindow` unsets `@name_auto` with a name and without one (a deliberate pin of the tmux command line). Run `pnpm --filter server test` and see them fail.
- [x] 5.2 Add the documented field `windowTitles` to `HubSettings` in `shared/types.ts`, its default and its narrowing in `server/src/settings.ts`; verify the settings tests pass.
- [x] 5.3 In `server/src/host.ts`, add `@name_auto` and `@twb_window_titles_off` to `FIELDS`, compute `pinned` as design D7 says, export `parse`, move the option writes of `poll()` into the pure function and add the `windowTitles` field; in `server/src/index.ts`, set `host.windowTitles` in `attachHost` and in `settings.on('change')`; in `server/src/actions.ts`, unset `@name_auto` in both branches of `renameWindow`. Verify `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 5.4 Audit every site that sets `@name_pinned` (`grep -rn name_pinned server/src host-kit`): for each, record in this task whether it renames an existing window (clears `@name_auto`) or names a window it has just created (unchanged, design D5).
  - `server/src/actions.ts` `renameWindow` (both branches): renames an existing window by hand; clears `@name_auto`.
  - `host-kit/tmux-window-title.sh` `cmd_rename` (both branches): renames an existing window by hand; clears `@name_auto`.
  - `host-kit/tmux-window-title.sh` `cmd_prompt`: sets `@name_pinned` with `@name_auto` (the generated title).
  - `server/src/actions.ts` `openSpace` (new session), `folderWindow`, worktree windows, `tempSpace` and `newWindow` (new windows), and `server/src/tasks.ts` (a task's new window): name a window they have just created; unchanged.
  - `host-kit/tmux-spaces.sh` `resurrect-save` and `resurrect-restore`: pin existing windows again after a restore; found by this audit, they now save and restore `@name_auto` too (design D5, new case in `scripts/test-spaces.sh`, seen failing first).
  - `host-kit/tmux-window-title.sh` `cmd_refresh` and `server/src/host.ts` only read it.
- [x] 5.5 Boot smoke test, because `server/src/index.ts` changes: start the hub with a temporary data folder and config, its own `TMUX_TMPDIR` and no `TMUX`/`TMUX_PANE`, wait for the line «tmux-web-bridge escuchando», stop it; record the line in this task.
  - `tmux-web-bridge escuchando en http://127.0.0.1:17681 (1 máquinas, config /tmp/twbsmoke.…/config.yaml)`, with one local machine on an isolated tmux (`-f /dev/null`) and `windowTitles: false` in `settings.json`: the hub set `@twb_window_titles_off 1` there, and the log holds no error.
- [x] 5.6 Add the pattern of a hub setting carried to the machines as a global tmux option (design D6) to «Conventions» in `docs/dev-standards/server-standards.md`; verify with `ka docs-check`.
- [x] 5.7 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 6. Panel: the switch in Ajustes › Máquinas

- [x] 6.1 Add the `Toggle` «Título de las ventanas a partir del primer prompt» after «Límites en la status line» in `web/src/components/Settings.tsx`, writing `{ windowTitles: on }` with `hub.send`, with a description that says Claude titles the window on the first prompt of each new session and never replaces a name set by hand or by a task; name it in the `hint` of the `machines` entry of `SECTIONS`. Verify `pnpm --filter web typecheck` passes.
- [x] 6.2 Check it by hand against a hub started as in 5.5 (with an isolated local machine), at a phone width and a wide one: the switch shows on, turning it off sets `@twb_window_titles_off 1` on the isolated tmux, and a window with `@name_auto 1` shows without the pinned colour.
  - Built panel served by an isolated hub (own `TMUX_TMPDIR`, tmux with `-f /dev/null`, `allowWithoutTailscale`), driven with agent-browser at 1280×800 and 390×844: the switch shows on in Ajustes › Máquinas; off sets `@twb_window_titles_off 1`, on again sets `0`; the window with `@name_pinned 1` and `@name_auto 1` shows in the text colour and the one pinned by hand in the pinned colour, at both widths; «Renombrar ventana» on the generated title opens empty with the title as placeholder.
- [x] 6.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 host-kit: `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh` passes.
- [x] 7.2 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 7.3 web: `pnpm --filter web typecheck` passes.
- [x] 7.4 Project checks from `ka scope`: `ka features-check` and `ka docs-check` pass, and `pnpm boundaries` passes (the branch changes `server/**`, `web/**` and `shared/**`).

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Update `README.md`: the hook in «Qué toca el kit», the permission rule and its marker, the switch in Ajustes › Máquinas, and that only the kit's rename and «Renombrar ventana» make a generated title the owner's; verify the paths and names it gives against the code.
- [x] 8.2 Run `/ka:update-docs` for what groups 3 to 6 left out of the standards documents; verify with `ka docs-check`.
- [x] 8.3 Add the changelog entry with `/ka:changelog` (a flow visible to the end user and a new hub setting).
- [x] 8.4 Commit the group with `/ka:commit`.

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 8 requirements implemented, design followed, no critical issue. Two warnings, scenarios with no test: «A session outside tmux» and «Claude Code settings left alone» (`--skip-claude`). Fixed with a case in `scripts/test-window-title.sh` and one in `scripts/test-kit-update.sh`; each seen failing under a mutation (the outside-tmux guards giving the instruction; `--skip-claude` ignored) and passing on the code.
- [x] 9.2 Run `/ka:adversarial-review window-title-from-first-prompt`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round recorded at f5a2a33 (pre-pr). Blockers: R1-01 CRITICAL, the `Bash(tmux rename-window:*)` rule lets `\; run-shell …` through; R1-02 REQUIRED, the spec said a compacted session gets no title while D3 gives it when compaction comes before the first prompt. Questions withdrawn with the owner's answers: R1-04 (the generated title stays after Claude exits), R1-05 (a nested `claude -p` is accepted), R1-06 (the owner asks for a run with a real Claude Code now: task 9.2.6). The spec delta, the proposal and design D8 were rewritten for both blockers.
  - [x] 9.2.1 Add the failing cases to `scripts/test-window-title.sh` (spec «The kit allows Claude to rename its window without asking»): `tool pre` with a Bash call `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'` prints `permissionDecision` `allow`; it prints nothing for the same rename followed by `\; run-shell 'touch …'`, for a title `'Login;'`, for a title with `#`, for `-t 2`, for `git status`, and for a non-Bash tool whose input mentions `rename-window`. Add the case «A session compacted after its first prompt»: startup, a prompt, `start` with `compact`, a prompt → no instruction.
  - [x] 9.2.2 In `scripts/test-kit-update.sh`, replace the lines of the rule and its marker (and the `--skip-claude` case of 9.1, which only checked them) with one check after install, update and uninstall: no `permissions.allow` entry mentions `tmux rename-window`, and `Bash(ls:*)` is still there.
  - [x] 9.2.3 Implement the check in `host-kit/tmux-window-title.sh` (design D8), at the top level before the fast path of `tool`, only for `tool pre` and a payload that holds `rename-window`; add «without quotes, `;`, `#`» to `TITLE_INSTRUCTION`.
  - [x] 9.2.4 Remove the grant from `host-kit/install.sh` (`RENAME_RULE`, `PERM_MARK`, `GRANT`, the `jq` arguments, the message and the header lines) and give `uninstallScript` of `server/src/kit.ts` back its form on `master`.
  - [x] 9.2.5 Update what named the rule: `README.md` («Qué toca el kit», the task board's note, the feature line), «Structure» and the testing lines of `docs/dev-standards/host-kit-standards.md`, the changelog entry (rewrite it with `-f`), and the comment of `WindowInfo.pinned` in `shared/types.ts` (R1-07).
  - [x] 9.2.6 Run a real Claude Code against the branch's kit in an isolated tmux (own `TMUX_TMPDIR`, `-f /dev/null`, a temporary `CLAUDE_CONFIG_DIR` holding only the kit's hooks and the account's login): a first prompt gets the title without a permission prompt; record the result here.
    - Claude Code 2.1.337, `--permission-mode default`, no permission rule in the temporary settings, no `notify.env`. The prompt «arregla el login en el móvil, que no guarda la sesión…» renamed the window «work» to «Login móvil sin sesión» with no permission prompt, left `@name_pinned 1` and `@name_auto 1`, and the second prompt kept the name. Control run, the same with `allow_rename` turned off in a copy of the kit: Claude Code asked «Do you want to proceed?» («A variable in this command can't be checked before it runs»), so a `Bash(tmux rename-window:*)` rule would not have spared the prompt either. A first run in the account's default auto mode proved nothing (auto mode decides by itself) and was discarded.
  - [x] 9.2.7 Run the host-kit and server tests and typecheck, `/opsx:verify`, and commit with `/ka:commit`.
    - The four kit tests, `pnpm --filter server test` (1004 pass) and both typechecks pass; `ka docs-check`, `ka features-check`, `openspec validate` and `pnpm boundaries` pass. `/opsx:verify`: no critical issue; one warning fixed, the sentence of `docs/FEATURES.md` on task windows that still proposed the `Bash(tmux rename-window:*)` rule. The mutations of `allow_rename` (a prefix rule, any tool) make the negative cases fail.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
- [x] 9.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 of PR #171 at 54fbc22 (full): R1-01, R1-02 and R1-03 resolved; R2-01 QUESTION (the windows the hub names at launch never get a title) escalated with the owner's answer: they go through the same flow; R2-02 SUGGESTION waits for the evaluator. The budget was reset for the scope change; the next round is a full review.
  - Round 2 of PR #171 at 4b4009c (full, new budget): R2-01 and R1-07 resolved, no blocker; `ka review-rounds gate` passed. `ka-evaluator` scored R2-02 5, R3-02 4, R3-01 3: none reaches 8, so nothing was offered; R2-02 is listed in the final review comment of the pull request, the others dropped.
  - [x] 9.4.1 Add the failing assertions (spec «A window the panel names when it opens it is titled too»): in `server/src/ext.test.ts`, a launch without an item sets `@name_auto 1` on its pane before the `send-keys` that starts Claude, and a launch with a card does not; in `server/src/actions.test.ts`, `openWorktree` sets it in both branches, and `newWindow` with a typed name does not; in `server/src/temp.test.ts`, the `set-option` of a temp window in a space also sets it.
  - [x] 9.4.2 Implement design D9 in `launchTask` (`server/src/tasks.ts`), `openWorktree` and `tempSpace` (`server/src/actions.ts`), and update their doc comments.
  - [x] 9.4.3 Update the switch's text in `web/src/components/Settings.tsx`, the README feature line and the changelog entry: the windows the panel names when it opens them are titled too; a name typed for the window and a task's name are not.
  - [x] 9.4.4 Run the server tests and typecheck, the web typecheck and the host-kit tests, `/opsx:verify`, and commit with `/ka:commit`.

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features window-title-from-first-prompt` to write the sections of the `window-title` capability in `docs/FEATURES.md`.
- [x] 10.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 10.3 Commit the catalogue with `/ka:commit`.

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply.

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 9a15323: the owner declined the deploy and asked for the cases to try by hand instead.
- [x] 12.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.
  - The owner takes PR #171 as good, without a manual review.

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 322 sections verified with the change's spec deltas.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial», then offer the comment and closing of Issue #141 and the removal of the worktree.
