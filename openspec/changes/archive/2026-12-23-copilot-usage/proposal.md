# Proposal

## Why

The usage strip shows how much is left of the Claude Code and Gemini accounts, but not of GitHub Copilot, the third agent the panel drives (PR #231). Copilot's plans include a number of credits per month and may charge for what goes beyond them, so an owner finds out late that the month is spent.

The feature comes from an outside contribution, [PR #232](https://github.com/SantiagoSchez/tmux-web-bridge/pull/232), written without an OpenSpec change and with no GitHub issue. Checking it showed that it works, and the gaps this change closes.

## What Changes

What the contribution brings:

- Every ten minutes the hub asks each connected machine for the month's usage of the GitHub account its Copilot CLI is logged in with. The token never leaves the machine.
- The usage strip shows a row per account: its plan, the included credits used («Mes», past 100 % once spent) and the additional usage over the owner's budget («Extra»), with the time left until the month starts again.
- A push at 90 % and 100 % of the included credits and at 90 % of the budget, once per month.

What the check of the contribution adds:

- The reading is always of the account Copilot CLI uses. As it came, it did not look at the token variables Copilot CLI puts first (`COPILOT_GITHUB_TOKEN`, `GH_TOKEN`, `GITHUB_TOKEN`), and with no token in Copilot CLI's settings it asked with `gh`'s active account, which can be another one.
- On a Mac, `gh`'s token is read from the Keychain also when the hub reaches the Mac over SSH.
- An answer of GitHub without the credits is a failed reading, not a month at 0 %.
- The hub finds Copilot CLI's settings where the machine's tmux says (`COPILOT_HOME`), and `jq`, `curl` and `gh` where Homebrew installs them.
- One reading sends one push, the one of the furthest threshold. As it came, a first reading past 100 % sent two.
- A push that no browser got, because notifications are muted, in the quiet schedule or unreachable, is sent at a later reading. As it came, it was lost for the month.
- A threshold the usage leaves is forgotten, so an account whose reset GitHub does not give warns again the next month.
- A machine that fails to read leaves no error on an account that another machine has just read.
- Removing a machine takes its account off the strip at once.
- A push that gets no answer is given up after a time limit, so it no longer stops the later readings. This applies to every push of the hub.
- The account's name opens a menu with the plan, the amounts and why a reading failed, which a touch screen had no way to show.

Contracts:

- New message to the panel, `copilotAccounts` (`CopilotAccountsInfo`), in the snapshot and after each change.
- New file on the hub, `copilot-warned.json` in the data folder: the thresholds warned.
- The hub depends on an undocumented GitHub endpoint, `https://api.github.com/copilot_internal/user`, which the machines call.

No existing payload, stored file or environment variable changes.

## Capabilities

### New Capabilities

- `copilot-usage`: how the hub reads the month's usage of the GitHub accounts Copilot CLI uses, and when it warns.

### Modified Capabilities

- `usage-limits`: the strip lists the Copilot accounts after the Gemini ones, and what their row shows.

## Non-goals

- Copilot's usage in `GET /api/status` and on the limits keys of the Stream Deck: the owner decided that the Stream Deck shows GitHub Copilot CLI only on the «Agente esperando» key, which reads the panes and already does since the change before this one.
- Choosing the thresholds, or listing the warnings in «Actividad».
- Adding, switching or removing Copilot accounts from the panel.
- Reading a token variable that only a shell's profile sets, or the one a Codespace gives.
- Reading a token Copilot CLI keeps in the system's keychain. That account is read when `gh` is logged in with it too.
- Accounts of a GitHub host other than github.com (Copilot CLI's `--host`).

## Impact

- Layers: `server` (with `shared`) and `web`.
- Code: `server/src/copilot-usage.ts`, `shared/copilot.ts`, `shared/types.ts`, `server/src/index.ts`, `server/src/push.ts`, `web/src/components/LimitsBar.tsx`, `web/src/state.ts`, `web/src/ws.ts`.
- External services: GitHub's API, called from the machines.
- Depends on PR #231, already merged into this branch.
