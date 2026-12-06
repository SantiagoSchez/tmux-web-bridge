# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/134-soportar-issues-de-github-y-renombrar-extension` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches: `server/src/trello.test.ts`, `ext.test.ts`, `settings.test.ts`, `kit.test.ts`, `trello-extension/src/logic.test.ts` and `scripts/test-kit-update.sh`. Write one line per module, «tests up to date» or «tests updated/added in this change», and update the ones that name `cardWorktreeName`, `cardWindowName`, `cardRenameInstruction`, `trelloExtension` or the old folder, before the groups below change the code
  - `server/src/trello.test.ts`: tests up to date (Trello's behaviour does not change).
  - `server/src/ext.test.ts`: tests updated in this change (renamed name helpers and rename instruction, issue launches; group 4 and 5).
  - `server/src/settings.test.ts`: tests updated in this change (`trelloExtension` migrates to `browserExtension`, `githubPromptTemplate`; groups 5 and 6).
  - `server/src/kit.test.ts`: tests updated in this change (`browserExtensionScript`, the `--browser-extension` flag; group 6).
  - `trello-extension/src/logic.test.ts`: tests updated in this change (helpers moved to `shared/launch.ts`, renamed; group 4).
  - `scripts/test-kit-update.sh`: tests updated in this change (new zip, folder, flag and migration; group 6).

## 3. Rename the extension to `browser-extension` (D7)

- [x] 3.1 Move `trello-extension/` to `browser-extension/` with `git mv`. Rename the workspace package to `browser-extension` in its `package.json` and in `pnpm-workspace.yaml`, then run `pnpm install`. Verify that `pnpm --filter browser-extension test` passes
- [x] 3.2 Rename the layer in `.claude/ka.json` (name, paths, standards, the commands' filter, the changelog scope), then run `ka sync`. Verify that `.claude/rules/ka-mandatory-steps.md` and `docs/dev-standards/ka.md` name `browser-extension`
- [x] 3.3 Rename `docs/dev-standards/trello-extension-standards.md` to `browser-extension-standards.md`, and update its row in `AGENTS.md`, `openspec/config.yaml`, `.dependency-cruiser.cjs` (`LAYERS`), the `boundaries` script of `package.json`, and `release.yml` and `deploy.yml`. The zip becomes `twb-browser-extension-$TAG.zip`. Verify that `pnpm boundaries` and `ka docs-check` pass
- [x] 3.4 Set the manifest's name to «twb» with a description that names Trello and GitHub. Change the toolbar titles, the options page and the messages from «Trello → twb» and «extensión de Trello» to «la extensión de twb», and `web/src/components/Activity.tsx` («desde la extensión de Trello»). Verify by building with `pnpm --filter browser-extension build` and reading `dist/manifest.json`
- [x] 3.5 Fix the extension's id (D10):
  - Generate an RSA 2048 key with `openssl` in the scratchpad.
  - Put its base64 DER public key in the `key` of `static/manifest.json`, and delete the private key without committing it.
  - Verify in a headless Chrome that the build loaded from two different folders, one after the other, gets the same id.
- [x] 3.6 Confirm that `grep -rn "trello-extension" --exclude-dir=node_modules --exclude-dir=archive .` lists only the migration code of group 6 still to come (`server/src/kit.ts`, `settings.test.ts`, `kit.test.ts`, `host-kit/install.sh`, `scripts/test-kit-update.sh`, `shared/types.ts`, `host-kit-standards.md`), `web/src/components/ExtToken.tsx` of group 7, `CHANGELOG.md` and the archived changes
- [x] 3.7 Commit the group with `/ka:commit` once `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. Origin-neutral helpers in `shared/` (D3)

- [x] 4.1 Write failing tests for `itemWorktreeName` and `worktreeWindowName`: an issue labelled «bug» gives `bugfix/42-…`, no labels give `feature/…`, and the 64-character limit holds. Write them for `renameInstruction` too: the Trello and GitHub wording, a title with control characters, a title over 200 characters. Then rename `cardWorktreeName`, `cardWindowName` and `cardRenameInstruction` and make the tests pass
- [x] 4.2 Write failing tests for `shared/github.ts`:
  - the template's rendering, with `{url}`, `{title}`, `{number}` and `{repo}`, leaving other text as it is;
  - the repository and number checks, refusing `acme/../admin`, `-acme/shop`, `0` and a number of 11 digits;
  - `issueFromPath` (`/acme/shop/issues/42` matches; `/acme/shop/pull/43` and `/acme/shop/issues` do not).
  
  Then implement them
- [x] 4.3 Move the destination helpers and `commentText` from `shared/trello.ts` to `shared/launch.ts`. Update every importer (`web/src/components/Trello.tsx`, `browser-extension/src/logic.ts`, `server/src/trello.ts`) with no re-export left behind, and verify that the moved tests in `logic.test.ts` pass
- [x] 4.4 Commit the group with `/ka:commit` once the server and browser-extension tests and typechecks pass, and `pnpm --filter web typecheck` passes

## 5. GitHub on the hub (D1, D2, D4, D9)

- [x] 5.1 Write failing tests in `server/src/github.test.ts` with a fake `fetch` (a true boundary), then implement `GitHubService`:
  - `set` checks the token with `/user` before writing `github.json` (0600) and keeps the earlier token when GitHub answers 401;
  - `forget`;
  - `issue` refuses a pull request and maps a 404;
  - `afterLaunch` assigns and comments, and turns an ignored assignee and each failed call into warnings;
  - every call sends the timeout signal
- [x] 5.2 Add the hub setting `githubPromptTemplate` (default «Haz el issue {url}», sanitised like the Trello one) with a test in `settings.test.ts`
- [x] 5.3 Write failing tests in `github.test.ts` for the request parsing the routes use (a malformed repository or number is refused without calling GitHub; a pull request and no account give the errors that answer 400 and 409 with `setup: true`), then implement the routes `GET /api/ext/github` and `GET /api/ext/issue` as thin handlers over it. Check them with `curl` against a local hub: no token gives 401, a malformed repository 400, a pull request 400, no account 409 with `setup: true`
- [x] 5.4 Write failing tests in `ext.test.ts` and `github.test.ts`, then extend `launchTask` and `launchFromRequest` with `issue` (the request's checks live in a module function the route calls, so they are tested there):
  - both `card` and `issue` give 400;
  - the issue is read (in parallel at first; before the launch since group 9b), and the typed text starts with the GitHub rename instruction;
  - an unreadable issue launches with the prompt alone and a warning;
  - `github` in the result
- [x] 5.5 Add the panel routes `GET/POST /api/github` and `POST /api/github/forget`. Generalise `trelloError` so a `GitHubSetupError` also answers 409 with `setup: true`. Verify with tests that the token is never in an answer
- [x] 5.6 Boot smoke test: start the hub in development, wait for its ready log line, and stop it
- [x] 5.7 Document `/api/ext/github`, `/api/ext/issue` and the `issue` field of `/api/ext/launch` in the API table of `README.md` (renamed «API de la extensión de twb»), and the GitHub account in its security section
- [x] 5.8 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. Kit and hub settings migration (D8)

- [x] 6.1 Write a failing test in `settings.test.ts`: a `settings.json` with `trelloExtension` loads as `browserExtension`, and is saved without `trelloExtension`. Then rename the setting and the `ActionOp` `trelloExtension` to `browserExtension` across `server` and `web`
- [x] 6.2 Update `scripts/test-kit-update.sh` first so it fails:
  - the zip `twb-browser-extension-v$NEW.zip`;
  - the folder `browser-extension`;
  - a kit with the old config file migrates, leaves the old folder and prints the notice once;
  - a kit without `--browser-extension` is refused with the new message;
  - `TWB_BROWSER_EXTENSION_DIR=` after an update with it on.
  
  Then change `host-kit/install.sh` and `server/src/kit.ts` (`browserExtensionScript`, `kitScript`). Make the hub store the folder that a kit update reports. Verify that `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh` passes, run only with the test's isolated tmux, never the real server
- [x] 6.3 Commit the group with `/ka:commit` once the host-kit and server tests and the server typecheck pass

## 7. The panel's settings (D6)

- [x] 7.1 Add «Ajustes › GitHub» (`web/src/components/GitHub.tsx`): the token field, the user or the error, forgetting the account, the template with its placeholders, and what the token needs
- [x] 7.2 Rename `ExtToken.tsx` to `Extension.tsx` and make it an «Extensión» section: the token, the machines, and the notice to load the new folder once and fill in the options. Leave «Ajustes › Trello» with the account and its template only
- [x] 7.3 Check in the panel against a local hub, isolated as in the project's testing notes (its own data dir and tmux socket): the three sections show, a valid token shows its user, and an invalid token shows GitHub's refusal and keeps the earlier one
- [x] 7.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 8. The extension on github.com (D5)

- [x] 8.1 Add `https://github.com/*` to the content script's matches. Make the service worker's `context` take `source`, and key the memory by place (`places`, `trello:<board>` or `github:<owner>/<repo>`). Test the key logic in `logic.test.ts`
- [x] 8.2 Split `content.ts` into the dialog and one adapter per site: the Trello one, as today, and the GitHub one, with the button beside an issue's title (floating when there is no title) and on hover in each list row whose link is an issue. Show `github.warnings` and the assignment in the toast
- [x] 8.3 Check in a headless Chrome against a local hub (build with `TWB_EXTRA_HOSTS`, as in the layer's testing standards). On a public repository's issue page and its issue list, the button opens the dialog with the issue. A pull request has no button. `s`, `c`, `g`, `i`, `/` and `?` are typed into the prompt and Escape closes. A Trello card still launches
- [x] 8.4 Update `browser-extension/README.md`: the name, GitHub, and moving from the Trello extension
- [x] 8.5 Commit the group with `/ka:commit` once `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` pass

## 9. Payload audit

- [x] 9.1 List every producer and consumer of `ExtLaunchRequest`, `ExtLaunchResult`, `HubSettings` (`browserExtension`, `githubPromptTemplate`) and `ActionOp` (`browserExtension`) with `findReferences`, and confirm each one is updated: `background.ts`, `content.ts`, `Trello.tsx`, `Extension.tsx`, `index.ts`, `actions.ts`, `settings.ts`, `kit.ts`. Write the list in this task
  - The LSP server did not start in this worktree (it finds no TypeScript installation), so the references were listed with `grep` over `server/src`, `web/src`, `browser-extension/src` and `shared`.
  - `ExtLaunchRequest`: produced by `browser-extension/src/background.ts` (`launch`, with `card` or `issue` from `LaunchItem.ref`), `browser-extension/src/content.ts` (the form), `web/src/components/Trello.tsx` (`card`), `server/src/scheduled.ts` and `server/src/automations.ts` (neither); consumed by `server/src/index.ts` (`launchFromRequest`, which checks it with `launchItem` of `server/src/tasks.ts`, and `launchOnHost`) and `server/src/tasks.ts` (`launchTask`). Updated.
  - `ExtLaunchResult`: produced by `server/src/tasks.ts` and completed in `server/src/index.ts` (`trello`, `github`); consumed by `browser-extension/src/content.ts` (the toast shows the assignment and `github.warnings`), `web/src/components/Trello.tsx` (cards only), `web/src/components/Dialogs.tsx` (no item), `server/src/trello.ts`, `server/src/github.ts` and `shared/launch.ts` (`hostName`, `space`, `windowName`). Updated.
  - `HubSettings.browserExtension`: produced by `server/src/settings.ts` (read from `trelloExtension` once, set by `setBrowserExtension`), through `server/src/index.ts` (`machineFolders`) and `server/src/actions.ts` (`browserExtension` op and `updateKit`); consumed by `web/src/components/Extension.tsx`. Updated.
  - `HubSettings.githubPromptTemplate`: produced by `server/src/settings.ts` (default and `update`) and `web/src/components/GitHub.tsx` (`hub.send`); consumed by `server/src/index.ts` (`/api/ext/issue`). Updated.
  - `ActionOp` `browserExtension`: produced by `web/src/components/Extension.tsx`; consumed by `server/src/actions.ts` (`runAction`, `READ_ONLY_OPS`) and `server/src/kit.ts` (`setBrowserExtension`, `browserExtensionScript`). Updated.

## 9b. Refuse a launch on a pull request (adversarial review R1-01)

- [x] 9b.1 Write a failing test in `server/src/github.test.ts`: `readForLaunch` rejects a pull request with an error `workItemError` answers 400, without a setup flag; it resolves with the issue when GitHub gives it, and with `{ error }` when GitHub fails or does not have it
- [x] 9b.2 Rename `GitHubService.readIssue` to `readForLaunch`, which rethrows a pull request (`GitHubPullRequestError`) and turns any other failure into `{ error }`, and await it in `launchFromRequest` (`server/src/index.ts`) before `launchTask`, so a pull request launches nothing
- [x] 9b.3 Check by hand against an isolated hub with a fake GitHub that a launch on a pull request answers 400 and opens no window
- [x] 9b.4 Commit the group with `/ka:commit`

## 9c. Review round 1 fixes (R2-01, R2-02)

- [x] 9c.1 Write a failing test in `server/src/github.test.ts`: the comment `afterLaunch` posts on an issue is «🤖 Lanzada con twb · ventana «…»» and names neither the machine nor the space (R2-02)
- [x] 9c.2 Add `issueCommentText` to `shared/github.ts`, use it in `GitHubService.afterLaunch`, and say in `commentText` (`shared/launch.ts`) that it is the card's comment
- [x] 9c.3 Update the issue's comment in the root `README.md` and `browser-extension/README.md`, and say that without the panel's GitHub account the dialog points to «Ajustes › GitHub» (R2-01: the fix is in the panel, not in the extension's options)
- [x] 9c.4 Commit the group with `/ka:commit`

## 10. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 10.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck`, and `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh`. Verify that all pass
- [x] 10.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable

## 11. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 11.1 Run `/ka:update-docs`: the server standards (the GitHub service and its routes, `browserExtension`), the browser-extension standards (GitHub, the adapters, «never talks to GitHub»), and the host-kit standards (the option and the folder)
- [x] 11.2 Add a changelog entry with `/ka:changelog` (API, settings migration, kit option, release asset, user-visible flow)
- [x] 11.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 12. Review loop

<!-- ka-step: 6 -->

- [x] 12.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 12.2 Run `/ka:adversarial-review github-issues-browser-extension`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts
- [x] 12.3 Open the pull request with `/ka:commit --pr`
- [x] 12.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`

## 13. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 13.1 Run `/ka:update-features github-issues-browser-extension` for `github-issue-launch`, `browser-extension`, `trello-card-launch` and `worktree-base`
- [x] 13.2 Run `ka features-check --strict` and verify that it exits 0
- [x] 13.3 Commit the catalogue with `/ka:commit`

## 14. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 14.1 The project has no E2E suite, so this step does not apply

## 15. Human review

<!-- ka-step: 9 -->

- [x] 15.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good
  - The owner takes the pull request as good without a manual review (2026-12-06). The check in a real Chrome with a real machine is left for after the merge.

## 16. features-check before the archive

<!-- ka-step: 10 -->

- [x] 16.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #134, and to remove the worktree.
- Remind the owner to update each machine's kit, load the `browser-extension` folder in Chrome once and fill in its options.
