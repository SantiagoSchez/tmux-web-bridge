# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/node-24` in its own worktree with `/ka:git-worktree create`, from `origin/master`; verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests that cover `Dockerfile`, `.github/workflows/release.yml` and `openspec/config.yaml`, and write one line per inspected module saying whether its tests are up to date or which ones this change updates.
  - `Dockerfile`: no test covers it (`server/src/file-types.test.ts` only uses the name as a file type); the boot smoke test of 3.2 checks it. Tests up to date.
  - `.github/workflows/release.yml`: no test covers it; 3.4 runs its build steps on Node.js 24. Tests up to date.
  - `openspec/config.yaml`: project context, no test. Tests up to date.

## 3. Move the hub and the release build to Node.js 24

- [x] 3.1 In `Dockerfile`, change both stages to `FROM node:24-bookworm-slim`; verify with `grep -n FROM Dockerfile`.
- [x] 3.2 Boot smoke test: build the image (`docker build -t twb:node24-check .`), run it with `config.example.yaml` mounted as `/app/config.yaml` and an empty folder as `/app/data` (as `compose.yaml` mounts them), wait for the line `tmux-web-bridge escuchando en`, check `node --version` inside it prints `v24.`, stop and remove the container and the image.
  - The image builds; `node-pty` 1.1.0 compiles with node-gyp against Node.js 24.23.0 (`gyp info ok`).
  - The container prints `tmux-web-bridge escuchando en http://127.0.0.1:7681` and `node --version` gives `v24.23.0`; inside it, `node-pty` spawns `/bin/sh` and reads its output.
- [x] 3.3 In `.github/workflows/release.yml`, change `pnpm/action-setup@v4` to `@v6`, `actions/setup-node@v4` to `@v7` and `node-version: 22` to `24`; verify with `grep -n "uses:\|node-version" .github/workflows/release.yml`.
- [x] 3.4 Run the release workflow's build steps on Node.js 24: in a `node:24-bookworm-slim` container, on a copy of the worktree without `node_modules`, run `corepack enable`, `pnpm install --frozen-lockfile --filter trello-extension`, `pnpm --filter trello-extension typecheck`, `pnpm --filter trello-extension test` and `pnpm --filter trello-extension build`; each passes.
  - On Node.js 24.23.0 with pnpm 10.19.0: install, typecheck, test (11 passed, 0 failed) and build all pass.
- [x] 3.5 In `openspec/config.yaml`, say the hub's image runs on Node 24 and the code keeps the Node 22 minimum of a hub installed by hand; verify with `grep -rn "Node 22\|node:22\|node-version: 22" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=archive .`, which lists only the minimum of `deploy/install-hub.sh` and the README's «Node.js 22+».
- [x] 3.6 Load `sherpa-onnx-node`, which the boot of 3.2 does not load (dictation imports it on first use), on Node.js 24: in a `node:24-bookworm-slim` container with the worktree mounted read-only, `require('sherpa-onnx-node')` from `server/` and check it exposes `OfflineRecognizer` and `Vad`.
  - On Node.js 24.23.0 it loads and both are functions.
- [x] 3.7 Commit the group with `/ka:commit` once the checks of 3.2, 3.4 and 3.6 pass.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - `ka scope` lists no layer: the branch changes no path of `server`, `web`, `trello-extension` or `host-kit`, so their commands are not applicable. The image build of 3.2 builds `server` and `web` on Node.js 24, and 3.4 runs the `trello-extension` typecheck and tests on it.
- [x] 4.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: passes (199 sections verified). `ka docs-check`: passes, no dead reference. `pnpm boundaries`: not applicable, no changed path matches its paths.

## 5. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs` and record what it changed, or that nothing applies.
  - `docs/dev-standards/server-standards.md`, «Stack»: the runtime line (the deployed image's Node.js, and the older minimum of `deploy/install-hub.sh` the code must keep running on). No other document describes the Node.js version; the README's «Node.js 22+» is the minimum the change keeps.
- [x] 5.2 Decide the changelog entry with `/ka:changelog`: the change is internal (the hub behaves the same, and a hub run with Docker needs nothing from its owner), so it records that no entry applies unless the skill finds a user-visible effect.
  - No entry: the branch changes the image's runtime, the release pipeline, a standard and OpenSpec artifacts, with no effect a user of the panel or the owner of a hub can see.
- [x] 5.3 Commit the group with `/ka:commit` when 5.1 or 5.2 changed files.

## 6. Review loop
<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 6.2 The adversarial review does not apply: the change skips specs.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 7. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 7.1 Record that no requirement changes (`skip_specs: true`), so `docs/FEATURES.md` needs no update; verify with `ka features-check --strict`, which exits 0.
  - No requirement changes; `ka features-check --strict` exits 0 (199 sections verified).

## 8. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 8.1 Record that the project has no E2E suite, so this step does not apply.
  - The project has no E2E suite (`e2e: null` in `.claude/ka.json`): not applicable.

## 9. Human review
<!-- ka-step: 9 -->

- [x] 9.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - The user takes the pull request as good, without a manual review.

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [x] 10.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash` and follow the deploy, which rebuilds the image on Node.js 24.
