# Proposal

## Why

After «Quitar del hub» (PR #99), the removed account still shows in the usage strip, labelled with the local part of its email (Issue #101). Each machine's tmux keeps the last statusline reading of every account it used (`@claude_rate_limits`, written by `host-kit/statusline.sh`, which drops one a week old only when it writes a new one), and the strip shows a row for every email only a statusline knows of. The hub forgets the account, but those old readings keep it on screen, in the usage history and in what the automatic switch reads.

## What Changes

- The hub remembers, with its accounts, the email of each account removed.
- Every statusline reading published under that email is dropped where the hub checks every reading (`checkLimits`), whenever it was published: the panel never receives it, and neither the usage history nor the automatic switch reads it. A reading published after the removal comes from a machine the hub is still moving off the account, or from a Claude Code the hub does not look at (in another config folder of a machine, or logged in without a refresh token) that still uses it. Both are dropped too: the owner removes an account they no longer use, and adds it again from the panel to see it.
- Nothing is dropped when an account the hub keeps has the same email: those readings may be of it.
- The hub forgets the removed email only when the account comes back (added from the panel or adopted from a machine). It does not forget it after a while: a machine that does not run Claude Code keeps the reading as long as its tmux runs, since the kit drops an old entry only when it writes a new one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `usage-limits`: a new requirement, the statusline readings of a removed account are not shown.

## Non-goals

- Clearing the readings from the machines' tmux (`@claude_rate_limits`): the owner chose to filter in the hub, which also covers machines that are not connected. The kit drops them only when it writes a new reading.
- Removing the usage samples of the account the hub already keeps in its history: no strip row uses them once the account is gone.

## Impact

- Layers: `server` only (`server/src/account-store.ts`, `server/src/limits-check.ts`, `server/src/index.ts`). No change to `web`, `host-kit` or `trello-extension`.
- Stored data: `accounts.json` gains a `removedEmails` list of emails. A file without it loads with an empty list; no migration.
- No payload, endpoint, environment variable or external service changes. The panel receives fewer statusline readings through the existing `host`/`tree` messages.
- Issue: https://github.com/SantiagoSchez/tmux-web-bridge/issues/101
