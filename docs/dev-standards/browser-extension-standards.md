# browser-extension standards

The conventions of the `browser-extension` layer (browser-extension/**). The principles in [base-standards.md](base-standards.md) apply first; this document adds what is specific to this layer. Keep it short and concrete: a rule here is something a reviewer can check, and something the code does not already show. What the manifests, the directory tree or the linter say is left out, where it cannot go stale.

## Stack

- A Chrome extension, Manifest V3 (`static/manifest.json`): a content script on `https://trello.com/*` and `https://github.com/*`, another (`panel`) on the panel's origin registered at run time, a service worker and an options page. It talks to the kit's native messaging helper (`host-kit/twb-native-host.sh`, host `tmux_web_bridge.host`). No runtime dependencies.
- Vite through `scripts/build.mjs`: one self-contained IIFE per entry (`content`, `panel`, `background`, `options`), target `chrome120`, not minified, into `dist/`. Content scripts cannot load modules, so the entries must not share chunks.
- Tests with `node:test` and `node:assert/strict`, run by `tsx`.
- A pnpm workspace package (`browser-extension`). It is not deployed: it is built by hand or by `.github/workflows/release.yml` on each release tag, and loaded unpacked in `chrome://extensions`.

## Structure

- The hub side lives in the server layer: the routes and their auth hook in `server/src/index.ts`, the access tokens in `server/src/access-tokens.ts` (scoped to `/api/ext/*` and the status route by `bearerScope()` of `server/src/auth.ts`, the permission by `accessVerdict()`), the «Tareas» board that takes the extension's tasks in `server/src/board.ts` (which launches them with `server/src/tasks.ts`), Trello in `server/src/trello.ts`, GitHub in `server/src/github.ts`. The API is documented in the root `README.md` («API de la extensión de twb») and the extension in `browser-extension/README.md`.

## Boundaries

- What other layers this one may import lives in [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs), run by the `boundaries` check of `.claude/ka.json` (`pnpm boundaries`): `/ka:review-pr` leaves it to the tool.
- Inside the layer no boundary is declared: `browser-extension/src/` is one flat folder.

## Conventions

- **One version for hub and extension.** `static/manifest.json` carries `"version": "0.0.0"`; `build.mjs` writes the repo's `VERSION` into `dist/manifest.json`. The extension is released with the hub, and its zip is attached to the GitHub release of the same tag.
- **The API contract lives in `shared/types.ts`.** Request and response shapes of `/api/ext/*` are `Ext*` (and `TrelloCardContext`, `GitHubIssueContext`) types there, used by the server and the extension alike. Shared imports in the extension omit the `.js` extension (`'../../shared/types'`), and type-only imports use `import type`.
- **The extension never talks to Trello or GitHub.** The hub holds the Trello key and token and the GitHub token: it reads the card or the issue, keeps its task on the board, moves the card to Doing or assigns the issue, and comments; the extension only calls the hub.
- **One adapter per site.** `content.ts` holds one `Adapter` per site (its page CSS and its `scan()`), picked by `location.hostname`; the dialog, the toast and the service worker are shared. The dialog opens on a `Source` (`trello` with the card id, `github` with the repository and number), which `logic.ts` turns into a `LaunchItem` with the task's `origin`.
- **The dialog adds a task to the board, it never launches one.** It posts to `/api/ext/tasks` with «A la cola» (`run: 'queue'`) or «Ejecutar ya» (`run: 'now'`, also Ctrl/Cmd+Enter), and offers only the machine's folders: a queued task may wait hours, and an open space may be gone by then. The notices of the answer come from `addedNotices` of `shared/board.ts`, the same as the panel's form.
- **GitHub issues are found by address.** The issue page and the links of the issue list are recognised by their path (`issueFromPath`, `issueFromHref`, `isIssueList`), never by GitHub's class names, which change with each redesign; a pull request's address matches none of them, so it gets no button. A `data-testid` is used only to place the button, and its absence puts the button floating.
- **Hub calls go through the service worker.** `content.ts` sends a typed `Request` with `ask<T>()` (`chrome.runtime.sendMessage`) and gets a `Reply<T>` (`{ ok: true, data }` or `{ ok: false, error, setup? }`); `background.ts` dispatches it in `handle()` and returns `true` from the listener to answer asynchronously. The options page's own connection checks (`checkHub`, `checkTrello`) are the one place that fetches the hub elsewhere.
- **Errors are Spanish sentences that say what to do.** A problem fixed in the options page (no URL or token, no host permission, a 401) is a `SetupError`, sent as `setup: true` so the dialog offers to open the options. A 404 from the hub means a hub older than the extension and says so. The hub's own `{ error }` body is shown as is.
- **The panel's pages get their content script at run time.** `background.ts` registers `panel.js` with `chrome.scripting.registerContentScripts` for `hubPattern(hubUrl)` when the extension is installed or updated, when the saved settings change and when a permission is added or removed, one change at a time (`syncPanelScript`); without the hub's permission it stays unregistered. A manifest cannot name the panel's origin, and `externally_connectable` refuses patterns for every host.
- **The page and `panel.js` talk with `window.postMessage`**, narrowed with the guards of `shared/local-folder.ts` (`isPanelToExt`, `isExtToPanel`), which the panel uses too. `panel.js` answers only messages whose `source` is its own window and whose origin is the page's, and announces with `ready` whether the helper answers, so the panel decides before a press.
- **The native messaging helper is reached from the service worker only**, with `chrome.runtime.sendNativeMessage` (one process per message), for requests whose `sender.origin` is the saved hub's origin (`reveal`), or the extension's own pages too (`helper`, the options' check). Its answer goes through `localRevealResult`; a missing host is a Spanish sentence that sends the owner to «Ajustes › Extensión».
- **Host permission only for the hub's origin, only on a user gesture.** The manifest declares `optional_host_permissions`; the options page requests `hubPattern(hubUrl)` on the save click, and `hub()` checks `chrome.permissions.contains` before each call. `TWB_EXTRA_HOSTS` at build time is only for headless tests.
- **Storage through `settings.ts`.** Only `chrome.storage.local`, under the keys `settings` and `memory`; the dialog's choices are remembered per place (`memory.places`, keyed `trello:<board>` or `github:<owner>/<repo>`: the machine, the folder's key and the last base branch, never a space) and the agent per machine and folder (`memory.agents`, keyed `<host>\t<folder key>`); every loader defaults each missing field, so data saved by an older version still loads.
- **What the hub launches comes from the hub.** The agents the dialog offers and the one it proposes come from `GET /api/ext/targets` (`ExtHostTargets.agent`, each machine's default agent), through `agentChoices` and `proposedAgent` of `logic.ts`; a hub whose targets carry no `agent` is older than agent choice, and the dialog offers only Claude Code with a note to update it rather than send an `agent` it would ignore.
- **DOM built with `el()`.** Elements are created with the `el()` helper in `content.ts` and filled with `textContent`; `innerHTML` is used only for the static `ICON` constant. The dialog's markup and CSS stay inside the shadow root; the page gets only the launch buttons' CSS.
- **The open dialog keeps every key event from the page.** Trello's and GitHub's shortcuts listen to `keypress` and `keyup` on `document`, besides `keydown`, and see the shadow root's host `div` as the target, not a text field. While the dialog is open, `content.ts` stops all three on `document` in the capture phase, and answers its own keys (Escape, Ctrl/Cmd+Enter) in that `keydown` listener: an element inside the dialog never receives a key event. A review of a change to the dialog's keys asks which key events still reach the page.
- **Scanning is idempotent.** A `MutationObserver` schedules the adapter's `scan()` with a timer (not `requestAnimationFrame`, which stalls in background tabs, and the timer also catches GitHub's navigation inside the page). `scan()` skips a card or a row that already has its button, and moves or removes the issue page's button when the address or the title changes.
- **Updates are announced, not applied.** When the kit has put a newer `manifest.json` on disk, the service worker shows a `↑` badge and the dialog and options point to `chrome://extensions`. The extension never reloads itself.
- **CSS as strings on the site's tokens.** The styles live in `src/styles.ts` as strings: `TRELLO_PAGE_CSS` for the card button, on Trello's `--ds-*` tokens; `GITHUB_PAGE_CSS` for the issue buttons, on GitHub's Primer tokens (`--fgColor-*`, `--bgColor-*`, `--borderColor-*`); `DIALOG_CSS` for the shadow root, on Trello's tokens. Every token has a light-theme fallback.
- **Languages.** Code, identifiers and comments in English; UI strings, error messages and the extension's README in Spanish (Spain, «tú»).

## Forbidden patterns

- Calling the Trello or GitHub API, or storing their credentials, in the extension: add what is needed to the hub's `/api/ext/*` instead.
- Fetching the hub from `content.ts`: add a `Request` variant and handle it in `background.ts`.
- Declaring the hub or wide hosts in the manifest's `host_permissions`: request the hub's origin at runtime with `chrome.permissions.request`.
- Redeclaring an `/api/ext/*` payload in `src/types.ts`: define or extend the `Ext*` type in `shared/types.ts` and re-export it.
- Copying logic the panel also uses (templates, Doing list, issue addresses, folders, task origins, the notices of an added task, worktree names) into the extension: put it in `shared/trello.ts`, `shared/github.ts`, `shared/launch.ts`, `shared/board.ts` or `shared/worktree.ts` and re-export it from `logic.ts`.
- Recognising a GitHub issue by GitHub's class names: use its address.
- Using `chrome.*` or the DOM in `logic.ts`: it must stay importable from Node so its tests run.
- `innerHTML`, `insertAdjacentHTML` or `outerHTML` with card or hub data: build nodes with `el()` and `textContent`.
- Setting the version in `static/manifest.json` or `package.json`: bump `VERSION` in a release.
- `chrome.runtime.reload()` to apply an update: in tests it left the extension disabled.
- `localStorage` or `chrome.storage.sync` for the extension's state: use `chrome.storage.local` through `settings.ts` (to confirm that `sync` is excluded on purpose).

## Testing

- The levels this layer tests at and where each kind of test lives, following [testing-standards.md](testing-standards.md).
- The test, typecheck and lint commands are configured in `.claude/ka.json` and listed in the «Run tests, typecheck and lint» step of [the mandatory steps](../../.claude/rules/ka-mandatory-steps.md); never copy them here, where they would go stale.
- Unit tests live next to the code as `src/*.test.ts` and cover the browser-free logic of `logic.ts`, including the `shared/trello.ts`, `shared/github.ts`, `shared/launch.ts`, `shared/board.ts` and `shared/worktree.ts` functions it re-exports, with no mocks.
- The hub side of `/api/ext/*` is tested in the server layer: the token and the targets in `server/src/ext.test.ts`, the tasks it adds in `server/src/board.test.ts`.
- `content.ts`, `panel.ts`, `background.ts` and `options.ts` have no automated tests in the repo: a change to them is checked in Chrome against a local hub, building with `TWB_EXTRA_HOSTS` for a headless browser (to confirm the expected level for UI changes). A change that reaches the native messaging helper is checked with Chrome on a profile of its own (`--user-data-dir`), whose `NativeMessagingHosts` folder holds the helper's manifest (Chrome reads it there for that profile), and a fake `xdg-open` first on the browser's `PATH`.
- The `release` workflow runs typecheck, tests and build again on every release tag before it attaches the zip.

## Common workflows

- **A new field or route in `/api/ext/*`** (one commit for both sides): the `Ext*` type in `shared/types.ts`; the route in `server/src/index.ts` and its logic in `server/src/board.ts`, `server/src/tasks.ts`, `server/src/trello.ts` or `server/src/github.ts`; a test in `server/src/ext.test.ts` or `server/src/board.test.ts`; the extension's use in `src/background.ts` (and `src/content.ts` or `src/types.ts`); the API table in the root `README.md`; a changelog entry. New request fields stay optional so an older extension keeps working with the new hub (to confirm).
- **A new message between the panel and the extension:** its variant in `PanelToExt` or `ExtToPanel` of `shared/types.ts` and its guard in `shared/local-folder.ts` (tested from `server/src/local-folder.test.ts`), its handling in `src/panel.ts` and, when it reaches the service worker or the helper, a `Request` variant, its `case` in `handle()` and the helper's `case` in `host-kit/twb-native-host.sh` with its check in `scripts/test-native-host.sh`; the panel's side in `web/src/localFolder.ts`.
- **A new message between the dialog and the service worker:** a variant of `Request` in `src/types.ts`, its `case` in `handle()` in `src/background.ts`, and the `ask<T>()` call in `src/content.ts` (or `chrome.runtime.sendMessage` in `src/options.ts`).
- **A new option:** the field in `Settings` (`src/types.ts`), its default in `DEFAULTS` and `loadSettings()` (`src/settings.ts`), `FIELDS` in `src/options.ts`, and the input in `static/options.html` (styles in `static/options.css`).
- **Dialog logic shared with the panel:** the function in `shared/trello.ts`, `shared/github.ts`, `shared/launch.ts`, `shared/board.ts` or `shared/worktree.ts`, re-exported from `src/logic.ts`, tested in `src/logic.test.ts`; the panel's `web/src/components/TaskForm.tsx` or `TaskExplorer.tsx` imports the same function.
- **A manifest change** (permission, match, icon): `static/manifest.json` (and `static/icons/`); `build.mjs` overrides `version` and appends `TWB_EXTRA_HOSTS` to `host_permissions`. After building, reload the extension by hand in `chrome://extensions`, and remind the user to do the same.
- **Shipping:** the extension never deploys with the hub: after any change, rebuild the extension, reload it by hand in `chrome://extensions`, and remind the user to do the same. The release tag starts the `release` workflow, which attaches `twb-browser-extension-vX.Y.Z.zip` to the GitHub release and publishes it only once the zip is there, because kits with the extension turned on download it when they update.
