# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- The hub's stack folder on its host holds `compose.yaml`, `.env`, `config.yaml` and `data/`; the code is in its `app/` subfolder, which `compose.yaml` builds as the service `twb`. The files of the stack are not the repository's: a deploy only replaces `app/`.
- The owner's deployer runs on the host from a systemd timer, every minute. It reads where `deploy` points with `git ls-remote`, copies the commit's code, builds the image before touching the running container, starts it and waits for a URL to answer with a JSON field equal to the commit. Otherwise it puts back the saved code and image and sends the owner a notice. It remembers the last commit it tried and never tries it twice in a row, so one that failed is not retried while `deploy` stays on it. It can write into the code a JSON file with `commit`, `rama` and `fecha`, and a file with the branch's name, which it leaves out when a `v*` tag points at the commit.
- `/api/health` is in `PUBLIC_API`: without a session it answers only `{ ok: true }`.
- `server/src/index.ts` starts the hub when it is imported, so no unit test reaches its routes. What a test can reach is `UpdateChecker`, which already reads `VERSION` and `BRANCH` from a directory its constructor takes.

The flow of a deploy after this change:

```text
agent or owner ── git push --force <commit>:refs/heads/deploy ──▶ GitHub
hub's host     ── git ls-remote (every minute) ─────────────────▶ GitHub
hub's host     ── build, up -d twb, GET /api/health ────────────▶ hub { ok, commit }
agent          ── GET /api/health until commit matches ─────────▶ hub
```

## Goals / Non-Goals

**Goals:**

- Nothing GitHub runs executes on the hub's host.
- A deploy is confirmed by the commit the hub itself reports, both by the deployer and by the agent.
- What the hub ran before a trial can be found from any session, after the merge, without a note anyone has to keep.

**Non-Goals:**

- Keeping the runner as a second way to deploy.
- Making the private deployer known to the hub's code: the hub reads a file, whoever writes it.

## Decisions

### D1. The hub reads its commit from deploy.json, a file of the image's root

**Context:** the deployer must know that the version answering is the one it has just built, and it has no session.

**Decision:** the deployer writes `deploy.json` at the root of the code (`{"commit": "<hash>", …}`), the `Dockerfile` copies it beside `VERSION` when it is there, as it does with `BRANCH`, and `UpdateChecker` reads it once, at start, into `commit: string | null`. A missing file, invalid JSON or a `commit` that is not a string gives `null`. `GET /api/health` returns it with and without a session. `UpdateInfo` does not change: the panel has no use for the commit. `BRANCH` stays as it is, so the footer and its tests do not change.

Turned down: a `COMMIT` text file (the deployer writes JSON, the same for every service); an environment variable or a build argument (the stack's `compose.yaml`, outside the repository, would have to pass it); reading the branch from `deploy.json` too (it would tie the footer to that file's Spanish key to save one line of the `Dockerfile`).

**Consequences:** whoever reaches the hub without a session learns the commit it runs. The repository is public and the hub is served only inside the owner's networks, so this tells an attacker which version runs, and nothing about the machines, which still need a session.

### D2. The hub follows the `deploy` branch, and the repository keeps no deploy script

**Context:** the runner, `deploy.yml` and `deploy.sh` did what the deployer does now for every service.

**Decision:** `deploy.yml`, `deploy.sh` and `strip-config-hosts.mjs` go. The deployer's configuration for the hub lives with the deployer: this repository over HTTPS (public, so no key), `app/` as the code's folder, the stack's folder as the compose folder, the service `twb`, the health URL built from the stack's `TWB_BIND`, 90 seconds of wait as today, `deploy.json` and `BRANCH` as the files to write. The public documents describe the mechanism and never name the owner's host.

Turned down: keeping `deploy.sh` for other people's Docker hubs (the README never offered it: they rebuild the image by hand); a `campo_commit` left empty so that any answer counts as good (older releases would deploy, but a hub still answering with the old version would pass for the new one).

**Consequences:** a release older than this change returns no commit, so the deployer refuses it and rolls back. To go below that version, the owner empties that check in the deployer's configuration by hand for that one deploy; release-standards says so.

### D3. A release moves `deploy` after its push, by hand of whoever cuts it

**Context:** the push of the tag no longer deploys anything. Something has to move `deploy`.

**Decision:** after `git push origin master vX.Y.Z`, whoever cuts the release runs `git push --force origin 'vX.Y.Z^{commit}:refs/heads/deploy'`, as part of the same go-ahead. Turned down: `release.yml` moving the branch when it publishes the release. It would need no one to remember it, but it would let that workflow's token deploy, and that workflow runs third-party actions and package scripts (D4).

**Consequences:** a release cut without this step leaves the hub on its previous version. The panel already says so: it warns when the latest release is newer than the hub.

### D4. Only the repository's administrator moves `deploy`

**Context:** whoever moves `deploy` runs code on the hub's host. `release.yml` has a token with `contents: write`, which could push to any branch without a rule.

**Decision:** a ruleset on `refs/heads/deploy` restricts its creation, update and deletion, with the administrator role as the only bypass. The owner's own git credentials pass; the token of a workflow does not.

**Consequences:** force pushes to `deploy` stay possible for the owner, which the model needs. A session with the owner's credentials can deploy, as it could before with `gh workflow run`: the rule of asking the owner before each trial is what governs that.

### D5. What the hub ran before a trial is read from GitHub's record of the branch

**Context:** the restore happens after the merge, maybe in another session. Before, the list of `deploy` runs answered it.

**Decision:** GitHub keeps each move of a branch (`gh api 'repos/{owner}/{repo}/activity?ref=refs/heads/deploy'`, newest first). The commit to go back to is the newest one in that list that `origin/master` contains (`git merge-base --is-ancestor`): release commits and commits of `master` are in it, and those of a trial are not, because pull requests are merged with squash. The restore runs only when `deploy` points at a commit of the merged pull request (`gh pr view <n> --json commits`), so a trial of another session stays. It compares with every commit of the pull request, not with its head: the archive adds commits after the trial.

Turned down: a second branch or a tag with the previous commit (one more thing to move in step, and wrong when a trial follows another); asking the hub before the trial and noting it (lost when the context is compacted).

The record says where the branch was moved, not what came to run. So a deploy that fails, of a release or of a trial, is followed by moving `deploy` back to the commit the hub still runs, and the newest commit of `master` in the list is again one that worked. If nobody did it, the restore's own deploy fails, the hub does not answer with that commit, and the next different one of the list is used. An empty result never reaches the push, which would delete the branch.

**Consequences:** the restore goes back to what ran before, as the owner chose for the previous design. When that was a commit of `master` with no release, it is that commit and not the current `master`.

### D6. A deploy is followed by asking the hub for its commit

**Context:** there is no run to watch.

**Decision:** after moving `deploy`, the agent asks the panel's `/api/health` every few seconds until `commit` is the expected one, for at most 10 minutes: up to one until the timer looks, the build, and 90 seconds of health check. If the time runs out, the deploy failed or has not started: the hub keeps the previous version, the deployer has sent the owner its notice, the cause is in the deployer's log on the hub's host, and the agent moves `deploy` back to the commit that still runs (D5). The address is the one the owner opens the panel at, behind the proxy. Port 7681 of the host takes connections only from the proxy, and the port machines use for their notices does not serve this route. The repository is public, so its documents never name the address: the agent keeps it in its own notes, or asks the owner.

**Consequences:** the agent learns that a deploy failed only by the time limit, and needs the owner, or an agent with access to the host, for the reason.

## Risks / Trade-offs

- [The deployer's first deploy of the hub fails] → it rolls back by itself. Until the merge, `master` still has `deploy.yml` and the runner is still registered, so the previous version can be deployed as always.
- [Both mechanisms deploy at once during the switch] → no release is cut and no other branch is deployed between the first move of `deploy` and the merge.
- [`docker compose` run by root recreates `tailscale` or `llm`] → the deployer names the service `twb`, and the rehearsal and the first deploy check that the other containers keep running.
- [A commit that fails is not retried while `deploy` stays on it] → `deploy` goes back to the commit that still runs (D5), and moving it again to the one that failed, once its cause is fixed, tries it again. The two moves need a look of the deployer between them, so the release standards ask for two minutes.
- [`.claude/rules/ka-mandatory-steps.md`, generated from `.claude/ka.json`, still describes the trial and the restore with the deleted workflow] → the owner chose to keep the harness update out of this change and to make it right after the merge, in a change of its own, which regenerates the rule. Until then `.claude/ka.json` and the release standards hold the right steps. The old restore may not fail by itself: it could read an old run of `deploy` and change nothing.
- [What a trial writes under `data/` stays after the restore] → as before; release-standards keeps its warning.

## Migration Plan

1. Rehearse the deployer on the development machine with a copy of the stack (only `twb`, on another port): a first deploy over a version with no `commit`, a second one, and a branch that does not answer.
2. In the human review, on the owner's yes to the trial: create the ruleset, move `deploy` to the branch, install the deployer on the hub's host, look at what it would change, and start its timer. That deploy is both the trial and the first real run. The runner stays registered.
3. After the merge, move `deploy` to the merge commit. The usual restore cannot run this once: what the hub ran before returns no commit (D2).
4. Unregister the runner, remove its service from the host, and delete what the old script left there (`app.prev`, the image `twb:previous`).
5. Update the harness in a change of its own, which regenerates `.claude/rules/ka-mandatory-steps.md`.
6. Propose a release. It is the first one deployed by moving `deploy`.

**Rollback:** before the merge, stop the timer and deploy the latest release's tag with `deploy.yml`. The merge removes that workflow. From then on the hub already runs this change, and moving `deploy` takes it to any commit that holds it; to a release before it, as D2 says.
