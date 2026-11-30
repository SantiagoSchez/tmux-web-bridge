# Tasks

## 1. Branch

- [x] 1.1 Create `bugfix/101-quitar-una-cuenta-no-la-borra-de-la-barra-de-limites` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/limits-check.test.ts` and the store tests of `server/src/accounts.test.ts` (removing an account, `leaving`, a file written before a key existed); record «tests up to date» or «tests updated/added in this change» for `server/src/limits-check.ts` and `server/src/account-store.ts`.
  - `server/src/limits-check.ts`: tests up to date; tests added in this change (group 4).
  - `server/src/account-store.ts`: tests up to date; tests added in this change (group 3).
- [x] 2.2 Trace the bug: no line holds it (the removal of PR #99 forgot the account and never dealt with the statusline readings published under its email, a case nobody wrote), so `ka review-rounds escape` records nothing; say so here.

## 3. The removed emails in AccountStore

- [x] 3.1 Write failing store tests in `server/src/accounts.test.ts` against a temporary `dataDir` (design D1): `remove` records the account's email with the removal time; the entry survives a restart, and a file written before this change loads with none; adding the account again from the panel, or adopting it from a machine, clears its entry; an entry older than a week is not returned. See them fail.
- [x] 3.2 Add `removedEmails` to `StoreFile`, record it in `remove`, clear it in `ensure()` when an account is created, and add `AccountStore.removedEmails(now)` and `AccountManager.removedEmails()` in `server/src/account-store.ts` and `server/src/accounts.ts`; verify 3.1 passes.

## 4. checkLimits drops the removed email's earlier readings

- [x] 4.1 Write failing tests in `server/src/limits-check.test.ts` (design D2), one per scenario of «A removed account's earlier statusline readings are not shown»: a reading under a removed email published before the removal is neither kept nor mislabelled; one published after it is kept; one whose email an account the hub keeps has is kept; with no removed email, nothing changes. See them fail.
- [x] 4.2 Give `checkLimits` the removed emails and drop those readings in `server/src/limits-check.ts`, and pass `accounts.removedEmails()` from `checkNow()` in `server/src/index.ts`; verify 4.1 passes and the existing limits tests still pass.
- [x] 4.3 Boot smoke test (`checkNow` in `index.ts` changed): start an isolated hub (no `TMUX`, its own `TMUX_TMPDIR`, a temporary `dataDir` with an `accounts.json` written before this change), wait for its ready line and stop it. Then, against an isolated hub with fake machines whose `@claude_rate_limits` holds a reading of an account, remove that account and check the strip no longer shows it.
  - Done: the hub booted on an `accounts.json` with no `removedEmails` and printed its ready line. With two fake machines, both carrying a reading of s1, removing s1 dropped both readings from the `tree`/`host` messages, kept s2's, and saved `removedEmails`. A later reading under s1 showed again, and after a restart the earlier one stayed dropped.
- [x] 4.4 Commit groups 3 and 4 with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; this first commit carries the change's OpenSpec artifacts.

## 5. Checks

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass.
  - `pnpm --filter server test`: 625 pass, 0 fail; `pnpm --filter server typecheck` and `pnpm --filter web typecheck`: no errors.
- [x] 5.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check`: exit 0, with the new `usage-limits` requirement pending for group 8. `ka docs-check`: no dead reference.

## 6. Documentation and changelog

- [x] 6.1 Run `/ka:update-docs` for the `removedEmails` map of `accounts.json` (data model), and add a changelog entry with `/ka:changelog` (fixed: a removed account no longer stays in the usage strip).
  - `docs/dev-standards/server-standards.md` (the views of `index.ts` also drop a removed account's readings, `removedEmails`), `README.md` (removing an account takes it out of the strip), and the changelog entry `fixed`, scope `server`, Issue #101.
- [x] 6.2 Commit with `/ka:commit`.

## 7. Review loop

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning: the requirement and its six scenarios are implemented and tested, D1 and D2 followed; `openspec validate --strict` passes. The decision of 7.2 still holds against the diff.
- [x] 7.2 The adversarial review does not apply: the change touches no message or job payload (the panel gets fewer readings through the same messages), no dependency wiring (one more argument where `checkNow` already calls `checkLimits`) and no migration (one optional key in `accounts.json`).
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
  - PR #102.
- [ ] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.

## 8. Feature catalogue

- [ ] 8.1 Run `/ka:update-features hide-removed-account-readings` for the new `usage-limits` requirement.
- [ ] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [ ] 8.3 Commit the catalogue with `/ka:commit`.

## 9. E2E

- [ ] 9.1 The project has no E2E suite: this step does not apply.

## 10. Human review

- [ ] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.

## 11. Before the archive

- [ ] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- `/opsx:archive`, `/ka:commit`, merge with the owner's yes, follow the deploy, then offer the issue comment and the worktree removal.
