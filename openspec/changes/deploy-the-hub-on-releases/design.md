# Design

## Context

`deploy.yml` runs `deploy/docker/deploy.sh` on the self-hosted runner of the owner's hub on every push to `master` outside its `paths-ignore`, and by hand. `release.yml` runs on GitHub's runners on the push of a `v*` tag and publishes the release (draft first, then published with `GITHUB_TOKEN`). `/ka:release` pushes the release commit and its tag together (`git push origin master vX.Y.Z`). koalarnes 1.6.0 added `pullRequests.beforeHumanReview`: actions the agent runs, one task each in step 9 of every `tasks.md`, before asking who reviews; `ka pr-check --archived` requires each task's outcome. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- The hub changes only on a release, on a deliberate branch trial, or on its restore.
- The trial before the human review is the harness's action, enforced by `ka pr-check`, and the stopgap goes.

**Non-Goals:**

- Tracking in a file which ref the hub runs; the latest `deploy` run answers it.

## Decisions

### D1. The deploy runs on the push of a `v*` tag, not on the release's publication

**Context:** the hub must follow the release cycle. `release.yml` publishes the release with `GITHUB_TOKEN`, and GitHub starts no other workflow for events that token creates, so a `release: published` trigger would never run.

**Decision:** `deploy.yml` runs on `push: tags: ['v*']` and on `workflow_dispatch`. The `push` to `master` and its `paths-ignore` go: path filters do not apply to tag pushes, and nothing deploys on a branch push any more. Turned down: deploying only by hand from `/ka:release` (a release cut without the skill would leave the hub behind).

**Consequences:** the deploy and `release.yml` start together on the same push; the hub may come up before the release is published, and it already checks for its version's release every 2 minutes. A merge into `master` deploys nothing, whatever it touches.

### D2. The trial is a before-human-review action with `confirm` and `paths`

**Context:** the owner wants the offer at every human review whose branch changes the hub, asked every time.

**Decision:** `pullRequests.beforeHumanReview` holds `Deploy the branch on the hub`, with `confirm: true` and `paths` that select what the hub's image is built from: everything but `**/*.md`, `.claude/**`, `openspec/**`, `host-kit/**`, `browser-extension/**`, `.github/workflows/release.yml`, `deploy/install-hub.sh`, `deploy/tmux-web-bridge.service`, `changelogs/**`, `VERSION`, `docs/**` and `scripts/test-*.sh`. Its instructions point at release-standards for the commands, and at what the hub ran before the trial (D3) for the restore of a trial left open or abandoned. The rule in `openspec/config.yaml` goes in the same change, or every `tasks.md` would hold two tasks for one offer.

**Consequences:** `ka scope` says whether the action applies; `ka pr-check --archived` refuses a «does not apply» the `paths` contradict. The `paths` are written in the plugin's glob dialect (`**/*.md`, since `*.md` matches only at the root).

### D3. After a merge, the hub returns to what it ran before the trial, only when it runs the merged branch

**Context:** the owner chose to restore the hub after every merge, without asking. Another session may be trying its own branch on the hub at that moment. The latest release is not always what the hub ran before the trial: until the first release after this change, the hub runs `master`, ahead of the latest release, and an older release may misread what newer code stored under `data/` (review round 1 of PR #169: `master` renamed a field of `data/settings.json` that the latest release still reads under its old name). The owner chose to restore what the hub ran before.

**Decision:** the `afterMerge` action `Restore the hub after a branch trial` reads the latest `deploy` run (`gh run list --workflow deploy --limit 1`). When it is a `workflow_dispatch` of the merged branch, it deploys the ref the hub ran before the trial: the `headBranch` of the latest successful `deploy` run whose ref is a `v*` tag or `master` (a trial is a run of any other branch). It deploys that ref by hand and follows the run by its id. Otherwise it changes nothing and says what the hub runs. The restore of a trial left open or abandoned deploys the same ref. It replaces `Follow the deploy`. Turned down: the latest release's tag, which can take the hub back below what it ran.

**Consequences:** once releases deploy the hub, the ref found is the latest release's tag. Until then it is `master`: deployed again by hand, it is the current `master`, which already holds the merge, never older than what the hub ran. A trial that was declined leaves nothing to restore.

## Risks / Trade-offs

- [A branch deployed and its pull request left open] → the action's instructions offer to deploy back what the hub ran before the trial; the owner answers each time.
- [A trial deploys every merge `master` has not released yet, not only the branch's own change] → a stored format any of them changed stays changed after the restore; release-standards says so in its caveat about `data/`.
- [A release tag pushed while a branch is being tried] → the tag deploys over the branch, as a release should; the trial is deployed again on request.
- [The latest run is a failed deploy of the merged branch] → `deploy.sh` rolled the hub back already; deploying the earlier ref again is harmless.
