# Tasks

## 1. Branch

- [x] 1.1 Create the branch `feature/110-memoria-usada-en-el-detalle-de-la-carga` in its own worktree with `/ka:git-worktree create` (the issue's slug shortened to fit 64 characters) and verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/machine-stats.test.ts`, which tests the load formats of `shared/machine-stats.ts`, and confirm what still describes the intended behaviour; the web layer has no tests. Record one line per module: «tests up to date» or «tests updated/added in this change».
  - `shared/machine-stats.ts` (tested in `server/src/machine-stats.test.ts`): tests updated/added in this change; the existing ones are up to date and none covers the detail's memory sentence.
  - `web/src/components/HoverTip.tsx`: the web layer has no tests; checked by hand in 3.4.

## 3. The memory in use in the load detail

- [x] 3.1 Add to `server/src/machine-stats.test.ts` a failing test for a shared function that writes the detail's memory sentence: «9,8 GB usados de 16,0 GB» for 16.0 GB with 6.2 GB available, and nothing when the total or the available memory is missing. See it fail with `pnpm --filter server test`.
- [x] 3.2 Implement that function in `shared/machine-stats.ts` (the memory in use is the total minus the available, as `memUse` computes it) and verify the test passes.
- [x] 3.3 Make `statsTip` in `web/src/components/HoverTip.tsx` use it in place of «disponibles de», update its comment, and verify `pnpm --filter web typecheck` passes.
- [x] 3.4 Check by hand, against an isolated hub with a fake ssh, that the load detail shows «… GB usados de … GB» and that its figure matches the line's «Mem n %».
  - The local machine: «Mem 19 %» and «2,3 GB usados de 12,0 GB»; the fake remote one: «Mem 94 %» and «15,0 GB usados de 16,0 GB» (93.75 %).
- [x] 3.5 Commit the group with `/ka:commit` once the server tests and the web typecheck pass; the commit carries the change's OpenSpec artifacts.

## 4. Tests, typecheck and checks

- [x] 4.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass.
  - 687 tests pass, 0 fail; the typecheck exits 0.
- [x] 4.2 Run `pnpm --filter web typecheck` and verify it passes.
  - Exits 0.
- [x] 4.3 Run `ka scope`, then `ka features-check` and `ka docs-check` where they apply, and record each result or why it does not apply.
  - Both apply. `ka features-check`: 190 sections verified, in sync. `ka docs-check`: no dead reference.

## 5. Documentation and changelog

- [x] 5.1 Look for every document that quotes «disponibles de» (README, standards documents) and correct it, or record that none does; the feature catalogue is step 7.
  - `README.md` said «la memoria disponible en GB»; it now says «la memoria usada sobre la total en GB». No standards document mentions it.
- [x] 5.2 Add a changelog entry with `/ka:changelog` (type `changed`, scope `web`, Issue 110) and verify the file it writes.
  - `changelogs/unreleased/20261201T091943401-feature-110-memoria-usada-en-el-detalle-de-la-carga.json`.
- [x] 5.3 Commit the group with `/ka:commit`.

## 6. Review loop

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue, warning or suggestion; the pending tasks are the later steps. Design adherence not verified: `design.md` was left out as optional.
- [x] 6.2 The adversarial review does not apply: the change touches no message or job payload, no dependency wiring and no migration.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
  - PR #111.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the pending suggestions went through `ka-evaluator`.
  - Round 1: R1-01 REQUIRED (task 6.3 unticked), fixed in 61e600b. Round 2: the gate passed on 61e600b. R1-02 scored 6, listed in the PR's final comment and fixed in step 7; R1-03 is a nitpick, dropped.

## 7. Feature catalogue

- [x] 7.1 Run `/ka:update-features machine-stats-used-memory` to update «El detalle de la carga» and «Uso de memoria» in `docs/FEATURES.md`.
  - «El detalle de la carga» (line 1110) regenerated from the delta; «Uso de memoria» (line 1080), outside the delta, corrected by hand to «10,0 GB usados de 16,0 GB» (R1-02).
- [x] 7.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 190 sections verified.
- [x] 7.3 Commit it with `/ka:commit`.

## 8. E2E pipeline

- [x] 8.1 The project has no E2E suite; this step does not apply.

## 9. Human review

- [x] 9.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes PR #111 as good, without a manual review (2026-12-01).

## 10. features-check before the archive

- [x] 10.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 190 sections verified.

## Workflow follow-up

- Archive the change with `/opsx:archive`, commit the archive with `/ka:commit`, merge the pull request with `squash` once its head matches the last push, follow the deploy, and offer the issue comment and the worktree removal.
