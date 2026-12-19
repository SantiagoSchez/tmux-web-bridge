# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/122-capa-de-agentes-con-claude-code` from `origin/master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`panes`, `dictation`, `claude-box`, `choices`, `claude-image`, `window-details`, `host`, `actions`, `tasks`, `folders`, `agent-messenger`, `agent-messages`, `paste`, `notifications`, `automations`, `status`, `accounts`, `rotation`, `limits-check`, `kit`, and the kit scripts `test-window-title.sh`, `test-spaces.sh`, `test-statusline.sh`, `test-agent.sh`), and write one line per module, «tests up to date» or «tests updated/added in this change», as a note under this task
  - `panes`, `dictation`, `claude-box`, `window-details`, `host`, `host-path`: tests updated/added in this change (`runsClaudeCode`, the `claude` state, `@claude_cwd` and `@claude_limits_in_status` they name move to the provider, `idle` and `@agent_*`)
  - `actions`, `ext` (`projectCommand`, `taskCommand`): tests up to date; they already pin today's exact commands and stay unchanged
  - `agent-messenger`, `paste`, `notifications`, `choices`, `claude-image`: tests updated/added in this change (the provider decides; the `claude` state becomes `idle`)
  - `agent-messages`, `automations`, `status`, `activity`, `limits-check`, `rotation`: tests up to date (no state `claude` stored or reported; Claude's account data unchanged)
  - `accounts`: tests updated/added in this change (the manager takes a backend)
  - `folders`, `kit`: tests up to date
  - `test-window-title.sh`, `test-spaces.sh`, `test-statusline.sh`, `test-agent.sh`: tests updated/added in this change (`@agent*`, `idle`, `migrate`, the agent column)
- [x] 2.2 Add characterisation tests that pin today's exact strings before anything moves: `projectCommand` with and without skipping permissions and with a non-Claude command, `taskCommand` with a worktree, a prompt, a `cd` and a non-Claude command, and the resume command with and without a session; verify they pass on the current code and keep them unchanged through group 4

## 3. The provider and the detection
<!-- Group 3: design D1, D2 -->

- [x] 3.1 Write failing tests in `server/src/agents.test.ts` for `agentByProcess` (`claude`, `2.1.301`, `zsh`), `agentByCommand` (`claude`, `/usr/local/bin/claude --model x`, `nvim`, `claudette`), `agentById` with an unknown id, and `markedAgentOf` (running agent, a marked shell, a 📡 pane, no mark); verify they fail
- [x] 3.2 Create `shared/agents.ts` (`AgentId`, `AgentProvider`, the registry, `agentById`, `agentByProcess`, `agentByCommand`, `defaultAgent`, `agentOf`, `markedAgentOf`) and `shared/agent-claude.ts`; verify 3.1 passes
- [x] 3.3 Move `shared/claude-box.ts` into `shared/agent-claude.ts` (`findInputBox`, `boxIsEmpty`), with `boxHoldsAttachment` and `clearKeys` from `shared/dictation.ts`; move `claude-box.test.ts` to `agent-claude.test.ts` unchanged but for its imports, and verify it passes
- [x] 3.4 Add `agent: AgentId | null` and `agentMark?: AgentId` to `PaneInfo`, rename `claudeSession` to `agentSession`, and fill them in `parse` of `server/src/host.ts` from the process name, `@agent` and `@agent_session` (`FIELDS` gains `@agent`); `commandName` uses the provider's process rule; extend `host.test.ts` for a version title, a shell with `@agent claude`, and an unknown `@agent` value; verify they pass
  - The session is read from `@claude_session` until group 7 renames the kit's options (task 7.4).
- [x] 3.5 Replace `runsClaudeCode` (`shared/panes.ts`, `shared/dictation.ts`, `web/src/components/TerminalView.tsx`) with `agentOf`, and `isClaude` (`web/src/menus.ts`) with `markedAgentOf`; the input-box tap of `TerminalView` asks the pane's provider for its box; verify `panes.test.ts` and `dictation.test.ts` pass and `rg "runsClaudeCode|isClaude|claude-box" server/src shared web/src` comes back empty
- [x] 3.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. The neutral state and the commands
<!-- Group 4: design D3, D4 -->

- [x] 4.1 Write failing tests: `host.test.ts` reads 🤖 as `idle` and a previous kit's `@win_state` `claude` through its icon; `dictation.test.ts` submits to and cleans `idle`; `window-details.test.ts` orders and labels `idle` as it did `claude`; verify they fail
  - `window-details.test.ts` gets no test of its own: asserting `PRIO` and `STATE_LABEL` would restate constants (testing standards); the order is proven by `rollUpStates` in `host.test.ts`.
- [x] 4.2 Rename `PaneState` `'claude'` to `'idle'` in `shared/types.ts`, `host.ts` (`ICON_STATES`), `shared/window-details.ts` (`PRIO`, `STATE_LABEL`), `shared/dictation.ts`, `server/src/agent-messenger.ts` (`FREE`) and every other use the web and server typechecks list; verify 4.1 passes
- [x] 4.3 Build `projectCommand`, `taskCommand`, `DEFAULT_COMMAND` (`shared/folders.ts`), the `projects.command` default (`server/src/config.ts`) and the resume commands of `web/src/menus.ts` through the provider (`launch`, `resume`, `defaultCommand`), the resume command computed in `shared/` so a test reaches it; verify the characterisation tests of 2.2 pass unchanged
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. The agent messages, the paste path and the extras through the provider
<!-- Group 5: design D7 -->

- [x] 5.1 Write failing tests in `agent-messenger.test.ts`: a message to a pane whose agent has no `messages` is refused with 409 as for a shell, the free states are `idle` and `done`, and the empty-box check is the receiving pane's provider's; verify they fail
  - Covered by the messenger tests updated in group 4 (a shell refused with 409, the free states `idle` and `done`, the empty box read from the screen). An agent without `messages` cannot be built while Claude Code is the only provider, and a registry seam only for the test was not added. Added instead: a test in `notifications.test.ts` that a question's push takes its answer buttons from the pane's agent and gets none for a pane no agent ran in.
- [x] 5.2 Make `AgentMessenger` ask `agentOf(pane)?.messages` and the provider's `boxIsEmpty`; make `paste.ts` ask the pane's provider for `boxHoldsAttachment` and `clearKeys`; make `/api/respond` and the question push of `notifications.ts` read choices with `markedAgentOf(pane)?.parseChoices`, and `/api/claude-image` answer only for a pane whose agent has `images`, with `agentSession`; verify 5.1, `paste.test.ts`, `notifications.test.ts`, `choices.test.ts` and `claude-image.test.ts` pass
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 6. Accounts per agent
<!-- Group 6: design D5, D9 -->

- [x] 6.1 Write failing tests: `accounts.test.ts` builds `AccountManager` with a fake `AccountBackend` and checks a refresh, a switch and a usage read go through it and nowhere else; an `AccountStore` built with a backend whose file is `accounts-test.json` reads and writes only that file; a store built with the Claude backend loads an `accounts.json` of the previous version byte for byte and writes it back in the same format; verify they fail
  - Seen failing: `claude-backend.js` did not exist. Once it passed, a manager that called `claude-oauth.ts` directly and a store that ignored the backend's file each made the first test fail. The existing manager tests now run through `claudeBackend` with the fake Anthropic.
- [x] 6.2 Create `server/src/account-backend.ts` (the interface of design D5) and `server/src/claude-backend.ts` over `claude-oauth.ts` and `host-creds.ts`, file `accounts.json`; make `AccountStore` take its file from the backend and `AccountManager` call only the backend; verify 6.1, `accounts.test.ts`, `rotation.test.ts` and `limits-check.test.ts` pass
  - `OAuthError` moved to `account-backend.ts`, since it is the backend's error and not only Anthropic's; the machine's write is `writeHost` (`switchHost` of `host-creds.ts` for Claude Code).
- [x] 6.3 Build the store, manager and rotation per agent in `server/src/index.ts`, Claude's being the one the panel's `AccountsInfo` comes from
  - With one agent, `index.ts` builds one backend (`claudeBackend()`) and its store, manager and rotation; the next agent adds its own beside them.
- [x] 6.4 Boot smoke test: start the hub on a temporary `dataDir` holding an `accounts.json` of the previous version and a `config.yaml` with no machine, wait for its ready log line, check that the `/ws` snapshot lists its accounts, stop it, and confirm `accounts.json` is unchanged (`cmp`)
  - A spare login of the fixture made the first round of usage reads ask Anthropic with a fake token and write its 401 into the file, a legitimate change. The fixture holds the login on a machine with an expired token instead, so no network is reached: after 35 s, past the first round, `cmp` found `accounts.json` unchanged, and the `/ws` snapshot listed the account with its usage and machine.
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 7. The host kit
<!-- Group 7: design D6 -->

- [x] 7.1 Write failing cases in `scripts/test-window-title.sh`: `start` writes `@agent claude`, `@agent_session` and `@agent_cwd`, a state file with the agent as its fourth column and the state `idle`; `refresh` clears the three together; `migrate` moves a pane's `@claude_session`/`@claude_cwd`, rewrites a `claude` state file, marks the pane `claude`, and a second `migrate` changes nothing; `reload` and `close` give `claude --resume <id>` and `claude --continue` through `agent_resume`; verify they fail
  - Replaced by 11.2.1: the agent went to `<pane>.agent`, not a fourth column.
  - Seen failing: the old names, the `claude` state and the missing `migrate` (usage error). The reload and close cases pin today's commands and passed before and after. Added a case for a session with no id: with `IFS=$'\t'` the empty id column made the agent read as the session, which `read_state` in `host-kit/lib.sh` fixes (seen failing with tab splitting).
- [x] 7.2 Implement them in `host-kit/tmux-window-title.sh` (state value `idle`, `@agent*` options, the fourth column read as `claude` when missing, `agent_resume`, `migrate`) and run `migrate` from `host-kit/tmux.conf` when the kit loads; verify 7.1 passes
  - `agent_resume`, `claude_session_dir`, `agent_of_command` and `read_state` live in `host-kit/lib.sh`, sourced by `tmux-window-title.sh` and `tmux-spaces.sh`. `migrate` also moves `@claude_account` and the global `@claude_rate_limits`, and drops `@claude_limits_in_status`, so the panel keeps the account and the limits until the statusline repaints; spec and design say so. `tmux.conf` runs `migrate` (which ends with `refresh-all`) in place of the `refresh-all` it ran on load.
- [x] 7.3 Write failing cases in `scripts/test-spaces.sh`: `resurrect-save` writes the agent as the fifth column, and `resurrect-restore` resumes a five-column line and a four-column line of the previous kit with `claude --resume <id>`; implement them in `host-kit/tmux-spaces.sh` with `agent_resume`; verify they pass
  - Replaced by 11.2.1: each agent's panes went to `<agent>-panes.tsv` with four columns, not a fifth column.
  - The save case passed with the old code by accident (`read` left the agent inside the id); the restore check now compares the whole typed line, and failed with the old code (`claude --resume s1	claude`).
- [x] 7.4 Write failing cases in `scripts/test-statusline.sh` for `@agent_account`, `@agent_rate_limits` and `@agent_limits_in_status` (starting a tmux of its own, isolated as the host-kit standards say), and in `scripts/test-agent.sh` for `list` reading `idle`; implement them in `host-kit/statusline.sh` and `host-kit/twb-agent.sh`; make the hub's `FIELDS` and `globalOptionWrites()` (`host.ts`) use the new names, with `host.test.ts`; verify they pass
  - `test-statusline.sh` starts its own tmux on `-L twbsl` with `TMUX_TMPDIR` in its folder. `test-agent.sh` gained a check that an `idle` agent reads `idle` (it read `state unknown`). `host.test.ts` gained a test that the folder, the session and the account come from `@agent_*`; `host-offline.test.ts` and `host-path.test.ts` use the new names.
- [x] 7.5 Verify `rg "@claude_" host-kit server/src shared web/src scripts` finds only the migration in `tmux-window-title.sh` and its test cases
  - Only `cmd_migrate` in `tmux-window-title.sh` and its case in `test-window-title.sh` name `@claude_`. The standards documents still name `@claude_cwd`: group 10 updates them.
- [x] 7.6 Commit the group with `/ka:commit` once the host-kit test command and `pnpm --filter server test` pass

## 8. Payload audit
<!-- Group 8: base standards, principle 6 -->

- [x] 8.1 List every producer and consumer of `PaneInfo.agent`, `PaneInfo.agentMark`, `PaneInfo.agentSession`, `PaneState` `idle`, the `@agent*` tmux options, the state file's fourth column, the resurrect file's fifth column and `GET /api/agents`'s `state`, and confirm each was updated; write the list as a note under this task
  - `PaneInfo.agent` and `agentMark`: produced by `parse` in `server/src/host.ts` (the process, `@agent`); read through `agentOf` (`shared/dictation.ts`, `shared/panes.ts` `terminalActions`, `server/src/agent-messenger.ts`, `server/src/paste.ts`, `web/src/components/TerminalView.tsx`) and `markedAgentOf` (`shared/panes.ts` `resumeCommand`, `web/src/menus.ts`, `server/src/index.ts` respond and `[Image #N]`, `server/src/notifications.ts`). Updated.
  - `PaneInfo.agentSession`: produced by `host.ts` from `@agent_session`; read by `resumeCommand`, `web/src/menus.ts` and `/api/claude-image`. Updated.
  - `PaneState` `idle`: produced by `host.ts` (🤖); read by `shared/window-details.ts` (`STATE_LABEL`, `PRIO`), `shared/dictation.ts`, `server/src/agent-messenger.ts` and the panel's state classes, where `web/src/styles.css` still had `.state-claude`: renamed `.state-idle` in this group (no typecheck sees a class name). `GET /api/status` reports no waiting state (`StatusPaneState`), so the Stream Deck plugin and the browser extension read nothing that changed.
  - `@agent`, `@agent_session`, `@agent_cwd`: written by `tmux-window-title.sh` (`cmd_refresh`, `note_cwd`, `migrate`); `@agent_account`, `@agent_rate_limits`: written by `statusline.sh` and `migrate`; `@agent_limits_in_status`: written by the hub (`globalOptionWrites`), read by `statusline.sh`. All read by `FIELDS` in `host.ts`. Updated.
  - State file's fourth column (after 11.2.1, `<pane>.agent`): written by `write_state`; read by `read_state` in `cmd_refresh`, `cmd_state`, `cmd_focus`, `cmd_reload`, `claude_panes`, `migrate` and `tmux-spaces.sh`'s `resurrect-save`. The reads of the first column only (`tmux-spaces.sh` `pending`, `cmd_tool`, the fast path) are unaffected.
  - Resurrect file's fifth column (after 11.2.1, the agent in the file's name, `<agent>-panes.tsv`): written by `resurrect-save`, read by `resurrect-restore`. Updated.
  - `GET /api/agents`'s `state`: produced by the messenger from `PaneState`; read by `twb-agent.sh list`, which maps `idle`. No released kit has `twb-agent.sh` yet (it ships with Issue #210's release), so no machine lists the former state.
- [x] 8.2 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 9. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 9.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
- [x] 9.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 9.3 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`, and verify it passes
- [x] 9.4 Run `ka features-check`, `ka docs-check` and `pnpm boundaries` (the branch changes `server/**`, `web/**` and `shared/**`), and verify each passes

## 10. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 10.1 Run `/ka:update-docs`: the server standards gain the provider pattern (where a new agent-dependent decision goes, `agentOf` against `markedAgentOf`, the account backend) and drop `@claude_*`, `runsClaudeCode` and `claude-box.ts` from the lines that name them; the host-kit standards rename the options, document `@agent`, the state file's fourth column, `migrate` and `agent_resume`, and write the exception to «Older kits keep working with a newer hub» of design D6; verify `ka docs-check` passes
- [x] 10.2 Add a changelog entry with `/ka:changelog` (es-ES) that says the kit must be updated from the banner after the release, and what a machine not updated yet shows meanwhile
- [x] 10.3 Commit the group with `/ka:commit`

## 11. Review loop
<!-- ka-step: 6 -->

- [x] 11.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - Nothing to fix: 9/9 requirements implemented and covered, design D1 to D9 followed; the open tasks were the review loop and the steps after it. One suggestion kept as is: the kit's reload still builds Claude Code's launcher (`TMUX_WEB_CLAUDE_CMD`, the permission flags) before `agent_resume`; the next agent moves its own flags into its branch of `lib.sh`.
- [x] 11.2 Run `/ka:adversarial-review agent-provider-layer`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers through the artifacts
- [x] 11.2.1 Fix R1-01 (REQUIRED): keep the state file at the previous kit's three columns with the agent in `<pane>.agent`, and tmux-resurrect's save in `<agent>-panes.tsv` with its four columns, so a kit rolled back reads both; a case in `scripts/test-window-title.sh` reads the state file as the previous kit does, and `scripts/test-spaces.sh` checks the save's columns and skips an unknown agent's file
- [x] 11.2.2 Fix R1-02 (REQUIRED): the README, the changelog entry and the proposal's impact ask an install with `--skip-claude` to copy the statusline's limits block again
- [x] 11.2.3 Fix R1-03 (SUGGESTION, routed to fix): `migrate` merges `@claude_rate_limits` into `@agent_rate_limits` account by account; a case in `scripts/test-window-title.sh` with the new statusline's reading written first
- [x] 11.2.4 Align the design and the proposal with the code (R1-04): `processName`, `[Image #N]` under `markedAgentOf`, `AccountRotation` without a backend
- [x] 11.2.5 Run the host-kit tests, `ka docs-check` and `openspec validate --strict`, and commit the fix with `/ka:commit`
  - The six host-kit scripts pass; the new cases failed against the previous commit. The spec delta gains «A machine can go back to the previous kit» and the scenario of a statusline repainting during the update; `/opsx:verify` of the fix finds both implemented and tested.
- [x] 11.3 Open the pull request with `/ka:commit --pr`
- [x] 11.3.1 Fix round 1 on PR #212: the hub reads the `@agent*` options only from a kit at `AGENT_KIT` or later (`server/src/host.ts`), so a machine whose kit went back keeps no stale folder, session id, account or limits, with a test in `server/src/host.test.ts`; `kitAtLeast` moves to `server/src/kit.ts`, which `host.ts` already imports; the changelog entry drops `twb-agent.sh list`, which no released kit has; tasks 7.1, 7.3 and 8.1 note what 11.2.1 replaced
- [x] 11.3.2 Fix round 2 on PR #212: a step 9 task checks `AGENT_KIT` against the release that ships the change (R3-02); the JSDoc of `parse` sits on `parse` again, and the note of task 8.1 no longer gives the previous kit a `twb-agent.sh`
- [x] 11.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered
  - Three rounds on PR #212 (full, incremental, final); `ka review-rounds gate` passed on 0593618 with no follow-ups to offer.

## 12. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 12.1 Run `/ka:update-features agent-provider-layer` for the new capability `agent-providers`
- [x] 12.2 Run `ka features-check --strict`, and verify it exits 0
- [x] 12.3 Commit it with `/ka:commit`

## 13. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 13.1 The project has no E2E suite; this step does not apply

## 14. Human review
<!-- ka-step: 9 -->

- [x] 14.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 8485af0: the owner declined it.
- [x] 14.2 Before the merge, compare `AGENT_KIT` (`server/src/host.ts`) with the version `ka changelog release --dry-run` gives: when a release took that version first, raise `AGENT_KIT`, and its mention in `design.md`, to the version that ships this change
  - at 0593618: `ka changelog release --dry-run` gives 1.48.0, the same as `AGENT_KIT`; nothing to raise. Compare again right before the merge if a release is cut meanwhile.
- [x] 14.3 Ask the owner with `AskUserQuestion` who reviews the pull request, naming any before-human-review action that failed, and record the answer here
  - The owner takes it as good without a manual review (2026-12-19).

## 15. features-check before the archive
<!-- ka-step: 10 -->

- [x] 15.1 Run `ka features-check --strict` as the last task before `/opsx:archive`, and verify it exits 0

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge with `--squash`, run `/ka:harness-feedback` and the post-merge actions.
