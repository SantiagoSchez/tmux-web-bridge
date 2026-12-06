# Design

## Context

See proposal.md for the motivation. The state this design starts from:

- **Launch path.** The extension never talks to Trello. `content.ts` asks the service worker (`background.ts`), which calls the hub's `/api/ext/*` with the extension's bearer token.
  - The hub reads the card through `TrelloService` (`server/src/trello.ts`) and launches through `launchTask` (`server/src/tasks.ts`).
  - Once the task runs, `TrelloService.afterLaunch` moves the card and comments.
  - `launchFromRequest` (`server/src/index.ts`) ties the three together for `/api/ext/launch` and the panel's `/api/trello/launch`.
- **Card helpers.** The rename instruction is `cardRenameInstruction`. The names come from `cardWorktreeName` and `cardWindowName` (`shared/worktree.ts`). The destination helpers (`spaceChoices`, `folderGroups`, `launchTarget`, `rememberedChoice`) and the comment text live in `shared/trello.ts`, which the extension re-exports from `logic.ts`.
- **Delivery to machines.** The kit downloads the extension's release zip into a fixed folder that Chrome loads by path (`host-kit/install.sh`, `--trello-extension`). The hub records each machine's folder in `HubSettings.trelloExtension`, from the `TWB_TRELLO_DIR=` line that `trelloScript` (`server/src/kit.ts`) prints.
- **Repository.** The layer `trello-extension` is a pnpm workspace package, a layer of `.claude/ka.json`, a member of `.dependency-cruiser.cjs`, and is built and zipped by `.github/workflows/release.yml`.

## Goals / Non-Goals

**Goals:**

- One launch path for both origins. A card and an issue differ only in how the hub reads them, what the instruction calls them, and what the hub does to them after the launch.
- Leave the destination and naming helpers origin-neutral, so the «Tareas» board (#135) builds on them without another rename.
- A rename that leaves no `trello-extension` name behind in the repository, the kit or the hub, except in the code that migrates from it.

**Non-Goals:**

- A generic «origin» abstraction with providers. #135 designs it with the queue in view; here, `card` and `issue` stay two optional fields.
- Any change to what happens to a Trello card.

## Flow

```
github.com (content.ts)          service worker (background.ts)       hub (index.ts)                  GitHub API
  button on issue / row  ──────►  {type:'context', source:github} ──►  GET /api/ext/issue?repo&number ─► GET /repos/o/r/issues/n
                                                                   ──►  GET /api/ext/targets
  dialog ◄──────────────────────  LaunchContext (issue, template, targets, memory)
  Lanzar ───────────────────────►  {type:'launch', …}  ──────────────►  POST /api/ext/launch {…, issue}
                                                                         ├─ read issue (first) ─────────► GET /repos/o/r/issues/n
                                                                         ├─ launchTask → tmux on the machine (rename instruction + prompt)
                                                                         └─ afterLaunch ─────────────────► POST …/assignees, POST …/comments
  toast + warnings ◄─────────────  ExtLaunchResult {…, github}
```

The panel's Settings call `GET/POST /api/github` and `POST /api/github/forget` with the password session. The token goes in once and never comes back.

## Decisions

### D1. A personal access token on the hub, not `gh` on the machines

- **Context.** The hub has to read an issue, assign it and comment on it. It runs in Docker with no `gh`, and the machines may have no `gh` or another account.
- **Decision.**
  - `GitHubService` (`server/src/github.ts`) mirrors `TrelloService`. It keeps a token in `dataDir/github.json` (0600, written tmp-then-rename), takes `fetch` by injection for tests, and throws `GitHubSetupError` (no token, 401) and `GitHubNotFoundError` (404).
  - It calls `https://api.github.com` with `Authorization: Bearer`, `Accept: application/vnd.github+json` and `X-GitHub-Api-Version: 2022-11-28`, and every call carries `AbortSignal.timeout(15_000)`.
  - `set(token)` checks the token with `GET /user` before writing it, and caches the login for the assignment.
- **Alternatives.** `gh` through the machine's shell ties the launch to that machine's login. A GitHub App is heavy for one owner.
- **Consequences.** The token's scope is the owner's to choose. «Ajustes › GitHub» says what it needs: a fine-grained token with «Issues: read and write», or a classic one with `repo`.

### D2. The launch request gains `issue`, beside `card`

- **Context.** The extension already installed in a browser sends `card`. #135 will move every launch from an origin onto its board.
- **Decision.**
  - `ExtLaunchRequest` gets `issue?: { repo: string; number: number }`, and `ExtLaunchResult` gets `github?: GitHubAfterLaunch` (`{ assigned: boolean; commented: boolean; warnings: string[] }`).
  - A request with both is refused with 400.
  - `launchFromRequest` reads the issue before the launch with `GitHubService.readForLaunch`, which rejects a pull request (400, nothing launched) and turns any other failure into a warning the launch carries on with. It then calls `GitHubService.afterLaunch`. The card is still read in parallel with the launch: a Trello card id cannot name anything but a card.
  - Reading first costs one GitHub request before the window opens. The dialog never offers a pull request, so the refusal only stops a request written by hand, but the spec refuses it and a task launched on the wrong item cannot be undone.
- **Alternatives.** A `source` union replacing `card` breaks the installed extension for no gain before #135.
- **Consequences.** The payload change is additive. Its producers (`background.ts`, the panel's `Trello.tsx`) and consumers (`index.ts`, `content.ts`) are audited in tasks.

### D3. Origin-neutral helpers, renamed rather than aliased

- **Decision.** `shared/worktree.ts` renames two helpers, and the rename instruction becomes origin-neutral:
  - `cardWorktreeName({ idShort, name, labels })` becomes `itemWorktreeName({ number, title, labels })`, and `cardWindowName` becomes `worktreeWindowName`.
  - `cardRenameInstruction(title)` becomes `renameInstruction(item)`, where `item` is `{ kind: 'trello' | 'github'; title }`. It says «esta tarjeta de Trello» or «este issue de GitHub», and «Sin el número de la tarjeta» or «del issue».
  - `launchTask`'s `opts.card` becomes `opts.item: Promise<{ kind; title } | null>`.
- **Decision.** The destination helpers and `commentText` move from `shared/trello.ts` to a new `shared/launch.ts`. `shared/trello.ts` keeps only the Trello parts (template, Doing list), and a new `shared/github.ts` holds:
  - the GitHub template's default and rendering (`{url}`, `{title}`, `{number}`, `{repo}`);
  - the checks of a repository and a number (owner `^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$`, name `^[A-Za-z0-9._-]{1,100}$` but not `.` or `..`, number `^[1-9]\d{0,9}$`);
  - `issueFromPath(pathname)`, which the content script uses.
- **Consequences.** Every caller (the panel's `Trello.tsx`, the extension's `logic.ts` and `content.ts`, `tasks.ts`, `index.ts`) changes in the same commit, with no alias left behind (mandatory steps: size is not a reason to keep the old one).

### D4. What the hub does to an issue: assign and comment

- **Decision.** `afterLaunch` makes two calls:
  - `POST /repos/{o}/{r}/issues/{n}/assignees` with the cached login. GitHub answers 201 even when it ignores an assignee it cannot assign, so the hub reads `assignees` in the answer, and a missing login is a warning.
  - `POST …/comments` with `issueCommentText` (`shared/github.ts`): «🤖 Lanzada con twb · ventana «…»». Unlike a card's comment, it names neither the machine nor the space: an issue of a public repository is read by anyone, and the owner's machine names must not reach it (review R2-02).
  
  Every failure is a warning, as with a card.
- **Read.** `GET /repos/{o}/{r}/issues/{n}` is refused when the answer has `pull_request`. The hub keeps `number`, `title`, `html_url`, `labels[].name` and `state` (`GitHubIssue`).

### D5. One content script, one adapter per site

- **Decision.** The manifest matches `https://trello.com/*` and `https://github.com/*` with one `content.js`. `content.ts` keeps the dialog and picks an adapter by `location.hostname`:
  - **The Trello adapter** is today's card decoration.
  - **The GitHub adapter** finds an issue by URL, never by GitHub's class names: `issueFromPath` on `location.pathname`, and on the `href` of each link in the list. On an issue's page it puts the button beside the title (`[data-testid="issue-title"]`, else the first `h1` of the main content), or floating at the top right when neither is found. In the list it adds the button to the row that holds a link to `/{owner}/{repo}/issues/{n}`. Links to `/pull/` never match.
  - **Both adapters** are rescanned by the existing `MutationObserver` timer, which also catches GitHub's client-side navigation.
- **Decision.** The service worker's `context` request carries `source: { kind: 'trello'; cardId } | { kind: 'github'; repo; number }`. The memory of choices is keyed by place, `trello:<boardId>` or `github:<owner>/<repo>`, in a field `places` that replaces `boards`. No migration is needed: the renamed extension gets a new id and starts with empty storage (D7).
- **Decision.** The key capture of the open dialog (`keydown`, `keypress` and `keyup` stopped on `document` in the capture phase) is the same on both sites. GitHub's shortcuts listen to `keydown` on `document`, so this covers them.
- **Alternatives.** Two content scripts duplicate the dialog, or share it through a chunk, which content scripts cannot load (layer standards). Selectors of GitHub's own classes break on each redesign.

### D6. «Ajustes»: GitHub and Extensión sections

- **Decision.** The settings list changes:
  - It gets «GitHub» (`web/src/components/GitHub.tsx`: account, user, template) and «Extensión» (`web/src/components/Extension.tsx`, the renamed `ExtToken.tsx`: token and machines, and the notice to load the new folder once).
  - «Trello» keeps `TrelloAccountSettings` only.
  - The GitHub template is the hub setting `githubPromptTemplate`, sanitised like `trelloPromptTemplate`.
  - The header's Trello drawer is unchanged; #135 replaces it.

### D7. A full rename to `browser-extension`, with a one-time reload in Chrome

- **Context.** Chrome loads an unpacked extension by path and derives its id from that path. A new folder means a new extension for Chrome, with empty `chrome.storage.local`.
- **Decision.** The rename covers every place the old name appears:
  - `git mv trello-extension browser-extension`, with the package name `browser-extension` and the layer `browser-extension` in `.claude/ka.json`, followed by `ka sync`.
  - The standards file becomes `docs/dev-standards/browser-extension-standards.md`, and `AGENTS.md`, `.dependency-cruiser.cjs`, `package.json` (`boundaries`), `pnpm-workspace.yaml`, `openspec/config.yaml`, `release.yml` and `deploy.yml` follow.
  - The release asset becomes `twb-browser-extension-vX.Y.Z.zip`, and the manifest's name becomes «twb», with a description that names Trello and GitHub. The texts the owner reads call it «la extensión de twb».
- **Consequences.** On each machine the owner removes the old extension, loads the new folder, and enters the hub URL and a token in its options. The old token stays valid. The panel says so in «Ajustes › Extensión», and the kit says it once.

### D8. Kit and hub migrate the old name in place

- **Kit (`install.sh`).**
  - The options become `--browser-extension` and `--no-browser-extension`, the config file `~/.config/tmux-web-bridge/browser-extension`, and the folder `~/.local/share/tmux-web-bridge/browser-extension`.
  - When the old config file `trello-extension` exists and the new one does not, the script writes the new one and removes the old one. It then downloads into the new folder, leaves the old folder, and prints the one-time notice.
  - The folder guard accepts only `/*/browser-extension`.
- **Hub (`kit.ts`).**
  - `trelloScript` becomes `browserExtensionScript`. It refuses a kit whose `install.sh` lacks `--browser-extension)` with «El kit de esta máquina es anterior a la extensión de twb: actualízalo antes» and prints `TWB_BROWSER_EXTENSION_DIR=`.
  - `kitScript` passes `--browser-extension` with the same check, and prints `TWB_BROWSER_EXTENSION_DIR=` too when it is on. That way the hub learns the new folder of a migrated machine on its next update and stores it in `HubSettings.browserExtension`.
- **Hub settings.**
  - `SettingsStore` reads `browserExtension ?? trelloExtension` (each value through the same sanitiser) and saves only `browserExtension`.
  - The tree action `{ op: 'trelloExtension' }` becomes `{ op: 'browserExtension' }`. It is read-only for `READ_ONLY_OPS` as before.
- **Consequences.** These are stored data and a format on machines (mandatory steps: external dependency), so each gets its migration, tested in `settings.test.ts` and `scripts/test-kit-update.sh`.

### D9. Wiring change: boot smoke test

`index.ts` instantiates `GitHubService` and declares new routes, which makes it a composition-root change. The tasks include a boot smoke test: start the hub, wait for its ready log line, stop it.

### D10. A fixed extension id through the manifest's `key`

- **Context.** Chrome derives an unpacked extension's id from its folder's path. Removing an extension deletes its `chrome.storage.local` whatever its id, so a fixed id does not keep the options across a folder move. What it gives is an id that is the same on every machine and in every folder.
- **Decision.**
  - `static/manifest.json` gets a `key`: the base64 public key (SubjectPublicKeyInfo, DER) of an RSA 2048 key generated once with `openssl`.
  - The private key is not kept anywhere. An unpacked extension needs only the public one, and the repository is public.
  - `build.mjs` copies the key into `dist/manifest.json` unchanged.
- **Consequences.**
  - Chrome refuses to load a second folder with the same id. An old copy of this version has to be removed before another folder is loaded, which matches the migration's steps.
  - The id is checked in Chrome by loading the build from two folders in turn: it must be the same.

## Risks / Trade-offs

- **GitHub changes its issue pages, and the buttons stop showing.** Mitigation: detection by URL and links, a floating fallback on an issue's page, and a manual check in Chrome against a local hub (layer standards).
- **A copy of the extension is still loaded from another folder, and Chrome refuses the new one** (same id, D10). Mitigation: the migration's steps remove the old one first, and Chrome's own error names the clash.
- **The owner forgets to reload the extension on a machine, and the old one keeps working against the new hub.** Its `card` launches still work, because the change is additive (D2). The panel and the kit say how to move.
- **A classic token with `repo` can do far more than issues.** Mitigation: «Ajustes › GitHub» recommends a fine-grained token limited to «Issues», and the token never leaves `github.json`.
- **The assignment is ignored silently when the token's user cannot be assigned.** Mitigation: the answer is checked, and that case is a warning (D4).
- **Rolling back to an older hub.** The older hub reads no `trelloExtension` from a `settings.json` this version saved, so its machine list for the extension comes back empty and is turned on again by hand. This is accepted.

## Migration Plan

1. Merge and deploy the hub. `settings.json` migrates when it is read.
2. Update each machine's kit from the panel. A machine with the old extension migrates and gets the new folder.
3. On each machine with Chrome: remove «Trello → twb», «Cargar descomprimida» the `browser-extension` folder, and fill in its options (hub URL and token).
4. Add a GitHub token in «Ajustes › GitHub».
