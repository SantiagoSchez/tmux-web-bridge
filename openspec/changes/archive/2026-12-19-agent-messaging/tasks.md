# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/210-mensajeria-entre-agentes-con-remitente-y-aprobacion` (the issue's slug shortened to fit 64 characters) from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec delta and the design, and write one line per module under this task: «tests up to date» or «tests updated/added in this change». Expected: `server/src/auth.test.ts` (`bearerScope`), `server/src/bearer-token.test.ts`, `server/src/claude-box.test.ts` (`findInputBox`), `server/src/paste.test.ts`, `server/src/activity.test.ts`, `server/src/mute.test.ts` and `server/src/notifications.test.ts` (push coverage), `server/src/settings-sections.test.ts`, `server/src/kit.test.ts`, `scripts/test-window-title.sh` (`context`, `tool pre`), `scripts/test-kit-update.sh`.
  - `server/src/auth.test.ts`: tests updated/added in this change (the `'agent'` scope, 4.3); the `status` and `ext` cases still hold.
  - `server/src/bearer-token.test.ts`: tests up to date (the per-machine store is a module of its own, `agent-tokens.ts`).
  - `server/src/claude-box.test.ts`: tests updated/added in this change (`boxIsEmpty`, 3.4); `findInputBox`'s cases still hold.
  - `server/src/paste.test.ts`: tests up to date (`pasteIntoPane` is reused unchanged).
  - `server/src/activity.test.ts`: tests up to date (the `message` event is added by the messenger, tested in `agent-messenger.test.ts`).
  - `server/src/mute.test.ts`, `server/src/notifications.test.ts`: tests up to date (the message push goes through `PushService.send()`, whose mute and quiet checks they cover; the messenger's test checks it sends through it).
  - `server/src/settings-sections.test.ts`: tests updated/added in this change (8.1); the existing ones do not pin the second block.
  - `server/src/kit.test.ts`: tests updated/added in this change (`agentTokenScript`, 4.3).
  - `scripts/test-window-title.sh`: tests updated/added in this change (7.4); the `context` and rename cases still hold.
  - `scripts/test-kit-update.sh`: tests updated/added in this change (4.4); the `notify.env` expectations still hold.

## 3. Shared contract and pure logic

- [x] 3.1 Add to `shared/types.ts` the types of design D10: `AgentRef`, `AgentMessageStatus`, `AgentMessage`, `AgentRule`, `AgentList`, `AgentSendRequest`, `AgentReplyRequest`, `AgentSendResult`, `AgentStatusResult`, the `ServerMessage` variants `agentMessages` and `agentRules`, the `ClientMessage` variants `agentDecide` and `agentRuleRevoke`, `ActivityEvent.kind` `'message'` with its `message` field, and `PushPayload.agentMessage`. Verify `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.
  - The `message` kind of `web/src/components/Activity.tsx` (part of 8.2) landed here: the web typecheck requires it once `ActivityEvent.kind` has it.
- [x] 3.2 Write the failing tests of `shared/agent-messages.ts` in `server/src/agent-messages.test.ts` (design D4, D8, D9): the transitions allowed from each state and a decision on a decided message refused; expiry at 24 h waiting and 24 h accepted; the bounds (8,000 characters, 50 waiting); the rule match in both directions and not for a third space; the address parser (`<machine>:%<n>`, refusing anything else); the header for the owner and for a rule, with and without a reply path; the notices for rejected, expired and undeliverable. Verify they fail for the missing module.
- [x] 3.3 Implement `shared/agent-messages.ts`; verify `pnpm --filter server test` passes, and see each test fail when its clause is broken.
- [x] 3.4 Write the failing tests of `boxIsEmpty` in `server/src/claude-box.test.ts` (design D6), from `capture-pane -e` screens of both box forms: an empty box, a box with the faint placeholder only, a box with typed text, a box with an attachment, no box at all (not empty). Implement it in `shared/claude-box.ts`; verify `pnpm --filter server test` passes and each test fails when its clause is broken.
- [x] 3.5 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts, once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 4. Hub stores and the agent token

- [x] 4.1 Write the failing tests, against a temporary `dataDir` and reloading a new instance from the saved file, of `AgentTokenStore` (`server/src/agent-tokens.test.ts`: a token per machine, the machine found from a header, a new token replacing the old, revoke, the file at mode 600, an unreadable file), `AgentMessageStore` and `AgentRuleStore` (`server/src/agent-store.test.ts`: save on every change, `'change'` events, 7-day pruning, a `delivering` message marked `delivered` on load (D7), a duplicate rule in either order not saved). Verify they fail for the missing modules.
- [x] 4.2 Implement `server/src/agent-tokens.ts` and `server/src/agent-store.ts` (design D2, D5, D7, D9); verify `pnpm --filter server test` passes, and see each test fail when its clause is broken.
- [x] 4.3 Write the failing tests: `bearerScope` gives `'agent'` for `/api/agents/*` and nothing for `/api/agent-messages/:id/decide` (`server/src/auth.test.ts`); `agentTokenScript` of `server/src/kit.ts` reads the token from stdin, writes `~/.config/tmux-web-bridge/agent-token` at mode 600 and puts no token on its command line, run for real with `/bin/sh` against a temporary `HOME` (`server/src/kit.test.ts`). Implement both; verify `pnpm --filter server test` passes and each test fails when its clause is broken.
- [x] 4.4 Make `installKit` and `updateKit` callers in `server/src/index.ts` issue a new token after a successful install or update, write it with `agentTokenScript` and store its hash only once written; revoke it when the machine is removed and when its kit is uninstalled (design D2). Extend `scripts/test-kit-update.sh` with `expect` lines: the file exists at mode 600 after install and after update, holds a new token after the update, and is gone after uninstall. Verify `scripts/test-kit-update.sh` passes.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `scripts/test-kit-update.sh` pass.

## 5. The delivery service

- [x] 5.1 Write the failing tests of `AgentMessenger` in `server/src/agent-messenger.test.ts`, with temporary stores and a fake host that implements only the `exec` methods and the snapshot the code uses, pinning the tmux argument arrays (design D3, D5, D6, D7, D8, D14): taking a message (sender must run Claude Code, receiver 404 and 409, own pane, bounds); a rule accepts without a push; a waiting message pushes once with `agent:accept` and `agent:reject`; accept, reject, «Permitir siempre» and a second decision; delivery waits while the receiver is busy, asks a question, is in copy mode or holds text in its box, and pastes with submit once free; a receiver whose pane closed or whose tmux server changed ends `failed`; the notice to the sender on reject, expiry and failure, and none to a sender that no longer runs Claude Code; replies (from the receiver only, 409 otherwise, 404 when the sender closed); status only for the sending machine; expiry after 24 h; one `message` activity event per final state; a hub restart keeps waiting to deliver an accepted message. Verify they fail for the missing module.
- [x] 5.2 Implement `server/src/agent-messenger.ts`; verify `pnpm --filter server test` passes, and see each test fail when its clause is broken.
  - Red seen through mutations: each clause of `agent-messenger.ts` broken in turn makes a test fail, but one equivalent mutation (dropping `wait` from the notice's drop test, which the paste's `catch` drops anyway).
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 6. Hub wiring

- [x] 6.1 In `server/src/index.ts`: instantiate the stores and `AgentMessenger`; check the agent token for `scope === 'agent'` in the `onRequest` hook, before the cross-site check, and pass the machine to the handlers; declare `GET /api/agents`, `POST /api/agents/messages`, `POST /api/agents/messages/:id/reply`, `GET /api/agents/messages/:id` under their section banner, narrowing every body field, and the same four on the `notifyListen` listener with the same check; declare `POST /api/agent-messages/:id/decide` under the session; handle `agentDecide` and `agentRuleRevoke` on `/ws`; broadcast `agentMessages`, `agentRules` and `activityAdd` on change and add both lists to the `/ws` snapshot; feed host transitions to the messenger (design D2, D5, D10, D11). Verify `pnpm --filter server typecheck` passes.
- [x] 6.2 Boot smoke test: start the hub with an isolated config and `dataDir` (no `local` machine, or one isolated as the server standards say), wait for its «escuchando» log line, call `GET /api/agents` with no token (401) and with an unknown one (401), stop it. Note the result under this task.
  - Hub started with an isolated config, `dataDir` and `TMUX_TMPDIR`, no machine, and `notifyListen` on: both listeners logged ready («escuchando», «avisos de máquinas (solo /api/notify y /api/agents)»). On both, `GET /api/agents` gave 401 with no token and with an unknown one, and `POST /api/agents/messages` 401 with an unknown one. With a valid token of a machine the hub does not see: the list 200 `{"agents":[]}`, a send 409, a status of an unknown id 404. `POST /api/agent-messages/1/decide` gave 400 without a decision, 409 for an unknown message, and 404 on the machines' listener. Stopped with the process group.
- [x] 6.3 Audit the payloads: list every producer and consumer of the new and changed types of `shared/types.ts` (`ServerMessage`, `ClientMessage`, `ActivityEvent`, `PushPayload`, the `Agent*` types) with `git grep`, including `web/public/sw.js`, and confirm each was updated or needs nothing; note the list under this task.
  - `ServerMessage` `agentMessages`/`agentRules`: produced by `server/src/index.ts` (store `change` broadcasts and the `/ws` snapshot); consumed by `web/src/ws.ts`, whose switch has no exhaustive default, so the panel ignores them until group 8 adds their cases.
  - `ClientMessage` `agentDecide`/`agentRuleRevoke`: consumed by the `/ws` handler of `index.ts` (the decision narrowed with `isDecision`); produced by the panel in group 8.
  - `ActivityEvent` kind `message`: produced by `agent-messenger.ts`; consumed by `activity.ts` (stores any kind), `web/src/state.ts` (the signal) and `web/src/components/Activity.tsx` (icon, text, «Claude» filter, done in group 3). `notifications.ts` produces other kinds only.
  - `PushPayload.agentMessage`: produced by `agent-messenger.ts`; `push.ts` sends the payload whole; `web/public/sw.js` reads `actions` and `respond` only, and learns `agentMessage` in group 8 (task 8.3).
  - The `Agent*` request and answer types: produced and consumed by `agent-messenger.ts` and the agent routes of `index.ts`; the kit's `twb-agent.sh` (group 7) is their other end.
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 7. The kit command and hooks

- [x] 7.1 Add `host-kit/twb-agent.sh` to the host-kit layer's `paths` and its test script to the layer's test command in `.claude/ka.json`, and run `ka sync`; verify `.claude/rules/ka-mandatory-steps.md` lists `scripts/test-agent.sh`.
  - `ka sync` also flagged `AGENTS.md`, `openspec/config.yaml` and `docs/dev-standards/host-kit-standards.md` as team-edited with a changed render: the only generated difference was the layer's path list, added by hand and acknowledged with `ka sync --ack`.
- [x] 7.2 Write `scripts/test-agent.sh` (Linux and macOS, as `scripts/test-window-title.sh`): a fake hub with `node` on a loopback port that records requests and answers like the hub, a fake `HOME` with `notify.env` and `agent-token`, `TMUX_PANE` set and no real tmux. Cases: `list` prints the agents; `send` and `reply` post the text from stdin unchanged (accents, quotes, `$(…)`, a trailing newline) with the bearer token and print the id; `status` prints the state; an error answer prints its Spanish message on stderr and exits 1; no `agent-token` or no `notify.env` exits 1 with a message; outside tmux it refuses; `help` prints the guide. Verify it fails for the missing script.
- [x] 7.3 Implement `host-kit/twb-agent.sh` (design D12), executable in git and in the `chmod +x` line of `host-kit/install.sh`; verify `scripts/test-agent.sh` passes, and see each case fail when its clause is broken.
  - Red seen: the whole of `scripts/test-agent.sh` failed before the script existed, and each clause broken in turn makes a case fail (the token in curl's argv, the pane, the text read as a file, the missing files, the hub down, the error status, the addresses and ids, the reason, the usage checks).
- [x] 7.4 Add cases to `scripts/test-window-title.sh` for `context` (the sentence with the path of `twb-agent.sh help` only when `agent-token` exists) and for `tool pre` (allowed: `list`, `help`, `status 42`, `send dev-box:%3` and `reply 42` with a quoted here-document; refused: a chained `;`, `&&` or a pipe, an unquoted delimiter, the delimiter line before the end followed by more lines, another path, another subcommand). Verify they fail, implement `cmd_context`'s sentence and `allow_agent` in `host-kit/tmux-window-title.sh` (design D13), and verify `scripts/test-window-title.sh` passes.
  - Red seen: the new cases failed before `cmd_context`'s sentence and `allow_agent` existed; each clause of `allow_agent` broken in turn makes one fail, but two equivalent mutations of the path's trimming, whose `case` pattern already decided.
- [x] 7.5 Commit the group with `/ka:commit` once the host-kit test command passes.

## 8. The panel

- [x] 8.1 Write the failing test in `server/src/settings-sections.test.ts`: the section `agents` «Mensajes entre agentes» follows «Automatizaciones» in the second block, and its row value is the number of rules (none, one, several). Add it to `SETTINGS_BLOCKS` and `sectionValue` of `shared/settings-sections.ts`; verify `pnpm --filter server test` passes and the test fails when broken.
- [x] 8.2 Add the `agentMessages` and `agentRules` signals to `web/src/state.ts` and their `case`s to `web/src/ws.ts`; the message cards at the top of «Pendientes» in `web/src/components/Tree.tsx` (sender and receiver with machine, space and window, the text cut with «Ver todo», «Aceptar», «Rechazar», «Permitir siempre», sent with `hub.send`), with their styles in `web/src/styles.css`; the count and 📨 in `web/src/attention.ts`; `AgentRules.tsx` in the `SettingsSection` switch with `SECTION_ICONS`, listing the rules with «Revocar» and saying when there is none; the `message` kind in `web/src/components/Activity.tsx` (design D10, D14). Verify `pnpm --filter web typecheck` passes.
- [x] 8.3 In `web/public/sw.js`, handle `agent:accept` and `agent:reject`: post `{ decision }` to `/api/agent-messages/<id>/decide` and open the panel on failure; a tap on the body opens `#/` (design D11).
- [x] 8.4 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, a tmux with `-f /dev/null`, every call with `-S <socket>`, a `local` machine with two panes running a fake `claude` that draws an input box), wide and phone-sized: a message sent with `twb-agent.sh` shows in «Pendientes» on two tabs; «Aceptar» delivers it with its header once the receiver is free; «Rechazar» leaves the sender's notice; «Permitir siempre» lets the reply through and the rule shows in «Ajustes › Mensajes entre agentes», where «Revocar» removes it; «Actividad» shows each outcome; the notification buttons through a subscribed browser. Note the result under this task.
  - Isolated hub (its own `TMUX_TMPDIR`, a tmux wrapper with `-f /dev/null -S <socket>` and no `TMUX`), a `local` machine with spaces `shop` (window `checkout`) and `api` (`server`, `otro`), each pane a fake Claude Code (bash copied as `2.1.999`) drawing the 2.1 input box, `@pane_icon` 🤖, and the machine's agent token; vite on loopback; headless Chrome at 1280×900 and 390×844.
  - `twb-agent.sh list` printed the three agents. A message showed in «Pendientes» on two tabs, with the tab title `(1) twb`; «Aceptar» on one pasted it into `api:server` with its header and the card left both tabs. «Rechazar» left the sender the notice and `status` said rejected. «Permitir siempre» delivered the message; the receiver's `reply` then passed by the rule and reached the sender. The rule showed in «Ajustes › Mensajes entre agentes»; «Revocar», after its confirmation, emptied the list («Ninguna regla…») and the next message waited again. On the phone a long text showed cut with «Ver todo», which opens it whole, and «Actividad» listed each outcome, «(permitido siempre)» on the rule's.
  - Fixed on the way: «⇄» between the two spaces became «y» (the panel's font may lack it), and «Ver todo» was centred by `.link-btn`, which came later in `styles.css`.
  - Not checked here: the notification's «Aceptar» and «Rechazar», since headless Chrome has no push service; their route answered as expected in the boot smoke test (6.2). Left for the owner on a real phone.
- [x] 8.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 9. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 9.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and the host-kit test command; verify they pass.
  - At f72d05c: server tests 1182 pass, 0 fail; both typechecks exit 0; the six host-kit scripts end «Todo bien».
- [x] 9.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - `ka scope` says all three apply. `ka features-check` passes with 18 pending sections, the new requirements the catalogue step (12) writes; `ka docs-check` finds no dead reference; `pnpm boundaries` finds no violation, with dependency-cruiser's warning that it does not support the lockfile's TypeScript 7.0, which this branch does not change.

## 10. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 10.1 Run `/ka:update-docs`: the new API and its token scope, the stores and the delivery rules in `docs/dev-standards/server-standards.md`; the new kit file, script, hook sentence and `allow_agent` in `docs/dev-standards/host-kit-standards.md`; the README («Qué hace», «Seguridad» with the agent API, «Qué toca el kit»).
  - `server-standards.md`: «Structure» (the data file), «Conventions» (the agent token in the authentication bullet; the reply command only on a machine with a token; a new bullet on the messages: pure rules, delivery on an empty box, at most once, the decision outside `/api/agents/`), «Common workflows» (a token per machine). `host-kit-standards.md`: what the kit touches, quoting and secrets, the commands Claude runs, `allow_agent`'s line-by-line check, the cases of `test-window-title.sh` and `test-agent.sh`. README: «Qué hace», «Qué toca el kit», «Seguridad» and a new «API de mensajes entre agentes». `web-standards.md` needed nothing: the section followed its «A new Settings section» recipe.
- [x] 10.2 Add the changelog entry with `/ka:changelog` (a new API, a new data file and a flow visible to the owner), referring to Issue #210.
  - Two entries, both `added` with Issue 210: the messages as the owner sees them (`web`) and the kit's `twb-agent.sh` with the per-machine token (`host-kit`).
- [x] 10.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 11. Review loop
<!-- ka-step: 6 -->

- [x] 11.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning on the 21 requirements. Two design texts followed the code: D12 (`help` works outside tmux) and D13 (the bare path `allow_agent` also accepts, as the hub's header writes it). One suggestion kept: a sender's machine the hub does not see answers 409, which the spec leaves open.
- [x] 11.2 Run `/ka:adversarial-review agent-messaging`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, triage its suggestions with `ka-evaluator` and `ka review-rounds triage`, ask its QUESTION findings, and fix its blockers and the suggestions routed to `fix` through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round recorded (`pre-pr`, at 083850a): one CRITICAL, two REQUIRED, one QUESTION escalated by the owner's answer, one NITPICK. No suggestion to triage.
  - [x] Fix R1-01, test first: `checkAgentText` refuses control characters but line break and tab; `deliveredText` and `noticeText` turn the names' control characters into spaces; the messenger pastes every text through `pasteSafe` (D15). Unit tests in `server/src/agent-messages.test.ts`, and a messenger test whose sender's window name holds an escape sequence.
  - [x] Fix R1-02, test first: the list, the send checks and `reach()` use `runsClaudeCode` and never the kit's `claudeSession`; `isAgentPane` goes. Messenger tests: a shell pane with a stale session is not listed nor a receiver, and an accepted message to a pane whose Claude Code exited ends `failed` with nothing typed.
  - [x] Fix R1-03, test first: `tooManyWaiting` counts every message not ended (409 past 50); `pruneMessages` keeps at most the 500 that ended last; `index.ts` broadcasts and snapshots only the messages waiting for the owner's decision.
  - [x] Fix R1-04, test first: the push offers only «Rechazar» when its body cuts the text (D11). Messenger test of both pushes.
  - [x] Fix the R1-05 nitpick: the status token's JSDoc back above `statusTokens` in `server/src/index.ts`.
  - [x] Run the commands of group 9 again, `/opsx:verify`, and commit the fix with `/ka:commit`.
    - Server 1190 tests pass; both typechecks, the six host-kit scripts, `ka docs-check`, `ka features-check` and `pnpm boundaries` pass. Each new test was seen failing with its fix undone (the stored-text test was added when `pasteSafe` survived). The change validates and each new scenario has its test. The README, the server standards and the web changelog entry follow the fix.
- [x] 11.3 Open the pull request with `/ka:commit --pr`.
- [x] 11.4 Run `/ka:review-pr` in rounds as the bounded review loop says, triaging each round's suggestions, until `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered.
  - Round 1 (`ec8aab2`): R1-01 to R1-04 resolved; R2-01 REQUIRED, R2-02 SUGGESTION routed to `fix` by `ka-evaluator`, R2-03 NITPICK.
  - [x] Fix R2-01: `server/src/agent-messages.test.ts` loses the restated `AGENT_WAITING_MAX` and `AGENT_KEEP_MAX` checks; the keep test uses fixed numbers (502 ended messages, the 500 that ended last kept).
  - [x] Fix R2-02, test first: `checkAgentText` refuses a line that starts with `[twb]`; `deliveredText`'s header says only it comes from twb (D8); `twb-agent.sh help` says which texts the hub refuses. Unit tests, a case of the messenger's refusals, and an `expect` of the help in `scripts/test-agent.sh`.
  - [x] Fix the R2-03 nitpick: the JSDoc of `agentMessages` in `web/src/state.ts` says it holds the messages waiting for the owner.
  - [x] Run the commands of group 9 again, `/opsx:verify`, and commit the fix with `/ka:commit`.
    - Server 1191 tests pass; both typechecks, the six host-kit scripts, `ka docs-check`, `ka features-check`, `pnpm boundaries` and `openspec validate --strict` pass. The new tests failed before the fix; the new scenario has its test.
  - Round 2 (`7d81288`, incremental): R2-01 and R2-03 resolved; R2-02 still open, with invisible characters or full-width brackets before `[twb]`.
  - [x] Fix R2-02 again, test first: `checkAgentText` reads the text in NFKC form and allows spaces, `\p{Cf}` and combining marks before `[twb]` (D8). Unit cases for U+200B, U+2060, U+200D, U+200E, U+00AD, a combining mark and `［twb］`, and that `[twb]` mid-line, `[twbx]` and an emoji with U+200D still pass.
  - [x] Run the commands of group 9 again, `/opsx:verify`, and commit the fix with `/ka:commit`.
    - Server 1192 tests pass; both typechecks, the six host-kit scripts, `ka docs-check`, `ka features-check`, `pnpm boundaries` and `openspec validate --strict` pass. The new test failed before the fix, and with the NFKC form, `\p{Cf}` or `\p{M}` taken out.
  - Round 3 (`6405741`, final): R2-02 resolved, no finding. `ka review-rounds gate` passed on 6405741; no follow-up to offer.
  - The final round measured the `[twb]` check as quadratic (about 250 ms for 8000 characters alternating line breaks and zero-width spaces); the owner chose to fix it with one more round (`ka review-rounds extend`).
  - [x] Fix the quadratic check, test first: the prefix before `[twb]` never crosses a line break (D8). A unit test that times `checkAgentText` on the worst text of 8000 characters, and the existing cases still pass.
  - [x] Run the commands of group 9 again, `/opsx:verify`, commit with `/ka:commit`, and run `/ka:review-pr` for the extra round until `ka review-rounds gate` passes.
    - Server 1193 tests pass (the timing test took 250 ms before the fix); both typechecks, the six host-kit scripts, `ka docs-check`, `ka features-check --strict`, `pnpm boundaries` and `openspec validate --strict` pass.
  - Round 4 (`4dc5680`, final, extra): the linear check holds; R5-01 REQUIRED, the timing test asserts an absolute budget. The owner granted one more round.
  - [x] Fix R5-01: the linear-time test compares the worst text with a text of the same length without line breaks, the minimum of 5 runs of each, and requires a ratio under 10, with no absolute duration.
  - [x] Run the commands of group 9 again, `/opsx:verify`, commit with `/ka:commit`, and run `/ka:review-pr` until `ka review-rounds gate` passes.
    - Server 1193 tests pass; the ratio test fails with the quadratic expression (1660 times) and passed five runs in a row with the linear one. Both typechecks, the six host-kit scripts, `ka docs-check`, `ka features-check --strict`, `pnpm boundaries` and `openspec validate --strict` pass.
  - Round 5 (`c914362`, final, extra): R5-01 resolved, no finding. No follow-up to offer.

## 12. Feature catalogue
<!-- ka-step: 7 -->

- [x] 12.1 Run `/ka:update-features agent-messaging`: the sections of the requirements of `agent-messaging`, and those of the modified requirements of `settings-screen` and `push-notifications`.
  - New area «Mensajes entre agentes» at the end of `docs/FEATURES.md`, one section per requirement (18), with its line in the index; «Qué silencia el horario de descanso», «Qué silencia la campana» and «Secciones por temas» rewritten.
- [x] 12.2 Run `ka features-check --strict`; verify the exit code is 0.
  - Exit 0: 430 sections verified.
- [x] 12.3 Commit it with `/ka:commit`.

## 13. E2E pipeline
<!-- ka-step: 8 -->

- [x] 13.1 The project has no E2E suite; this step does not apply.

## 14. Human review
<!-- ka-step: 9 -->

- [x] 14.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at cf6db82: deployed on the hub by run 50509960111 (success); before the trial the hub ran v1.47.0.
- [x] 14.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner reviewed the pull request on the hub trial and approved it on 2026-12-19.

## 15. features-check before the archive
<!-- ka-step: 10 -->

- [x] 15.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #210 and the worktree removal.
