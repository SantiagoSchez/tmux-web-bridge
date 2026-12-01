# Tasks

## 1. Branch

- [x] 1.1 Create the branch `feature/112-nombre-de-las-maquinas-no-se-corte` from `master` in its own worktree with `/ka:git-worktree create` (slug shortened from the issue title to fit 64 characters); `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Inspect the tests of every module the change touches: `web/src/components/Tree.tsx` and `web/src/styles.css` have none (the web layer has no test runner); `shared/machine-stats.ts` is not changed, and `server/src/machine-stats.test.ts` still describes the load line's values. Record one line per module («tests up to date» or «no tests: web layer»).
  - `web/src/components/Tree.tsx`: no tests: web layer.
  - `web/src/styles.css`: no tests: web layer.
  - `shared/machine-stats.ts` (`server/src/machine-stats.test.ts`): tests up to date.

## 3. The machine's line under its head

- [x] 3.1 In `web/src/components/Tree.tsx`, replace `MachineLoad` with `MachineLine` (design D1, D2): for a machine shown by its name, the state first («N espacios» with «1 espacio» for one, «conectando…», or «sin conexión» with its `title` and touch-tap error toast), then « · » and `LoadItems` when connected with a reading; a `<button class="host-line">` with the hover tip and touch tap when there is a reading, a `<div class="host-line">` otherwise; the single-machine view keeps the values alone and nothing without a reading. Verify with `pnpm --filter web typecheck`.
- [x] 3.2 Remove the state text and its offline span from `.host-toggle` in `HostBlock`, keeping the chevron, the dot, the name and the pending pill. Verify with `pnpm --filter web typecheck` and a search showing `espacios`, `conectando…` and `sin conexión` only in `MachineLine`.
- [x] 3.3 In `web/src/styles.css`, rename `.host-load` to `.host-line` (its rule, its `.solo` variant and the condensed list's `.tree.compact .host-line:not(.solo)`), keep the rise into the head and the ellipsis, and make the « · » separator after the state match the separators between the load values. Verify with `grep -n host-load web/src` returning nothing.
- [x] 3.4 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, tmux with `-f /dev/null`, as the testing standards say) with at least two machines, one with a long name, one offline with an error, and one with a single space: at a 390 px phone width and a desktop width, in the detailed and the condensed list, the name uses the room up to the buttons; the line reads «3 espacios · CPU … », «1 espacio», «sin conexión»; turning the load off in `Ajustes` leaves «N espacios» alone; the load detail opens on hover and on a touch tap; hovering «sin conexión» shows the error and a touch tap shows the toast without folding the machine; the single-machine view shows the values alone under «Espacios». Record the result in this task.
  - Result (headless Chromium through agent-browser, isolated hub with two local test tmux servers and a fake failing `ssh`): at 1280×800 and as «iPhone 14», detailed and condensed, the heads hold only the name and the buttons; the lines read «3 espacios · CPU 12 % · Mem 17 % · 70 °C», «1 espacio · CPU …» and «sin conexión»; «mac-mini-office-workstation» fits whole on the phone. With the load off the lines read «3 espacios», «1 espacio», «sin conexión», as plain lines. Hovering the load line shows its detail; «sin conexión» carries the error in its `title`. With touch emulated (`maxTouchPoints` forced to 5 by an init script, since the device preset leaves it at 0), a tap on the load line opens the detail and a tap on «sin conexión» shows «mac-mini-office-workstation: ssh: connect to host 192.0.2.1 port 22: Connection timed out», and neither folds its machine. With a single machine, the head reads «Espacios» and its line «CPU 10 % · Mem 18 % · 71 °C» with no count.
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes (this first commit also carries the change's OpenSpec artifacts).

## 4. Run tests, typecheck and lint

- [x] 4.1 Run `pnpm --filter web typecheck` and verify it passes.
- [x] 4.2 Run `pnpm --filter server test` and `pnpm --filter server typecheck` (the load line's values come from `shared/machine-stats.ts`, tested from `server`) and verify they pass.
- [x] 4.3 Run the project checks that `ka scope` says apply (`ka features-check`, `ka docs-check`) and verify they pass; report a check that does not apply as not applicable.

## 5. Documentation and changelog

- [x] 5.1 Add a changelog entry with `/ka:changelog` for the user-visible change (the machine's state moves under its name; «1 espacio»); verify the new file under `changelogs/unreleased/`.
- [x] 5.2 Run `/ka:update-docs` and verify whether a standards document mentions the machine head's layout or `.host-load`; update it if so, or record that none does.
  - No standards document names `.host-load` or the head's layout; the web standards' «a machine's load line» still holds. The README's «Carga de cada máquina» now says the state opens the line.
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes.

## 6. Review loop

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 6.2 The adversarial review does not apply: the change only rearranges the web panel's markup and styles, and touches no message or job payload, no dependency wiring and no migration.
- [ ] 6.3 Open the pull request with `/ka:commit --pr`.
- [ ] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says, recording each with `ka review-rounds record`; tick once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 7. Feature catalogue

- [ ] 7.1 Run `/ka:update-features machine-head-name-room` to write the sections of the new `machine-head` requirements and the modified `machine-stats` one in `docs/FEATURES.md`.
- [ ] 7.2 Run `ka features-check --strict` and verify it exits 0.
- [ ] 7.3 Commit the catalogue with `/ka:commit`.

## 8. E2E pipeline

- [x] 8.1 The project has no E2E suite; this step does not apply.

## 9. Human review

- [ ] 9.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or the owner taking it as good.

## 10. features-check before the archive

- [ ] 10.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Run `/opsx:archive`, commit the archive moves with `/ka:commit`, check the pull request's head matches `git rev-parse HEAD`, and merge with `gh pr merge --squash --match-head-commit <sha>`.
- Follow the `deploy` run of the merge commit with `gh run watch` and report how it went.
- Propose the comment on Issue #112 and the worktree removal with `/ka:git-worktree remove`.
