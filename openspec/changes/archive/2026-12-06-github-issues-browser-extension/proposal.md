# Proposal

GitHub issue: [#134](https://github.com/SantiagoSchez/tmux-web-bridge/issues/134).

## Why

A Claude task can only be launched from a Trello card today, while many of the owner's projects track their work in GitHub issues. The browser extension that launches tasks is named and built for Trello alone. Supporting GitHub issues now also prepares the ground for the «Tareas» board ([#135](https://github.com/SantiagoSchez/tmux-web-bridge/issues/135)), which treats Trello and GitHub as interchangeable origins.

## What Changes

- **GitHub account on the hub**: a personal access token kept in `dataDir/github.json` (0600), set, checked and forgotten in a new «Ajustes › GitHub» section. That section also holds the prompt template of tasks launched on an issue (default «Haz el issue {url}»). The token never leaves the hub.
- **Launch on a GitHub issue**: `POST /api/ext/launch` takes `issue: { repo, number }` as an alternative to `card`. The hub reads the issue before it launches. The typed text starts with the instruction to rename the window after the issue's title. Once the task runs, the hub assigns the issue to the token's user and comments that it was launched with twb and in which window, without naming the machine or the space. Failures are warnings, as with a card. A pull request is refused.
- **Worktree and window names of an issue**: `<prefix>/<number>-<slug>`, with `bugfix/` when a label says bug, fix or issue. These are the rules of a card, through the same shared function.
- **The extension on github.com**: a launch button on an issue's page and on each row of a repository's issue list. It opens the existing launch dialog, which remembers its choices per repository as it does per board.
- **Rename to «la extensión de twb»**, slug `browser-extension`, listed in Chrome as «twb», in every place:
  - **BREAKING** for machines that use it: the repository folder `trello-extension/` becomes `browser-extension/`, with the layer, its standards and the workspace package.
  - The release asset becomes `twb-browser-extension-vX.Y.Z.zip`.
  - The kit option becomes `--browser-extension`, and the folder on each machine becomes `~/.local/share/tmux-web-bridge/browser-extension`. A kit that had the old one turned on migrates to the new one and leaves the old folder.
  - Chrome must load the new folder once. Its id changes with the path, so the options (hub URL and token) are entered again.
- **A fixed extension id**: the manifest gets a `key` (public key only), so the extension has the same id in any folder and on any machine.
- **The panel's settings**: the extension's token and machines move from «Ajustes › Trello» to a new «Ajustes › Extensión» section. The hub setting `trelloExtension` becomes `browserExtension`, migrated when `settings.json` is read. The tree action `trelloExtension` becomes `browserExtension`.
- The hub keeps moving a Trello card to Doing and commenting on it, as today.

## Capabilities

### New Capabilities

- `github-issue-launch`: what a task launched on a GitHub issue gets from it (rename instruction, names, assignment and comment), the hub's GitHub account, and the issues it refuses.
- `browser-extension`: the browser extension as a product. It covers its name, the pages where it offers to launch (Trello cards, GitHub issues), the keyboard on GitHub pages, and how the kit delivers and migrates it.

### Modified Capabilities

- `trello-card-launch`: «Launches without a card do not change» becomes about launches with neither a card nor an issue, since a launch on an issue now gets the rename instruction too.
- `worktree-base`: the extension's dialog asks for the base branch on a GitHub issue too, and remembers the last one per GitHub repository as it does per Trello board.

## Impact

- **Layers**:
  - **server**: `server/src/github.ts` (new), `tasks.ts`, `index.ts`, `settings.ts`, `actions.ts`, `kit.ts`; `shared/types.ts`, `shared/trello.ts`, `shared/worktree.ts`.
  - **web**: Settings, `ExtToken.tsx`, `Trello.tsx`.
  - **trello-extension**, renamed to **browser-extension**: manifest, content script, service worker, options.
  - **host-kit**: `install.sh`, `scripts/test-kit-update.sh`.
- **External service**: the GitHub REST API (`api.github.com`). Each launch makes 3 calls: read, assign, comment.
- **Contract changes**:
  - **New routes**: `GET/POST /api/github`, `POST /api/github/forget`, `GET /api/ext/github` and `GET /api/ext/issue`.
  - **New request field**: `ExtLaunchRequest.issue`.
  - **New result field**: `ExtLaunchResult.github`.
  - **New types**: `GitHubInfo`, `GitHubIssue` and `GitHubIssueContext`.
  - **`HubSettings`**: gains `githubPromptTemplate`, and `trelloExtension` is renamed to `browserExtension`, with a migration of stored data.
  - **`ActionOp`**: `trelloExtension` is renamed to `browserExtension`.
  - **Release asset**: renamed to `twb-browser-extension-vX.Y.Z.zip`.
  - **Kit**: `--trello-extension` and `--no-trello-extension` become `--browser-extension` and `--no-browser-extension`, with a migration of the kit's config file.
- **Repository**: `.claude/ka.json` (layer, then `ka sync`), `.dependency-cruiser.cjs`, `package.json`, `pnpm-workspace.yaml`, `.github/workflows/release.yml` and `deploy.yml`, `openspec/config.yaml`, `AGENTS.md`, `README.md`.
- **No new environment variable.**

## Non-goals

- The «Tareas» board, the inbox and its scheduler (#135).
- A GitHub issues drawer in the panel: the panel gets its task management with the «Tareas» mode.
- Launching on pull requests, and GitHub Projects (status fields).
- GitHub Enterprise Server: only `github.com`.
- Changing what the hub does on a Trello card.
