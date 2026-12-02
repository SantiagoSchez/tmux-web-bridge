# Design

## Context

See proposal.md for the motivation. Node.js is pinned in three places: the two `FROM` lines of `Dockerfile` (the image `deploy/docker/deploy.sh` builds on the self-hosted runner at every push to `master`), `node-version` in `.github/workflows/release.yml` (the GitHub runner that builds the Trello extension at every tag), and the minimum check of `deploy/install-hub.sh`, echoed by the README. `.github/workflows/deploy.yml` only uses `actions/checkout@v5`, which already runs on Node.js 24.

The server has two native modules. `node-pty` (`^1.1.0` in `server/package.json`) is compiled during `pnpm install`: the build stage installs `python3`, `make` and `g++` for it, and the runtime stage copies the result, so both stages must use the same Node.js major version. `sherpa-onnx-node` (dictation) ships a prebuilt binary and is imported only when the first dictation arrives (`server/src/dictation.ts`), so a boot does not load it.

`deploy/docker/deploy.sh` builds the new image before it touches the running hub, and goes back to the previous image and code when the new hub does not answer `/api/health`.

## Goals / Non-Goals

**Goals:**

- The deployed hub and the release build run on Node.js 24.
- The release workflow no longer prints the Node.js 20 deprecation warning.

**Non-Goals:**

- Using any Node.js 24 feature in the code: the code must keep running on Node.js 22, the minimum for a hub installed without Docker.

## Decisions

### D1. The hub's image and the release build move to Node.js 24; the minimum stays at 22

**Context**: the image and the release build are pinned by the project; a hub installed with `deploy/install-hub.sh` uses whatever Node.js the machine has.

**Decision**: both `FROM` lines become `node:24-bookworm-slim` and `node-version` becomes `24`; `deploy/install-hub.sh` and the README keep «Node.js 22 o posterior».

**Alternatives**: raising the minimum to 24 as well would stop a hub installed by hand on Node.js 22 from updating, with nothing in the code that needs 24. Leaving the image on 22 would only remove the warning and postpone the runtime move to when Node.js 22 reaches its end of life.

**Consequences**: the code runs on 24 in production and on 22 on the development machines and on hand-installed hubs, so a feature only Node.js 24 has would break those. The development machines' tests keep covering 22.

### D2. setup-node moves to v7 and pnpm/action-setup to v6

**Decision**: `actions/setup-node@v7` and `pnpm/action-setup@v6`, the latest major versions, both declared `using: node24`.

**Alternatives**: the first majors on Node.js 24 (setup-node v5, pnpm/action-setup v5) would remove the warning too but leave the workflow behind for no gain. setup-node v7 moved to ESM and stopped exporting a dummy `NODE_AUTH_TOKEN`; the workflow publishes nothing to npm, so neither matters. pnpm/action-setup v6 still reads the pnpm version from `packageManager` (`pnpm@10.19.0`) when `version` is not given; only its successor, `pnpm/setup`, requires pnpm 11.

### D3. The change is verified locally on Node.js 24 before the merge

**Decision**: build the image with `docker build` and boot it (wait for the server's ready line, then stop it); load `sherpa-onnx-node`, which the boot does not, on Node.js 24; run the release workflow's build steps (`pnpm install --frozen-lockfile --filter trello-extension`, typecheck, test, build) in a `node:24-bookworm-slim` container on a copy of the worktree.

**Alternatives**: running the release workflow itself needs a tag, and running it by hand on an existing tag would attach a new zip to a published release, so it is not used.

**Consequences**: the two actions themselves are only exercised at the next release. The merge's deploy exercises the image on the self-hosted runner.

## Risks / Trade-offs

- [`node-pty` fails to compile on Node.js 24] → the local `docker build` of D3 catches it before the merge; on the runner, `deploy.sh` stops before touching the running hub when the image does not build.
- [`sherpa-onnx-node`'s binary does not load on Node.js 24, and only the first dictation would show it] → D3 loads it on Node.js 24 before the merge.
- [The hub builds but fails at runtime on Node.js 24] → the boot smoke test of D3; on the runner, `deploy.sh` goes back to the previous image when `/api/health` does not answer.
- [The new actions break the release workflow] → seen only at the next tag. The release stays a draft or does not exist, and `gh workflow run release -f tag=vX.Y.Z` reruns it after the fix, as the release standards say.

## Migration Plan

Merging deploys the hub on the new image. To go back, revert the merge commit: the next deploy rebuilds the image on `node:22-bookworm-slim`.
