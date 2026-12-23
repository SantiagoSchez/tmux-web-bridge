# Design

## Context

The contribution reads Copilot's usage with a script the hub runs on each machine (`COPILOT_USAGE_SCRIPT`), keeps it in `CopilotUsageWatch` (`server/src/copilot-usage.ts`) and turns it into meters, warnings and notices with the plain functions of `shared/copilot.ts`. This document records its decisions the code does not explain (D1, D2) and those of the gaps found while checking it (D3 to D7).

Facts checked in the code of Copilot CLI 1.0.129:

- `config.json` holds `lastLoggedInUser` (`host` and `login`) and, only when the token is stored in plain text, `authTokens`.
- `copilot login` stores the token in the system's credential store. It asks before writing it in `config.json`, when there is no store.
- `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` and `GITHUB_TOKEN`, in that order, win over the login it stores (`copilot help environment`). A classic token (`ghp_`) in one of them «will be ignored».
- With neither a variable nor a login, it takes the token from `gh auth token`.

`gh auth token --user <login>` prints the token of one of the accounts `gh` keeps, active or not, and fails when it keeps none.

## Goals / Non-Goals

**Goals:**

- Never show the usage of an account that is not the one Copilot CLI uses.
- Never lose a month's warning, nor repeat one.

**Non-Goals:**

- Reading what Copilot CLI saved in the system's credential store: a Mac asks the owner for permission when one program reads what another saved in the Keychain, and on Linux the store needs the desktop session's bus. `gh` reads its own item, so asking `gh` has no such problem.
- A token variable that only a shell's profile sets, which tmux does not know, and the exception Copilot CLI makes for the `GITHUB_TOKEN` of a Codespace.

## Flow

```
CopilotUsageWatch (every minute, machines due every 10)
  └─ host.exec.shell(script) ──> machine: config.json ─> token ─> curl api.github.com/copilot_internal/user
       └─ parseCopilotUsage ──> account and machine readings
            ├─ 'change' ──> { t: 'copilotAccounts', info } ──> LimitsBar
            └─ copilotWarnings ──> PushService.send ──> copilot-warned.json
```

## Decisions

### D1. The machine asks GitHub, with its own login

The script reads the token, calls the endpoint with `curl` and prints the login it asked for and the answer, never the token. The token goes to `curl` on its standard input, so `ps` does not show it. The alternative, copying the login to the hub as the Claude and Gemini accounts do, would keep another secret on the hub for a feature that only reads.

### D2. The endpoint is the one Copilot's own clients read

`copilot_internal/user` is not documented. The contribution chose it because one answer, with the token Copilot CLI already holds, gives the plan, the included credits, those used, the additional budget and the reset. If the endpoint changes, the row keeps its last reading with a ⚠ and nothing else fails.

For that to hold, an answer counts as a reading only when it says what the row needs: a login and, unless the plan is unlimited, the included credits and those used (or those left) as numbers. Taking a missing number for 0 would show a month barely started, and would make the hub forget what it warned.

### D3. The token is of the account Copilot CLI uses

The script looks where Copilot CLI does, in its order. First, `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` and `GITHUB_TOKEN`, as the machine's tmux server has them, since its panes inherit them; a classic token is skipped, there and in any other source, as Copilot CLI does. `gh` is run without those variables, or it would answer with them. With one of them nobody may ever have logged in, so a machine with no `config.json` is still asked when Copilot CLI is there, told as `install.sh` tells it. Without a token either, it has no account to show, whatever `gh` has.

Then the script takes `lastLoggedInUser` and looks for the token of that login in `authTokens`, then in `gh auth token --hostname github.com --user <login>`. Only when `config.json` names no login does it take `gh`'s active account, as Copilot CLI does. A login of a host other than `https://github.com` counts as no login, since the script asks `api.github.com`.

A `config.json` that cannot be parsed counts as no login too: it may name any account.

The script also says which login it asked for. When the request fails and that login is not the one the machine was on, the machine leaves the old account, and the new one appears with its first good reading. Without this, an account GitHub refuses would leave the machine on the previous one for good. When Copilot CLI names no login (a token variable names none either), or the machine cannot run the script, the machine stays on the account it had.

`gh` keeps its token in the login Keychain on a Mac, or in the desktop's keyring on Linux, and neither may answer an SSH session. When `gh` gives nothing, the script asks it again through the machine's tmux server (`run-shell`), as `host-creds.ts` does for the Keychain: the token comes back in a file of a private temporary folder, removed on exit, never on a command line.

The alternative was to keep asking with `gh`'s active account and drop the answer when its login differs. It spends a request to throw it away, and it misses an account `gh` keeps without it being the active one.

### D4. The script is built in the server, with the machine's tmux

`COPILOT_HOME` comes from the tmux server's environment through `tmuxVariable` (`server/src/exec.ts`), as `agent-trust.ts` and the kit's scripts read it, and the script adds `EXTRA_PATH` to its `PATH`. Both live in the server, so the script moves from `shared/copilot.ts` to `server/src/copilot-usage.ts` as `copilotUsageScript(tmux)`. `shared/` keeps only what the panel uses too.

### D5. The error belongs to the machine's reading, not to the account

Each machine's last attempt keeps its own error, and `info()` gives the account an error only when every connected machine that uses it has one: the error of the first of them in the panel's order. Two machines with one account no longer overwrite each other's result.

A machine that is not connected is no longer asked, so its last good reading would hide for days that the others fail. It counts only when none of the account's machines is connected.

The error so depends on which machines are connected, which changes between readings. The hub's listener of a machine's `change` (`server/src/index.ts`) asks the watch to look again, and the watch emits its own `change` only when what it would say differs from what it said last: a machine's `change` comes with every change of its panes. Comparing on the watch's own check, once a minute, would leave the panels up to a minute behind.

A command that fails with nothing on its error output leaves Node's message, which holds the whole script. The hub never shows it: it says that the machine did not answer in time, or that the command failed.

### D6. What was warned is kept per account, and only once it was accepted

`copilot-warned.json` maps each login to the reset of its month and the thresholds sent: `{ "<login>": { "resetsAt": 0, "sent": ["included90"] } }`. On each pass, for each account in use whose reset is not past:

1. The thresholds sent that the reading no longer reaches are forgotten, and all of them when the reset is another one. This covers a reset GitHub does not give, and a budget or a plan raised in the month.
2. When the furthest threshold reached is not among those sent, its push goes out. If a browser accepts it, every threshold reached is recorded. If none does, nothing is recorded and a later reading tries again.

While `PushService.quiet()` gives a reason, the pass sends nothing. Trying anyway would write a line in the hub's log at every reading of the night.

Once muted or quiet, the other limit warnings lose their push, but they stay in «Actividad». This one has no entry there, so it waits instead. An entry in «Actividad» was discarded because its account entries are about switching a machine's account, which Copilot has no way to do.

The file's shape changes with no migration: no release wrote it.

### D7. Removing a machine tells the panel

`CopilotUsageWatch.forget(id)` drops what is known of a machine and emits `change`. An answer that arrives after its machine was removed or edited is dropped, or it would bring the machine back. The route that removes a machine calls it beside `geminiAccounts.forget(id)`. `info()` already left out the accounts of a machine that is gone, but nothing sent it to the open panels until the next reading.

### D8. A push has a time limit

`PushService.send` gives web-push a timeout: 15 seconds with no activity on the connection. `CopilotUsageWatch` waits for its push before it ends a pass, so a push service that took the connection and never answered would stop every later reading. The limit is in `PushService`, not in the watch, because every other push had the same wait with no end.

### D9. The row opens a menu, as the other agents' do

The account's name is a button that opens the menu of the Claude Code and Gemini rows, with the plan, the credits, the budget, the reset, the machines, when it was read and why the last reading failed. Tooltips stay, but a touch screen shows none. The menu has no action: Copilot accounts are not switched from the panel.

## Wiring

`CopilotUsageWatch` is built in `server/src/index.ts` with the push service, whose `quiet` it now reads too. The change runs a boot smoke test.

## Risks / Trade-offs

- [The usual login keeps its token in the system's credential store, so the account shows no row unless `gh` is logged in with it too] → the README says so, with the `gh auth login` that solves it.
- [An older `gh` has no `--user`] → the command fails and the machine shows no row, never another account's.
- [A push nobody is subscribed to is tried at every reading] → `send()` does nothing with no subscriptions, and the hub writes its log line only when a browser accepted it.
