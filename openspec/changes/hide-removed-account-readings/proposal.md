# Proposal

## Why

After «Quitar del hub» (PR #99), the removed account still shows in the usage strip, labelled with the local part of its email (Issue #101). Each machine's tmux keeps the last statusline reading of every account it used for up to a week (`@claude_rate_limits`, written by `host-kit/statusline.sh`), and the strip shows a row for every email only a statusline knows of. The hub forgets the account, but those old readings keep it on screen, in the usage history and in what the automatic switch reads.

## What Changes

- The hub remembers, with its accounts, the email of each account removed and when it was removed.
- The statusline readings published under that email before the removal are dropped where the hub checks every reading (`checkLimits`): the panel never receives them, and neither the usage history nor the automatic switch reads them. A reading published after the removal (a Claude that really uses that account again) counts as before.
- Nothing is dropped when an account the hub keeps has the same email: those readings may be of it.
- The hub forgets the removed email when the account comes back (added from the panel or adopted from a machine), and a week after the removal, when no machine keeps such a reading any more.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `usage-limits`: a new requirement, the statusline readings of a removed account published before its removal are not shown.

## Non-goals

- Clearing the readings from the machines' tmux (`@claude_rate_limits`): the owner chose to filter in the hub, which also covers machines that are not connected. The kit drops them itself after a week.
- Removing the usage samples of the account the hub already keeps in its history: no strip row uses them once the account is gone.

## Impact

- Layers: `server` only (`server/src/account-store.ts`, `server/src/limits-check.ts`, `server/src/index.ts`). No change to `web`, `host-kit` or `trello-extension`.
- Stored data: `accounts.json` gains a `removedEmails` map (email to the removal time). A file without it loads with an empty map; no migration.
- No payload, endpoint, environment variable or external service changes. The panel receives fewer statusline readings through the existing `host`/`tree` messages.
- Issue: https://github.com/SantiagoSchez/tmux-web-bridge/issues/101
