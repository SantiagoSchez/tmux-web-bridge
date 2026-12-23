# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/231-copilot-cli-agent` in its own worktree with `/ka:git-worktree create`, from the head of the contributor's branch (`pr/copilot-cli`, PR 231) instead of `master`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules the contribution and this change touch (`agent-copilot`, `agents`, `host`, `notifications`, `claude-trust`, `ext`, `limits`, `mascots`, the extension's `logic`, the plugin's keys and `scripts/test-*.sh`) and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `agent-copilot`: tests of the contribution, up to date; updated in this change (attachments)
  - `agents`, `host`, `limits-check`: tests up to date
  - `notifications`: tests up to date for the other agents; nothing runs an answer with the arrows through `respondToChoice`, added in this change
  - `mascots`, `mascot-palettes`: tests up to date, they walk every agent; Copilot CLI's palette colours added in this change
  - `launch-agents`: tests up to date for the other agents; Copilot CLI's launches added in this change
  - `claude-trust`: tests up to date, renamed and extended in this change
  - `ext` and the extension's `logic`: `logic.test.ts` fails with the contribution as it came (it expects two agents and gets three); updated in this change
  - `limits`: tests up to date, extended in this change
  - the plugin's `keys`, `svg` and `choices`: tests up to date; the settings page's options added in this change
  - `scripts/test-window-title.sh` and `scripts/test-kit-update.sh`: updated by the contribution, the first extended in this change; the other four scripts up to date
- [x] 2.2 Try the contribution's kit and provider against the real Copilot CLI in an isolated tmux and write what was found under this task
  - Copilot CLI 1.0.129 with a local model: the mark at its start, the states, the session and folder, the notices, the two menus answered, the title and links instructions, the reload with its session and the clean exit work as the contribution says
  - Found: a second reload with no message loses the session (group 5), a temporary folder asks for trust (4.2), an image or a paste in the box is not seen as an attachment (4.3)

## 3. The hub says which agents it launches

- [x] 3.1 Delegate this group to `ka-developer`: layers `server` and `browser-extension`, tasks 3.2 to 3.5, `design.md` (D5) and the spec deltas
- [x] 3.2 Test first, in `server/src/ext.test.ts`: the targets carry `agents` with the ids of every agent the hub launches. Add `agents?: AgentId[]` to `ExtTargets` in `shared/types.ts` and fill it in `extTargets()`
- [x] 3.3 Test first, in `browser-extension/src/logic.test.ts`: the four scenarios of the `browser-extension` delta, and a remembered agent the hub does not launch falling back to Claude Code. Make `agentChoices` and `proposedAgent` take the hub's targets, and update their callers in `content.ts`
- [x] 3.4 Audit the payload: list every producer and consumer of `ExtTargets` and of `AgentId` in `/api/ext/*`, `/api/targets`, `/api/status` and `/api/agents`, and confirm each handles the new field or value
  - Producers: `extTargets()` and `hostTargets()` (`server/src/tasks.ts`), served by `GET /api/ext/targets` and `GET /api/targets`; `StatusPane.agent` (`server/src/status.ts`); `AgentList` (`server/src/agent-messenger.ts`), which carries the agent's name and not its id
  - Consumers of the targets: the extension (`background.ts`, `content.ts`, `logic.ts`), updated; the panel's `LaunchFields.tsx`, which reads only `hosts` and is served by the same hub
  - Consumers of `AgentId`: `agentProblem` in `POST /api/ext/tasks` and `/api/tasks` accepts it; the plugin's keys draw its mascot, and Claude Code's for an agent they do not know; `twb-agent.sh` prints the name as it comes. None needs a change
- [x] 3.5 Name the three agents in `browser-extension/static/options.html` and `browser-extension/static/manifest.json`
- [x] 3.6 Commit the group with `/ka:commit` once the tests and the typecheck of both layers pass

## 4. Trust, attachments and accounts

- [x] 4.1 Delegate this group to `ka-developer`: layers `server` and `web`, tasks 4.2 to 4.6, `design.md` (D6, D7, D9) and the spec deltas
- [x] 4.2 Test first: rename `server/src/claude-trust.ts` to `server/src/agent-trust.ts` (and its test) and give it Copilot CLI's file as D7 says. Cover the comments kept, the other folders and settings kept, a file made from nothing, `COPILOT_HOME` of the tmux server, a file already trusted left untouched, a broken file, a `trustedFolders` that is no list and a missing folder left as they are, and Antigravity doing nothing. Claude Code's tests pass unchanged but for the import
- [x] 4.3 Test first, in `server/src/agent-copilot.test.ts`, with two screens captured from the real Copilot CLI added to `server/src/fixtures/copilot/`: `boxHoldsAttachment` is true for `[image: …]` and `[Paste #n - …]` in the box and false for them earlier in the conversation
- [x] 4.4 Test first, in the test of `shared/limits.ts`: the rule of D6 for a pane of each agent, a pane without agent and no pane. Use it in `web/src/components/LimitsBar.tsx` for the account that stands out, the strip's «Usar aquí» and `openClaudeHost()`
- [x] 4.5 Name the three agents in the panel's texts that name two (`AgentRules.tsx`, `Settings.tsx`, `Folders.tsx`) and in the comments of `server/`, `shared/` and `web/` that enumerate them
- [x] 4.6 Cover with tests what the contribution left without one: a question answered from its notice with the arrows and Enter, a permission answered with its number and a stale button that sends nothing (`server/src/notifications.test.ts`); Copilot CLI launched by a task in a folder, in a worktree the hub prepares, in one of a hook and skipping permissions (`server/src/ext.test.ts`, beside Antigravity's); its head taking the palette's colours while its goggles keep theirs (`server/src/mascots.test.ts`). See each one fail with the behaviour broken by hand
- [x] 4.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. The session after a reload

- [x] 5.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 5.2 and 5.3, `design.md` (D8) and the spec deltas
- [x] 5.2 Test first, in `scripts/test-window-title.sh`: a Copilot CLI resumed with `--resume=<id>` has its session as soon as its title marks the pane; one without it has none; an id written in the prompt is not taken; the resume command after a reload with no message uses that id; a reload keeps open a pane whose own command is Copilot CLI (D4). Read the session from the process tree in `cmd_title_changed`
- [x] 5.3 Update the headers and comments of `host-kit/` that enumerate the agents
- [x] 5.4 Commit the group with `/ka:commit` once the six scripts of the layer pass

## 6. The Stream Deck offers its mascot

- [x] 6.1 Delegate this group to `ka-developer`: layer `stream-deck-plugin`, task 6.2 and the spec delta
- [x] 6.2 Test first: the options of «Mascota por defecto» in `ui/agent.html` are the agents of `AGENTS`, each with its name. Add Copilot CLI's, and name the three agents in the action's tooltip of `manifest.json` and in the comments that enumerate them
- [x] 6.3 Commit the group with `/ka:commit` once `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` pass; it is the first commit of the change, so it carries the OpenSpec artifacts

## 7. Check against the real Copilot CLI

- [x] 7.1 In the isolated tmux, with the kit of the branch: reload a Copilot CLI pane twice without a message and verify that both resume the same session
- [x] 7.2 Run the hub's trust against the lab's `config.json` and verify that Copilot CLI starts in a temporary folder without asking and still asks in another folder
- [x] 7.3 Close the lab: its tmux server, the local model and the downloaded Copilot CLI

## 8. Fix of the review before the pull request

- [x] 8.1 Delegate this group to `ka-developer`: layer `server`, tasks 8.2 and 8.3, and layer `host-kit`, tasks 8.4 to 8.8, `design.md` (D2, D3, D4, D10, D11) and the spec deltas; findings R1-01 to R1-08 of the adversarial review
- [x] 8.2 R1-01 and R1-05, test first in `server/src/agent-copilot.test.ts` and `server/src/notifications.test.ts`, with the two screens captured from the real Copilot CLI (`question-other.ansi`, `question-narrow.ansi`): an option that starts with «Other» is offered and its button sends the arrows of its place on screen; a question and an option wrapped over two rows are read whole
- [x] 8.3 R1-03, the hub's side, test first in the kit's tests of `server/src/`: the scripts that install, update and uninstall the kit take `COPILOT_HOME` from the machine's tmux server, and the uninstall removes the kit's file from the remembered folder, that one and `~/.copilot`
- [x] 8.4 R1-03, the kit's side, test first in `scripts/test-kit-update.sh`: `install.sh` with `COPILOT_HOME` writes the hooks there and remembers the folder; a later run without the variable keeps it; going back to `~/.copilot` forgets it
- [x] 8.5 R1-02, test first in `scripts/test-kit-update.sh`: every command of the installed hooks file, run as Copilot CLI runs it, answers `{}` and ends well with the script gone, and runs the script when it is there
- [x] 8.6 R1-04 and R1-06, test first in `scripts/test-window-title.sh`, with a fake Copilot CLI that needs two Ctrl+C and leaves its session locked when it is killed: a reload leaves no lock, also under a shell without job control; a reload that skips permissions opens it with `--yolo` and `COPILOT_ALLOW_ALL=true`. See the tests fail without `copilot_quit` and without the `skip` variant
- [x] 8.7 R1-07, test first: a title change in a pane with no agent ends while another process holds the lock, and leaves the lock where it was
- [x] 8.8 R1-08, test first: a resumed session's start noted after its first message leaves the pane at 🔨 and records its session
- [x] 8.9 Check the fixes against the real Copilot CLI: a tool runs with the kit's script gone, the button of each of the two captured questions picks its option, and a reload under a shell without job control resumes the session without «Session in use»
- [x] 8.10 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and the six scripts of `host-kit` pass

## 9. Fix of round 2

- [x] 9.1 Delegate this group to `ka-developer`: layer `server`, task 9.2 (finding R2-01), `design.md` (D3) and the `push-notifications` delta
- [x] 9.2 R2-01, test first in `server/src/agent-copilot.test.ts` and `server/src/notifications.test.ts`: the scenarios «A numbered list above the question», «Options with a number in their text» and «A question with one option of its own». `parseChoices` looks for a question before a numbered menu, never reads the numbers while a question's footer is on screen, and every captured screen reads as before
- [x] 9.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 10. Fix of the human review

The owner, trying the branch on a phone: with three agents the selector is wider than the screen, so «Nueva ventana» hides part of «Claude Code» and of «Saltarse los permisos».

- [x] 10.1 Delegate this group to `ka-developer`: layer `web`, task 10.2, `design.md` (D12) and the spec delta of `launch-agent`
- [x] 10.2 Make the agent selector fit its dialog, as D12 says, in `web/src/styles.css`, and verify `pnpm --filter web typecheck` passes
- [x] 10.3 Check in a browser, at 360, 411 and 1280 px, «Nueva ventana», «Nuevo espacio» and the task form: before the fix the selector goes past the dialog at 360 px, after it every agent, the permissions choice and the buttons are whole and nothing scrolls sideways
- [x] 10.4 Run `/ka:update-features copilot-cli-agent` for the new requirement and verify `ka features-check --strict` exits 0
- [x] 10.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 11. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 11.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass
- [x] 11.2 Run `pnpm --filter web typecheck` and verify it passes
- [x] 11.3 Run `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` and verify both pass
- [x] 11.4 Run `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` and verify both pass
- [x] 11.5 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify it passes
- [x] 11.6 Run `ka pr-check --before-review` and fix every failure

## 12. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 12.1 Update the standards with `/ka:update-docs`: what the kit writes for Copilot CLI and its hooks (host-kit), the `agents` field and its rule (browser-extension), the trust of a temporary folder (server), and every line that names two agents
- [x] 12.2 Add `agents` to the API table of `README.md` and check that its sections on agents name the three
- [x] 12.3 Check the changelog entry the contributor wrote (`changelogs/unreleased/20261222T150100000-feature-copilot-cli-agent.json`) against `/ka:changelog`, and complete it with what this change adds
- [x] 12.4 Commit with `/ka:commit` once `pnpm --filter server test` passes

## 13. Review loop
<!-- ka-step: 6 -->

- [x] 13.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 13.2 Run `/ka:adversarial-review copilot-cli-agent`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 13.3 Push the branch to the contributor's pull request (PR 231), already open, in place of opening one with `/ka:commit --pr`
- [x] 13.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 14. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 14.1 Run `/ka:update-features copilot-cli-agent` and verify `ka features-check --strict` exits 0
- [x] 14.2 Run the tests of each layer the change touches and commit with `/ka:commit` once they pass

## 15. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 15.1 The project has no E2E suite; this step does not apply

## 16. Human review
<!-- ka-step: 9 -->

- [x] 16.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 42c5c57: deployed on the hub from the branch (run 51213028918, successful); the hub ran v1.53.0 before
  - at 941e3f8: deployed on the hub from the branch (run 51217052705, successful), with the fix of the selector
- [x] 16.2 Ask the owner who reviews the pull request and record the answer: the owner took it as good after trying the branch on the hub

## 17. features-check before the archive
<!-- ka-step: 10 -->

- [x] 17.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive copilot-cli-agent -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- In the same commit as the archive, name Copilot CLI in the Purpose of `openspec/specs/agent-messaging/spec.md` and `openspec/specs/status-api/spec.md`, which a delta cannot change
