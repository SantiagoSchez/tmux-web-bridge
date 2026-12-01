# Tasks

## 1. Branch

- [x] 1.1 Create the branch `chore/105-consulta-canal-reportar-hallazgos-seguridad` in its own worktree with `/ka:git-worktree create` (the issue's slug shortened to fit 64 characters) and verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Confirm that no test covers `README.md` or a root `SECURITY.md` (`grep -rl --include='*.test.ts' -e SECURITY.md -e README.md server web trello-extension scripts`), and record one line: no module with tests is touched.
  - No module with tests is touched: `server/src/files.test.ts` and `scripts/test-kit-update.sh` only use `README.md` as a sample file name, not the repository's README.

## 3. The security policy

- [x] 3.1 Write `SECURITY.md` at the repository root, in es-ES, as design.md decides: the Private Vulnerability Reporting link first (D1, D5), only the latest release supported (D3), no fixed response time (D4), no public disclosure before the fix, reliability findings as ordinary issues. Verify that it holds no email address or personal contact (`grep -nE "@|mailto" SECURITY.md` finds nothing) and that the link opens the report form of this repository.
  - `grep` finds nothing. The link answers 302 to GitHub's login with `return_to` set to the form (the form needs an account), and `private-vulnerability-reporting` reports `enabled: true`.
- [x] 3.2 Add one line at the end of the README section «Seguridad», before «### API de la extensión de Trello», that says how to report a vulnerability and links to `SECURITY.md`. Verify the relative link resolves (`test -f SECURITY.md`).
  - The line sits after the section's list; `test -f SECURITY.md` passes, and the `README.md#actualizaciones` anchor that `SECURITY.md` uses matches the README heading «## Actualizaciones».
- [x] 3.3 Commit the group with `/ka:commit`; the commit carries the change's OpenSpec artifacts. No layer test applies: the group touches no code layer.

## 4. Tests, typecheck and checks

- [x] 4.1 Record that no layer's test or typecheck applies: the change touches none of `server`, `web`, `trello-extension` or `host-kit` (`ka scope`).
  - The branch changes `README.md`, `SECURITY.md`, `docs/dev-standards/documentation-standards.md` and the change's artifacts: no code layer, so no layer command applies.
- [x] 4.2 Run `ka scope`, then `ka features-check` and `ka docs-check` where they apply, and record each result or why it does not apply.
  - Both apply. `ka features-check`: 195 sections verified, in sync. `ka docs-check`: no dead reference.

## 5. Documentation and changelog

- [x] 5.1 Check that no standards document needs the policy (it is user documentation, not a development standard), or update the one that does with `/ka:update-docs`, and record the result.
  - `/ka:update-docs` added the row «Security policy … `SECURITY.md`» to «Where each kind of documentation lives» in `docs/dev-standards/documentation-standards.md`, which asks for a row per new kind of document. No other category applies.
- [x] 5.2 Add a changelog entry with `/ka:changelog` (the policy is visible to whoever uses the product), or record why the skill judges it unneeded, and verify the file it writes.
  - `changelogs/unreleased/20261201T114320693-chore-105-consulta-canal-reportar-hallazgos-seguridad.json`: type `added`, Issue 105. The scope is required and the change touches no layer; `server` was chosen as the hub the policy mainly covers.
- [x] 5.3 Commit the group with `/ka:commit` when it changed files.

## 6. Review loop

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Two warnings, fixed in `proposal.md`: its Impact left out the documentation standards and the changelog entry, and What Changes left out the advisory that credits the reporter. Design D1 to D5 are followed. Spec checks not applicable (`skip_specs: true`); the pending tasks are the later steps.
- [x] 6.2 The adversarial review does not apply: the change touches no message or job payload, no dependency wiring and no migration.
  - Confirmed against the diff: only Markdown documents and a changelog entry.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
  - PR #114.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the pending suggestions went through `ka-evaluator`.
  - Round 1 (full) on 9402254: approved, one NITPICK (the changelog scope `server`), dropped. The gate passed on 9402254; no suggestion to score.

## 7. Feature catalogue

- [x] 7.1 Record that the catalogue does not change: the change declares `skip_specs: true` and adds, renames or removes no requirement. Run `ka features-check --strict` and verify it exits 0.
  - No requirement changes. Exit 0: 195 sections verified.

## 8. E2E pipeline

- [x] 8.1 The project has no E2E suite; this step does not apply.

## 9. Human review

- [x] 9.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes PR #114 as good, without a manual review (2026-12-01).

## 10. features-check before the archive

- [x] 10.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 195 sections verified.

## Workflow follow-up

- Archive the change with `/opsx:archive`, commit the archive with `/ka:commit`, merge the pull request with `squash` once its head matches the last push, follow the deploy, and offer the issue comment and the worktree removal.
