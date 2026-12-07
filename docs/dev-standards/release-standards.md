# Release standards

How the hub is deployed and how a release is cut. The principles in [base-standards.md](base-standards.md) apply first.

## Deployment

Every push to `master`, the merge of a pull request included, deploys the hub automatically: `.github/workflows/deploy.yml` runs `deploy/docker/deploy.sh` on a self-hosted runner labelled `twb`. It takes under a minute; follow it with `gh run watch <run-id> --exit-status`, the id of the merge commit's run from `gh run list --workflow deploy --commit <merge commit>`, which shows a few seconds after the push. Without the id, `gh run watch` fails outside a terminal; without `--exit-status`, it exits 0 when the deploy fails; on a run already completed, an earlier one, it exits at once.

That runner is registered in this repository and runs on the host of the owner's hub, so only that hub deploys. A clone or a fork has no runner with the label: a push there deploys nothing. Other hubs update by hand, as the README's «Actualizaciones» says.

A push that only touches the paths under `paths-ignore` in that workflow deploys nothing. The host kit and the browser extension never deploy with the hub: see the Shipping recipe of the [host-kit standards](host-kit-standards.md) and of the [browser-extension standards](browser-extension-standards.md).

### Trying a branch before the merge

The workflow also runs by hand (`workflow_dispatch`) on any branch, and `actions/checkout` takes the branch of the run. So the owner can try a pull request on their hub during the human review (step 9 of the [mandatory task steps](../../.claude/rules/ka-mandatory-steps.md)), before the merge:

```bash
gh run list --workflow deploy --limit 1   # note the latest run's id, before the dispatch
gh workflow run deploy --ref <branch>   # the hub runs the branch
gh run list --workflow deploy --event workflow_dispatch --branch <branch> --limit 1   # repeat until its id is larger than the one noted
gh run watch <run-id> --exit-status
```

Going back is the same with `--ref master`. Run ids only grow, so a larger id is the run this dispatch started; taking the latest run as it is may give the previous one, which `gh run watch` reports as finished at once.

The agent offers it at step 9 of every change whose branch changes a path outside `paths-ignore`: a rule of `openspec/config.yaml` puts the task «Offer to deploy the branch on the owner's hub» in step 9 of every `tasks.md`, before the task that asks who reviews. A branch that changes only `paths-ignore` deploys nothing and gets no offer.

The agent asks the owner with `AskUserQuestion` before each branch deploy and before deploying `master` back, every time: other work may be running in parallel, and the deploy replaces what the hub runs. An earlier yes never counts for the next one.

A bug the owner finds there is a human reviewer's finding: it is fixed in the same pull request, through the fix path outside the review budget, and the branch is deployed again. It needs no new issue. Once the pull request is merged, its push deploys `master`, so no run back to `master` is needed; when the merge only touched `paths-ignore`, it deploys nothing and the hub stays on the branch until `master` is deployed by hand.

Before deploying a branch, keep in mind:

- A push to `master` that deploys, the merge of another pull request included, puts `master` back over the branch.
- `deploy.sh` goes back to the previous version only when the build fails or `/api/health` does not answer. A branch that boots and misbehaves stays until `master` is deployed again.
- What the branch writes under `data/` stays after deploying `master`. When the branch changes a stored format, copy `data/` first.
- Only the hub deploys this way. The browser extension is tried with a local build reloaded in `chrome://extensions`; the host kit reaches the machines with the release.

## Versions

The version is SemVer and lives in `VERSION`. The hub reads it, and so does the kit's `tmux.conf`, which publishes it in `@twb_kit_version`. The panel warns when the latest GitHub release is newer than the hub or than the kit of some machine.

Loose bug fixes and touch-ups do not call for a release of their own; they go into the next one.

## Cutting a release

A release is cut with `/ka:release` from the main checkout, on `master`. It makes the commit `chore(release): X.Y.Z` and its tag `vX.Y.Z`, and pushes both: `git push origin master vX.Y.Z`.

The tag starts `.github/workflows/release.yml` (a GitHub runner), which publishes the GitHub release; follow it with `gh run watch`. It builds the browser extension, creates the release as a draft with the version's section of `CHANGELOG.md` as its notes, attaches `twb-browser-extension-vX.Y.Z.zip` and only then publishes it: machines with the extension turned on (Ajustes › Extensión) download it when they update the kit. Meanwhile `master` deploys the hub, which looks for the release of its version every 2 minutes and then warns about the kits to update.

If the workflow fails, the release stays a draft or does not exist: fix the cause and start it again with `gh workflow run release -f tag=vX.Y.Z`. It reuses a release that already exists.

The sections of `CHANGELOG.md` up to 1.21.0 were copied from the notes of the GitHub releases.
