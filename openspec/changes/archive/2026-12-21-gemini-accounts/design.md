# Design

## Context

See proposal.md for why. What shapes the approach:

- **Claude Code's accounts** live in `AccountManager` (`server/src/accounts.ts`) over `AccountStore` (`accounts.json`) and the `AccountBackend` interface (`server/src/account-backend.ts`). That interface assumes the hub runs the OAuth exchange and the refresh itself, reads the profile and the usage from Anthropic's endpoints, and keeps spare logins because Claude's refresh tokens are single-use. `server/src/index.ts` builds one manager and hands it to the rotation, the limits check, the WebSocket handler, the board and the status route.
- **agy 1.6.1**, as the experiment of Issue #119 found it:
  - It keeps its login in the system keyring when it can (Secret Service on Linux, the Keychain through `/usr/bin/security` on macOS), else in `~/.gemini/antigravity-cli/antigravity-oauth-token-unified` (mode 600, JSON with `token.{access_token, token_type, refresh_token, expiry}`, `auth_method`, `unified`, `id_token_email`). It also needs the empty marker `~/.gemini/antigravity-unified-session`.
  - A running agy keeps its token in memory and never adopts a login written under it.
  - Google does not rotate the refresh token. An expired access token is renewed by agy, which writes the file back.
  - `agy login --no-browser` prints a sign-in link and reads the code from stdin.
  - `agy --no-server -p /usage --output-format json --print-timeout 20s` answers `.command.data.groups[].buckets[]` (`id`, `window`, `remaining_fraction`, `reset_time`) for the login in `$HOME`, consumes no quota and, without `--no-server`, starts a shared server that hangs in a temporary home.
  - The statusline JSON carries `email`, `plan_tier` and `quota` (the same four buckets with `remaining_fraction`, `reset_time` and `reset_in_seconds`).
- **Machines.** `TmuxExec.shell` and `TmuxExec.spawnShell` (`server/src/exec.ts`) run scripts on a machine over the shared SSH connection, or locally for the hub's own machine. `server/src/host-creds.ts` already reads and writes Claude's login with one script, trying SSH, then `tmux run-shell`, then the file on a Mac.
- **The kit.** `host-kit/agy-statusline.sh` passes only the conversation id, folder and state to `statusline.sh`, which publishes `@agent_rate_limits` for Claude Code only. The kit's `reload <pane> <mode>` verb resumes agy with `agy --mode auto --conversation <id>`.

## Goals / Non-Goals

**Goals:**

- Gemini accounts in a manager of their own, so Claude Code's account code and data are not touched beyond what the agent field, the strip's agent mascot and the shared settings cards (D12) need.
- No Google client, secret or endpoint in the hub: every call to Google goes through the `agy` binary of a machine.
- One script per machine operation, run over the existing SSH connection, with every temporary home removed by a trap.

**Non-Goals:**

- Generalising `AccountBackend` to both agents.
- Running agy's login or `/usage` on a Mac (see D3).
- Following each agy the owner restarts by hand: a window reloaded by hand already starts on the written login, and the switch stays pending until «Reiniciar agy» or until the machine has no agy pane.

## Flows

Adding an account:

```text
web ──ws {t:'gemini', op:'loginStart', host}──▶ hub
hub ──spawnShell: mktemp -d; HOME=$T DBUS_SESSION_BUS_ADDRESS= agy login --no-browser──▶ machine
machine ──stdout: sign-in link──▶ hub ──ws {t:'geminiLogin', url, host}──▶ web
web ──ws {t:'gemini', op:'loginFinish', code}──▶ hub ──stdin: code──▶ machine
machine ──stdout: marker + token file + exit status; trap rm -rf $T──▶ hub
hub ── keep login, read its quota ──▶ ws {t:'geminiAccounts'} ──▶ web
```

Reading the quota (every 10 minutes, one account at a time):

```text
hub ──shell, stdin: token file──▶ runner: mktemp -d; write file + marker;
      HOME=$T agy --no-server -p /usage --output-format json; print token file; trap rm -rf $T
runner ──stdout: usage JSON + token file──▶ hub ── store buckets, store the renewed access token,
      UsageHistory 'agy:<email>' ──▶ ws {t:'usage'} + {t:'geminiAccounts'} ──▶ web
hub ── warning check (D9) ──▶ «Actividad» + push
```

Switching a machine:

```text
web ──ws {t:'gemini', op:'switch', id, host}──▶ hub ──script: write file + marker (Linux)
      or Keychain item gemini/antigravity (Mac)──▶ machine
hub ── pending switch saved; each poll: login read on another account? write it again;
      no agy pane busy/question/attention? one «Actividad» entry with «Reiniciar agy»
web ──ws {t:'gemini', op:'restart', host}──▶ hub ──▶ machine: write the login again; agy server stop;
      tmux run-shell 'tmux-window-title.sh reload <pane> auto' for each agy pane
```

Live readings:

```text
agy ──statusline JSON──▶ agy-statusline.sh ──set-option -p @agent_account <email>;
      set-option -g @agent_quota <entries>──▶ tmux ──poll (kit ≥ this version)──▶ hub ──▶ strip
```

## Decisions

### D1. Gemini accounts get their own manager and store file, not a second AccountBackend

- **Context:** `AccountBackend` and `AccountStore` encode Claude's model: a hub-side OAuth exchange and refresh, an Anthropic profile, spare logins per account, ids `accountUuid:orgUuid`.
- **Decision:** A new `GeminiAccounts` service (`server/src/gemini-accounts.ts`) over a new `GeminiStore` (`gemini-accounts.json`: `accounts` keyed by email with alias, plan, the token document, the last buckets and `needsLogin`; `hosts` with each machine's email and its pending switch; `removedEmails`). The machine side lives in `server/src/gemini-host.ts`, the `/usage` runner in `server/src/gemini-usage.ts`. An account's id is `agy:<email>`. Its plan is the one the freshest statusline entry of its email gives (`/usage` gives none).
- **Alternatives:** Making `AccountBackend` generic, with no-op refresh and spare logins for Gemini: every method would carry an agent branch, and `accounts.ts`'s 500 lines of spare-login bookkeeping would have to learn to skip itself.
- **Consequences:** `accounts.json` and Claude's tests stay as they are. Shared code (UsageHistory, the strip, the status route) takes both lists; the rotation keeps taking only Claude's manager, which is what makes «The automatic switch moves only among Claude Code accounts» hold.

### D2. The hub stores agy's whole token document and never refreshes it

The hub keeps the JSON of agy's token file as agy wrote it and writes it back unchanged (plus the marker) on a switch or a `/usage` run. agy renews an expired access token itself, and the refresh token does not rotate, so one document serves every machine. After each `/usage`, the hub keeps the document agy wrote back, so the next run starts with a valid access token. The alternative, refreshing with agy's client and the secret embedded in its binary, would put that secret in a public repository; the owner refused it.

### D3. Login and /usage run only on a Linux machine with agy, in a temporary home

- **Context:** With `HOME` pointing to a temporary folder and `DBUS_SESSION_BUS_ADDRESS` empty, agy on Linux finds no keyring and uses the file in that home, so the machine's own login is untouched. On a Mac, agy calls `/usr/bin/security`, whose keychain does not follow `HOME`: a login or a renewal there could land in the machine's real Keychain item.
- **Decision:** The runner is a connected Linux machine whose login shell finds `agy` (checked once per connection with `command -v agy`), the hub's own machine first, then the others in the panel's order. The login dialog lists those machines only. Each script runs `mktemp -d`, a `trap 'rm -rf "$T"' EXIT`, `cd "$T"` (so agy's workspace trust lands in the temporary settings) and `--no-server`, under `timeout`.
- **Consequences:** A hub whose only agy machine is a Mac can switch and read live quota but cannot add accounts or read unused ones. Removing this limit needs a check on a real Mac, out of this change.

### D4. The login runs as one long-lived script per dialog

`loginStart` starts the script with `spawnShell`; the hub reads stdout until the sign-in link and keeps the process. `loginFinish` writes the code to its stdin. agy 1.6.1 exits on a refused code, and a code only works with its own run's link, so on a refusal the hub ends that script and starts a new one on the same machine: the dialog shows agy's error and the new link. When agy exits 0, the script prints the token file between markers and exits. The hub kills the process after 15 minutes, when the owner cancels, or when another login starts; the trap removes the home. One login at a time per hub.

### D5. A machine's Gemini login is read and written by one script, like Claude's

`server/src/gemini-host.ts` holds a shell script with verbs `inspect` and `write`. On Linux it reads and writes the file and the marker (mode 600, written through a temporary file and `mv`). On a Mac it first tries the Keychain item `gemini`/`antigravity` with `security` (over SSH, then through `tmux run-shell` as `host-creds.ts` does), and falls back to the file. A Keychain value that starts with `go-keyring-base64:` is decoded. The Keychain item's name and format come from another project's report and are checked on a real Mac before the merge (task in step 9). The hub inspects each machine on connect and every 5 minutes; a machine's agy panes reporting another email through `@agent_account` trigger an inspection.

### D6. A switch writes now; the owner restarts agy

The switch writes the login at once, so a new agy started by hand already uses it, then records `pending: {email, since, from?, waited?, ready?}` for the machine in `gemini-accounts.json`. The hub never restarts an agy on its own: the owner chose it at the adversarial review, since a restart cuts a prompt being typed in an idle pane. On every poll of a machine with a pending switch the hub:

- writes the login again when it reads the machine on another account, because an agy still running on the old account renews its access token about every hour and writes that login back;
- clears the switch when the machine has no agy pane left, after that rewrite; a switch of a machine with no agy pane completes at once;
- once no agy pane (`PaneInfo.agent === 'agy'`) is `busy`, `question` or `attention`, adds one «Actividad» entry per switch (`kind: 'account'`, `account: { agent: 'agy', restart: true, from, to }`, `from` the alias the machine was on, `to` the switch's) with «Reiniciar agy», and a push only when a working pane made the switch wait (`waited`); `ready` records that the entry was added, so neither repeats. `ActivityAccount.limit` and `pct` become optional, since this entry passes no limit.

«Reiniciar agy» sends `{ op: 'restart', host }`: the hub writes the pending login again, runs `agy server stop` and, for each agy pane, the kit's `reload <pane> auto` through `tmux run-shell`, as `reloadWindow` does, then clears the pending switch. With no switch pending it answers an error, which the panel shows. The panel asks first when the pending switch names working windows. The alternative, restarting only the shared server, leaves each agy process with its old token in memory.

### D7. Gemini readings are keyed apart from Claude's

One person can use the same Google address on Claude and on Gemini, so every Gemini key is prefixed: `UsageHistory` stores Gemini samples under `agy:<email>`, and the status route, `accountReadings` and the limits check never match a Gemini reading with a Claude account. `UsageSample` gains an optional `buckets` (`{ g5, gw, t5, tw }`, each `{ used, reset }`) beside the Claude fields, which Gemini samples fill with the Gemini buckets so the existing forecast code (`runsOutAt`, `PACE`) applies unchanged to the Gemini 5-hour and weekly buckets.

### D8. The kit publishes agy's quota in a new global option

`agy-statusline.sh` reads `email`, `plan_tier` and `quota` and sets the pane's `@agent_account` to the email, and the global `@agent_quota` to entries separated by `;`, one per email: `<email> <updated> <g5> <g5reset> <gw> <gwreset> <t5> <t5reset> <tw> <twreset> <plan>`, the plan being agy's `plan_tier` up to the end of the entry (spaces kept, `;` removed, `-` when agy gives none), uses as whole percentages (`100 - remaining_fraction × 100`, rounded) and resets as epoch seconds (`now + reset_in_seconds`, so no date parsing differs between GNU and BSD). It keeps other emails' entries younger than a week, as `statusline.sh` does for `@agent_rate_limits`. A new option, not a new format of `@agent_rate_limits`, so a hub of the previous version reading that option is not confused. The hub reads `@agent_quota` only from a kit of this change's version (the same gate as 1.48.0's options).

### D9. The Gemini warning is its own check, fed by every new reading

A `GeminiLimitWatch` (`server/src/gemini-watch.ts`) runs after each hub reading and each poll. For each machine on a Gemini account, it compares the freshest Gemini 5-hour and weekly uses with `settings.geminiWarning` (`DEFAULT_GEMINI_WARNING`, `{ fiveHour: 90, sevenDay: 95 }`, sanitised by `sanitizeGeminiWarning`), and warns once per machine, bucket and reset time. The warning is an `ActivityEvent` of kind `account` whose `ActivityAccount` gains `agent: 'agy'` and `suggest` (the id and alias of the Gemini account with most margin below both thresholds), and a push whose link opens «Actividad». The web shows «Cambiar a <alias>» on such an entry, which sends the same switch operation as «Usar aquí».

### D10. Wire contracts

- `shared/types.ts`: `GeminiAccount { id, alias, email, plan?, buckets?: GeminiBuckets, readAt?, usageError?, activeOn: string[], pending: {host, waiting: string[]}[], needsLogin }`; `GeminiAccountsInfo { accounts, machines: { id, name, account?, email? }[], runners: {id, name}[], login?: { host, url?, error? } }` (`machines`: every machine the hub found agy on, with the id of the kept account it is on, or the email of one the hub does not keep, or neither when agy is not signed in); the parsers and the warning defaults live in `shared/gemini.ts`.
- WebSocket client to hub, each with a request number `req` (the hub answers `{ t: 'result', id: req, ok, data?, error? }`; `id` already names the account): `{ t: 'gemini', req, op: 'loginStart', host } | { op: 'loginFinish', code } | { op: 'loginCancel' } | { op: 'switch', id, host } | { op: 'restart', host } | { op: 'rename', id, alias } | { op: 'remove', id }`. Hub to client: `{ t: 'geminiAccounts', info }` on change and on connect.
- `StatusAccount` gains `agent: AgentId`; Gemini accounts come after Claude's, with `fiveHour`/`sevenDay` from the Gemini buckets.
- `HubSettings.geminiWarning: GeminiWarningSettings` (`{ fiveHour, sevenDay }`); `shared/settings-sections.ts` gains `{ id: 'agy', label: 'Antigravity' }` after `claude`.
- Stream Deck: the action's UUID is unchanged, so placed keys keep working; only its name in the manifest, the property inspector and the README change, and `limitsAccountChoices` appends «(Gemini)» when `agent === 'agy'` (an account with no agent counts as Claude's).

### D11. The wiring in index.ts changes, so the change carries a boot smoke test

`server/src/index.ts` builds `GeminiAccounts`, its watch and the runner, passes them to the WebSocket handler, the status route and the poll loop. Errors there do not surface in typecheck or unit tests, so a task starts the hub, waits for its ready line and stops it.

### D12. Both agents' settings share one structure and one set of components

The owner asked, after trying the branch, for Ajustes › Claude Code and Ajustes › Antigravity to look the same where they do the same thing. Both sections show, in this order: «Cuentas de Claude» / «Cuentas de Gemini», «Máquinas con Claude Code» / «Máquinas con agy», the thresholds card («Cambio automático de cuenta» / «Aviso de límites»), then what only that agent has (Claude Code: «Límites en la status line» and «Título de las ventanas a partir del primer prompt»).

- **The accounts card** is one web component fed by a per-agent adapter: each row has the alias, the plan, the email when the alias differs, «Necesita iniciar sesión», the reason the usage could not be read, «En uso en» with the machines (or «Sin usar en ninguna máquina»), and the buttons «Usar aquí» (with a window of that agent's machine open), «Usar en una máquina…», «Renombrar», the login button and «Quitar del hub»; then «Añadir una cuenta de Claude» / «Añadir una cuenta de Gemini». What differs stays in the adapter: Claude's spare logins (`·2`) and «Añadir una sesión de esta cuenta» (or «Iniciar sesión otra vez» when it needs one), Gemini's pending switch with «Reiniciar agy» and its «Iniciar sesión otra vez». The account menus of the strip take the same labels («Usar en una máquina…», «Renombrar»): Gemini's «Usar en otra máquina…» and «Cambiar nombre» go.
- **The machines card** lists, for Claude Code, every machine of the hub with the account `AccountsInfo.hosts` gives (or «Sin sesión»), with its automatic-switch switch beside it (moved out of the thresholds card); for agy, the machines it already lists.
- **The thresholds card** labels both thresholds «Límite de 5 h» and «Límite semanal».
- Only the web layer changes: Claude's list uses `AccountsInfo` and the account operations the strip's menu already sends.

### D13. The strip marks each account with its agent's mascot

The headings «Claude Code» and «Antigravity» of the strip go. Every account row starts with its agent's mascot (the `Mascot` component, still, at the strip's text size), Claude Code's accounts first and Gemini's after, as now. With accounts of one agent only, the mascot still shows: the strip says which agent an account is for, whatever else there is.

### D14. agy's «authentication failed or timed out» is not taken as a lost login at once

agy 1.6.1 answers `/usage` with `status: ERROR` and «authentication failed or timed out» both when Google refuses the refresh token and when renewing an expired access token does not finish in time (checked: an unreachable proxy with an expired access token gives that same answer). The hub's copy of a login often has an expired access token, so a slow renewal marked a working account as needing a new login; the reader then skipped it, and a machine's renewed copy did not clear the mark, since it has the same refresh token. So:

- An answer that looks like a refused login counts toward a streak kept per account in memory; until the third in a row it only sets the account's `usageError` («agy no pudo renovar la sesión (1 de 3)»). The third marks the account as needing a new login. Any other answer, a reading or an error, ends the streak.
- An account that needs a new login is still read every 10 minutes; a reading clears the mark and the error.
- `GeminiStore.observe` clears the mark when a machine's login of the account has the same refresh token and a later expiry than the hub's copy: the machine renewed it, so the login works. The hub takes that copy, as it already does.
- A machine's login with another refresh token replaces the hub's copy only when it expires later, marked account or not: letting a marked account take an older one made two dead logins on two machines take turns, each swap clearing the mark (round on the fix). Two machines can keep two logins of one account: a Mac whose agy has not run since its access token expired, a machine signed in again. Taking whichever login the hub saw last made the hub swap between them every few seconds, read the quota with a login agy could no longer renew, and clear the error at each swap, so the strip showed «—» with no warning (the owner's second trial). An access token lasts an hour, so the later expiry is the later login or renewal.
- A hub restart forgets the streak, but not the mark, which is saved with the account. An account already marked counts as a full streak: a refusal keeps it marked with agy's answer, with no «(1 de 3)» beside «Necesita iniciar sesión». An unmarked account starts its streak again, which costs at most two more reads before a real refusal is marked.

### D15. The quota reading runs agy as a local session

The hub reaches every runner over SSH, so the reading script's shell has `SSH_CONNECTION` and `SSH_CLIENT`. agy 1.6.1 then logs «Using file-based token storage because SSH session detected» and looks for the login in a store other than `antigravity-oauth-token-unified`, finds none, and waits for an interactive sign-in until the 60 s timeout, which it reports as «authentication failed or timed out» (the owner's third trial: every reading of the hub failed so, with a login that read the quota at once when run outside SSH). The script runs agy with `SSH_CONNECTION`, `SSH_CLIENT` and `SSH_TTY` unset: it then takes the path of a local session, where the Keychain or keyring is out of reach (`DBUS_SESSION_BUS_ADDRESS` is already empty) and it reads the token file the hub wrote. Writing the login under agy's SSH file name too was the other way checked; it ties the hub to one more internal name of agy, so it is left out. The machine's own agy, which the owner runs in tmux, is not touched.

## Risks / Trade-offs

- [Google's terms on several consumer accounts of one person are unclear] → the hub never switches a Gemini account on its own; every switch is the owner's tap.
- [agy changes the `/usage` JSON or the token file in a later version] → the parsers accept missing fields and show «—»; a failed `/usage` keeps the last reading with its time and records `usageError`; the tests use fixtures copied from agy 1.6.1.
- [The Keychain item name or encoding on a Mac is not the one Orca reported] → the Mac path falls back to the file, and the step 9 task checks it on a real Mac before the merge; if it differs, the script is fixed in this change.
- [`agy server stop` also stops the server of agy sessions outside tmux on that machine] → those sessions are agy processes on the old token that reconnect to a new server; accepted, and «Reiniciar agy» only restarts the panes the hub sees.
- [A `/usage` run hangs] → `timeout 60` around agy, `--no-server`, and the trap removes the home; the next account's reading goes on.
- [Two copies of one refresh token, on a machine and in the hub] → harmless while Google does not rotate it; if a refresh is refused, the account shows «Iniciar sesión otra vez».

## Migration Plan

No migration: `gemini-accounts.json` starts empty and the hub adopts each machine's agy login on its first inspection. Deploy the hub and the kit together through the release. Rolling back the hub leaves `gemini-accounts.json` unread; rolling back the kit stops `@agent_quota` updates, and the hub's own readings go on.

## Open Questions

- The exact Keychain item and encoding on a Mac, settled by the step 9 check.
