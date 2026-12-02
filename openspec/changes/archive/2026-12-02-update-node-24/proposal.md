# Proposal

## Why

The release workflow warns that `actions/setup-node@v4` and `pnpm/action-setup@v4` target Node.js 20, which GitHub has deprecated and already forces onto Node.js 24. The hub and the release build also run on Node.js 22, whose maintenance ends in April 2027, while Node.js 24 is the current LTS line. Moving both now removes the warning and keeps the hub on a supported runtime. There is no GitHub issue: it is an internal chore.

## What Changes

- `.github/workflows/release.yml`: `actions/setup-node@v4` becomes `@v7` and `pnpm/action-setup@v4` becomes `@v6`, both of which run on Node.js 24; the extension is built with `node-version: 24`.
- `Dockerfile`: both stages (build and runtime) start from `node:24-bookworm-slim`, so the deployed hub runs on Node.js 24 and `node-pty` is compiled against it.
- `openspec/config.yaml`: the project context says the stack runs on Node 24 and that the code keeps to Node 22's APIs.
- `docs/dev-standards/server-standards.md`: the «Stack» section says the code uses no Node.js API newer than the minimum of `deploy/install-hub.sh`.
- The minimum Node.js version for a hub installed without Docker stays at 22: `deploy/install-hub.sh` and the README keep «Node.js 22 o posterior».

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement changes: the panel, the API and the kit behave the same; only the runtime underneath changes. The change sets `skip_specs: true`.

## Impact

- Layers: none of the layers of `.claude/ka.json` changes code. The Docker image builds the `server` and `web` layers, and the release workflow builds the `trello-extension` layer, so their builds run on the new runtime.
- External services: GitHub Actions (the release workflow on a GitHub runner, the deploy workflow on the self-hosted runner, which rebuilds the image) and Docker Hub (the `node:24-bookworm-slim` image).
- Contracts: no API payload, message, data model or environment variable changes.
- Dependencies: `node-pty` is a native module, compiled during `pnpm install` in the image; it has to build on Node.js 24.

## Non-goals

- Raising the minimum Node.js version of `deploy/install-hub.sh` and the README: a hub installed by hand on Node.js 22 keeps working.
- Changing the Node.js version used on the development machines or by the kit.
- Bumping `actions/checkout@v5`, which already runs on Node.js 24, or `@types/node`.
