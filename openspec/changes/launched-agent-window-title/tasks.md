# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/launched-agent-window-title` from `master` in its own worktree
  - Created for this session by the agent that launched it, from `master` at d52cb73e

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of `board.ts`, `tasks.ts`, `agent-launcher.ts`, `agent-messenger.ts` and `twb-agent.sh`, and write one line per module: up to date, or updated in this change
  - `board.test.ts`: tests updated in this change (the launch of an agent's task expects the worktree's name today)
  - `ext.test.ts` (`tasks.ts`): tests added in this change (a launch with a worktree and no work item)
  - `agent-launcher.test.ts`: tests added in this change (two launches with one title)
  - `agent-messenger.test.ts`: tests up to date (names shared by two agents, a reply after a restart)
  - `scripts/test-agent.sh`: tests updated in this change (what the help and the skill say of the title)
- [x] 2.2 Before the fix, run `ka review-rounds escape --path server/src/board.ts --line 1114 --reason "A launched agent's window takes its worktree's name for good, as no rename instruction replaces it"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: which name does a window keep when its launch gives the agent no rename instruction? Name the section instead if it already asks it

## 3. Name the window after the title

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.5, `design.md` (D1, D2) and the spec delta of `agent-launch`
- [x] 3.2 Test first, in `board.test.ts`: the launch of an agent's task with a worktree is named after its title, without one too, and the task of a GitHub issue with a worktree keeps the worktree's name. Verify the first fails with the code of `master` and write its output under this task
  - Red on the code of `master`: `board.test.ts`, «the queue launches an agent's task…»: `name: 'feat/login'` where `'Login'` is expected
- [x] 3.3 Name the window after the title for the origin `agent` in `TaskBoard.launch()` (D1), and verify the tests of 3.2 pass
- [x] 3.4 In `ext.test.ts`, verify that a launch with a worktree and no work item names the window with its title cut to 30 characters, pins it without `@name_auto` and gives the agent no rename instruction, for the three agents. See it fail with a mutation, as the code already does it
- [x] 3.5 In `agent-launcher.test.ts`, verify «Two launches with one title»: both open, each tied to its orchestrator, `send` by the name with a space and an accent is a 409 with both addresses, and a message to one address reaches it; with one launch only, `send` by its name reaches it. See it fail with a mutation
- [x] 3.6 Commit the group with `/ka:commit` once its test files pass

## 4. Say what the title is for

- [x] 4.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 4.2 and 4.3, `design.md` (D3) and the spec delta of `agent-launch`
- [x] 4.2 Test first, in `scripts/test-agent.sh`: the orders of the help, before the skill's text, say that the title is the agent's name and that up to 30 characters fit, and so does the skill. Verify both checks fail before the text is written
- [x] 4.3 Add the sentence to `cmd_help()` and to the bullet on the title of `twb-orchestrate` (D3), and verify `scripts/test-agent.sh` passes
- [x] 4.4 Commit the group with `/ka:commit` once its test files pass

## 5. Check with a hub of its own

- [x] 5.1 With a hub of its own (data folder, port and tmux socket apart from the owner's, `-f /dev/null`) and a fake agent, launch through `twb-agent.sh` one agent with a worktree and one without, and the task of a GitHub issue with a worktree. Write under this task the name of each window
  - `launch linux-box … 'Página de pagos' --worktree feature/42-payments-page` (Claude Code): «Página de pagos», pinned, not marked as generated
  - `launch auto … 'Revisar la seguridad del módulo de pagos'`, no worktree: «Revisar la seguridad del módu…»
  - `launch --space 1 'Página de pagos' --worktree feature/43-payments-page --agent copilot`: «Página de pagos»; `send` by that name is then refused with both addresses
  - `launch linux-box … 'Correo de avisos' --worktree feature/44-mail --agent agy`: «Correo de avisos», and `send` by its name finds it
  - The task of a GitHub issue with the worktree `feature/45-arreglar-el-login`: «feat/45-arreglar-el-login», as before

## Fix of round 2

- [x] F.1 R2-01: with the machine less loaded, run `pnpm --filter server test` until a full run passes, and correct the note of 6.1, which left out the failures of `task-seen.test.ts` on this branch. Untick 6.1 until then
- [x] F.2 The comment of `TaskForm` (`web/src/components/TaskForm.tsx`) says how the window of an agent's launch is named
- [x] F.3 Run the test commands of the touched layers, `web` included, and commit the group with `/ka:commit` once they pass

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
  - Both pass: 3680 of 3680 tests, once the load of the machine from other work went down
  - Under a load of 18 to 31, a first full run failed with its output cut before the name of the test, and the next five failed «every finished turn of a session's window counts as seen…» (`task-seen.test.ts`), and one of them also the Gemini accounts test of Issue #237. The first is not of this change: on its own under that load it fails now and then both on this branch (2 of the first 3 times) and on the base commit d52cb73e (2 of 6). `markTurnsSeen()` (`server/src/actions.ts`) waits a fixed 300 ms for the kit, which is then too short. Proposed to the owner as an issue
- [x] 6.2 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 6.3 Run `ka pr-check --before-review` and fix every failure

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 With `/ka:update-docs`, bring `README.md` and the standards up to date with the change, and verify no document still says that a launched agent is named after its worktree
- [x] 7.2 Add the changelog entry with `/ka:changelog`
- [x] 7.3 Commit the group with `/ka:commit`

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 8.2 Run `/ka:adversarial-review launched-agent-window-title`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 8.3 Open the pull request with `/ka:commit --pr`
- [x] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features launched-agent-window-title` and verify `ka features-check --strict` exits 0
- [ ] 9.2 Run the test commands of the touched layers and commit with `/ka:commit` once they pass
  - Host-kit passes. No full run of `server` nor `web` was clean after the catalogue's edit, on a machine with a load of 14 to 30 from other work. Only `docs/FEATURES.md`, which no test reads, had changed since the clean runs of F.3
  - `server`, five runs of 3680 tests, each with one failure: four times the test of `task-seen.test.ts` of 6.1, once the «Abrir carpeta» one of Issue #261
  - `web`: 1119 pass, 14 skipped and one ran out of time (`keys.spec.ts`, Escape held down); that file then passed on its own three times over
  - The catalogue was committed all the same, so that the human review reads it; the owner is asked what to do with the test of `task-seen.test.ts`

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite; this step does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [ ] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 11.2 Ask the owner who reviews the pull request and record the answer

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 12.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive launched-agent-window-title -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
