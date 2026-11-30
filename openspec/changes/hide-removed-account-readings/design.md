# Design

## Context

See proposal.md for the problem. What shapes the fix:

- Each machine's statusline writes, in the tmux global option `@claude_rate_limits`, one entry per account it has published for (`pct5h reset5h pct7d reset7d updatedAt email`), and keeps an account's entry until it is a week old (`host-kit/statusline.sh`). `updatedAt` is the machine's clock, in epoch seconds.
- The hub reads it into each host's `limits` (`RateLimits[]`), and `checkNow()` in `server/src/index.ts` runs `checkLimits()` (`server/src/limits-check.ts`) over every host against the accounts the hub keeps. Its `kept` readings are the only ones the panel gets (`host`/`tree` messages), the usage history adds (`usage.add`) and the automatic switch reads (`readings` of `AccountManager` and `AccountRotation`).
- The strip (`web/src/components/LimitsBar.tsx`) adds a row for every email in the hosts' readings that no account the hub keeps has. That is the row a removed account leaves behind.
- When the accounts change, the `change` handler of `index.ts` runs `checkNow()` again and re-sends every host whose kept readings moved (`sent.hostsChanged`).

## Goals / Non-Goals

**Goals:**

- One place drops the readings, so the strip, the history and the automatic switch agree.
- The removal survives a hub restart, like the rest of what the hub keeps of its accounts.

**Non-Goals:**

- Touching the machines or the kit (see the proposal's Non-goals).

## Decisions

### D1. The removed emails are kept by AccountStore in accounts.json

**Context.** The readings only carry an email, and the account's id is gone once it is removed.

**Decision.** `StoreFile` gains `removedEmails: Record<string, number>` (email → removal time, epoch seconds). `AccountStore.remove(id, panel)` records the account's email with the current time in the same save. `ensure()`, when it creates an account, deletes its email's entry: the account is back, from the panel or from a machine. `AccountStore.removedEmails(now)` returns the entries less than a week old (`REMOVED_FOR`, 7 days, the kit's own limit for an entry); older ones are left out, and dropped from the file at the next save. A file without the key loads with `{}`. `AccountManager.removedEmails()` hands the map to `index.ts`.

**Consequences.** No migration. Rolling back to an earlier hub ignores the key, and the strip shows the old row again until the kit drops it.

**Alternative.** Keeping the list in memory only: a restart within the week would bring the row back.

### D2. checkLimits drops a removed email's earlier readings

**Decision.** `checkLimits(hosts, accounts, now, removed)` takes the map of D1. A reading whose `account` is a removed email, whose `updatedAt` is at or before that email's removal time, and whose email no account in `accounts` has, goes neither to `kept` nor to `mislabelledOn`. `checkNow()` passes `accounts.removedEmails()`. Everything downstream (the panel, `usage.add`, `readings`) already reads `kept`, and the accounts `change` handler already re-sends the hosts whose `kept` changed, so the row leaves the strip as soon as the removal is saved.

**Consequences.** `checkLimits` stays a pure function, tested in `server/src/limits-check.test.ts` with no hub. The `checkNow` change in `index.ts` is the only wiring touched: a boot smoke test covers it.

**Alternative.** Filtering in the strip (`LimitsBar.tsx`): the usage history and the automatic switch would still read the readings, and the panel would need the removed emails in its payload.

## Risks / Trade-offs

- [A machine whose clock runs ahead by more than the time since the removal publishes an old reading with an `updatedAt` after the removal] → It shows until the kit replaces it. The machines run with a synchronised clock; the readings' `updatedAt` already drives the strip's freshness.
- [A Claude still running on the removed account (a pending machine that connects with a session open) publishes a new reading under its email] → It shows, as the spec asks: that account is really in use there, until the hub moves the machine off it.

## Migration Plan

Nothing to do on deploy: `accounts.json` without `removedEmails` loads with an empty map. An account removed before this deploy has no entry, so its row stays until the kit drops its reading (a week at most) or the owner removes it again after adding it back; that is accepted.
