# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `AccountStore` (`server/src/account-store.ts`) keeps, in `accounts.json`, the accounts with their logins and `hosts`, the account each machine was last seen on. `remove()` refuses an account with a login on a machine, and the menu (`accountMenu` in `web/src/accounts.tsx`) disables «Quitar del hub» while `activeOn` is not empty.
- `observe(host, seen)` adopts whatever login a machine has: a login the hub does not know is filed under the account its `~/.claude.json` names, creating the account when it is missing. Forgetting the account alone is therefore not enough: the next look at the machine (every 10 minutes, `AccountManager.inspect`) brings it back.
- A machine's refresh token changes each time its Claude Code renews the login, so the hub cannot recognise "the removed login" by its token for long.
- A machine's account changes only through `AccountManager.switchHost`, in the manager's queue, which hands out a spare login confirmed as the account's and writes it with `switchHost()` of `server/src/host-creds.ts`: one script that takes Claude Code's locks, prints what the machine has, waits for the hub's documents and writes them into the store Claude Code reads (the Keychain or `.credentials.json`) and into `.claude.json`. `commitSwitch` takes the outgoing login back as spare, filed with `owner()`, which can also create an account.
- The automatic switch ranks targets in `shared/rotation.ts` (`byPreference`: free first, least used, then id), from `RotationAccount`s built by `rotationAccounts()` with the hub's usage and the statusline readings, which only the hub holds.

## Goals / Non-Goals

**Goals:**

- One rule for where a machine goes, used both for the dialog's preview and for the removal itself.
- A removal that survives a hub restart or a machine that does not answer: what is left to do is saved, and done at the next look.
- No second way of writing a machine's login: the logout goes through the same script, locks and store choice as a switch.

**Non-Goals:**

- Changing the automatic switch's decision (`decideRotation`) or its thresholds.
- Cleaning `hosts` when a machine is removed from the hub (see the proposal's Non-goals). A machine in `hosts` that is no longer in the panel is simply left out of the plan.

## Flow

```
web (accountMenu)                         server (AccountManager)                       machine (SSH)
  «Quitar del hub» ──{op:'removePlan'}──▶ removalPlan(): pure, no SSH
  confirm dialog  ◀── AccountRemovalStep[]
  «Quitar»        ──{op:'remove'}───────▶ store.remove(id, panel)  (saved)
                                          for each connected leaving machine, in the queue:
                                            target = removalTarget(...)
                                            switchHost(host, target) ───────────────────▶ switch script (writes login)
                                            or, with no target, logoutHost(host) ───────▶ switch script (clears login)
                                            store drops leaving[host]
  toast(s)        ◀── AccountRemovalOutcome[]
                                          later, a disconnected machine connects:
                                          inspect(host, force) ─────────────────────────▶ inspect script
                                          observe(): login of leaving[host]? not adopted
                                          → the same switch or logout as above
```

## Decisions

### D1. The removal target is chosen by a pure function in shared/rotation.ts

**Context.** The dialog must say where each machine will go, and the removal must then do the same. The automatic switch already ranks accounts.

**Decision.** `shared/rotation.ts` gains `removalPlan(accounts: RotationAccount[], machines: RotationMachine[], removed: string): AccountRemovalStep[]`. Candidates are the other accounts with `spare > 0` that do not need a new login (a new `needsLogin` flag on `RotationAccount`, since `usable` also excludes an account whose last usage read failed, which a removal must not skip). They are sorted with the existing `byPreference`, extended so an account with unknown usage sorts after every known one. Machines are planned in the panel's order; each one that is assigned a target takes one of its spare logins and joins its `activeOn` before the next machine is planned, so two machines never count on the same spare. A machine not connected gets `pending`; a connected one with no candidate gets `logout`. `AccountRemovalStep` (`{ host; action: 'switch' | 'logout' | 'pending'; to? }`) is declared in `shared/types.ts`.

**Consequences.** The thresholds of `decideRotation` play no part. The ranking stays one function (`byPreference`), so a later change to how the automatic switch prefers accounts changes the removal too, which is what the owner asked for («la regla del cambio automático»).

**Alternative.** Ranking in the panel from `accountsInfo`: the panel has no statusline readings, so its preview could name another account than the hub picks.

### D2. The panel asks the hub for the plan

**Decision.** A new account op `{ op: 'removePlan'; account }` answers `AccountRemovalStep[]`, computed by the hub from `rotationAccounts(info.list, readings, now)` (the same inputs `AccountRotation` uses; `index.ts` hands the manager a `readings` function) and the machines' connection status. `{ op: 'remove' }` answers `AccountRemovalOutcome[]` (`{ host; did: 'switched' | 'loggedOut' | 'pending' | 'failed'; to?; error? }`). The menu's «Quitar del hub» asks for the plan before it opens the confirm dialog, and shows a toast with the error if the ask fails.

The removal is refused, like a removal while one of the account's machines is switching, while a machine is being switched to the account: that switch would write the account's login to the machine and then find it gone, and the next look would bring the account back. The manager keeps, beside `switching`, the account each switch goes to.

**Consequences.** One more round trip before the dialog, with no SSH behind it. The plan can be stale by the time the owner confirms; the removal plans again at that moment, and the outcome toast says what really happened.

### D3. The account is forgotten first, and each machine's move is saved as pending

**Context.** Moving machines takes SSH calls of up to 20 s each, may fail, and a machine may be off.

**Decision.** `StoreFile` gains `leaving: Record<string, { account: string; named?: string }>` (machine id → the removed account, and the account the machine's files named instead, see D4). `AccountStore.remove(id, panel)` deletes the account and its logins and records `leaving[host]` for every machine that was on it (from `hosts` and from the logins' `host`) and is still in the panel, in one save. The manager then moves the connected ones one by one; a successful switch or logout clears the machine's entry. A failure keeps it and the outcome says so. On load, a file without `leaving` gets `{}`.

**Consequences.** The account leaves the panel at once, even if a switch fails. Nothing is lost if the hub stops halfway: the next look at each machine finishes the job (D5).

**Alternative.** Moving the machines first and forgetting the account only when all succeeded: a machine that is off would block the removal, which the owner ruled out.

### D4. A pending machine is recognised by the account its .claude.json names

**Context.** The machine's refresh token changes when its Claude Code renews it, so a list of removed tokens would miss a renewed login and the account would come back.

**Decision.** `leaving[host]` is `{ account, named? }`: the removed account, and, when the machine's `~/.claude.json` named another account than the one its login is of (the login's `configAccount`), that one. In `observe(host, seen)`, when `leaving[host]` is set and the account `seen.oauthAccount` names (`accountId()`) is `account` or `named`, the login is not adopted: no account is created, no login is kept, `hosts[host]` is `null`. When the machine is seen with any other account, or with no login, `leaving[host]` is cleared and the login is taken in as today. `commitSwitch` applies the same check to the outgoing login, so the switch away does not file the removed login back as spare (which would recreate the account through `owner()`). Whenever the account is created again (`ensure()`: a login from the panel, or a new `/login` on any machine the hub adopts), every `leaving` entry for it is cleared: a pending move off an account the panel shows again would act against what the owner sees.

**Consequences.** A `/login` by hand with the removed account on a machine whose move is still pending is not adopted until the hub has moved that machine off; once the entry is cleared, such a login is adopted as usual, as the spec asks. Telling a login by the account the files name can take a login of another account for the removed one: a fresh `/login` with `named`, or a login of another account under files that name the removed one. Moving such a machine would switch it needlessly and drop that login, or log it out. So, before `retire` moves a machine after a look, the manager asks Anthropic whose the login it read is (`fetchProfile`, as `owns()` does), when its token is valid for another minute at least. When the answer is another account than the removed one, `AccountStore.keepLogin(host, seen, owner)` clears `leaving[host]` and adopts the login under that account, confirmed, with the files' account as its `configAccount` when it differs, so that a later look, after the machine renews its token, finds it by that `configAccount` and does not file it under the removed account again; nothing is moved. When the answer is the removed account, or the question fails (a cancelled account answers 401), or the token is about to expire, the move goes ahead. The removal itself does not ask: the hub saw the machine on the account a moment ago, and the switch script reads it under the locks.

### D5. A pending move runs at the next look at the machine, which comes as soon as it connects

**Decision.** The manager watches each machine from the moment the hub adds it (`AccountManager.watch(host)`, called by `attachHost` in `index.ts`), so a machine added or edited in Ajustes › Máquinas after the hub started is inspected when it connects like any other; `start()` only starts the timers. After `inspect()` observes a machine with a `leaving` entry still on that account, it calls `retire(host)`: the same choice and switch or logout as the removal, inside the queue. A watched machine that changes to connected and has a `leaving` entry is inspected with `force`, without waiting for `INSPECT_EVERY`. A failed retire keeps the entry and is tried again at the next look; `switchHost` already re-inspects a second after a failure, so `retire` remembers the time of its last failure per machine and does not try again within `RETRY_AFTER` (5 minutes) of it, as the automatic switch does. `retire` runs once per machine at a time: the removal and a look at the same machine can both reach it (a look that ends while the removal is still moving an earlier machine), and the second call gets the first one's outcome instead of a refused switch reported as a failure. Before it picks a target, `retire` waits for the switches already queued (an empty job through `serial()`): a switch of the machine from its menu that the removal overtook ends first, and when the machine has nothing left to leave `retire` reports the account it is on now (`switched`, or `loggedOut` with none) instead of `pending`.

**Consequences.** A pending move happens without the owner doing anything, but nothing in «Actividad» says so (proposal Non-goals). The log records it: `[cuentas] quitada <alias>: la dejan <machines>` at the removal, then the switch's own `[cuentas] <host>: ahora con <alias>` or `[cuentas] <host>: sesión de Claude Code cerrada`, or `[cuentas] <host>: no se pudo sacar de la cuenta quitada: <reason>`. The removed alias is not repeated on a later move: the account is already forgotten.

### D6. A logout is a switch that writes no login

**Context.** Claude Code's own `/logout` deletes the Keychain item or the credentials file. The hub's switch script already holds the locks, picks the store and keeps the rest of the documents.

**Decision.** `switchedDocs()` and the `decide` callback of `switchHost()` in `host-creds.ts` take `null` for the login: the credentials document is written without `claudeAiOauth` (keeping MCP servers' tokens and anything else) and `.claude.json` without `oauthAccount`. On a Mac with the Keychain the item is rewritten with the remaining document (`{}` when nothing else is left), never deleted, and no file is created; `touch -c` on the file still tells running Claude Codes to read their store again. `AccountManager.logoutHost(host)` runs it inside the queue with the `switching` flag, like `switchHost`, then the store records the machine with no account and clears `leaving[host]`. The script itself does not change.

**Consequences.** Running Claude Code sessions on that machine lose their login at their next request and ask for `/login`. That Claude Code treats a credentials document without `claudeAiOauth` as logged out is an assumption checked by hand on a real machine during the human review.

### D7. The rule "a machine's account changes only through switchHost" gains logoutHost

**Decision.** `server-standards.md` says a machine's Claude account changes only through `AccountManager.switchHost`. The rule is extended to `logoutHost`, and to the removal, which calls only those two.

## Risks / Trade-offs

- [The removed account is still valid and the machine's Claude Code renews its login while the move is pending] → Recognition by `.claude.json` (D4), not by token, so the renewed login is not adopted either.
- [A plan shown in the dialog differs from what happens, because a spare login was taken or a machine disconnected meanwhile] → The removal plans again when it runs, and the outcome toast reports what was done per machine.
- [Logging a machine out stops the Claude Code sessions running there] → The dialog says it in advance for that machine («se le cerrará la sesión de Claude Code»), and it only happens when no account with a spare login is left.
- [A pending entry for a machine that is never seen again] → The entry only stops that machine's login of the removed account from being adopted; it costs nothing else. Removing the machine from the hub leaves it, as it leaves `hosts` today.
- [Several machines on the removed account make the removal slow] → Each switch takes a few seconds and they run in the queue one after the other; the account is already gone from the panel, and the toast arrives when the last one ends.

## Migration Plan

`accounts.json` without `leaving` loads with an empty map; no step is needed on deploy. Rolling back to an earlier hub ignores the `leaving` key, and a pending machine would then bring its account back at the next look, as today.
