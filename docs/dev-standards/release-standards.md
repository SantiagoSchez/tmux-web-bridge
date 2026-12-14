# Release standards

How the hub is deployed and how a release is cut. The principles in [base-standards.md](base-standards.md) apply first.

## Deployment

The owner's hub follows the releases: `.github/workflows/deploy.yml` runs `deploy/docker/deploy.sh` on a self-hosted runner labelled `twb` when a release tag (`v*`) is pushed, and by hand (`workflow_dispatch`) on any branch or tag. A merge into `master` deploys nothing. A deploy takes under a minute.

That runner is registered in this repository and runs on the host of the owner's hub, so only that hub deploys. A clone or a fork has no runner with the label. Other hubs update by hand, as the README's «Actualizaciones» says.

The host kit, the browser extension and the Stream Deck plugin never deploy with the hub: see the Shipping recipe of the [host-kit standards](host-kit-standards.md) and of the [browser-extension standards](browser-extension-standards.md), and the [stream-deck-plugin standards](stream-deck-plugin-standards.md).

### Following a deploy run

Follow a run by its id with `gh run watch <run-id> --exit-status`. Without the id, `gh run watch` fails outside a terminal; without `--exit-status`, it exits 0 when the deploy fails; on a run already completed, an earlier one, it exits at once. A run shows a few seconds after what started it:

- after a tag push, take the id from `gh run list --workflow deploy --branch vX.Y.Z`;
- after a dispatch, note the id of the latest run before it (`gh run list --workflow deploy --limit 1`), then repeat `gh run list --workflow deploy --event workflow_dispatch --branch <ref> --limit 1` until its id is larger. Run ids only grow, so a larger id is the run this dispatch started.

### Trying a branch before the merge

`actions/checkout` takes the ref of a run started by hand, so the owner can try a pull request on their hub during the human review, before the merge. The before-human-review action `Deploy the branch on the hub` (`pullRequests.beforeHumanReview` of `.claude/ka.json`) offers it at step 9 of every change whose branch changes what the hub's image is built from, as its `paths` select; `ka scope` says whether it applies. The agent asks the owner with `AskUserQuestion` before each deploy, every time: other work may be running in parallel, and the deploy replaces what the hub runs. An earlier yes never counts for the next one.

```bash
gh workflow run deploy --ref <branch>   # the hub runs the branch
```

Follow the run as above. While the hub runs a branch, the footer of the side list names it under the version («rama <branch>»): `deploy.sh` writes the branch into `BRANCH` beside `VERSION` when the run's ref is a branch, and a release tag writes nothing. A bug the owner finds there is a human reviewer's finding: it is fixed in the same pull request, through the fix path outside the review budget, and the action runs again on the new head. It needs no new issue.

Putting the hub back means what it ran before the trial: the ref of the latest successful run that deployed a release tag or `master` (any other branch is a trial). Never the latest release by itself: until a release deploys the hub, the hub runs `master`, ahead of the latest release, and an older version can misread what newer code stored under `data/`.

```bash
gh run list --workflow deploy --status success --limit 50 --json headBranch \
  --jq '[.[] | select(.headBranch == "master" or (.headBranch | test("^v[0-9]")))][0].headBranch'
gh workflow run deploy --ref <that ref>   # with master, the current one, which already holds the merge
```

After the merge, the `afterMerge` action `Restore the hub after a branch trial` does it without asking, but only when the latest deploy run deployed the merged branch, so a branch another session is trying stays. When a pull request is left open or abandoned after a trial, the agent offers it.

Before deploying a branch, keep in mind:

- A release tag pushed meanwhile deploys the release over the branch.
- `deploy.sh` goes back to the previous version only when the build fails or `/api/health` does not answer. A branch that boots and misbehaves stays until a release is deployed again.
- What the branch writes under `data/` stays after the hub is put back. The branch carries every merge `master` has not released yet, not only its own change: when any of them changes a stored format, copy `data/` first.
- Only the hub deploys this way. The browser extension is tried with a local build reloaded in `chrome://extensions`; the Stream Deck plugin with the `.streamDeckPlugin` that `pnpm --filter stream-deck-plugin package` builds from the branch, opened on the computer with the Stream Deck app; the host kit reaches the machines with the release.

## Versions

The version is SemVer and lives in `VERSION`. The hub reads it, and so does the kit's `tmux.conf`, which publishes it in `@twb_kit_version`. The panel warns when the latest GitHub release is newer than the hub or than the kit of some machine.

Loose bug fixes and touch-ups do not call for a release of their own; they go into the next one. Until a release, the owner's hub does not run them.

## Cutting a release

A release is cut with `/ka:release` from the main checkout, on `master`. It makes the commit `chore(release): X.Y.Z` and its tag `vX.Y.Z`, and pushes both: `git push origin master vX.Y.Z`.

The tag starts two workflows; follow each run as «Following a deploy run» says, the release's with `gh run list --workflow release --branch vX.Y.Z`:

- `.github/workflows/release.yml` (a GitHub runner) publishes the GitHub release. It builds the browser extension, creates the release as a draft with the version's section of `CHANGELOG.md` as its notes, attaches `twb-browser-extension-vX.Y.Z.zip` and `twb-stream-deck-vX.Y.Z.streamDeckPlugin` (the Stream Deck plugin, validated and packed with the locked `@elgato/cli`) and only then publishes it: machines with the extension turned on (Ajustes › Extensión) download it when they update the kit. The plugin is installed by hand, with a double click on its file.
- `.github/workflows/deploy.yml` deploys the hub, which looks for the release of its version every 2 minutes and then warns about the kits to update.

If the release workflow fails, the release stays a draft or does not exist: fix the cause and start it again with `gh workflow run release -f tag=vX.Y.Z`. It reuses a release that already exists. If the deploy fails, the hub stays on its previous version: fix the cause and deploy the tag again with `gh workflow run deploy --ref vX.Y.Z`.

The sections of `CHANGELOG.md` up to 1.21.0 were copied from the notes of the GitHub releases.
