# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/186-ruta-de-estado-solo-lectura-indicadores-externos` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/ext.test.ts` (the token test), `server/src/auth.test.ts` and `server/src/board.test.ts` against the spec delta and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». The token test moves to `server/src/bearer-token.test.ts` in group 3, with the code that makes it pass; `server/src/status.test.ts` is new in group 4.
  - `server/src/ext.test.ts`: tests updated in this change (its token test moves to `bearer-token.test.ts`, group 3; the task tests stay and are up to date).
  - `server/src/auth.test.ts`: tests added in this change (`bearerScope`, group 3); the session and cross-site tests are up to date.
  - `server/src/board.test.ts`: tests up to date (the board's columns do not change; the status report counts them in `status.test.ts`).
  - `server/src/status.test.ts`, `server/src/bearer-token.test.ts`: tests added in this change (groups 3 and 4).

## 3. One bearer-token store and its scope
<!-- Tests first: each test is seen failing before the code it guards. -->

- [x] 3.1 Move the token test of `server/src/ext.test.ts` to a new `server/src/bearer-token.test.ts` written against `BearerTokenStore` (data folder, file name, prefix, log tag), and add a test that a `twbx_` store and a `twbs_` store in the same folder keep apart: each token opens only its own store, revoking one leaves the other, and each file has mode 0600 and holds no token. See it fail (no module yet).
- [x] 3.2 Create `server/src/bearer-token.ts` with `BearerTokenStore` (D1), delete `server/src/ext.ts`, rename `ExtTokenInfo` to `TokenInfo` in `shared/types.ts`, and update `server/src/index.ts` and `web/src/components/Extension.tsx`; verify `bearer-token.test.ts` passes and `ext-token.json` keeps its name and format.
- [x] 3.3 Add to `server/src/auth.test.ts` the tests of `bearerScope(matchedRoute, rawUrl)` (D2): `'status'` for `/api/status` matched, and raw `/api/status` and `/api/status?x=1` unmatched; null for `/api/statusx`, `/api/status/more`, `/api/status-token` and `/api/ext-token`; `'ext'` for `/api/ext/tasks` matched and for an unmatched `/api/ext/old`. See them fail.
- [x] 3.4 Implement `bearerScope` in `server/src/auth.ts` and use it in the `onRequest` hook of `server/src/index.ts` for the `/api/ext/*` check it replaces; verify the auth tests pass.
- [x] 3.5 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; commit the group with `/ka:commit` (this first commit carries the change's OpenSpec artifacts).
  - Both typechecks clean. `pnpm --filter server test`: 964 pass, 38 fail; the same 38 tests fail on `origin/master` on this machine (Linux-only machine scripts, the desktop trash without gio, BSD stat, and `live-dictation.test.ts`, whose tmux server does not start here), none of them touched by this change.

## 4. The status report
<!-- Tests first: each test is seen failing before the code it guards. -->

- [x] 4.1 Move `PRIO` from `web/src/state.ts` (and the copy in `server/src/host.ts`) to `shared/window-details.ts` and `windowHref()` from `web/src/router.ts` to a new `shared/panel-links.ts` (D4); import them from `shared/` in `web/src/state.ts`, `web/src/components/Palette.tsx`, `web/src/router.ts` and every other caller `findReferences` lists; verify `pnpm --filter web typecheck` passes.
- [x] 4.2 Add `StatusPaneState`, `StatusPane`, `StatusMachine` and `HubStatus` to `shared/types.ts` as D3 writes them, with a JSDoc that says `HubStatus` is consumed by programs outside the repository.
- [x] 4.3 Write `server/src/status.test.ts` for `hubStatus(hosts, tasks, now)` with built `HostInfo` and `BoardTask` values, one test per scenario of the requirements «The status route lists each machine and its Claude panes», «The status route counts the panes per state» and «The status route counts the board's open tasks»: the pane's fields and its link, panes at rest and ssh panes left out, a machine with status `error` and its reason with no pane even when its snapshot still holds sessions, the order question > attention > done > busy then space number, window index and pane index, counts with zeros, and Inbox and Doing counted by column with a launching task in Inbox. See them fail.
- [x] 4.4 Implement `hubStatus` in `server/src/status.ts` with `PRIO` and `windowHref` from `shared/`; verify `status.test.ts` passes.
- [x] 4.5 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; commit the group with `/ka:commit`.
  - Both typechecks clean. `pnpm --filter server test`: 971 pass, 38 fail, the same 38 as on `origin/master` (see 3.5). Seen failing: the `status.test.ts` tests for a disconnected machine, the order and the Doing count each fail when their rule is removed.

## 5. The status route and its token in the hub

- [x] 5.1 In `server/src/index.ts`, construct the status token's store (`status-token.json`, `twbs_`, `[estado]`), and add `GET /api/status-token`, `POST /api/status-token` and `POST /api/status-token/revoke` beside the extension's token routes, logging generation and revocation without the token (D6).
- [x] 5.2 In the `onRequest` hook, after `/api/notify`, handle `bearerScope` `'status'` as D2 and D5 say: `OPTIONS` passes without a token; any other method needs the status token, else 401 «Token de estado inválido o revocado» with `Access-Control-Allow-Origin: *`; the cross-site check, the session and the Tailscale identity are skipped for it.
- [x] 5.3 Add `GET /api/status`, answering `hubStatus(treeView(checkNow()), board.list, Date.now())` with `Access-Control-Allow-Origin: *` and `Cache-Control: no-store`, and `OPTIONS /api/status`, answering 204 with `Access-Control-Allow-Methods: GET`, `Access-Control-Allow-Headers: Authorization` and `Access-Control-Max-Age: 600`, under a section banner of their own; verify `pnpm --filter server typecheck` passes.
- [x] 5.4 Boot smoke test: start an isolated hub (own `TMUX_TMPDIR`, no `TMUX` or `TMUX_PANE`, a `local` machine whose tmux runs with `-f /dev/null`, a temporary `dataDir`), wait for its ready line, stop it; record the outcome here.
  - Started with password authentication, a temporary `dataDir` and a `local` machine whose tmux wrapper runs `tmux -f /dev/null` on its own `TMUX_TMPDIR`: «tmux-web-bridge escuchando en http://127.0.0.1:7699 (1 máquinas, …)», no error in the log. Kept running for 5.5 and 6.3, then stopped.
- [x] 5.5 Manual endpoint testing with `curl` against that isolated hub, with password authentication: without a token, with the extension's token, with a revoked status token (401 each, with `Access-Control-Allow-Origin: *`); with the status token (200 and a `HubStatus`); the preflight with an `Origin` and no token (204 and its headers); `POST /api/ext/tasks`, `GET /api/status-token` and `GET /api/previews` with only the status token (401 each); `ls -l` of `status-token.json` (mode 0600, no token in it) and the hub's log (no token). Record each outcome here; remove the temporary `dataDir` afterwards.
  - Panes set with `@pane_icon` on the isolated tmux (🙋 on `%0`, 🔨 on `%1`, 🤖 on `%2`). With the status token: 200, `Access-Control-Allow-Origin: *`, `Cache-Control: no-store`, `dev-box` with the question and the busy pane (links `#/h/dev-box/w/0/p/0` and `#/h/dev-box/w/1/p/1`), the 🤖 pane left out, counts question 1 and busy 1, tasks 0 and 0. Also 200 with `?x=1`, and with `Origin: http://localhost:8080` and `Sec-Fetch-Site: cross-site`.
  - 401 with `Access-Control-Allow-Origin: *` and «Token de estado inválido o revocado»: no token (with a password session too), the extension's token, the first token after generating another, the token after revoking it; `/api/status/` and `/api/statusx` with the status token: 401.
  - Preflight `OPTIONS /api/status` with an `Origin` and no token: 204 with `Access-Control-Allow-Methods: GET`, `Access-Control-Allow-Headers: Authorization`, `Access-Control-Max-Age: 600`.
  - Only the status token: `POST /api/ext/tasks`, `GET /api/status-token` and `GET /api/previews` answer 401. The extension's token still opens `/api/ext/ping` after the status token is replaced and revoked.
  - `status-token.json` and `ext-token.json`: `-rw-------`, the hash and `createdAt` only; the log holds none of the tokens, and one `[estado]` line per generation and revocation.
- [x] 5.6 Run `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.
  - Typecheck clean; `pnpm --filter server test`: the same 38 failures as `origin/master` (see 3.5), no other.

## 6. Settings › Estado in the panel

- [x] 6.1 Turn `ExtTokenSettings` into `TokenSettings` in `web/src/components/TokenSettings.tsx` (D7), taking the API path, the title, the description, the confirmation texts and what to show beside a new token; render it in Settings › Extensión with today's texts and the panel's address.
- [x] 6.2 Add the tab `status` («Estado», hint «Token de solo lectura para indicadores externos») to `SECTIONS` and the `SettingsTab` type in `web/src/components/Settings.tsx`, rendering `TokenSettings` with `/api/status-token`, a description of what the route returns and that the token cannot launch tasks or write to a pane, «Sin token: la ruta de estado no responde a nadie.» when there is none, and, beside a new token, the address `${location.origin}/api/status` and the example `curl -H 'Authorization: Bearer <token>' <address>`, each with a copy button.
  - The tab's component is `StatusTokenSettings` in `web/src/components/StatusToken.tsx`; the example carries the new token itself, so it runs as copied.
- [x] 6.3 Check it in a browser against the isolated hub of 5.4: generate, reload (only «Hay un token activo desde el …»), generate another with its confirmation (the first one now gets 401 from `curl`), revoke with its confirmation (401), and the same flow in Settings › Extensión still works; record the outcome here.
  - With `agent-browser` against the isolated hub, restarted after `pnpm --filter web build` (the token made in 5.5 still opened the route after the restart: 200). Ajustes › Estado showed «Hay un token activo desde el 14 de diciembre de 2026.»; «Revocar» asked «¿Revocar el token?» and, confirmed, left «Sin token: la ruta de estado no responde a nadie.», and that token got 401. «Generar token» showed the token, «Copia el token ahora: no se volverá a mostrar.», the address `http://127.0.0.1:7699/api/status` and the example, which answered 200 when run as shown. After a reload, only «Hay un token activo desde el …», no token. «Generar otro» asked «¿Generar otro token?» and, confirmed, showed a new token: the previous one got 401, the new one 200.
  - Ajustes › Extensión looks and works as before: its text, «Generar otro» with its confirmation, a new `twbx_` token with the panel's address and «Copiar dirección» and «Copiar token».
  - The hub and its isolated tmux stopped, and the temporary folder removed.
- [x] 6.4 Run `pnpm --filter web typecheck` and `pnpm --filter server test`; commit the group with `/ka:commit`.
  - Both typechecks clean; `pnpm --filter server test`: the same 38 failures as `origin/master` (see 3.5), no other.

## 7. Isolating tmux in tests and manual checks
<!-- Added on the owner's request after the teardown of the manual check of 5.4 ran `TMUX_TMPDIR=… tmux kill-server` with the session's TMUX inherited and closed the owner's real tmux server. -->

- [x] 7.1 Audit every test and script that starts tmux for a call that relies on `TMUX_TMPDIR` alone with `TMUX` inherited, and fix what does.
  - `server/src/*.test.ts` (`host-refresh`, `host-offline`, `host-path`, `paste`, `live-dictation`, `reorder`): their wrapper unsets `TMUX` and `TMUX_PANE` and every call carries `-S`: up to date. `worktree-base.test.ts` and `kit.test.ts` start no tmux.
  - `scripts/test-spaces.sh`, `scripts/test-kit-update.sh`, `scripts/test-window-title.sh`: they unset `TMUX` at their top, but reached the default socket of their own `TMUX_TMPDIR` (the sentinel, and the `kill-server` of the cleanup) with a bare `tmux`, guarded only by a `TMUX_TMPDIR` check. Those calls now go through `tmd`, which runs `env -u TMUX -u TMUX_PANE tmux`. `scripts/test-statusline.sh` starts no tmux.
  - Run under `env -u TMUX -u TMUX_PANE`: the four host-kit scripts pass («Todo bien.»), the sentinel checks included.
- [x] 7.2 Write the rule with `/ka:update-docs`: every tmux call, the closing `kill-server` included, names its socket with `-S <path>` or runs under `env -u TMUX -u TMUX_PANE`, never `TMUX_TMPDIR` alone.
  - `docs/dev-standards/host-kit-standards.md` «Testing», `docs/dev-standards/server-standards.md` «Testing» (the wrapper of a manual check and the commands run by hand on its tmux), `docs/dev-standards/testing-standards.md` «Tests that touch the environment» (the rule, and the hub's wrapper unsets `TMUX`), and the `AGENTS.md` «Always in view» line. `ka docs-check`: no dead reference.
- [x] 7.3 Run the host-kit layer's test command under `env -u TMUX -u TMUX_PANE` and commit the group with `/ka:commit`.
  - `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh` under `env -u TMUX -u TMUX_PANE`: exit 0, «Todo bien.»; «El tmux por defecto no se ha tocado» and both «El tmux del socket por defecto» checks pass.

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass. The branch changes `browser-extension/README.md` (9.1) and three `scripts/test-*.sh` of the host-kit layer (group 7): their commands run in 8.2 and 7.3.
  - Both typechecks clean. `pnpm --filter server test`: 971 pass, 38 fail; the 38 are the same tests that fail on `origin/master` on this machine (see 3.5), none touched by this change.
- [x] 8.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any `ka scope` says does not apply.
  - Run after group 8: `ka scope` says all three apply. `ka features-check`: passes, with the 8 sections of `status-api` pending for step 7. `ka docs-check`: no dead reference (the first run found two references to the removed `server/src/ext.ts`, fixed in 9.1). `pnpm boundaries`: exit 0, with dependency-cruiser's warning that it does not support the installed TypeScript 7.0. The branch now also changes `browser-extension/README.md` (9.1): `pnpm --filter browser-extension test` 23 pass, 0 fail, and its typecheck is clean.

## 9. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: `server-standards.md` («Structure»: `status-token.json` in the `dataDir` list; «Conventions»: `/api/status` only takes the status token, from any origin, and its answer `HubStatus` is a contract with programs outside the repository; «Common workflows»: a new bearer token is a `BearerTokenStore` and a case of `bearerScope`), `web-standards.md` if it names `windowHref` or `PRIO` where they no longer live, and `README.md` (the status route among the features, how to make its token in Ajustes › Estado, and in the security section that it reads only and keeps its hash in `status-token.json` with mode 600).
  - `docs/dev-standards/server-standards.md`: «Structure» (`status-token.json` in the `dataDir` list), «Conventions» (`GET /api/status` and its token in the authentication rule, `bearerScope()`), «Common workflows» (a change to `HubStatus`; a new bearer token; the `Ext*` recipe without `server/src/ext.ts`).
  - `docs/dev-standards/browser-extension-standards.md`: the token store is `server/src/bearer-token.ts`.
  - `docs/dev-standards/web-standards.md`: «Conventions» (the hash link is built with `windowHref()` of `shared/panel-links.ts`; `PRIO` lives in `shared/window-details.ts`).
  - `README.md`: the feature bullet «Ruta de estado para indicadores externos», «Seguridad» (what the status token opens and where its hash lives), and a new section «Ruta de estado» with the answer and its fields.
  - `browser-extension/README.md`: the server's `Ext*` types are used in `server/src/index.ts`, no longer `server/src/ext.ts`.
- [x] 9.2 Add the changelog entry with `/ka:changelog` (new endpoint, new flow in Settings), referring to Issue #186.
  - `changelogs/unreleased/20261214T125410152-feature-186-ruta-de-estado-solo-lectura-indicadores-externos.json`: `added`, scope `server`, Issue #186.
- [x] 9.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Outcome: the 8 ADDED requirements map to code (`server/src/status.ts`, `server/src/auth.ts` `bearerScope`, `server/src/bearer-token.ts`, the hook and routes in `server/src/index.ts`, `web/src/components/TokenSettings.tsx` and `StatusToken.tsx`). The scenarios of the report and the token store are covered by `status.test.ts` and `bearer-token.test.ts`, the token scope by `auth.test.ts`; the route-level ones (401s, CORS, the preflight, a token on another route, the restart) by the `curl` checks of 5.5 and the restart of 6.3, as the layer keeps route handlers untested; Settings › Estado by the browser check of 6.3. Fixed through the artifacts: design D4 now names the copy of `PRIO` in `server/src/host.ts`, and D7 the `ExtTokenSettings` and `StatusTokenSettings` wrappers. Tasks of steps 6 to 10 remain, as expected at this point.
- [x] 10.2 Run `/ka:adversarial-review read-only-status-route`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round recorded (`--source pre-pr`) on `d2f3c09`: no CRITICAL, REQUIRED or QUESTION. R1-01 (the status branch of the `onRequest` hook has no automated test) and R1-02 (the pane order is a second copy of the comparator of `pending`) wait for the evaluator; the NITPICK on D7 (the example carries the new token) is fixed in design.md.
- [x] 10.3 Open the pull request with `/ka:commit --pr`: PR #187.
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Three rounds on PR #187: round 1 (full, `45fb27e`) and round 3 (final, `61a8565`) approved; round 2 (`b23de37`) raised R3-01, design.md D4 against the code, fixed in `61a8565` and verified by round 3. `ka review-rounds gate`: passed on `61a8565`. `ka-evaluator`: R1-01 scored 5 (listed in the final review comment), R1-02 scored 4 (dropped, and its design line corrected).

## 11. Feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features read-only-status-route` for the new `status-api` capability in `docs/FEATURES.md`.
  - New area «Ruta de estado» (and its index line) with its 8 sections, one per requirement.
- [x] 11.2 Run `ka features-check --strict`; verify the exit code is 0.
  - Exit 0: 336 sections verified, with the change's deltas.
- [x] 11.3 Commit it with `/ka:commit`.

## 12. E2E pipeline
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply.

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at a1528de: deployed on the hub on the owner's yes (`deploy` run 49296948408, success); before the trial the hub ran `v1.42.2`.
- [x] 13.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner reviewed it: tried the branch on the hub (Settings › Estado and `/api/status`) and said it all works.

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.
  - Exit 0 before the archive.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #186 and the worktree removal.
