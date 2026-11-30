# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/97-quitar-del-hub-una-cuenta-en-uso` in its own worktree with `/ka:git-worktree create` (the title's slug shortened to stay within 64 characters); verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/accounts.test.ts` (the store tests, the `host-creds` script tests with their fake machine, and the `AccountManager` tests with `fakeMachine` and `fakeAnthropic`) and `server/src/rotation.test.ts`; record «tests up to date» or «tests updated/added in this change» for `server/src/account-store.ts`, `server/src/accounts.ts`, `server/src/host-creds.ts` and `shared/rotation.ts`. The test «aliases are unique; an account in use cannot be removed» describes the behaviour this change replaces: rewrite it in 4.1.
  - `server/src/account-store.ts`: tests updated/added in this change (the removal test is rewritten in 4.1; the `leaving` tests are new).
  - `server/src/host-creds.ts`: tests up to date for the switch; the logout gets its tests in 5.1.
  - `server/src/accounts.ts`: tests up to date for usage, confirmation and switch; the removal gets its tests in 6.1.
  - `shared/rotation.ts`: tests up to date for `decideRotation`; the `acc()` fixture of `server/src/rotation.test.ts` gains `needsLogin: false`, and `removalPlan` gets its tests in 3.2.

## 3. Where a machine goes (shared/rotation.ts)

- [x] 3.1 Add `AccountRemovalStep` and `AccountRemovalOutcome` to `shared/types.ts` and `needsLogin` to `RotationAccount` (filled by `rotationAccounts`) (design D1, D2); verify `pnpm --filter server typecheck` passes.
- [x] 3.2 Write failing tests in `server/src/rotation.test.ts` for `removalPlan` (design D1), one per scenario of «The machine goes to the account the automatic switch would prefer»: a free account first; the least used among the free ones; two machines take two different accounts, each spare counted once; an account with unknown usage after every known one; an account that needs a login or has no spare is never a target; a disconnected machine is `pending`; a connected machine with no candidate is `logout`; thresholds play no part (a target over 95 % is still chosen). See them fail.
- [x] 3.3 Implement `removalPlan` (and the `removalTarget` it uses for one machine) in `shared/rotation.ts`, reusing `byPreference`; verify 3.2 passes and the existing rotation tests still pass.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; this first commit carries the change's OpenSpec artifacts.

## 4. Forgetting the account and the pending moves (AccountStore)

- [x] 4.1 Write failing store tests in `server/src/accounts.test.ts` against a temporary `dataDir` (design D3, D4): `remove` forgets an account in use and records `leaving` for each of its machines in the panel, not for one that is no longer there; `observe` of a leaving machine still on the removed account (its token renewed) adopts nothing, recreates no account and shows the machine with no account; `observe` of that machine with another account, or logged out, clears `leaving` and takes the login in; after that, a `/login` with the removed account is adopted and the account comes back; `commitSwitch` away from a leaving machine does not file the outgoing login back; `addLogin` of the removed account clears its `leaving` entries; `leaving` survives a restart, and a file written before this change loads with none. Rewrite «aliases are unique; an account in use cannot be removed» accordingly. See them fail.
- [x] 4.2 Implement `leaving` in `StoreFile`, `remove(id, panel)`, `leavingAccount(host)` and the checks in `observe`, `commitSwitch` and `addLogin` in `server/src/account-store.ts`; verify 4.1 passes.
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Logging a machine out (host-creds)

- [x] 5.1 Write failing tests in `server/src/accounts.test.ts` (design D6), running the real script with `/bin/sh` against a temporary `HOME` as the existing switch tests do: `switchedDocs` with no login drops `claudeAiOauth` and `oauthAccount` and keeps every other key; a logout of a Linux machine leaves a credentials file with the MCP tokens and no login, a `.claude.json` with no `oauthAccount`, and a following inspect reads no login; a logout of a Mac whose Keychain answers rewrites the item without the login and creates no credentials file; the locks are let go. See them fail.
- [x] 5.2 Make `switchedDocs` and the `decide` callback of `switchHost` in `server/src/host-creds.ts` accept `null` for the login; verify 5.1 passes and the existing switch tests still pass.
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 6. The removal in AccountManager

- [x] 6.1 Write failing manager tests in `server/src/accounts.test.ts` with `fakeMachine` and `fakeAnthropic` (design D2, D3, D5, D6): `removePlan` answers the steps of `removalPlan`; `remove` of an account in use on a connected machine switches it to the preferred account and answers `switched`; with no other account it logs the machine out and answers `loggedOut`; a spare refused by Anthropic falls through to the next account; a disconnected machine answers `pending`, and when it connects the hub inspects it at once and switches it; a failed switch answers `failed` with the reason, keeps the move pending, is not tried again within 5 minutes and is tried at a later look; `remove` while one of the account's machines is switching is refused with a Spanish message. See them fail.
- [x] 6.2 Implement `removePlan`, `remove`, `retire` and `logoutHost` in `server/src/accounts.ts` (inside the queue, with the `switching` flag), the forced inspect on connect in `start()`, and the `readings` dependency the plan needs, handed in from `server/src/index.ts`; verify 6.1 passes.
  - The plan's inputs (`readings`, and `order`, the panel's order) are a fourth constructor argument of `AccountManager`; `index.ts` builds the manager after `hostOrder` for it. A machine is inspected at once only when it goes from not connected to connected, so a pending move does not cost a look per tree change. The reconnect and the 5-minute wait were each seen failing with their guard removed.
- [x] 6.3 Audit the `AccountOp` payload: list every producer and consumer of `{ t: 'account' }` and of the `remove` result (`web/src/accounts.tsx`, `web/src/ws.ts`, the `/ws` handler and `AccountManager.run`, any other caller found with a search) and confirm each one follows the new ops and results; record the list here.
  - Type: `AccountOp` and the `{ t: 'account' }` variant of `ClientMessage` in `shared/types.ts`. Transport: `hub.account()` in `web/src/ws.ts` (generic over the op) and the `/ws` handler of `server/src/index.ts`, which answers with whatever `accounts.run(op)` returns (unchanged). Consumer: `AccountManager.run`, which handles `removePlan` and now answers `remove` with `AccountRemovalOutcome[]`. Producers: `web/src/accounts.tsx` (`switch`, `rename`: unchanged; `remove`: ignores its result today, updated in 7.1 together with the new `removePlan`) and `web/src/components/Dialogs.tsx` (`loginStart`, `loginFinish`: unchanged). `trello-extension` sends no account op.
- [x] 6.4 Boot smoke test: start an isolated hub (its own `TMUX_TMPDIR`, no `TMUX`, a temporary `dataDir` with an `accounts.json` written before this change), wait for its ready log line, check it loads without error, and stop it.
  - Started with `tsx src/index.ts`, no `TMUX`/`TMUX_PANE`, its own `TMUX_TMPDIR` and `HOME`, and an `accounts.json` with no `leaving` key: it logged «tmux-web-bridge escuchando en http://127.0.0.1:7791 (0 máquinas, …)» and nothing else, and was stopped by `timeout` after 25 s.
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass.
- [x] 6.6 Found by `/opsx:verify`: write a failing manager test (design D5) where an account in use on two connected machines is removed while a look at the second machine ends during the first machine's switch; both outcomes are `switched`, to two different accounts, and neither is `failed`. See it fail.
- [x] 6.7 Make `retire` run once per machine at a time in `server/src/accounts.ts`: a call while one is under way for that machine gets that one's outcome (design D5); verify 6.6 passes.
  - Before the fix the race showed whichever side lost: the look logged «no se pudo sacar de la cuenta quitada: Ya se está cambiando la cuenta de mac», or the removal reported `failed`; the test checks both. It passed three runs in a row after the fix.
- [x] 6.8 Commit with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 6.9 Found by `/ka:adversarial-review` (findings 1, 2, 3, 8): write failing tests in `server/src/accounts.test.ts`. Store (design D4): the removed account adopted again through a new `/login` on another machine clears `mac`'s pending move, and `mac` seen with its s1 login is shown on s1. Manager (design D2, D5): a removal while a machine is being switched to the account is refused with «Espera a que termine el cambio de cuenta de …» and the account stays; a machine switched from its menu while the removal moves an earlier one is reported `switched` to the account it is on, with no failure; removing an account no machine uses answers `[]`, forgets it and touches no machine. See them fail.
- [x] 6.10 Clear the `leaving` entries of an account when `ensure()` creates it (instead of in `addLogin` only) in `server/src/account-store.ts`; in `server/src/accounts.ts`, keep the account each switch goes to and refuse `remove` while one goes to it, and make `retire` wait for the queued switches and report the machine's current account when it has nothing left to leave; verify 6.9 passes.
  - The store test, the refused removal and the report of a machine switched by hand failed before the fix; the test of removing an unused account passed from the start (a coverage gap, not a bug). 602 server tests pass, both typechecks are clean.
- [x] 6.11 Commit with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 6.12 Review round 1 of PR #99 (R1-01, R1-02): write failing tests in `server/src/accounts.test.ts`. Manager (design D5): a machine added to the manager's map after `start()` and watched with `watch(host)` leaves the removed account when it connects. Store (design D4): a machine whose `.claude.json` names s3 while its login is s1's, filed under s1, is not adopted after s1 is removed, and s1 does not come back when the login's owner is confirmed; switched away, its login is dropped, not filed under s3. See them fail.
- [x] 6.13 Add `AccountManager.watch(host)` (the `change` listener `start()` held), call it from `attachHost` in `server/src/index.ts`, and leave the timers in `start()`; make `leaving[host]` `{ account, named? }`, recorded by `remove` from the machine's login (`configAccount`) and checked by `isLeaving` against both; verify 6.12 passes and the existing tests still pass.
  - Both tests failed first: the store adopted the machine under s3, and `watch` did not exist. 604 server tests pass, both typechecks are clean.
- [x] 6.14 Boot smoke test again (the wiring of `index.ts` changed): an isolated hub with a machine starts, logs its ready line and stops cleanly.
  - Isolated hub with three fake machines (fake ssh, tmux with `-L` and `-f /dev/null`): it logged «tmux-web-bridge escuchando en http://127.0.0.1:7792 (3 máquinas, …)». Then, end to end: s1 removed with `linux-box` connected (switched to s2) and `mac` down (`pending`); `mac` edited through `POST /api/machines/mac`, then brought up: the hub logged it out (no other account had a spare login) and kept its MCP token. Stopped afterwards.
- [x] 6.15 Commit with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass.
- [x] 6.16 Second `/ka:adversarial-review` (after the wiring fix; finding 1 MEDIUM, finding 2 LOW): write failing manager tests in `server/src/accounts.test.ts` (design D4). A pending machine whose files named s3 while its login was s1's, seen after a `/login` with s3, stays on s3 with its new login and nothing pending; a pending machine whose files name removed s1 while its valid login is s2's is shown on s2, not switched, and s1 does not come back; a pending machine with a renewed login of s1 is still moved, and so is one whose login Anthropic refuses (a cancelled account). See them fail.
- [x] 6.17 In `server/src/accounts.ts`, ask Anthropic whose a pending machine's login is before `retire` after a look, and keep it with a new `AccountStore.keepLogin(host, seen, owner)` when it is another account's (design D4); verify 6.16 passes and the existing tests still pass.
  - The two new cases failed first (the machine was switched to s2 and its own login dropped). The renewed-login case is the existing reconnect test; the refused-token case passed from the start and failed when the refused question was made to keep the machine. 607 server tests pass, the server typecheck is clean.
- [x] 6.18 Commit with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 6.19 Review round 2 of PR #99 (R2-01, R2-02): make the manager test of a valid login of s2 under files that name removed s1 look at `mac` again after it renews its login (a new token of s2, files still naming s1), and assert `mac` stays on s2 and s1 does not come back; see it fail with the `configAccount` line of `keepLogin` removed. D3 and the proposal describe `leaving` as `{ account, named? }` (done in the artifacts).
  - A look with the same token already records `configAccount` (through `adopt`), so the test renews the login before any other look; with that, it failed with the line removed and passes with it. 607 server tests pass, the server typecheck is clean.
- [x] 6.20 Commit with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 7. The menu and the confirm dialog (web)

- [x] 7.1 In `web/src/accounts.tsx` (design D2): «Quitar del hub» enabled unless one of the account's machines is switching; choosing it asks the hub for `removePlan` and opens the confirm dialog listing each machine with «pasará a <alias>», «se le cerrará la sesión de Claude Code» or that it will happen when it connects; after the removal, a toast per outcome («<máquina>: ahora con <alias>», «<máquina>: sesión de Claude Code cerrada», «<máquina>: cuando se conecte», «<máquina>: no se ha podido cambiar (<motivo>); se intentará otra vez»). Verify `pnpm --filter web typecheck` passes.
  - The confirm dialog gained an optional `points` list (`web/src/state.ts`, `Dialogs.tsx`, `.confirm-points` in `styles.css`). The pending toast reads «<máquina>: la dejará cuando se conecte», and a toast «<alias> quitada del hub» comes first; a failure toast is an error toast.
- [x] 7.2 Check by hand against an isolated hub with fake machines, on a wide and a phone-sized viewport: the dialog for an account in use on a connected machine with a target, one without a target, a disconnected machine, and an account in no use; the toasts after each removal; the account gone from the strip; the disabled item while a switch runs.
  - Isolated hub (own `TMUX_TMPDIR`, `HOME` and port) with three machines behind a fake `ssh`, each with its own tmux server (`-L`, `-f /dev/null`) and Claude Code files; Anthropic was never needed (spare logins confirmed, far expiry). At 1280×800, removing an account on a connected machine and a disconnected one listed «linux-box: pasará a dos» and the disconnected machine's «cuando se conecte…»; after «Quitar» the account left the strip, the toasts read «uno quitada del hub», «linux-box: ahora con dos», «mac: la dejará cuando se conecte», and the machine's file held the new login with its MCP token kept. When the disconnected machine came back, the hub logged it out (no account had a spare left): its credentials kept only the MCP token and its `.claude.json` lost `oauthAccount`. At 390×844, an account whose machine had no target listed «se le cerrará la sesión de Claude Code…», and the toasts said so; an account on no machine showed the message with no list; a switch made to fail gave the red toast «linux-box: no se ha podido cambiar (ssh: Connection reset by peer); se intentará otra vez» and left the move pending. During a slowed switch of a machine, «Quitar del hub» of the account on it was disabled.
- [x] 7.3 Commit the group with `/ka:commit` once the web typecheck passes.

## 8. Run tests, typecheck and lint

- [x] 8.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass.
  - Server tests: 597 pass, 0 fail; both typechecks exit 0.
- [x] 8.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check` exits 0 with the change's seven `claude-accounts` requirements pending for the catalogue step; `ka docs-check` exits 0 with no dead reference.

## 9. Documentation and changelog

- [x] 9.1 Run `/ka:update-docs` for the new account ops and the `leaving` map of `accounts.json`, extending the server-standards rule on how a machine's account changes to `logoutHost` (design D7), and add a changelog entry with `/ka:changelog`.
- [x] 9.2 Commit the group with `/ka:commit`.

## 10. Review loop

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 10.2 Run `/ka:adversarial-review remove-account-in-use`: it applies because the change alters a message payload (the `AccountOp` websocket action and its results) and the data `accounts.json` keeps.
  - Two MEDIUM findings (the removed account back through a `/login` on another machine left a pending move off it; a removal during a switch to the account brought it back and reported a failure) and six LOW. Fixed through the artifacts in 6.9 to 6.11, with LOW 3 (a `pending` outcome for a connected machine), 6 (the spec said «the next look»; the code waits 5 minutes) and 8 (no test for removing an unused account). Not fixed: LOW 4 (a `/login` by hand between the last look and the move is overwritten; the login comes back as spare, nothing is lost), LOW 5 (whether a running Claude Code writes its login back after a logout: added to the owner's check in 13.1) and LOW 7 (the tests' double casts follow the existing `fakeMachine` pattern). The fix touches no payload, wiring or migration, so the review does not run again.
  - Run again after review round 1 changed the wiring (`watch` in `attachHost`): one MEDIUM (a `/login` by hand with the account the files named was taken for the removed login and dropped), fixed in 6.16 to 6.18 together with LOW 2 (the «harmless extra switch» of D4 dropped a valid login). LOW 3 (the wiring is proven by the boot check of 6.14, not by a unit test) is accepted, as the testing standards say.
- [x] 10.3 Open the pull request with `/ka:commit --pr`.
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.
  - Three rounds: round 1 (full) found R1-01 and R1-02, fixed in 6.12 to 6.15 (and 6.16 to 6.18 after the second adversarial review); round 2 found R2-01 and R2-02, fixed in 6.19 and 6.20; round 3 (final) approved, and `ka review-rounds gate` passed on 35c7b76. The one suggestion, R1-03 (outcome toasts lost when the socket reconnects during a long removal), scored 4 with `ka-evaluator` and was dropped.

## 11. Feature catalogue

- [x] 11.1 Run `/ka:update-features remove-account-in-use` for the new `claude-accounts` requirements.
- [x] 11.2 Run `ka features-check --strict` and verify it exits 0.
  - Eight sections added under «Cuentas de Claude» of `docs/FEATURES.md`; `ka features-check --strict` exits 0 (171 sections verified).
- [x] 11.3 Commit the catalogue with `/ka:commit`.

## 12. E2E pipeline

- [x] 12.1 The project has no E2E suite: this step does not apply.

## 13. Human review

- [x] 13.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Left for the owner: a logout on a real Mac and a real Linux machine leaves Claude Code asking for `/login`, and a Claude Code session left open past a token refresh does not write the removed login back (design D6).
  - The owner takes the pull request as good, without a manual review (2026-11-30). The check on a real Mac and a real Linux machine is left for the owner after the merge.

## 14. features-check before the archive

- [x] 14.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #97 and to remove the worktree.
