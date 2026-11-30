# Design

## Context

See proposal.md for the problem. What shapes the fix:

- Each machine's statusline writes, in the tmux global option `@claude_rate_limits`, one entry per account it has published for (`pct5h reset5h pct7d reset7d updatedAt email`). When it writes, it drops the entries of other accounts a week old; it writes only when the running Claude's readings change (`host-kit/statusline.sh`). A machine that does not run Claude Code keeps every entry as long as its tmux runs.
- The hub reads it into each host's `limits` (`RateLimits[]`), and `checkNow()` in `server/src/index.ts` runs `checkLimits()` (`server/src/limits-check.ts`) over every host against the accounts the hub keeps. Its `kept` readings are the only ones the panel gets (`host`/`tree` messages), the usage history adds (`usage.add`) and the automatic switch reads (`readings` of `AccountManager` and `AccountRotation`).
- The strip (`web/src/components/LimitsBar.tsx`) adds a row for every email in the hosts' readings that no account the hub keeps has. That is the row a removed account leaves behind.
- When the accounts change, the `change` handler of `index.ts` runs `checkNow()` again and re-sends every host whose kept readings moved (`sent.hostsChanged`).
- A machine in the panel seen with an account the hub does not keep brings it back (`observe()` adopts its login), except a machine that must leave that removed account (`leaving`). The hub looks at one Claude Code config folder per machine (the one its tmux names, `host-creds.ts`) and adopts only a login with a refresh token, while the statusline publishes for every folder. So, after a removal, new readings under its email come from a machine still leaving the account, or from a Claude Code the hub does not look at.

## Goals / Non-Goals

**Goals:**

- One place drops the readings, so the strip, the history and the automatic switch agree.
- The removal survives a hub restart, like the rest of what the hub keeps of its accounts.

**Non-Goals:**

- Touching the machines or the kit (see the proposal's Non-goals).

## Decisions

### D1. The removed emails are kept by AccountStore in accounts.json

**Context.** The readings only carry an email, and the account's id is gone once it is removed.

**Decision.** `StoreFile` gains `removedEmails: string[]`. `AccountStore.remove(id, panel)` adds the account's email in the same save. `ensure()`, when it creates an account, takes its email out: the account is back, from the panel or from a machine. `AccountStore.removedEmails()` returns them as a set. A file without the key loads with `[]`. `AccountManager.removedEmails()` hands the set to `index.ts`. The list never expires: it grows by one email per removal.

**Consequences.** No migration. Rolling back to an earlier hub ignores the key, and the strip shows the old row again until the kit drops it.

**Alternatives.** Keeping the list in memory only: a restart would bring the row back. Forgetting an email a week after the removal: a machine that does not run Claude Code keeps the reading longer, and the row would come back (review finding R1-01).

### D2. checkLimits drops every reading of a removed email

**Decision.** `checkLimits(hosts, accounts, now, removed)` takes the set of D1. A reading whose `account` is a removed email that no account in `accounts` has goes neither to `kept` nor to `mislabelledOn`, whenever it was published. `checkNow()` passes `accounts.removedEmails()`. Everything downstream (the panel, `usage.add`, `readings`) already reads `kept`, and the accounts `change` handler already re-sends the hosts whose `kept` changed, so the row leaves the strip as soon as the removal is saved.

**Consequences.** `checkLimits` stays a pure function, tested in `server/src/limits-check.test.ts` with no hub. The `checkNow` change in `index.ts` is the only wiring touched: a boot smoke test covers it.

**Alternatives.** Comparing a reading's `updatedAt` with the removal time, to show the readings published after it: the only machine that publishes them is one still leaving the account, and its last reading would stay in the strip after the hub moved it off (review finding R1-02). Filtering in the strip (`LimitsBar.tsx`): the usage history and the automatic switch would still read the readings, and the panel would need the removed emails in its payload.

## Risks / Trade-offs

- [A machine still leaving a removed account (a pending one that connects with a Claude open) uses it until the hub moves it off] → Its readings are not shown meanwhile; the panel already shows the machine as pending to leave the account.
- [A Claude Code the hub does not look at (another `CLAUDE_CONFIG_DIR` of a machine, or a login without a refresh token) keeps using the removed account] → Its readings are hidden from the strip, the usage history and the automatic switch until the owner adds the account again from the panel; a `/login` in that folder does not bring it back. Accepted by the owner (review finding R2-01): the owner removes an account they no longer use. The alternative, dropping the readings published after the removal only from the machines leaving the account, needs the removal time and those machines per email.
- [A machine whose `~/.claude.json` names the removed account while its login is of another one publishes that login's readings under the removed email] → They are dropped; they were already labelled with the wrong account.

## Migration Plan

Nothing to do on deploy: `accounts.json` without `removedEmails` loads with an empty list. An account removed before this deploy is not in it, so its row stays until the kit drops its reading or the owner removes it again after adding it back; that is accepted.
