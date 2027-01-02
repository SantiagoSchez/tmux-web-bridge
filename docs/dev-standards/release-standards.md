# Release standards

How the hub is deployed and how a release is cut. The principles in [base-standards.md](base-standards.md) apply first.

## Deployment

The owner's hub runs the commit the branch `deploy` points at. A script on the hub's host, the deployer, looks at that branch every minute; when it has moved, it builds the image, starts it and asks `/api/health` until it answers with that commit. The deployer serves all of the owner's services, so it lives outside this repository, with its configuration for the hub. GitHub runs nothing on that host. A deploy takes a minute or two.

`deploy` is moved by hand: to each release when it is cut, and to a pull request's branch to try it. A merge into `master` deploys nothing. A ruleset of the repository lets only its administrator create, move or delete `deploy`, because whoever moves it runs code on the hub's host. Never give a workflow a way to move it.

Only the owner's hub deploys this way. Other hubs update by hand, as the README's «Actualizaciones» says.

The host kit, the browser extension and the Stream Deck plugin never deploy with the hub: see the Shipping recipe of the [host-kit standards](host-kit-standards.md) and of the [browser-extension standards](browser-extension-standards.md), and the [stream-deck-plugin standards](stream-deck-plugin-standards.md).

Everything that leaves the repository on its own carries its `LICENSE` and `NOTICE`, taken from the root when it is built, never from a second copy: each `build.mjs` writes them beside `manifest.json`, and the `Dockerfile` beside `VERSION`. A new package does the same.

### Following a deploy

A deploy is done when the hub answers with the commit `deploy` was moved to. Ask it at the address the owner opens the panel at; this repository is public, so that address is never written in it: ask the owner when you do not have it.

```bash
timeout 600 bash -c 'until curl -fsS -m 5 "$0/api/health" | grep -qF "\"commit\":\"$1\""; do sleep 5; done' <panel address> <full commit hash>
```

When the 10 minutes run out, the deploy failed or never started. A failed deploy (the image does not build, or the hub does not answer with its commit in time) puts the previous version back, sends the owner a notice and is not tried again while `deploy` stays on that commit. The reason is in the deployer's log there. Move `deploy` back at once to the commit the hub still runs, which `/api/health` tells: the branch then says what runs, and the restore after a trial, which reads its moves, does not find the commit that failed.

### Trying a branch before the merge

The owner can try a pull request on their hub during the human review, before the merge. The before-human-review action `Deploy the branch on the hub` (`pullRequests.beforeHumanReview` of `.claude/ka.json`) offers it at step 9 of every change whose branch changes what the hub's image is built from, as its `paths` select; `ka scope` says whether it applies. The agent asks the owner with `AskUserQuestion` before each deploy, every time: other work may be running in parallel, and the deploy replaces what the hub runs. An earlier yes never counts for the next one.

```bash
git fetch origin
git push --force origin 'origin/<branch>^{commit}:refs/heads/deploy'   # the hub runs the branch
```

Follow it as above. While the hub runs a branch, the footer of the side list names it under the version («rama <branch>»): the deployer writes into `BRANCH`, beside `VERSION`, the branch whose last commit it deploys, or one that holds the commit (`master` first) when none ends there. The commit of a release tag writes nothing. A bug the owner finds there is a human reviewer's finding: it is fixed in the same pull request, through the fix path outside the review budget, and the action runs again on the new head. It needs no new issue.

Putting the hub back means the commit it ran before the trial. GitHub keeps every move of `deploy`, newest first; the commit is the newest one `master` contains, since a trial's commits are not in `master` (pull requests are merged with squash). Never the latest release by itself: the hub may have been running `master`, ahead of it, and an older version can misread what newer code stored under `data/`.

```bash
git fetch origin
c=$(gh api 'repos/{owner}/{repo}/activity?ref=refs/heads/deploy&per_page=100' --jq '.[].after' |
  while read -r c; do git merge-base --is-ancestor "$c" origin/master 2>/dev/null && echo "$c" && break; done)
test -n "$c" && git push --force origin "$c:refs/heads/deploy"
```

Never push an empty commit there: it deletes `deploy`. When the list gives none, ask the owner. When the hub does not answer with the commit it gave, that commit is one whose deploy had failed: use the next different one of the list that `master` contains.

After the merge, the `afterMerge` action `Restore the hub after a branch trial` does it without asking, but only when `deploy` (`git ls-remote origin refs/heads/deploy`) points at one of the merged pull request's commits (`gh pr view <number> --json commits`), so a branch another session is trying stays. When a pull request is left open or abandoned after a trial, the agent offers it.

Before deploying a branch, keep in mind:

- A release cut meanwhile moves `deploy` over the branch.
- The deployer goes back by itself only from a deploy that failed. A branch that boots and misbehaves stays until `deploy` moves again.
- Code up to 1.54.1 does not tell its commit, so its deploy counts as failed. Merge `master` into an older branch before trying it. To go back to such a release, the owner turns off the commit check in the deployer's configuration for that deploy.
- What the branch writes under `data/` stays after the hub is put back. The branch carries every merge `master` has not released yet, not only its own change: when any of them changes a stored format, copy `data/` first.
- A hub that starts on the automations of a version without the tab «Automatizaciones» converts them once, together with the scheduled messages, and leaves the files it read as `automations.v1.json` and `scheduled.v1.json`. To go back to such a version, stop the hub, put both back as `automations.json` and `scheduled.json`, and remove from the second the messages that ran meanwhile: the older version would launch them again, late.
- Only the hub deploys this way. The browser extension is tried with a local build reloaded in `chrome://extensions`; the Stream Deck plugin with the `.streamDeckPlugin` that `pnpm --filter stream-deck-plugin package` builds from the branch, opened on the computer with the Stream Deck app; the host kit reaches the machines with the release.

## Versions

The version is SemVer and lives in `VERSION`. The hub reads it, and so does the kit's `tmux.conf`, which publishes it in `@twb_kit_version`. The panel warns when the latest GitHub release is newer than the hub or than the kit of some machine.

Loose bug fixes and touch-ups do not call for a release of their own; they go into the next one. Until a release, the owner's hub does not run them.

## Cutting a release

A release is cut with `/ka:release` from the main checkout, on `master`. It makes the commit `chore(release): X.Y.Z` and its tag `vX.Y.Z`, and pushes both: `git push origin master vX.Y.Z`. Then move `deploy` to it, which the owner's yes to the release covers:

```bash
git push --force origin 'vX.Y.Z^{commit}:refs/heads/deploy'
```

Follow both:

- The tag starts `.github/workflows/release.yml`, which publishes the GitHub release. Take the run's id from `gh run list --workflow release --branch vX.Y.Z`, a few seconds after the push, and follow it with `gh run watch <run-id> --exit-status`: without the id it fails outside a terminal, and without `--exit-status` it exits 0 when the run fails. It builds the browser extension, creates the release as a draft with the version's section of `CHANGELOG.md` as its notes, attaches `twb-browser-extension-vX.Y.Z.zip` and `twb-stream-deck-vX.Y.Z.streamDeckPlugin` (the Stream Deck plugin, validated and packed with the locked `@elgato/cli`) and only then publishes it: machines with the extension turned on (Ajustes › Extensión) download it when they update the kit. The plugin is installed by hand, with a double click on its file.
- The move of `deploy` updates the hub, followed as «Following a deploy» says. The hub looks for the release of its version every 2 minutes and then warns about the kits to update.

If the release workflow fails, the release stays a draft or does not exist: fix the cause and start it again with `gh workflow run release -f tag=vX.Y.Z`. It reuses a release that already exists. If the deploy fails, the hub stays on its previous version: move `deploy` back as «Following a deploy» says. A cause in the code is fixed in a new release; one on the host is fixed there, and then `deploy` is moved to the release again, with the command above, at least two minutes after it was moved back: the deployer looks once a minute and remembers only the last commit it tried, so without seeing the move back it does nothing.

The sections of `CHANGELOG.md` up to 1.21.0 were copied from the notes of the GitHub releases.
