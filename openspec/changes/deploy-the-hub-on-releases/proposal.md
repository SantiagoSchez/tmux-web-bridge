# Proposal

## Why

Every push to `master` deploys the owner's hub, so the hub runs whatever was merged last, released or not. The owner wants the hub to follow the release cycle like any other installation: it changes when a version is published. A change is tried before the merge by deploying its branch on purpose, which the harness now supports as a before-human-review action (`pullRequests.beforeHumanReview`, koalarnes 1.6.0). The project still carries the stopgap that offered that trial through a rule of `openspec/config.yaml`, which nothing enforces.

No GitHub issue: an internal chore of the deployment and the harness.

## What Changes

- Update the harness to the installed koalarnes (1.6.1) with `ka sync`: the managed rule, its documents and the lock.
- `.claude/ka.json`:
  - `pullRequests.beforeHumanReview` gets the action `Deploy the branch on the hub` (`confirm: true`), limited by `paths` to the branches that change what the hub's image is built from: not the documents, OpenSpec, the harness, the host kit, the browser extension, the changelog entries, `VERSION`, `docs/` or the kit's test scripts.
  - `pullRequests.afterMerge` replaces `Follow the deploy` (the merge no longer deploys) with `Restore the hub after a branch trial`: when the latest `deploy` run deployed the merged branch, deploy again what the hub ran before the trial (a release tag, or `master` until the first release after this change), without asking; otherwise do nothing, so a branch another session is trying stays.
- `openspec/config.yaml`: the stopgap rule of `rules.tasks` goes.
- `.github/workflows/deploy.yml`: triggered by the push of a `v*` tag, the same push that starts `release.yml`, and by hand (`workflow_dispatch`) to try a branch or put back what the hub ran before the trial. The `push` to `master` and its `paths-ignore` go.
- Documents that describe the deployment: `docs/dev-standards/release-standards.md` («Deployment», «Trying a branch before the merge», «Cutting a release», where `gh run watch` also gets the run's id), `docs/dev-standards/base-standards.md` («Workflow»), `AGENTS.md` (the release standards' row and the instruction to propose a release), the Shipping lines of `docs/dev-standards/host-kit-standards.md` and `docs/dev-standards/browser-extension-standards.md`, and `browser-extension/README.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: no capability spec describes the deployment (`skip_specs: true`).

## Impact

- Layers: none of the code layers changes; the deployment workflow, the harness configuration and the standards documents do. `browser-extension/README.md` is a document of that layer.
- External services: GitHub Actions (the `deploy` workflow's triggers) and the self-hosted runner, which now runs on tags and on demand only.
- Contracts: no API, payload, data model or environment variable changes.
- Operation: after this change, merging into `master` leaves the hub as it is; a release tag deploys it. Other installations are not affected: they have no runner with the `twb` label and already update by hand.

## Non-goals

- Changing `deploy/docker/deploy.sh` or the release workflow (`release.yml`).
- A preview environment separate from the owner's hub.
- Deploying the host kit or the browser extension through this workflow.
