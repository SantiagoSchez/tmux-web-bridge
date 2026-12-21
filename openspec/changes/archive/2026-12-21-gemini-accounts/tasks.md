# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/119-cuentas-de-gemini-anadir-cambiar-limites-y-rotacion` from `origin/master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`server/src/accounts.test.ts`, `rotation.test.ts`, `limits-check.test.ts`, `limits.test.ts`, `status.test.ts`, `host.test.ts`, `host-offline.test.ts`, `activity.test.ts`, `push.test.ts`, `settings.test.ts`, `settings-sections.test.ts`, `agent-agy.test.ts`, `stream-deck-plugin/src/choices.test.ts` and `keys.test.ts`, `scripts/test-statusline.sh` and the agy status line cases of `scripts/test-window-title.sh`), confirm they describe the intended behaviour, and write one line per module here: «tests up to date» or «tests updated/added in this change»
  - `server/src/accounts.test.ts`: tests up to date (Claude Code's `AccountManager` does not change).
  - `server/src/rotation.test.ts`: tests up to date; the case «never picks a Gemini account» is added in group 8.
  - `server/src/limits-check.test.ts`: tests up to date (Claude Code's limits check does not change).
  - `server/src/limits.test.ts`: tests up to date; the Gemini readings and the grouping by agent are added in group 8.
  - `server/src/status.test.ts`: tests updated in this change (group 8): «the accounts carry their limits as the usage strip shows them, and no email» expects an account without `agent`, which the modified requirement «The status route gives each account's limits» adds.
  - `server/src/host.test.ts`, `server/src/host-offline.test.ts`: tests up to date; the `@agent_quota` cases are added in group 7.
  - `server/src/activity.test.ts`, `server/src/push.test.ts`: tests up to date; the Gemini warning is added in group 8.
  - `server/src/settings.test.ts`: tests up to date; `geminiWarning` is added in group 8.
  - `server/src/settings-sections.test.ts`: tests updated in this change (group 8): the second block's ids lack `agy` after `claude`.
  - `server/src/agent-agy.test.ts`: tests up to date (input box, choices, images and launch do not change).
  - `stream-deck-plugin/src/choices.test.ts`: tests up to date (no account carries `agent`, so no mark); the «(Gemini)» cases are added in group 11.
  - `stream-deck-plugin/src/keys.test.ts`: tests up to date; its «Límites de Claude» section comment is renamed in group 11.
  - `scripts/test-statusline.sh`: tests up to date (Claude Code's status line does not change).
  - `scripts/test-window-title.sh` (agy status line): tests up to date (its fixture has no `email` or `quota`); the account and quota cases are added in group 7.

## 3. Gemini types and parsers

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/types.ts`, a new `shared/gemini.ts` and its test `server/src/gemini.test.ts`), tasks 3.2 and 3.3, `design.md` (D2, D7, D8, D10) and the spec deltas of `gemini-accounts`, `usage-limits` and `agent-providers`
- [x] 3.2 Write failing tests with fixtures copied from agy 1.6.1 (emails and tokens replaced by fake ones): parsing the `/usage` JSON gives the four buckets as whole used percentages with their reset times in epoch seconds, and a missing group, a non-`SUCCESS` status or an authentication error each give their own result; parsing agy's token document gives its email and keeps the document unchanged, and a document without `id_token_email` or `refresh_token` is refused; `@agent_quota` entries parse into one reading per email, skipping a malformed entry; a bucket whose reset time has passed shows 0 %
- [x] 3.3 Add `GeminiAccount`, `GeminiBuckets`, `GeminiAccountsInfo`, the `gemini` WebSocket operations and the `geminiAccounts` message, `UsageSample.buckets`, `ActivityAccount.agent` and `suggest`, `StatusAccount.agent` and `Settings.geminiWarning` to `shared/types.ts`, and the parsers to `shared/gemini.ts`; verify 3.2 passes
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. The Gemini store and each machine's login

- [x] 4.1 Delegate this group to `ka-developer`: layer server (new `server/src/gemini-store.ts`, `server/src/gemini-host.ts`, `server/src/gemini-accounts.ts` and their tests), tasks 4.2 to 4.4, `design.md` (D1, D2, D5) and the spec delta of `gemini-accounts` (requirements «The hub keeps one login per Gemini account», «The hub knows each machine's Gemini account», «A Gemini account can be removed»)
- [x] 4.2 Write failing tests: the store keeps accounts by email in `gemini-accounts.json` and leaves `accounts.json` untouched; inspecting a machine whose login is of an unknown email adopts it, of a removed email does not, and of no login shows the machine with no account; removing an account forgets its login, keeps its email in `removedEmails` until a login of that email is added again; a new login of a kept account replaces its login and clears `needsLogin`; the machine script, run with `sh` on a fake home, reads and writes the token file and the marker with mode 600, and on a fake Mac (a stub `security` on `PATH`) reads and writes the Keychain item `gemini`/`antigravity`, decoding `go-keyring-base64:` values, and falls back to the file when `security` fails
- [x] 4.3 Implement the store, the machine script with its `inspect` and `write` verbs (SSH first, then `tmux run-shell` on a Mac, as `host-creds.ts` does) and the `GeminiAccounts` service's inspection on connect and every 5 minutes, adoption, rename and removal; verify 4.2 passes
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 5. Adding an account and reading its quota

- [x] 5.1 Delegate this group to `ka-developer`: layer server (new `server/src/gemini-usage.ts`, `server/src/gemini-accounts.ts`, `server/src/usage.ts` and their tests), tasks 5.2 and 5.3, `design.md` (D3, D4, D7) and the spec delta of `gemini-accounts` (requirements «A Gemini account is added through agy's own login», «The hub reads each Gemini account's quota»)
- [x] 5.2 Write failing tests with a fake `agy` on `PATH` (a script that prints a sign-in link, reads a code and writes a token file in `$HOME`, and answers `-p /usage` with the fixture of 3.2): the runner is the hub's own machine first, then the connected Linux machines with agy in the panel's order, never a Mac; a login gives the link, refuses a wrong code and accepts another, keeps the account on a right one and leaves no temporary home; an abandoned login is ended after 15 minutes (fake clock) and its home removed; `/usage` runs with `--no-server` in a temporary home holding the token file and the marker, stores the four buckets, keeps the document agy wrote back, removes the home, marks `needsLogin` on an authentication error and keeps the last reading with its time when no runner is connected; Gemini samples go to `UsageHistory` under `agy:<email>` and never match a Claude account of the same email
- [x] 5.3 Implement the login with `spawnShell` and the `/usage` reader every 10 minutes and right after a login, under `timeout` and a removal trap; verify 5.2 passes
- [x] 5.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. Switching a machine's Gemini account

- [x] 6.1 Delegate this group to `ka-developer`: layer server (`server/src/gemini-accounts.ts`, `server/src/gemini-host.ts` and their tests), tasks 6.2 and 6.3, `design.md` (D6) and the spec delta of `gemini-accounts` (requirements «A switch waits for the machine's agy to stop working», «The restart resumes each agy on its conversation», «The hub never switches a Gemini account on its own»)
- [x] 6.2 Write failing tests: a switch writes the login at once and, with every agy pane idle, runs `agy server stop` and the kit's `reload <pane> auto` for each agy pane and for no Claude Code pane; with an agy pane `busy`, `question` or `attention`, it saves the pending switch naming that pane, restarts nothing, and restarts once a later poll finds the panes idle; a second switch while one is pending writes the new login and retargets the pending switch; a pending switch survives a disconnection and a restart of the hub (it is in `gemini-accounts.json`); a machine with no agy pane completes at once; nothing switches a Gemini account without an owner's operation, whatever its use
- [x] 6.3 Implement the switch and the pending-switch check in the poll; verify 6.2 passes
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. The kit publishes agy's account and quota

- [x] 7.1 Delegate this group to `ka-developer`: layers host-kit (`host-kit/agy-statusline.sh`, the agy status line cases of `scripts/test-window-title.sh`) and server (`server/src/host.ts`, `server/src/kit.ts` and their tests), tasks 7.2 and 7.3, `design.md` (D8) and the spec delta of `agent-providers`
- [x] 7.2 Write failing tests: fed the statusline fixture of 3.2 in an isolated tmux (`-S <socket>`, `-f /dev/null`), `agy-statusline.sh` sets the pane's `@agent_account` to the email and `@agent_quota` to one entry of that email with the four uses and resets, keeps another email's entry younger than a week and drops an older one, and leaves `@agent_rate_limits` untouched; the hub parses `@agent_quota` only from a kit of this change's version, and an older kit gives no Gemini reading
- [x] 7.3 Implement the kit side and the hub's reading with its version gate, raising the kit version as `server/src/kit.ts` requires; verify 7.2 passes
- [x] 7.4 Commit the group with `/ka:commit` once the host-kit command of the «Run tests, typecheck and lint» step, `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 8. Readings, the warning, the settings and the status route

- [x] 8.1 Delegate this group to `ka-developer`: layer server (`shared/limits.ts`, `shared/rotation.ts`, `shared/settings-sections.ts`, `server/src/status.ts`, `server/src/settings.ts`, new `server/src/gemini-watch.ts`, `server/src/activity.ts`, `server/src/push.ts` and their tests), tasks 8.2 and 8.3, `design.md` (D7, D9, D10) and the spec deltas of `gemini-accounts` (requirements «The hub warns when a machine's Gemini account passes a threshold», «The warning switches the machine with one tap»), `usage-limits`, `account-auto-switch`, `status-api` and `settings-screen`
- [x] 8.2 Write failing tests: a Gemini account's shown use is the freshest of the hub's reading and the statusline readings under its email, ignoring a removed account's email and a machine not reached for more than a minute; the accounts group by agent, Claude Code first, with no group names when only one agent has accounts; the forecast of a Gemini bucket uses 30 minutes of readings for a 5-hour bucket and 6 hours for a weekly one; the warning fires once per machine, bucket and reset time at the thresholds of `geminiWarning` (90 and 95 by default, sanitised like `accountRotation`), names the Gemini account with most margin or none, never fires for the Claude and GPT buckets, and goes to «Actividad» and to push with a link to «Actividad»; the automatic switch never picks a Gemini account; `GET /api/status` lists Claude's accounts then Gemini's, each with its agent, a Gemini one with its Gemini uses and no email; the sections list «Antigravity» right after «Claude Code»
  - The automatic switch has no test of its own: `AccountRotation` receives only Claude Code's `AccountsInfo`, so a Gemini account cannot reach it; the guard «The hub never switches a Gemini account on its own» is tested in `server/src/gemini-accounts.test.ts` (group 6), and group 9 keeps passing only Claude Code's accounts to the rotation.
- [x] 8.3 Implement them; verify 8.2 passes
- [x] 8.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 9. Wiring in the hub

- [x] 9.1 Delegate this group to `ka-developer`: layer server (`server/src/index.ts` and the WebSocket handler), tasks 9.2 to 9.4, `design.md` (D10, D11)
- [x] 9.2 Write failing tests for the WebSocket `gemini` operations (`loginStart`, `loginFinish`, `loginCancel`, `switch`, `rename`, `remove`): each reaches `GeminiAccounts`, an unknown account or machine answers an error, and every client gets `geminiAccounts` on connect and on each change
- [x] 9.3 Build `GeminiAccounts`, its watch and its runner in `server/src/index.ts`, and pass them to the WebSocket handler, the status route and the poll loop; verify 9.2 passes
- [x] 9.4 Boot smoke test: start the hub on a temporary data folder and a free port with an isolated `TMUX_TMPDIR`, wait for its ready log line, request `GET /api/status` with a status token, check it answers 200 with `accounts` and that `gemini-accounts.json` was not created before an account exists, and stop it, killing its process group; record the log line here
  - Ran the hub with `TMUX_WEB_CONFIG` on a temporary config (free port, temporary `dataDir`), an isolated `TMUX_TMPDIR` and `HOME`, `TMUX`/`TMUX_PANE` unset, under `setsid timeout 90`. Ready line: `tmux-web-bridge escuchando en http://127.0.0.1:33173 (0 máquinas, config …/config.yaml)`. `GET /api/status` with a status token answered 200 with `accounts: []` (401 without it); no `gemini-accounts.json` existed after the request or the stop; a WebSocket client got `geminiAccounts` on connect and `Cuenta desconocida` for a `switch`. Stopped with `kill -TERM -- -<PGID>`, no process left.
- [x] 9.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 10. The panel

- [x] 10.1 Delegate this group to `ka-developer`: layer web (`web/src/components/LimitsBar.tsx`, `web/src/accounts.tsx`, `web/src/components/Dialogs.tsx`, `web/src/components/Settings.tsx`, a new `web/src/components/GeminiAccounts.tsx`, `web/src/components/Activity.tsx`), tasks 10.2 and 10.3, `design.md` (D4, D9, D10) and the spec deltas of `gemini-accounts`, `usage-limits` and `settings-screen`
- [x] 10.2 Implement the strip grouped by agent with the Gemini rows («Gemini 5 h», «Gemini semana», «Claude y GPT 5 h», «Claude y GPT semana», each with its colour, reset tooltip and forecast warning, «—» when unread); Ajustes › Antigravity with the Gemini accounts (alias, plan, machines on it, pending switch with the panes it waits for, «Usar aquí», «Cambiar nombre», «Iniciar sesión otra vez», «Quitar del hub») and «Aviso de límites» with the two thresholds; the «Añadir una cuenta de Gemini» dialog (machine picker of runners, the link, the code field, agy's error, the message when no Linux machine has agy); and «Cambiar a <alias>» on a Gemini warning in «Actividad»; the logic that is not markup goes in `shared/` and is tested in group 8's tests
- [x] 10.3 Check the panel against the hub of 9.4 with a fake agy: run it with `agent-browser` at a phone width and a computer width, add an account through the dialog, switch a machine, see the strip's Gemini rows and the warning's button, and record what was checked here
  - Checked with `agent-browser` against a hub with an isolated `HOME` and `TMUX_TMPDIR`, one local machine and a fake `agy`. At 390×844: Ajustes › Antigravity with no accounts; the dialog; a wrong code shows agy's error and a new link; the right code adds «ana»; «Usar en…» switches the machine (its login file became ana's); a second account «bea»; the strip's Gemini rows; the account menu from the strip; a Gemini warning in «Actividad». At 1440×900: the strip's four Gemini rows per account on one line; `#/activity` opens «Actividad»; a warning at 95 % of 5 h with threshold 90 shows «Cambiar a bea», and tapping it moves the machine to «bea» and hides the button. Not seen in the browser: «Usar aquí» from an agy window, the group names with Claude Code and Gemini accounts together, the message with no Linux machine with agy, and a pending switch's panes (left for the owner's check in 32.2).
- [x] 10.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 11. The Stream Deck limits key

- [x] 11.1 Delegate this group to `ka-developer`: layer stream-deck-plugin (`stream-deck-plugin/src/choices.ts`, `keys.ts`, `actions/limits.ts`, `static/dev.twb.status.sdPlugin/manifest.json`, `ui/limits.html`, `README.md` and their tests), tasks 11.2 and 11.3, `design.md` (D10) and the spec delta of `stream-deck-plugin`
- [x] 11.2 Write failing tests: the account list marks a Gemini account «personal (Gemini)», an account without `agent` has no mark, a Gemini account's key shows its Gemini uses, and the key's action keeps its UUID
- [x] 11.3 Rename the action to «Límites de las cuentas» in the manifest, the property inspector, the keys' texts and the README, and add the mark; verify 11.2 passes
- [x] 11.4 Commit the group with `/ka:commit` once `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` pass

## 12. Payload audit

- [x] 12.1 List here every producer and consumer of the `gemini` WebSocket operations, the `geminiAccounts` message, `UsageSample.buckets`, `ActivityAccount.agent` and `suggest`, `StatusAccount.agent`, `Settings.geminiWarning` and the `@agent_quota` option (web senders and readers, the hub's handler, store, watch, status route and poll, the kit, the Stream Deck plugin), and confirm each was updated
  - `gemini` operations: sent by `web/src/ws.ts` (from `web/src/geminiAccounts.tsx`, `GeminiAccounts.tsx`, `Activity.tsx`), handled by `server/src/gemini-panel.ts` into `GeminiAccounts`; updated.
  - `geminiAccounts`: produced by `server/src/gemini-panel.ts` (on connect and on each change, wired in `index.ts`), read by `web/src/ws.ts` into `web/src/state.ts`; updated.
  - `UsageSample.buckets`: produced by `server/src/usage.ts` (`addGemini`, fed by `gemini-usage.ts` and `gemini-panel.ts`'s `feedGeminiQuota`), read by `shared/limits.ts` and `web/src/components/LimitsBar.tsx`; updated.
  - `ActivityAccount.agent` and `suggest`: produced by `server/src/gemini-watch.ts`, read by `web/src/components/Activity.tsx` and the push text; the extension's `suggest` field is unrelated (a worktree); updated.
  - `StatusAccount.agent`: produced by `shared/limits.ts` (`accountLimits`) and `server/src/status.ts`, read by `stream-deck-plugin/src/poll.ts`, `choices.ts`, `keys.ts` (missing from an older hub); no other client reads `/api/status` (the web's `StatusToken.tsx` only manages the token); updated.
  - `HubSettings.geminiWarning`: kept by `server/src/settings.ts`, read by `server/src/gemini-watch.ts` (through `index.ts`) and `web/src/components/GeminiAccounts.tsx`; updated.
  - `@agent_quota`: written by `host-kit/agy-statusline.sh`, read by `server/src/host.ts` (gated by `QUOTA_KIT`) into `HostInfo.quota`, read by `shared/limits.ts` and `server/src/gemini-panel.ts`; updated.
  - The audit changed no file but this one, which goes with the next commit.
- [x] 12.2 Commit the group with `/ka:commit` if it changed any file

## 13. Fix of the verification

- [x] 13.1 Delegate this group to `ka-developer`: layers server (with `shared/**`), host-kit and web, tasks 13.2 to 13.6, `design.md` (D1, D8, D10) and the spec deltas; the findings of `/opsx:verify`: W1 (the plan is never known), W2 and W3 (no machine list), W4 (pending switch names windows), S1 (one-way merge in `geminiReadings`), S2 (no read after a machine signs in again)
- [x] 13.2 The kit adds agy's `plan_tier` at the end of each `@agent_quota` entry (spaces kept, `;` removed, `-` when none), `parseAgentQuota` reads it, and the hub keeps the plan of the freshest entry of each email (`GeminiStore.setPlan`), with its cases in `scripts/test-window-title.sh` and `server/src/*.test.ts`
- [x] 13.3 `GeminiAccountsInfo.machines` lists every machine the hub found agy on, with its kept account, the email of an account the hub does not keep, or neither; Ajustes › Antigravity lists them with the account's alias, «Sin sesión», or the email marked as not kept by the hub
- [x] 13.4 `geminiReadings` keeps, per bucket, the freshest of the hub's and the statuslines' readings whichever is fresher overall, with its test in `server/src/limits.test.ts`
- [x] 13.5 When a machine's login brings back an account marked as needing a new login, the hub reads its quota at once, with its test
- [x] 13.6 The host-kit standards describe the plan at the end of an `@agent_quota` entry
  - The kit's entry ends with agy's plan (`-` without one; a ten-field entry still parses), the hub keeps the freshest entry's plan; `machines` in `GeminiAccountsInfo` and the «Máquinas con agy» list in Ajustes › Antigravity; `geminiReadings` merges both ways; a machine's login that clears `needsLogin` reads the quota at once; the host-kit standards say the entry ends with the plan. Tests added and seen failing first (the re-login read hung before the fix); server 1551 pass. One full run of the agent saw «renaming tells the panel…» of `gemini-accounts.test.ts` fail once; two later full runs passed.
- [x] 13.7 Commit the group with `/ka:commit`

## 14. Fix of the review before the pull request

- [x] 14.1 Delegate this group to `ka-developer`: layers server (with `shared/**`) and web, tasks 14.2 to 14.6, `design.md` (D6, D10) and the spec deltas; the findings of the adversarial review: R1-01 (a pending switch is undone when the old agy writes its renewed login back), R1-02 (the email of agy's token compared with its capitals) and R1-03 (escalated: the owner wants no automatic restart, only a warning)
- [x] 14.2 The hub never restarts an agy on its own: a switch writes the login and stays pending, a machine with no agy pane completes it at once, and one whose last agy pane closes clears it; while it is pending, the hub writes the login again whenever it reads the machine on another account; with tests (R1-01, R1-03)
- [x] 14.3 Once no agy pane of a machine with a pending switch is working or waiting, «Actividad» gets one entry per switch with «Reiniciar agy» (`ActivityAccount.restart`, `limit` and `pct` optional), with a push only when a working pane made the switch wait; with tests
- [x] 14.4 «Reiniciar agy» (`{ op: 'restart', host }`) writes the pending login again, stops the machine's agy server, restarts each agy pane on its conversation and clears the switch, and answers an error when none is pending; the panel shows it on the pending switch in Ajustes › Antigravity and on the «Actividad» entry, and asks first when an agy works, naming its windows; with tests
- [x] 14.5 The email of agy's token is compared in lower case (`parseGeminiToken`, and the strip's match of a pane's account), with its test (R1-02)
- [x] 14.6 Audit every producer and consumer of `ActivityAccount` and of the `gemini` operations after the change, and record the list here
  - `ActivityAccount` (and `ActivityAccountLimit`, the variant with a limit): produced by `rotation.ts` through `reportRotation` in `index.ts`, `GeminiLimitWatch.report` and the `restartable` event of `GeminiAccounts` (turned into an entry and a push by `reportGeminiRestart`); read by `rotationNotice`, `geminiWarningNotice`, `geminiRestartNotice`, `activity.ts` (stores it as it is) and `web/src/components/Activity.tsx` (its text, icon, «Cambiar a…» and «Reiniciar agy»). The `gemini` operations: `GeminiOp` in `shared/types.ts`, handled by `gemini-panel.ts` (`restart` added) through `index.ts`; sent by `web/src/ws.ts`, `GeminiAccounts.tsx`, `geminiAccounts.tsx` (`restart` added) and `Activity.tsx`. `GeminiAccount.pending` keeps its shape, so the Stream Deck, the extension and the kit need no change. All updated.
  - Server 1568 pass twice (the agent made the flaky rename test of `gemini-accounts.test.ts` sequential: two inspections in parallel ordered the accounts by which finished first); server, web and stream-deck-plugin typechecks clean. Only `restartAgy` («Reiniciar agy») calls the restart. The new button and the confirmation were not seen in a browser: they go to the owner's check in 32.2.
- [x] 14.7 Update the changelog entry with `/ka:changelog` and the server standards with `/ka:update-docs`: the switch leaves the restart of agy to the owner
  - `server-standards.md`: the `GeminiAccounts.switch` line says the switch stays pending until «Reiniciar agy» (`restartAgy`) or no agy pane is left, that `checkPending` writes the login again, and that the hub never restarts an agy on its own; `ka docs-check` passes. The web changelog entry says the switch writes the account at once and «Reiniciar agy» resumes agy when the owner chooses, with «Actividad» telling when no agy works.
- [x] 14.8 Commit the group with `/ka:commit`

## 15. Fix of round 2

- [x] 15.1 Delegate this group to `ka-developer`: layer server (with `shared/**`), task 15.2, `design.md` (D8) and the spec deltas; the finding R2-01 of the first review round of PR #218 (`formatAgentQuota` has no production caller)
- [x] 15.2 Remove `formatAgentQuota` from `shared/gemini.ts`, and test `parseAgentQuota` in `server/src/gemini.test.ts` against `@agent_quota` values written as text, in the format `agy-statusline.sh` writes (the ten-field entry and the one with the plan included)
  - `formatAgentQuota` removed; `parseAgentQuota` is tested against `@agent_quota` values written as the kit writes them (a ten-field entry with gaps, an entry with `Google AI Pro`, one with `-`). The tests passed at once since the parser did not change; cutting the plan in the parser made both fail, and the file was restored. Step 4 also showed a flaky `write EPIPE` in `gemini-login.test.ts`: the fixture's `shell` of `server/src/fixtures/gemini-machine.ts` did not ignore a pipe broken by a script that exits before reading its input, as `server/src/exec.ts` does; it now does, and two full runs pass.
- [x] 15.3 Commit the group with `/ka:commit`

## 16. Fix of round 3

- [x] 16.1 Delegate this group to `ka-developer`: the README (user documentation, no layer's code), task 16.2, `design.md` and the spec deltas; the finding R2-02 of the first round on PR #218, which the owner asked to fix in this pull request
- [x] 16.2 Add to `README.md` a section on the Gemini accounts beside «Cuentas de Claude», in es-ES and in its tone: adding an account from Ajustes › Antigravity (the pasted code), each machine's account and its limits, a switch that writes the login at once and stays pending until «Reiniciar agy» (or until no agy is left on the machine), the «Actividad» entry and its push, the warning that never switches by itself, and what the hub writes on each machine (agy's login file, or the Keychain item on a Mac); with the short line of «Límites y cuentas» updated to name Gemini
  - `ka-developer` declined the group: the README belongs to no layer, so the step's delegation does not apply and the session wrote it (recorded with `ka signals add correction`). «## Cuentas de Gemini» follows «Cuentas de Claude», with its link in the index at the top, and «Límites y cuentas» names Gemini with a line of its own. Each claim was checked against the spec delta and the panel's strings (`web/src/components/GeminiAccounts.tsx`, `web/src/geminiAccounts.tsx`); the Keychain item is named only as «el ítem del Llavero que usa agy», since its name is still to be checked on a Mac (32.3).
- [x] 16.3 Commit the group with `/ka:commit`

## 17. Fix of the owner's trial: Gemini quota readings

- [x] 17.1 Delegate this group to `ka-developer`: layer server (with `shared/**`), tasks 17.2 to 17.5, `design.md` (D14) and the spec deltas; the owner's trial found the quota of a working account no longer read and the account shown as needing a new login
- [x] 17.2 An answer of `/usage` that looks like a refused login counts toward a streak per account that `GeminiUsage` keeps in memory: the first two only set `usageError` («agy no pudo renovar la sesión (1 de 3)», «(2 de 3)»), the third marks the account as needing a new login, and any other answer ends the streak; with tests of a refusal three times in a row and of a timeout followed by a reading
- [x] 17.3 `readDue` also reads the accounts marked as needing a new login, and a reading clears the mark and the error; with its test
- [x] 17.4 `GeminiStore.observe` clears the mark when a machine's login has the same refresh token and a later expiry than the hub's copy, and keeps that copy; with its test
- [x] 17.5 Correct the comment of the test at `server/src/gemini.test.ts:204`: `agy-statusline.sh` always writes the plan, `-` when agy gives none (the nitpick R3-01)
  - The streak starts again when a marked account is no longer marked (a new login, a machine's renewed copy) and when an account is added again (`'added'`). Server 1576 pass, typecheck clean; each new test of `gemini-usage.test.ts` and `gemini-store.test.ts` failed before its code. The 17.5 comment now says the kit always writes the plan and the parser also takes an entry that ends after the ten fields.
- [x] 17.6 Commit the group with `/ka:commit`

## 18. Fix of the owner's trial: settings and limits strip

- [x] 18.1 Delegate this group to `ka-developer`: layer web, tasks 18.2 to 18.8, `design.md` (D12, D13) and the spec deltas
- [x] 18.2 One accounts card component for both agents, fed by an adapter per agent: Ajustes › Claude Code gains «Cuentas de Claude» (alias, plan, email when the alias differs, spare logins, «Necesita iniciar sesión», the usage error, «En uso en» or «Sin usar en ninguna máquina», and «Usar aquí», «Usar en una máquina…», «Renombrar», «Añadir una sesión de esta cuenta» or «Iniciar sesión otra vez», «Quitar del hub», then «Añadir una cuenta de Claude»), with the operations the strip's account menu already sends; «Cuentas de Gemini» uses the same component, with its pending switch and «Reiniciar agy»
- [x] 18.3 «Máquinas con Claude Code» lists every machine with the account `AccountsInfo.hosts` gives, or «Sin sesión», and its automatic-switch switch, moved out of «Cambio automático de cuenta»; «Máquinas con agy» keeps its list in the same card component
- [x] 18.4 The order of both sections is accounts, machines, thresholds, then what only that agent has; both thresholds cards say «Límite de 5 h» and «Límite semanal»; the Gemini account menu says «Usar en una máquina…» and «Renombrar»
- [x] 18.5 The limits strip shows no agent heading: each account row starts with its agent's mascot (`Mascot`, still, at the strip's text size), Claude Code's accounts first
- [x] 18.6 Lay out the four buckets of a Gemini row of the strip without overlapping labels, meters and reset times at 1280, 1440 and 1920 px and at 390×844 (seen overlapping at 1280 px in the check of this group)
- [x] 18.7 Remove `groupByAgent` and `AgentGroup` from `shared/limits.ts` and their tests in `server/src/limits.test.ts`, which nothing uses once the strip marks each account with its mascot (delegated to `ka-developer` for the server layer)
- [x] 18.8 Check both sections and the strip in a browser against a hub with demo data, on a computer and a phone width
  - Checked with `agent-browser` against an isolated hub with demo data and a fake `agy`, at 1280×800, 1440, 1920 and 390×844: both sections with the same cards, a machine's automatic-switch switch saved, the strip with each account's mascot and no Gemini bucket over another. Below 1800 px a Gemini row says «G 5h», «G 7d», «C 5h», «C 7d» and ↺ for «reiniciado», with the whole name in the tooltip; the spec delta of `usage-limits` says so. ↺ and ⏳ show as a missing glyph on the test machine, which has no font with them. Web, server and Stream Deck typechecks pass; server 1574 pass (the two grouping tests went with `groupByAgent`).
- [x] 18.9 Commit the group with `/ka:commit`

## 19. Documentation of the owner's trial fixes

- [x] 19.1 Update `README.md` (the strip with each account's mascot, the cards of Ajustes › Claude Code and Ajustes › Antigravity, a slow renewal is not a lost login), the branch's changelog entries with `/ka:changelog` and the standards with `/ka:update-docs` where they describe how a Gemini account gets marked as needing a new login
  - README: the Claude and Gemini cards of Ajustes, each account's mascot in the strip with the short bucket names, and «Necesita iniciar sesión» only after three refusals. Server standards: how `GeminiUsage` and `GeminiStore.observe` set and clear the mark; web standards: `AccountsCard` and `MachinesCard` fed by an adapter per agent, and the strip's mascot. The web changelog entry rewritten with its references. `docs/FEATURES.md` is regenerated by `/ka:update-features` in the catalogue step.
- [x] 19.2 Commit the group with `/ka:commit`

## 20. Fix of round 5

- [x] 20.1 Delegate this group to `ka-developer`: layer server, finding R5-01, task 20.2, `design.md` (D14) and the spec delta of gemini-accounts
- [x] 20.2 An account already marked as needing a new login counts as a full streak when the hub has none in memory (after a restart): a refusal keeps it marked with agy's answer, never «(n de 3)» (scenario «A marked account after a hub restart»)
  - Test «a hub restarted with an account marked as needing a new login keeps it marked with agy's message, with no count of refusals», seen failing first (it got «agy no pudo renovar la sesión (1 de 3)»). Server 1575 pass, typecheck clean.
- [x] 20.3 Commit the group with `/ka:commit`

## 21. Fix of the owner's second trial: two logins of one account

- [x] 21.1 Delegate this group to `ka-developer`: layer server, task 21.2, `design.md` (D14) and the spec delta of gemini-accounts; on the hub running the branch, the owner's account showed no quota and no error: a Mac's agy keeps an older login of the account, with another refresh token that agy can no longer renew, and the hub took whichever login it saw last, so it swapped between the two and read with the dead one
- [x] 21.2 `GeminiStore.observe` takes a machine's login with another refresh token only when its expiry is later than the hub's copy, or when the account needs a new login; an older one leaves the hub's login, `needsLogin` and `usageError` as they are (scenario «Two logins of one account on two machines»); with tests of both orders and of a marked account
  - Found on the hub: a reading watched on the dev machine was run with a Mac's login of the account, expired since November, and timed out; the same script with the dev machine's login read the four buckets. Four tests in `server/src/gemini-store.test.ts`: both orders, repeated; an older login leaves `usageError` and the login; the same expiry changes nothing; a marked account takes an older login. The first three failed with the old code; the fourth passes on both, as a guard of the marked case. Server 1579 pass, typecheck clean.
- [x] 21.3 Commit the group with `/ka:commit`

## 22. Fix of the review of the owner's second trial

- [x] 22.1 Delegate this group to `ka-developer`: layer server, finding of the round on the fix (`GeminiStore.observe`, two dead logins), task 22.2, `design.md` (D14) and the spec delta of gemini-accounts
- [x] 22.2 A machine's login with another refresh token replaces the hub's copy only when it expires later, also for an account marked as needing a new login; the test «an account marked as needing a login takes a login with another refresh token even when it expires earlier» becomes its opposite, and a new test marks the account, observes `mac` and `dev-box` again and again, and finds `needsLogin` still true with `dev-box`'s login (scenario «Two logins agy can renew neither»)
  - Two tests of `server/src/gemini-store.test.ts`: the marked account keeps its login and mark against an older login of another refresh token, and two dead logins looked at again and again leave the account marked on `dev-box`'s; both failed with the old code. A test of `server/src/gemini-usage.test.ts` that signed in again with a login expiring at the same time as the dead one now gives it a later expiry, as a real sign-in has. Server 1580 pass, typecheck clean, `ka pr-check --before-review` passes.
- [x] 22.3 Commit the group with `/ka:commit`

## 23. Fix of round 8

- [x] 23.1 Delegate this group to `ka-developer`: layer server, finding R8-01, task 23.2, the spec delta of gemini-accounts (scenario «A machine signed in again»)
- [x] 23.2 The scenario «A machine signed in again» of «Only a repeated refusal marks a Gemini account as needing a new login» has a test: check that the existing tests (`server/src/gemini-store.test.ts`, «a login with another refresh token clears needsLogin and replaces the login», and `server/src/gemini-usage.test.ts`, «a machine signing in again to an account that needed a login brings the account back and reads its quota at once») cover it, and add what they miss
  - The store test covered the mark cleared and the new login kept; the usage test now also checks that `usageError` is cleared, that the hub keeps `dev-box`'s new login, and that agy read the quota with it (the fake agy's `usage-token` note, seen failing against the old document). No production code changed: it already did all of it. `docs/FEATURES.md` names the sign-in again under «Volver a iniciar sesión, solo tras tres rechazos»; the nitpick of round 8 (14.6 pointing at the wrong task) is fixed. Server 1580 pass, typecheck clean.
- [x] 23.3 Commit the group with `/ka:commit`

## 24. Fix of the owner's third trial: quota readings over SSH

- [x] 24.1 Delegate this group to `ka-developer`: layer server, task 24.2, `design.md` (D15) and the spec delta
- [x] 24.2 `server/src/gemini-usage.ts`: the reading script runs agy without `SSH_CONNECTION`, `SSH_CLIENT` and `SSH_TTY`, so agy reads the login from the token file the hub writes in the temporary home instead of the store it picks for an SSH session; a test of `server/src/gemini-usage.test.ts` sees the fake agy run with none of them although the machine's shell has them, seen failing first
  - Found with the agy log of a hub reading on a real machine: «Using file-based token storage because SSH session detected», then «silent auth failed» and an interactive sign-in until the timeout; reproduced by hand with the SSH variables set (fails with any login) and fixed with them unset (reads in 2 s). The script unsets them right before agy; the fake machines' shells now carry them (`server/src/fixtures/gemini-machine.ts`) and the fake agy notes them (`usage-ssh`). The new test failed with `'[192.0.2.1 50000 192.0.2.2 22][192.0.2.1 50000 22][/dev/pts/9]'` before the change. The script taken from the source ran on a real machine with the three variables set and read the quota (`SUCCESS`, 3 s). Server 1581 pass, typecheck clean.
- [x] 24.3 Commit the group with `/ka:commit`

## 25. Change of scope: the Gemini bucket labels

- [x] 25.1 Delegate this group to `ka-developer`: layers server (`shared/`) and web, task 25.2, the usage-limits spec delta
- [x] 25.2 `shared/limits.ts` and `web/src/components/LimitsBar.tsx`: a Gemini row says «5h», «7d», «Claude y GPT 5h» and «Claude y GPT 7d», like Claude Code's «5h» and «7d»; «5h», «7d», «C 5h» and «C 7d» where they do not fit; the tooltip and the meter's accessible name say «Gemini 5h», «Gemini 7d», «Claude y GPT 5h» and «Claude y GPT 7d»; `server/src/limits.test.ts` updated first and seen failing
- [x] 25.3 Update the README's Gemini lines and run `/ka:update-features gemini-accounts` for the usage-limits section
  - `GeminiMeterName` has `label` (shown), `short` (where it does not fit) and `name` (tooltip and accessible name); `server/src/limits.test.ts` failed first with the old `short` and `name` and no `label`. The README's two Gemini lines, the four lines of the usage-limits sections of `docs/FEATURES.md` (`/ka:update-features`) and the narrow-screen scenario of the delta name the new labels; `ka features-check --strict` in sync. Server 1581 pass; server and web typechecks clean. Seen in a browser only in the owner's trial (32.2).
- [x] 25.4 Commit the group with `/ka:commit`

## 26. Fix of round 1 of the second budget

- [x] 26.1 Delegate this group to `ka-developer`: layer server, finding R10-01, task 26.2
- [x] 26.2 `server/src/limits.test.ts`: the Gemini meters test checks what `geminiMeters` computes (each bucket's key, use and level, in the strip's order), not the names it copies from `GEMINI_METER_NAMES` (R10-01)
- [x] 26.3 README: the narrow-screen names of the Gemini buckets read «5h», «7d», «C 5h» and «C 7d» (R10-03)
  - The test asserts each meter's key, use, level and reset with distinct uses (high, low, mid, low) and compares its names with `GEMINI_METER_NAMES` by reference; it failed with the order reversed and with a wrong level, then passed with the code restored. R10-02 withdrawn on the owner's answer: the panel's add on a remote machine goes to 32.2. Server 1581 pass, typecheck clean.
- [x] 26.4 Commit the group with `/ka:commit`

## 27. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 27.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
- [x] 27.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 27.3 Run `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`, and verify both pass
- [x] 27.4 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`, and verify it passes
- [x] 27.5 Run `ka pr-check --before-review`, and fix every failure it reports
  - At 64ffa6f plus the catalogue: server 1574 pass, server, web and stream-deck typechecks clean, stream-deck 125 pass, the six host-kit scripts pass. `pr-check` first failed only on `features-check` (the catalogue still named the removed requirement of the strip grouped by agent); the catalogue step was run here, before the review, and `pr-check` then passed. One full server run after it had one failure that the output did not keep; three more full runs and six parallel runs of the Gemini test files passed.
  - server 1543 pass, 0 fail, typecheck clean; web typecheck clean; stream-deck-plugin 125 pass, typecheck clean; the six host-kit scripts pass. `ka pr-check --before-review` first failed on two requirements over 500 characters (status-api «The status route gives each account's limits», stream-deck-plugin «The limits key can show every account in turn»); both were cut without changing what they require, and it now passes with one warning: the catalogue sections step 7 writes.
  - Re-run after group 13: server 1551 pass twice, typecheck clean; web typecheck clean; stream-deck-plugin 125 pass, typecheck clean; the six host-kit scripts pass; `ka pr-check --before-review` passes with the catalogue warning.
  - Re-run after group 14: server 1568 pass, typecheck clean; web typecheck clean; stream-deck-plugin 125 pass, typecheck clean; the six host-kit scripts pass; `ka pr-check --before-review` passes with the catalogue warning.
  - Re-run after group 15: server 1568 pass twice, typecheck clean; web typecheck clean; stream-deck-plugin 125 pass, typecheck clean; the six host-kit scripts pass; `ka pr-check --before-review` passes with the catalogue warning.

## 28. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 28.1 Run `/ka:update-docs`: the server standards say Gemini accounts live in `GeminiAccounts` apart from Claude's `AccountManager`, that every call to Google goes through a machine's `agy` (login and `/usage` on a Linux runner in a temporary home, never a client secret in the repository), and that Gemini readings are keyed `agy:<email>`; the host-kit standards describe `@agent_quota`; verify `ka docs-check` passes
  - Server standards: the Gemini accounts apart from `AccountManager`, every call to Google through a machine's agy, `agy:<email>`, the `gemini` WebSocket operations with `req`, and the status route's digest id. Host-kit standards: agy's `@agent_account` and `@agent_quota`, the agy status line's tmux calls and its `.agyq` file. README «Ruta de estado»: `agent` on each account and the Gemini accounts. `ka docs-check`: no dead reference.
- [x] 28.2 Add a changelog entry with `/ka:changelog` (es-ES): Gemini accounts for Antigravity from Ajustes › Antigravity, with each machine's account, the switch that waits for agy to finish, the four quotas in the usage strip with their forecast, the threshold warning with a one-tap switch, and the Stream Deck limits key renamed and showing them
  - Three entries (es-ES, Issue #119): web `added` (the Gemini accounts, the strip and the warning), stream-deck-plugin `changed` (the key renamed «Límites de las cuentas»), server `added` (the status route's Gemini accounts and `agent`).
- [x] 28.3 Commit the group with `/ka:commit`

## 29. Review loop
<!-- ka-step: 6 -->

- [x] 29.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - At 0694587, after the owner's trial fixes: no CRITICAL. The new and changed requirements (each strip account's mascot and the short bucket names, the shared settings cards and their labels, the Claude add button at the end of «Cuentas de Claude», a login marked only after three refusals) are in the code; the server ones have tests, the web ones were checked in a browser since `web` has no test runner. Six tasks left, all after this one. Re-verified after the fix of round 5 (ef4c077): the scenario «A marked account after a hub restart» has its code in `GeminiUsage.take` and its test in `server/src/gemini-usage.test.ts`.
  - No critical issue; 23 requirements implemented. Fixed through the artifacts in group 13: W1 (the plan never known), W2 and W3 (machines with no login or on a removed account shown nowhere: new requirement «The panel lists each machine's Gemini account»), W4 (the pending switch names the panes' windows: spec aligned), S1 (`geminiReadings` one-way merge), S2 (no read after a machine signs in again). Not taken: S3 (a revoked login is recognised by agy's English text; needs a really revoked token), S4 (the status route's Gemini id is an unsalted digest of the email; the status token is the owner's), S5 (a reading swinging around the threshold may warn twice in one window).
  - Re-verified after the fixes of the adversarial review and of round 2: the three requirements of group 14 have their code and a test per scenario in `server/src/gemini-accounts.test.ts`, the push only follows a wait (`gemini-watch.ts`), the panel's confirmation is in `web/src/geminiAccounts.tsx`; no critical issue or warning. The «Reiniciar agy» button and its confirmation were not seen in a browser (the owner's check in 32.2).
  - Re-verified after the fix of round 3: it changes only `README.md`, whose Gemini section matches the spec delta and the panel's strings; no critical issue or warning.
  - Re-verified after the fix of the owner's second trial (group 21): the new requirement «A machine's older login of an account does not replace the hub's», split from «The hub knows each machine's Gemini account» so the strict validation passes, is implemented in `GeminiStore.observe` (`server/src/gemini-store.ts`) and its scenario has a test in both orders in `server/src/gemini-store.test.ts`; D14 says why. 102 of 106 tasks done, the four left are the human review and the features-check before the archive. `docs/FEATURES.md` got its section through `/ka:update-features`; `ka pr-check --before-review` passes.
  - Re-verified after group 24 (the owner's third trial): «The hub reads each Gemini account's quota» now holds over SSH, the way the hub always reaches a runner; D15 matches the script (`unset` right before agy) and the new test of `server/src/gemini-usage.test.ts`; no critical issue or warning, the four open tasks are those of the human review.
- [x] 29.2 Run `/ka:adversarial-review gemini-accounts`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers through the artifacts
  - Round recorded as `pre-pr` at 3c6e12a (its `origin` values rewritten to `introduced`, which `record` accepts; recorded as a correction of the harness). R1-01 REQUIRED (a pending switch undone by the old agy's renewed login) and R1-02 SUGGESTION (triaged `fix`: the token's email compared with its capitals) fixed in group 14. R1-03 QUESTION (a restart cuts a prompt being typed): the owner answered that the hub must only warn, never restart on its own, with a «Reiniciar agy» button and an «Actividad» entry; escalated and fixed in group 14 through the spec delta and D6.
- [x] 29.3 Open the pull request with `/ka:commit --pr`
  - PR #218 opened; the three changelog entries reference it.
- [x] 29.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered
  - Three rounds on PR #218: the first raised R2-01 (fixed in group 15) and R2-02 (the README section, which the owner asked to fix here: group 16); the second and the third approved. `ka review-rounds gate` passes on ee6e8b0, with no follow-up to offer. The nitpick R3-01 (a test comment) starts no fix round.
  - After the owner's trial widened the scope, `ka review-rounds reset` started a new budget. Its round 1, on 564fd4a, approved with R5-01 (a marked account showed «(1 de 3)» after a hub restart), which the triage routed to `fix`: group 20 fixed it in ef4c077. Its round 2, on f1b8746, resolved it and approved with one nitpick (this file's pointer to the Keychain check, fixed). `ka review-rounds gate` passes on f1b8746, with no follow-up to offer.
  - The owner's second trial (two logins of one account) was fixed in groups 21 to 23 and reviewed in three rounds outside the budget (`--source human`): R7-01 (two dead logins taking turns at clearing the mark) fixed in f6c0fa0, R8-01 (no scenario for a machine signing in again) fixed in f9e8746; `ka review-rounds gate` passed on f9e8746.
  - The owner's request for Claude-like bucket labels (group 25) changed the scope after the review: `ka review-rounds reset` started a third budget. Its round 1, on f22f618 (also covering the SSH reading fix b87606b), raised R10-01 (fixed in group 26), R10-02 (withdrawn on the owner's answer: checked in 32.2) and the nitpick R10-03 (fixed); round 2, on efa3f45, found nothing and resolved both. `ka review-rounds gate` passed on efa3f45; no follow-up to offer.

## 30. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 30.1 Run `/ka:update-features gemini-accounts` for the capabilities it adds and modifies
- [x] 30.2 Run `ka features-check --strict`, and verify it exits 0
- [x] 30.3 Run the test command of each layer the change touches, and commit with `/ka:commit` once they pass
  - `docs/FEATURES.md`: a new area «Cuentas de Gemini» (12 sections) after «Cuentas de Claude», 6 new sections elsewhere (usage limits, automatic switch, agents) and 7 rewritten from the modified requirements, with the Stream Deck key's new name. `ka features-check --strict` exits 0. Server 1568 pass, web typecheck clean, stream-deck-plugin 125 pass, the six host-kit scripts pass.

## 31. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 31.1 The project has no E2E suite; this step does not apply
  - Recorded: the project has no E2E suite.

## 32. Human review
<!-- ka-step: 9 -->

- [x] 32.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at f4ee2c7: the owner said yes; deploy run 50769001112 of the branch succeeded (the hub ran v1.50.0 before).
  - at 80012b1: the owner said yes again after the trial fixes; deploy run 50779904592 of the branch succeeded.
  - at bb1bae7: deployed on the owner's go-ahead after the second trial's fixes (run 50788163747, success).
  - at 2684f2c: deployed on the owner's yes (run 50798026209, success), with the SSH reading fix and the Claude-like bucket labels.
- [x] 32.2 With the owner's one Gemini account, on the hub running the branch: add it from the panel on a Linux machine other than the hub's (R10-02: agy's login over SSH), see its four quotas, switch a machine to it with an agy working and see the switch pending with «Reiniciar agy», the «Actividad» entry and its push once the agy finishes, and «Reiniciar agy» resume the agy on its conversation, and record the result here
  - The owner's trial on 2684f2c: the hub read the account's four quotas (13:14, SUCCESS, agy with no SSH variables), the strip shows «5h», «7d», «Claude y GPT 5h» and «Claude y GPT 7d», and adding the account from the panel on a Linux machine other than the hub's worked over SSH, which settles R10-02. Not checked with one account: a switch to another account with an agy working, «Reiniciar agy», and the «Actividad» entry and push; the owner accepted the merge with them unchecked.
- [x] 32.3 On a real Mac with agy signed in, check the Keychain item agy uses (service, account, encoding) against `design.md` D5, read and switch that Mac's login from the hub, and record the result here; fix the machine script in this change if it differs
  - The owner's Mac shows in «Máquinas con agy» on its account, so the hub reads its Keychain login. Not checked: the item's service, account and encoding against D5 by hand, and switching the Mac's login, which needs a second Gemini account; the owner accepted the merge with them unchecked. The Mac is not offered in the add dialog, as D3 decides.
- [x] 32.4 Ask the owner with `AskUserQuestion` who reviews the pull request, naming any before-human-review action that failed, and record the answer here
  - The owner finished the trial («nada más») and chose to archive and merge with the unchecked items above.
  - The owner reviews it themselves: «La pruebo yo y aviso».

## 33. features-check before the archive
<!-- ka-step: 10 -->

- [x] 33.1 Run `ka features-check --strict` as the last task before `/opsx:archive`, and verify it exits 0

## Workflow follow-up

- Archive with `openspec archive gemini-accounts -y`, run `ka pr-check --archived`, commit the archive moves, merge with `--squash`, run `/ka:harness-feedback` and the post-merge actions.
