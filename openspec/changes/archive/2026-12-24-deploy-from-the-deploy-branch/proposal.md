# Proposal

## Why

The owner's hub is deployed by a self-hosted GitHub runner registered in this public repository: whatever GitHub Actions runs with its label runs on the hub's host, with Docker, so on that host GitHub decides what is executed. The owner's other services already deploy the other way round: their host polls the `deploy` branch of the repository and builds what it points at, with no runner and no inbound path. This change moves the hub to that model, so one script, with one way to check and roll back, deploys everything.

There is no GitHub issue: the owner asked for it in the chat, as the last step of moving every service to the same deployer.

## What Changes

- The hub follows the branch `deploy` of this repository. Its host looks at it every minute with the owner's deployer (a script kept outside this repository), builds the commit it points at, and goes back to the previous version when the new one does not answer with that commit.
- `GET /api/health` also returns `commit`, the commit the hub was deployed from, with or without a session. It is `null` on a hub installed by hand. **Contract change**, additive.
- The image carries the deployed commit in a file the deployer writes beside `BRANCH`.
- A release moves `deploy` to its tag. A branch trial moves `deploy` to the branch, and the restore moves it back to the commit it held before. The agent follows a deploy by asking the hub which commit it runs, not by following a workflow run.
- Removed: `.github/workflows/deploy.yml`, `deploy/docker/deploy.sh` and `deploy/docker/strip-config-hosts.mjs`. The last one took the pre-1.22.0 `hosts` block out of a mounted `config.yaml`; a hub that still has one ignores it and says so in Ajustes, as it already does without the script.
- The runner is unregistered from the repository and removed from the hub's host.
- A ruleset lets only the repository's administrator move `deploy`, so no workflow token can deploy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hub-version`: the hub tells which commit it runs, and the requirement of the branch line no longer names the deploy workflow.

## Non-goals

- Changing how other people install or update a hub (systemd or Docker, by hand, as the README says).
- Publishing the deployer in this repository, or making it a requirement of the Docker install.
- Changing `release.yml`: it still publishes the GitHub release, and deploys nothing.
- Showing the commit in the panel: the footer keeps the version, the date and the branch.
- Deploying `compose.yaml`, `config.yaml` or the `tailscale` and `llm` services: they stay in the stack's folder and are changed there by hand, as today.

## Impact

- **Layers**: `server` (`server/src/updates.ts` and its test, `server/src/index.ts`). No change in `web`, `browser-extension`, `stream-deck-plugin` or `host-kit`.
- **Outside the layers**: `Dockerfile`, `deploy/docker/`, `.github/workflows/`, `.claude/ka.json` (the files `ka sync` generates from it wait for the harness update), `README.md`, the release, server and base standards.
- **External services**: GitHub (the `deploy` branch, its ruleset, the runner's removal). The hub's host needs the deployer installed and configured before this change is merged (design, Migration Plan).
- **Older releases**: a version before this change does not return its commit, so the deployer refuses it. Going back below the first release that holds this change is a manual step (design, D2).
