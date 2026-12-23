# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/untrusted-names-and-copilot-answers` in its own worktree with `/ka:git-worktree create`, from `master` (no issue exists), and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/actions.test.ts`, `server/src/copilot.test.ts`, the tests of `shared/shell.ts` and `shared/panes.ts`, `scripts/test-window-title.sh` and `scripts/test-spaces.sh`, and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `actions.test.ts`, `panes.test.ts`, `copilot.test.ts`: tests updated/added in this change
  - `shared/shell.ts`: tests added in this change (`panes.test.ts`, with a real shell)
  - What tmux makes of a folder or a name: tests added in this change (`tmux-text.test.ts`, with a real tmux)
  - `scripts/test-window-title.sh`, `scripts/test-spaces.sh`: tests updated/added in this change
- [x] 2.2 Run `ka review-rounds escape --path <file> --line <n> --reason "<the bug>"` for each bug, on the line of `master` that holds it: the reload of the kit and of the hub, the new space of the kit and of the hub, the kit's shortcut, the TAB of the resume command, the names expanded by a rename, the plan's name, the token's check, `curl`'s output and the unbounded login; verify what each records
- [x] 2.3 Write into the host-kit and server standards, with `/ka:update-docs`, the questions a reviewer needed (does tmux expand this argument? can the separator of this line be in the value? what can the machine's own settings make this tool print?), or name the section that already asks each

## 3. Folders and names in the host kit

- [x] 3.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 3.2 to 3.7, `design.md` (D1 to D4) and the spec deltas
- [x] 3.2 Reloading a pane in a folder named `x#(touch …)y`, with an agent and without one, starts there and runs nothing (D1). Verify new checks in `scripts/test-window-title.sh` fail before the fix and pass after it
- [x] 3.3 Resuming in a folder with a TAB or a new line in its name, on a reload and on a close, uses the whole folder, and the popup counts one agent; the copied command, run by a shell, enters the folder (D3). Same verification
- [x] 3.4 An id with other characters resumes as with none, on a reload, on a close and on `resurrect-restore` (D4). Verify in `scripts/test-window-title.sh` and `scripts/test-spaces.sh`, failing first
- [x] 3.5 `tmux-spaces.sh new` takes a pane id or a folder, and the shortcuts of `tmux.conf` pass the pane id (D2). Verify in `scripts/test-spaces.sh`, with the binding of the real `tmux.conf` run against a folder with a quote and one with `#(…)`, with a name and without one, failing first
- [x] 3.6 The names of `cmd_refresh`, `cmd_rename` and `agy-hook.sh` are kept as given (D1). Verify in `scripts/test-window-title.sh`, failing first
- [x] 3.7 A name or a folder that ends in `;` is kept (`tmux_arg` of `lib.sh`, D1). Verify in both scripts, failing first
- [x] 3.8 Commit the group with `/ka:commit` once `scripts/test-window-title.sh` and `scripts/test-spaces.sh` pass; the commit carries the change's OpenSpec artifacts

## 4. Folders and names in the hub and the panel

- [x] 4.1 Delegate this group to `ka-developer`: layers `server` (with `shared/`) and `web`, tasks 4.2 to 4.7, `design.md` (D1, D3, D4 and D5) and the spec deltas
- [x] 4.2 Move `tmuxLiteral` to `server/src/exec.ts` and use it in each call of `actions.ts` that gives tmux a folder or a name: opening a space, a new space or window with a name, renaming either, and reloading a window without the kit, whose folder may hold a TAB. Verify against a real tmux of the test's own that a folder named `x#(touch …)y` runs nothing and that each name comes out as given, failing first
- [x] 4.3 `resumeCommand` leaves out an id with other characters, for the three agents (D4). Verify with a unit test that fails first
- [x] 4.4 `shellPath` gives control characters to `shellWord` (D5). Verify with a test that has a real shell enter the folder, failing first, and that an ordinary path is copied as before
- [x] 4.5 A folder or a name that ends in `;` is kept (`tmuxArg`, D1), and `temp.ts` gives its folder through it too. Verify against the real tmux of the tests, failing first
- [x] 4.6 Reloading without the kit asks each pane's folder by its id (D3). Verify that a folder that holds another pane's id leaves that pane's program running, failing first
- [x] 4.7 The panel's close dialog says no session id is kept when the id is not used (D4), with one check exported by `shared/panes.ts`. Verify the check with a unit test and the web typecheck
- [x] 4.8 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. The reading of Copilot's usage

- [x] 5.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), tasks 5.2 to 5.4, `design.md` (D6 to D8) and the spec delta of `copilot-usage`
- [x] 5.2 With `verbose`, `trace-ascii` or `libcurl` in `~/.curlrc`, neither a failed request nor a good one prints the token, and the reason is `curl`'s error line (D6). Verify in `server/src/copilot.test.ts` with the real script and the real `curl`, failing first
- [x] 5.3 A token variable with a quote and a new line makes no request and writes no file (D7). Verify in the same file, failing first
- [x] 5.4 The login, plan, message and reason are bounded, and the plans `__proto__` and `constructor` are shown as text (D8). Verify in the same file, failing first
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 6. Fix of the review before the pull request

- [x] 6.1 Delegate this group to `ka-developer`: layers `host-kit` and `server`, tasks 6.2 to 6.7, `design.md` (D9 to D12) and the spec deltas; findings R1-01 to R1-05
- [x] 6.2 The bindings `N`, `R` and `,` of `tmux.conf` keep the name offered or typed and run nothing of it (R1-01, D9). Verify in `scripts/test-spaces.sh` with the real keys, failing first
- [x] 6.3 Uninstalling the kit gives `prefix + ,` back to tmux and leaves no binding of the kit (R1-01, D9). Verify in the test of `unbindKitKeys`, failing first
- [x] 6.4 The kit keeps the new line at the end of a folder's name on a reload, a new space, a close and a resume (R1-02, D10). Verify in `scripts/test-window-title.sh` and `scripts/test-spaces.sh`, with a sibling folder without it, failing first
- [x] 6.5 Without the kit, a folder with a new line followed by a space, a TAB or `#[` is reloaded where it was (R1-03, D11). Verify in `server/src/tmux-text.test.ts`, failing first
- [x] 6.6 The reason of a script that did not run is bounded (R1-04, D12). Verify in `server/src/copilot.test.ts`, failing first
- [x] 6.7 A folder whose name ends in spaces opens as itself, with its sibling's space open (R1-05, D10). Verify with a real tmux and a real shell, failing first
- [x] 6.8 Update the standards that the fix makes false or silent with `/ka:update-docs` and the branch's changelog entry with `/ka:changelog`
- [x] 6.9 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `scripts/test-window-title.sh` and `scripts/test-spaces.sh` pass

## 7. Fix of round 2

- [x] 7.1 Delegate this group to `ka-developer`: layers `host-kit` and `server` (with `shared/`), tasks 7.2 to 7.6, `design.md` (D13 to D15) and the spec deltas; findings R2-01 to R2-04
- [x] 7.2 The hooks of `agy` and Copilot CLI approve only on the text `allow` (R2-01, D14). Verify in `scripts/test-window-title.sh` with a `jq` that exits 0 on an empty input, failing first, and in the containers with jq 1.6
- [x] 7.3 The prompts `N`, `R` and `,` keep a name with `%%`, quotes and `run-shell`, and run nothing of it, and a folder or a name with `$` is read whole (R2-02, D13). Verify in `scripts/test-spaces.sh` with the real keys, failing first on tmux 3.3a and 3.4
- [x] 7.4 A subfolder with a TAB in its name opens as itself, in a space without the TAB (R2-03, D15). Verify in `server/src/actions.test.ts` and with a real tmux, failing first
- [x] 7.5 The next and previous space start from the current one without `list-clients -f`, in the kit and in the tests (R2-04, D13). Verify in `scripts/test-spaces.sh`, failing first on tmux 3.2a
- [x] 7.6 Run `scripts/test-window-title.sh` and `scripts/test-spaces.sh` on tmux 3.2a, 3.3a, 3.4 and 3.5a and verify both pass; a failure that `master` has too and is the test's own is fixed or its cause written here
  - 101 of 101 and 582 of 582 on the four, and on tmux 3.8
- [x] 7.7 Update the standards with `/ka:update-docs` (the prompts by version, `jq -e`, the reading with a mark) and the branch's changelog entry with `/ka:changelog`
- [x] 7.8 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and the six scripts of the host kit's tests pass

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, and the tests and typechecks of `browser-extension` and `stream-deck-plugin`, which import `shared/`, and verify all pass
- [x] 8.2 Run the six scripts of the host kit's tests (`scripts/test-kit-update.sh`, `test-window-title.sh`, `test-spaces.sh`, `test-statusline.sh`, `test-native-host.sh`, `test-agent.sh`) and verify all pass
- [x] 8.3 Run `ka pr-check --before-review` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Update the host-kit and server standards with `/ka:update-docs` (how text goes to tmux, how a folder is read, what the usage reader accepts) and verify no line contradicts the code
- [x] 9.2 Add a `security` entry with `/ka:changelog` that tells the owner to update the kit of each machine, and verify the file
- [x] 9.3 Commit with `/ka:commit` once the tests of the layers whose files changed pass

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review untrusted-names-and-copilot-answers`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features untrusted-names-and-copilot-answers` and verify `ka features-check --strict` exits 0
- [x] 11.2 Run `pnpm --filter server test` and commit with `/ka:commit` once it passes

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 7d0e89b: the owner declined it
- [x] 13.2 Ask the owner who reviews the pull request and record the answer
  - The owner took it as good, without a manual review

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive untrusted-names-and-copilot-answers -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- The stale notification button goes in the next change; the release 1.54.0 waits for both.
