# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/258-space-opens-the-window-of-a-renamed-one` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/host.test.ts`, `server/src/reorder.test.ts` and every test that fakes the poll's fields, look for one of `server/src/terminal.ts`, and write one line per module: up to date, or updated in this change
  - `server/src/terminal.ts`: no tests of its own; added in this change
  - `server/src/host.test.ts`: up to date (its rows are built from `FIELDS`); cases of `parse` added in this change
  - `server/src/reorder.test.ts`: up to date; its group is made on purpose and stays healthy
  - `server/src/notifications.test.ts` and `server/src/tmux-env.test.ts`: up to date, they fake the poll from `FIELDS`
- [x] 2.2 Before the fix, run `ka review-rounds escape --path server/src/terminal.ts --line 38 --reason "new-session -t joins an existing tmux group that has the space's name, left by a renamed space"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: which tmux objects does this command find by name, and can another space hold or have held that name?

## 3. A group of its own for each space (server)

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.5, `design.md` and the spec delta
- [x] 3.2 Write `server/src/terminal.test.ts` against a tmux of its own, opening the terminal with `openTerminal` and a fake socket: the scenarios of «A space's terminal shows the windows of that space». Verify the first two fail with the previous code, showing the other space's window and losing the new one's
  - Red with the previous code: `'old' !== 'new'` (the other space's window) and `['extra']` where `['new']` was expected (the new space's window closed)
- [x] 3.3 Open the terminal with the command of D1. Verify the tests of 3.2 pass
- [x] 3.4 Write the failing tests of D2 and D3: `parse` with groups whose names hold commas, a web session first in the group and a group made on purpose; and, against the real tmux, a mixed space refused with its reason and command, the first space of the group opening, and the command run through `sh` leaving both processes alive and apart
- [x] 3.5 Read the groups in the poll, answer `mixedWith`, and refuse with `{ t: 'exit', reason, command }`, typed in `shared/types.ts` (D2 to D4). Verify the tests of 3.4 and `host.test.ts` pass
- [x] 3.6 Commit the group with `/ka:commit` once the test files it touched pass

## 4. The reason of a terminal that is not opened (web)

- [x] 4.1 Delegate this group to `ka-developer`: layer `web`, task 4.2, `design.md` and the spec delta
- [x] 4.2 Show the reason, the command and a button that copies it in the notice of a closed terminal, and clear them on «Reconectar». Verify `pnpm --filter web typecheck` passes
- [x] 4.3 Audit the `exit` message of `/ws/term`: list every producer and consumer and confirm each uses the shared type
  - Producers: `server/src/terminal.ts` (a refused mix, a process that does not start, the end of the client), all through `TerminalExit`. Consumer: `web/src/components/TerminalView.tsx`, through the same type. `browser-extension` and `stream-deck-plugin` do not open `/ws/term`
- [x] 4.4 Run a hub of its own on a tmux of its own (`TMUX_TMPDIR`, `-f /dev/null`) with two mixed spaces and a clash of names, and check in a browser at 390 px and at a computer's width: the notice, the copy, «Reconectar» after the command, and the right window for the clash. Write the result under this task
  - At 390x844 and 1280x800: the clash of names opens its own window; the mixed space shows the reason, «notes» and the whole command, with no sideways scroll; «Copiar» copies it; «Reconectar» repeats the notice while mixed and opens the terminal once the mix is gone; with the command run while the notice is on screen, the panel follows the window to `shop-2` by itself
- [x] 4.5 Commit the group with `/ka:commit` once the typecheck passes

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, findings R1-01 to R1-04, tasks 5.2 to 5.5, `design.md` (D2, D3) and the spec delta
- [x] 5.2 R1-01, R1-04: write failing cases in `server/src/terminal.test.ts` (names with `:` and `.`; a window opened later in the new space when the command ran in a shell without `SSH_AUTH_SOCK`), then name the new space with letters, digits, spaces, `_` and `-` only and make it with `-E`
- [x] 5.3 R1-02: write failing cases for a window opened, and another closed, after the notice: nothing changes, no space is made and the command says why; then have tmux compare the space's windows before anything else
- [x] 5.4 R1-03: write failing cases for a hub that has not read the machine: a mixed space is refused after the reading, a healthy one opens with the size and window asked for meanwhile, a panel that leaves gets no terminal, and a failed reading is told; then wait for the first reading in `openTerminal`
- [x] 5.5 Run the new cases on tmux 3.2a, 3.4 and 3.8
  - `terminal.test.ts` and `host.test.ts`: 41 of 41 on the three. Red before the fix: `can't find session: web` with «web: api»; the window opened after the notice closed; `[]` in place of the agent's socket; the terminal of a mixed space opened with no reading
- [x] 5.6 The Impact of `proposal.md` names the files the rules live in; check the notice with the new command at 390 px
  - At 390x844 the longer command is read whole, with no sideways scroll; run after a window was opened, it changes nothing and says so
- [x] 5.7 Commit the group with `/ka:commit` once the full test commands of the layers the change touches pass

## 6. Fix of round 2

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, finding R2-01, task 6.2, `design.md` (D3) and the spec delta
- [x] 6.2 R2-01: write the failing case in `server/src/terminal.test.ts` (the notice names the space the command makes and says that a terminal with the old one open is disconnected), then have `mixedReason` say it
- [x] 6.3 Commit the group with `/ka:commit` once the full test commands of the layers the change touches pass

## 7. Fix of round 3

- [x] 7.1 R3-01: say in the spec delta that only a hub that has not read the machine yet reads it before it opens a terminal, as D2 decides and the code does. No layer holds the path: the session writes it
- [x] 7.2 Commit the group with `/ka:commit` once the full test commands of the layers the change touches pass

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 8.2 Run `pnpm --filter web typecheck` and, since `shared/` changes, the typecheck and tests of `browser-extension` and `stream-deck-plugin`, and verify they pass
- [x] 8.3 Run `ka pr-check --before-review` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 With `/ka:update-docs`, write in `server-standards.md` how a session is grouped with a space
  - Written with task 2.3, in the same rule: a session is grouped with a space only through the command of `terminal.ts`; the list of tests on a real tmux names `terminal.test.ts` and `reorder.test.ts`
- [x] 9.2 Add the changelog entry with `/ka:changelog`
- [x] 9.3 Commit the group with `/ka:commit`

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review space-terminal-own-group`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features space-terminal-own-group` and verify `ka features-check --strict` exits 0
- [x] 11.2 Run the test command of each layer the change touches and commit with `/ka:commit` once they pass

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at f69aabc0: deployed with the owner's yes; the hub answers with that commit. It replaced the trial of PR #259, as the owner chose
- [x] 13.2 Ask the owner who reviews the pull request and record the answer
  - The owner tried it on their hub and took it as good, without a manual review

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive space-terminal-own-group -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- Then the release the owner asked for, with `/ka:release`.
