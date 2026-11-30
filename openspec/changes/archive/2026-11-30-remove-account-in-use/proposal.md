# Proposal

GitHub issue: [Issue #97](https://github.com/SantiagoSchez/tmux-web-bridge/issues/97).

## Why

«Quitar del hub» is disabled while any machine is on the account, so an account the owner no longer has (a lost or cancelled subscription) cannot be removed: the machine still holds its old login, the hub reads it there and keeps showing the account «En uso en» that machine. The only way out today is to log that machine in with another account by hand and wait for the hub's next look.

## What Changes

- «Quitar del hub» is offered for an account in use. Removing it moves each machine on it off the account first:
  - a connected machine switches to another account the hub holds a spare login of, chosen like the automatic switch chooses (an account no other machine uses first, then the least used);
  - with no such account, the hub logs that machine's Claude Code out: its login and its account entry are cleared, the rest of its credentials document (other services' tokens) is kept;
  - a machine that is not connected keeps the move pending, saved with the hub's data: when it connects, the hub switches it or logs it out with the accounts it holds then.
- The removed account's login left on a machine is never adopted again while its move is pending, so the account does not come back. Once the machine is off it, a new `/login` there with that account is adopted as usual, and adding the account again from the panel cancels any pending move to it.
- The confirm dialog lists, per machine using the account, what will happen: «pasará a <account>», «se le cerrará la sesión de Claude Code» or, for a disconnected one, that it happens when it connects.
- After the removal, the panel says what happened on each machine (a switch, a logout, pending, or a failure that will be tried again).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-accounts`: new requirements for removing an account in use (the per-machine plan, the switch or logout, the pending move of a disconnected machine, no re-adoption of the removed login) and for the confirm dialog that shows the plan.

## Non-goals

- Removing a machine from the hub still leaves its last account marked «En uso en» that machine; cleaning that up belongs to another change.
- No entry in «Actividad» and no push notification for the switch or logout of a removal, including a pending one done later: the hub logs it, and the panel shows the machine's account.
- The automatic switch's thresholds play no part: the removal moves the machine whatever the accounts' usage.
- No new way to log a machine out by hand from the panel.

## Impact

- Layers: `server` (`server/src/account-store.ts`, `server/src/accounts.ts`, `server/src/host-creds.ts`, `shared/rotation.ts`, `shared/types.ts`) and `web` (`web/src/accounts.tsx`). No change to `host-kit` or `trello-extension`.
- External services: none new. The switch reaches Anthropic as today (refreshing and checking a spare login) and the machines over SSH.
- Contract changes:
  - `AccountOp` (websocket `{ t: 'account' }` action, `shared/types.ts`): new `{ op: 'removePlan'; account }`, answered with the plan; `{ op: 'remove' }` now answers with what happened per machine instead of `{ ok: true }`. Both producer (`web`) and consumer (`server`) change in the same commit.
  - Stored data: `accounts.json` gains a `leaving` map (machine id to the removed account it must leave, and the account its files named instead when that differs). An older file without it loads with an empty map; no migration.
- No new environment variable or `config.yaml` option.
