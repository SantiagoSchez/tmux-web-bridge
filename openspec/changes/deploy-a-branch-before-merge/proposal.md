# Proposal

## Why

The owner can only try a change on their own hub once it reaches `master`, because the push to `master` is what deploys it. A bug found then needs a new issue, a new branch and a new pull request. The `deploy` workflow already accepts a manual run on any branch (`workflow_dispatch`), so the pull request's branch can be deployed and tried during the human review, and a bug found there is fixed in the same pull request. Nothing documents that path, nor the rule that the agent asks before using it.

No GitHub issue: an internal chore of the workflow.

## What Changes

- `docs/dev-standards/release-standards.md`, section «Deployment»: say which runner deploys (the repository's self-hosted runner labelled `twb`; a clone or a fork has none, so a push there deploys nothing), and add «Trying a branch before the merge»: the commands (`gh workflow run deploy --ref <branch>`, `gh run watch <run-id> --exit-status` on the id of the run the dispatch started, never an earlier one, `gh workflow run deploy --ref master`), that the agent asks the owner with `AskUserQuestion` before each branch deploy and before deploying `master` back, that the moment is the human review and a bug found there is fixed in the same pull request as a human reviewer's finding, that the merge itself deploys `master` back unless it only touched `paths-ignore`, and the caveats (a push to `master` that deploys replaces the branch, the automatic rollback covers only a failed build or `/api/health`, data the branch writes under `data/` stays, the host kit and the browser extension are not part of it).
- `docs/dev-standards/base-standards.md`, section «Workflow»: the «human review» line of the pipeline points to that section, and the sentence that calls the human review «step 8» says «step 9», the number the mandatory task steps give it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the change only documents the workflow (`skip_specs: true`).

## Impact

- Layers: none of the code layers (`server`, `web`, `browser-extension`, `host-kit`); only standards documents.
- External services: none changes. The documented procedure uses the existing `deploy` workflow of GitHub Actions.
- Contracts: no API, payload, data model or environment variable changes.

## Non-goals

- A separate preview stack for branches (another port, a copy of `data/`, its own proxy entry).
- Changing `.github/workflows/deploy.yml` or `deploy/docker/deploy.sh`.
- Changing the generated `.claude/rules/ka-mandatory-steps.md` or `.claude/ka.json`.
- Deploying a branch of the host kit or the browser extension.
