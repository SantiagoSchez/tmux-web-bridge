# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/222-tokens-de-acceso-bajo-demanda-lectura-o-escritura-y` from `origin/master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`server/src/bearer-token.test.ts`, `auth.test.ts`, `status.test.ts`, `ext.test.ts`, `board.test.ts`, `board-rules.test.ts`, `settings-sections.test.ts`, `launch-agents.test.ts`, `browser-extension/src/logic.test.ts`, `stream-deck-plugin/src/poll.test.ts` and `keys.test.ts`), confirm they describe the intended behaviour, and write one line per module here: «tests up to date» or «tests updated/added in this change»
  - `server/src/bearer-token.test.ts`: deleted in this change (group 4); its cases (hash only, mode 0600, restart, revoke) move to the new `server/src/access-tokens.test.ts` (group 3).
  - `server/src/auth.test.ts`: tests updated in this change (group 4): the status and extension scope tests expect `'status'` and `'ext'` and name `/api/status-token` and `/api/ext-token`; `accessNeeded` and the hook's decision are added. No test covers the `onRequest` hook today.
  - `server/src/status.test.ts`: tests up to date (`hubStatus` does not change).
  - `server/src/ext.test.ts`: tests updated/added in this change (group 5): the email's rename instruction, `withInstructions` and `launchTask` cases.
  - `server/src/board.test.ts`: tests updated/added in this change (group 5): the email origin's parsing, refusals, deduplication, launch without accounts, done and persistence.
  - `server/src/board-rules.test.ts`: tests updated/added in this change (group 5): `taskKey`, `openTaskOf` and `duplicateError` for an email.
  - `server/src/settings-sections.test.ts`: tests updated/added in this change (group 6): «Conectores» ends with `tokens`, and no `status` section.
  - `server/src/launch-agents.test.ts`: tests up to date (agents' memory, no origin or token).
  - `browser-extension/src/logic.test.ts`: tests updated/added in this change (group 7): the 401 text names «Ajustes › Tokens de acceso», a 403 `read-only` is not an older hub, and the options page's read-only warning.
  - `stream-deck-plugin/src/poll.test.ts`, `keys.test.ts` and `poller.test.ts`: tests up to date (a 401 is still «Token no válido»; the hints are in `ui/*.html`, which no test reads).

## 3. The access token store

- [x] 3.1 Delegate this group to `ka-developer`: layer server (new `server/src/access-tokens.ts` and `server/src/access-tokens.test.ts`, `shared/types.ts`), tasks 3.2 to 3.5, `design.md` (D1, D3, D4, D5) and the spec delta of `access-tokens` (requirements «The owner makes named tokens with a permission», «Each token is revoked on its own», «Each token shows when it was last used», «The hub keeps only each token's hash», «The single tokens of earlier releases move into the list»)
- [x] 3.2 `AccessTokenStore.make` and `list`: a `twbt_` token returned once, the name trimmed and checked (empty, over 60 characters, a duplicate ignoring case, a 21st token: each a Spanish error), and the list without hashes; tests seen failing first
- [x] 3.3 `check` and `revoke`: a match through `timingSafeEqual` over every hash, a revoked or unknown token refused, the others untouched; `lastUsedAt` saved at most once an hour per token with an injected clock; tests seen failing first
- [x] 3.4 The file: `access-tokens.json` in mode 0600 written through a temporary file and `renameSync`, nothing but hashes in it, and a hub restart reading it back; tests seen failing first
- [x] 3.5 The migration: `ext-token.json` becomes «Extensión de Chrome» (write) and `status-token.json` «Ruta de estado» (read) with their hash and date, the old files are removed, a second start adds nothing, a crash between the write and the removal adds no duplicate, and an unreadable old file is skipped with a warning; tests seen failing first
  - `server/src/access-tokens.ts` and 12 tests in `server/src/access-tokens.test.ts`, all seen failing against a skeleton that threw, then four mutations (saving on every check, not noting what was saved, no check of an already listed hash, `>=` for the hour) each failed its test. An unreadable `access-tokens.json` starts empty with a warning and migrates nothing, so the old files stay until it reads. `AccessLevel` and `AccessToken` in `shared/types.ts`. Server 1593 pass, typecheck clean.
- [x] 3.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. Authentication and routes in the hub

- [x] 4.1 Delegate this group to `ka-developer`: layer server (`server/src/auth.ts`, `server/src/index.ts`, `server/src/status.ts` and their tests; delete `server/src/bearer-token.ts` and its test), tasks 4.2 to 4.5, `design.md` (D1, D2, D11) and the spec deltas of `access-tokens` (requirements «A new token comes with what its client needs», «A read-only token opens the status route and the extension's reads», «A read-write token opens the extension's writes too», «An access token opens nothing of the panel») and `status-api`
- [x] 4.2 `bearerScope` answers `'access'` for `GET /api/status` and every `/api/ext/` path, and `accessNeeded(method)` answers `read` for `GET` and `HEAD`, `write` otherwise; `server/src/auth.test.ts` updated first and seen failing
  - The two scope tests renamed and pointed at `/api/tokens`; `accessNeeded` and the pure `accessVerdict(entry, method)` tested, seen failing on the import and then against four mutations.
- [x] 4.3 The `onRequest` hook checks the access store: 401 `{ error: 'Token inválido o revocado' }`, 403 `{ error: 'Este token es de solo lectura', code: 'read-only' }` for a read-only token on a write, the status headers kept on both refusals of `/api/status`, the preflight without a token, a password session or Tailscale identity never opening these routes, an unknown `/api/ext/` path answering 401 without a token and 404 with one; the decision tested through the pure `accessVerdict` (4.2) and the HTTP answers checked by the boot smoke test (4.5), since no test starts a Fastify app
  - `index.ts` cannot be imported without booting the hub and no test starts a Fastify app, so the decision is the pure `accessVerdict` of `auth.ts` (tested in 4.2) and the HTTP behaviour is checked by the boot smoke test (4.5), which failed against the code before this group. `req.accessToken` is decorated beside `agentHost`.
- [x] 4.4 Routes `GET /api/tokens`, `POST /api/tokens` (answers the token once with the panel address, the status address and a `curl` example) and `POST /api/tokens/:id/revoke`, open only to the panel's session; `GET /api/ext/ping` answers `{ ok: true, access }`; the routes `/api/ext-token` and `/api/status-token` and both `BearerTokenStore`s removed; tests seen failing first
  - `POST /api/tokens` answers `{ token, entry }` (400 with the store's message, 404 «Token desconocido» on an unknown revoke); the panel builds the address, the status address and the `curl` example from `location.origin`, as D8 says, since the hub cannot know its public address. `bearer-token.ts` and its test deleted; `TokenInfo` stays until group 6 removes its last user in the web.
- [x] 4.5 Boot smoke test: start the hub with `pnpm --filter server dev` (or the start command the server standards give) against a temporary data folder holding an `ext-token.json` and a `status-token.json`, wait for its ready log line, check that `GET /api/status` with the old status token answers 200 and `POST /api/ext/tasks` with it answers 403 `read-only`, that the old files are gone and `access-tokens.json` holds two entries, then stop it; write the outcome here
  - A script in the session's scratchpad starts `tsx src/index.ts` in its own process group (fake HOME, own `TMUX_TMPDIR`, no `TMUX`, temporary config and data folder with old-format token files), waits for «escuchando en» and kills the group. Against the code before this group it failed (`/api/tokens` 404, ping without `access`). With this group: Tailscale mode 39 checks and password mode 46 checks pass, among them status 200 with both old tokens and 401 without, `POST /api/ext/tasks` 403 `read-only` with the old status token, ping `access` `write`/`read`, `/api/ext/unknown` 401 then 404, the old files gone and `access-tokens.json` (0600) holding «Extensión de Chrome» and «Ruta de estado», an access token without a session refused on `/api/tokens` and `/api/previews`, a session without a token refused on the status route.
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 5. The email origin on the board

- [x] 5.1 Delegate this group to `ka-developer`: layer server (`shared/types.ts`, `shared/board.ts`, `server/src/board.ts`, `server/src/tasks.ts`, `server/src/index.ts` (`deps.ready`) and their tests), tasks 5.2 to 5.5, `design.md` (D6, D7) and the spec delta of `mail-task-launch`
- [x] 5.2 `TaskOrigin` and `WorkItemKind` gain `mail`; `parseOrigin` accepts it (account lower-cased, Message-ID without `<>`) and refuses a bad account, Message-ID or address with «No se reconoce el correo» and a missing subject with «Falta el asunto del correo»; tests in `server/src/board.test.ts` seen failing first
- [x] 5.3 `taskKey` keys an email by account and Message-ID; `duplicateError` says «El correo ya tiene una tarea en …»; another account or a task in Done is admitted; tests in `server/src/board-rules.test.ts` seen failing first
- [x] 5.4 `Board.add` reads nothing and needs no Trello or GitHub account for an email; `Board.launch` builds the `TaskItem` from the subject, and `renameInstruction` says «este correo» with no «Sin …» clause, followed by task-done and the prompt; `skipPermissions` honoured; tests seen failing first
- [x] 5.5 `Board.done` calls nothing and adds no warning for an email; every branch on the origin kind is an exhaustive `switch`; tests seen failing first
  - Tests in `server/src/board.test.ts` (parsing, every refusal and the exact limits, 409 in Inbox and Doing, another account, Done, a hub without accounts, launch, `skipPermissions`, persistence, edit, done without calls or warnings), `board-rules.test.ts` and `ext.test.ts` (the pinned instruction «… de este correo: «…». De 30 caracteres como máximo.»), seen failing first; three mutations of the check (protocol, lower case, `<>`) each failed a test. `itemWorktreeName` already named an email's worktree, so its case passed from the start. `taskKey`, `duplicateError`, `readOrigin`, `done`, `launch` and `deps.ready` switch on the kind; a fake fourth kind broke the typecheck in each. Server 1610 pass, typecheck clean. The web typecheck fails on `TaskForm.tsx` and `TaskExplorer.tsx` until group 6.
- [x] 5.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 6. The panel

- [x] 6.1 Delegate this group to `ka-developer`: layers web and server for `shared/settings-sections.ts` (`web/src/components/Settings.tsx`, a new `web/src/components/AccessTokens.tsx` replacing `StatusToken.tsx` and `TokenSettings.tsx`, `Extension.tsx`, `TaskForm.tsx`, `Tasks.tsx`, `web/src/styles.css`, `server/src/settings-sections.test.ts`), tasks 6.2 to 6.4, `design.md` (D8, D9) and the spec deltas of `access-tokens`, `settings-screen` and `task-board`
- [x] 6.2 `SETTINGS_BLOCKS`: «Conectores» holds «Trello», «GitHub», «Extensión» and «Tokens de acceso», no «Ruta de estado»; `server/src/settings-sections.test.ts` updated first and seen failing; the section's icon in `SECTION_ICONS`
- [x] 6.3 «Ajustes › Tokens de acceso»: the explanation of both permissions, the form (name, permission with «Solo lectura» by default, «Crear token»), the token shown once with the panel address, the status address and the `curl` example, one row per token with its permission, creation day, last use or «Sin usar», and «Revocar» confirmed through the `dialog` signal; «Ajustes › Extensión» keeps only the machines; verified with `pnpm --filter web typecheck` and by looking at the section in a browser against a local hub
- [x] 6.4 The board and the form show an email task: its subject without a number, «Correo · <cuenta>», the «Correo» button on the board and «Abrir el correo» in the form, the prompt kept, the worktree `feature/<slug>`; verified with `pnpm --filter web typecheck` and in a browser against a local hub with an email task added through `curl`
  - `server/src/settings-sections.test.ts` (the block ends with `extension` and `tokens`, no `status` nor «Ruta de estado») seen failing first; `IconKey` replaces `IconSignal`. `AccessTokens.tsx` replaces `StatusToken.tsx` and `TokenSettings.tsx` (deleted, with `TokenInfo`); the extension's card moved into `ExtensionMachines` and names «Ajustes › Tokens de acceso». `originKey`, `originPlace`, `originNumber`, `defaultPrompt` and a new `originLink` switch on the kind; `ExplorerItem.origin` excludes `mail` and `githubOrigin` returns the GitHub origin only. The web has no test runner, so 6.3 and 6.4 were checked in a browser against a local hub (desktop and 390 px): both tokens made, a duplicate refused, the four copy buttons, revoke with confirmation, «Último uso» after a `curl`, «Extensión» with only the machines, the email task on the board («Factura de diciembre», «Correo · yo@example.com», «Correo») and in the form («Abrir el correo», the client's prompt, `feature/factura-de-diciembre`). Server 1611 pass; server and web typechecks clean.
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. The browser extension and the Stream Deck plugin

- [x] 7.1 Delegate this group to `ka-developer`: layers browser-extension (`src/logic.ts`, `src/background.ts`, `src/options.ts`, `static/options.html`, `src/types.ts` and their tests) and stream-deck-plugin (`static/dev.twb.status.sdPlugin/ui/agent.html`, `shortcut.html`, `machine.html`, `README.md`), tasks 7.2 to 7.4, `design.md` (D10) and the spec deltas of `browser-extension` and `stream-deck-plugin`
- [x] 7.2 The extension tells a 403 `read-only` apart from an older hub and says the token is read-only, sending the owner to «Ajustes › Tokens de acceso»; tests in `browser-extension/src/logic.test.ts` seen failing first
- [x] 7.3 The options page reads `access` from `GET /api/ext/ping` and warns about a read-only token; every text that sent the owner to «Ajustes › Extensión» for the token names «Ajustes › Tokens de acceso»; tests seen failing first where the logic is testable
- [x] 7.4 The Stream Deck keys' hints and the plugin's README say the token is made in «Ajustes › Tokens de acceso» and a read-only one is enough; verified with `grep -rn "Ruta de estado" stream-deck-plugin browser-extension` finding nothing
  - `logic.ts` gains `isReadOnlyRefusal`, `probesOlderHub` (false for a 403 `read-only`, so `background.ts` no longer probes for an older hub) and `pingReport`; `HubRefusal` keeps the body. Tests in `browser-extension/src/logic.test.ts` (the 401 text, the 403 `read-only`, a 403 without the code, `probesOlderHub`, `pingReport` for `read`, `write`, a missing `access` and others) seen failing first. The options page, its help, the extension's README and the placeholder (`twbt_…`) name «Ajustes › Tokens de acceso»; the texts on installing the extension on machines keep «Ajustes › Extensión». The five key hints (`agent`, `shortcut`, `machine`, `limits`, `tasks`) and the plugin's README say a read-only token is enough; the grep, which found 5 pages and the README before, finds nothing. Extension 36 pass, plugin 125 pass, both typechecks clean.
- [x] 7.5 Commit the group with `/ka:commit` once `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck`, `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` pass

## 8. Payload audit

- [x] 8.1 List here every producer and consumer of `TaskOrigin` and `WorkItemKind` (the hub's `parseOrigin`, `admit`, `add`, `launch`, `done`, `taskKey`, `openTaskOf`, `duplicateError`, `ITEM_WORDS`, `renameInstruction`, `tasks.json`, the `tasks` WebSocket message, `status.ts`, the panel's `TaskForm.tsx`, `Tasks.tsx`, `TaskExplorer.tsx`, the extension's `types.ts`) and of the token routes and `GET /api/ext/ping` (panel, extension, Stream Deck plugin, README), and confirm each was updated or needs nothing
  - `TaskOrigin` and `WorkItemKind`: produced by the mail client and the extension through `POST /api/ext/tasks` and by the panel through `POST /api/tasks`, parsed by `parseOrigin` of `server/src/board.ts`; `admit`, `add` (`readOrigin`), `launch`, `done`, `taskKey`, `openTaskOf`, `duplicateError` (`shared/board.ts`), `ITEM_WORDS` and `renameInstruction` (`server/src/tasks.ts`) and `deps.ready` (`index.ts`) switch on the kind; updated (group 5).
  - `tasks.json` and the `tasks` WebSocket message carry `BoardTask.origin` unchanged in shape; the panel reads it in `TaskForm.tsx` and `Tasks.tsx` (updated, group 6); `TaskExplorer.tsx` holds only Trello and GitHub items, its `ExplorerItem.origin` excludes `mail` (`web/src/state.ts`); `server/src/status.ts` only counts tasks per column: needs nothing.
  - `browser-extension/src/types.ts` re-exports `TaskOrigin`; the extension only sends cards and issues: needs nothing.
  - The token routes: `/api/tokens` is called only by `web/src/components/AccessTokens.tsx`; `GET /api/ext/ping` by `browser-extension/src/options.ts` (reads `access`, group 7); `GET /api/status` by the Stream Deck plugin, whose token now comes from the list (hints updated, group 7). The README (l.311, l.321) and `docs/dev-standards/server-standards.md` (l.20) still describe the old tokens: group 10 updates them.
  - The audit changed no file but this one, which goes with the next commit.
- [x] 8.2 Commit the group with `/ka:commit` if it changed any file

## 9. Fix of the review before the pull request

- [x] 9.1 Delegate this group to `ka-developer`: layers server and browser-extension, tasks 9.2 to 9.4, `design.md` (D2) and the spec delta of `access-tokens` (findings R1-01, R1-02, R1-03 of the adversarial review)
  - Delegated; the agent did 9.2 and 9.4 and the session 9.3 and 9.5
- [x] 9.2 R1-01: `accessNeeded(method, route)` answers `write` for `GET /api/ext/branches`, which runs `git fetch --prune origin` on the machine, and the hook passes it the matched route; the extension's form reports the read-only refusal when it lists the branches, as it does when it adds a task; `server/src/auth.test.ts` (and the extension's logic tests, if its handling changes) updated first and seen failing; the README's table of the extension's API and the server standards' authentication rule say that route needs write
  - `WRITING_GETS` in `auth.ts`; `accessNeeded(method, route)` and `accessVerdict(entry, method, route)`, the hook passes the matched route. Two new tests in `auth.test.ts`, seen failing (`ok: true` instead of 403). The extension needed no change: `hubFailure` already turns the 403 `read-only` of `branches()` into the read-only message. README and server standards name the exception. Boot smoke test: `GET /api/ext/branches` with the migrated status token answers 403
- [x] 9.3 R1-02: task 4.3 says what was done (the pure `accessVerdict` and the boot smoke test), not integration tests that were never written
  - Task 4.3 rewritten
- [x] 9.4 R1-03: an `access-tokens.json` the hub cannot read is moved aside as `access-tokens.json.corrupt-<time>`, as the task board does with its file, with a warning, before the list starts empty, so a new token never overwrites it; `server/src/access-tokens.test.ts` updated first and seen failing; a scenario for it in the spec delta
  - `load()` moves the file aside as `access-tokens.json.corrupt-<time>` with a warning; the constructor always migrates. The unreadable-list test extended (seen failing, 1 of 13) and split from the dropped-entries test
- [x] 9.5 With the panel built, as in production, `GET /api/ext/<path with no route>` without a token answered 404 instead of the 401 the spec asks: the static files' wildcard route `/*` matched it and `bearerScope` took it for a panel route. `bearerScope` now reads the raw path when the match is `/*`; `auth.test.ts` extended and seen failing first. Found by the boot smoke test, which now passes (39 checks with Tailscale, 46 with a password)
- [x] 9.6 Commit the group with `/ka:commit`

## 10. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 10.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
  - server: 1611 tests pass; typecheck clean. After the fix of group 9: 1614 pass, typecheck clean; browser-extension 36 pass
- [x] 10.2 Run `pnpm --filter web typecheck`, and verify it passes
  - web typecheck clean
- [x] 10.3 Run `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`, and verify both pass
  - browser-extension: 36 tests pass; typecheck clean
- [x] 10.4 Run `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`, and verify both pass
  - stream-deck-plugin: 125 tests pass; typecheck clean
- [x] 10.5 Run `ka pr-check --before-review`, and fix every failure it reports
  - First run: docs-check failed on dead references to `bearer-token.ts` and `TokenSettings.tsx` in three standards; fixed by the docs update of 10.1. Second run: `pr-check: passed, 1 warning` (the catalogue sections step 7 writes)

## 11. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 11.1 Run `/ka:update-docs`: the server standards' list of `dataDir` files (`access-tokens.json` instead of `ext-token.json` and `status-token.json`), the authentication rule (one access token scope, permission by method, 403 `read-only`) and the workflow «A new bearer token for a client outside the panel»; the README sections on the status route and the extension, plus a section for API clients that add tasks from an email (`/api/ext/targets`, `/api/ext/tasks` with the `mail` origin, the risk of an agent reading an email); verify `ka docs-check` passes
  - Updated server-standards (dataDir list, authentication rule, «A new client outside the panel»), browser-extension and stream-deck-plugin standards (hub side), README (task board, extension, status route, access tokens, security, extension API, new «Tareas desde un correo»); `ka docs-check`: no dead reference
- [x] 11.2 Add changelog entries with `/ka:changelog` (es-ES, Issue #222): server `changed` (access tokens replace the extension's and the status route's tokens, migrated on the first start; a downgrade leaves no token and cannot read email tasks), server `added` (tasks from an email), web `changed` («Ajustes › Tokens de acceso»), browser-extension and stream-deck-plugin `changed` (where the token is made, the read-only warning)
  - Five entries under `changelogs/unreleased/` (server changed and added, web, browser-extension and stream-deck-plugin changed)
- [x] 11.3 Commit the group with `/ka:commit`

## 12. Review loop
<!-- ka-step: 6 -->

- [x] 12.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - No critical issue and no warning: 40/51 tasks (the 11 open are steps 6 to 10), 26 ADDED or MODIFIED requirements found in the code with tests for their scenarios, 4 REMOVED status-api requirements gone (no `status-token` store or route left; only the migration names the old file). The HTTP-level scenarios of `access-tokens` (401 on the panel's API, 404 on an unknown `/api/ext/` path) rest on the unit tests of `bearerScope` and `accessVerdict` plus the boot smoke test of 8.1, not on an automated route test
- [x] 12.2 Run `/ka:adversarial-review access-tokens-and-mail-tasks`: it applies because the change has a spec delta; record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions and ask its QUESTION findings as the bounded review loop says, and fix its blockers in a group «Fix of the review before the pull request»
  - Round recorded (`pre-pr`) at ccb790a: R1-01 REQUIRED (a read-only token ran `git fetch` through `GET /api/ext/branches`), R1-02 and R1-03 SUGGESTION routed to `fix` by the triage, no QUESTION. All three fixed in group 9 (271b95f); the first round on the pull request verifies the fix. Re-verified: `openspec validate --strict` and `ka pr-check --before-review` pass
- [x] 12.3 Open the pull request with `/ka:commit --pr`
  - PR #224
- [x] 12.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered
  - Round 1 of 3 on PR #224 at 38b1fa1: no finding, R1-01 to R1-03 resolved; `ka review-rounds gate` passed; no follow-up to offer

## 13. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 13.1 Run `/ka:update-features access-tokens-and-mail-tasks` for `access-tokens`, `mail-task-launch`, `status-api`, `task-board`, `browser-extension`, `settings-screen` and `stream-deck-plugin`
  - New areas «Tareas desde correos» and «Tokens de acceso»; «Ruta de estado» keeps «Solo un token de acceso la abre» and loses its three token sections; extension, settings, Stream Deck and task board sections rewritten
- [x] 13.2 Run `ka features-check --strict`, and verify it exits 0
  - Exit 0, 521 sections verified
- [x] 13.3 Run the test command of each layer the change touches, and commit with `/ka:commit` once they pass
  - server 1614, browser-extension 36, stream-deck-plugin 125 tests pass; web typecheck clean

## 14. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 14.1 The project has no E2E suite; this step does not apply

## 15. Human review
<!-- ka-step: 9 -->

- [x] 15.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 5a1f6b3: the user declined it: the migration removes the old token files, so going back to the released version after the trial would lose both tokens; the owner tries the change after the release
- [x] 15.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or the owner taking it as good
  - The owner takes it as good without a manual review (2026-12-21)

## 16. features-check before the archive
<!-- ka-step: 10 -->

- [x] 16.1 Run `ka features-check --strict`, and verify it exits 0
  - Exit 0 before the archive

## Workflow follow-up

- Archive the change with `openspec archive access-tokens-and-mail-tasks -y`, run `ka pr-check --archived` and push the archive with `/ka:commit`.
- Merge the pull request with `--squash --match-head-commit` once its head matches, run `/ka:harness-feedback` and the post-merge action «Restore the hub after a branch trial».
- Mark the twb task done with `host-kit/tmux-window-title.sh task-done`.
