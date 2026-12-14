# Proposal

GitHub issue: [#186 Ruta de estado de solo lectura para indicadores externos](https://github.com/SantiagoSchez/tmux-web-bridge/issues/186)

## Why

To know whether a Claude is waiting for the owner, the panel has to be open, or a push notification has to arrive. An indicator that is always in view (a key of a button box that changes colour, a desktop widget, a shortcut) needs a way to read that state from outside the panel. The extension's token cannot serve it: there is only one, and it can launch a Claude on any machine, which a script that only reads the state should not be able to do.

## What Changes

- A new route, `GET /api/status`, authenticated only with `Authorization: Bearer <token>` and reachable from any origin (it answers the CORS preflight). It returns:
  - each machine of the hub, in the panel's order, with its connection status and the panes running Claude Code whose state is question (🙋), attention (💬), done (✅) or busy (🔨): machine, space, window, pane, state and the panel's hash link to the pane (`#/h/<machine>/w/<window>/p/<pane>`);
  - the count of those panes per state across every machine;
  - how many tasks the «Tareas» board holds in Inbox and in Doing.
- A read-only status token, separate from the extension's: it opens `GET /api/status` and nothing else, and the extension's token does not open the status route. The hub keeps only its SHA-256 hash, in a file of `dataDir` written with mode 0600.
- A new Settings tab, «Estado», to generate the token (shown once; generating another invalidates the previous one) and revoke it at once, as Settings › Extensión does for the extension's token. It also shows the route's address and an example request.
- The token store of the extension becomes a store any bearer token can use, so both tokens share one implementation.
- Added on the owner's request: the rule on isolating tmux in tests and manual checks (every call, the closing `kill-server` included, names its socket with `-S` or runs under `env -u TMUX -u TMUX_PANE`; `TMUX_TMPDIR` alone isolates nothing), in the standards and `AGENTS.md`, and the host-kit test scripts reach their sentinel tmux that way.

## Capabilities

### New Capabilities

- `status-api`: the read-only status route for external indicators: what it returns, how its token authenticates it and what that token cannot do, and the Settings tab that makes and revokes the token.

### Modified Capabilities

None. The extension's token keeps its behaviour; only its implementation is shared.

## Impact

- Layers: `server` (the route, its authentication in the `onRequest` hook, the status report, the token store, the shared types in `shared/`), `web` (the «Estado» tab of Settings, and the hash link moved to `shared/` so the hub and the panel build it the same way) and `host-kit` (only its test scripts' tmux calls). `browser-extension` changes only in its README (a stale path). No external service.
- Contracts:
  - New HTTP endpoints: `GET /api/status` (and its `OPTIONS` preflight), and, for the panel, `GET /api/status-token`, `POST /api/status-token` and `POST /api/status-token/revoke`.
  - New shared types in `shared/types.ts` for the status report and the status token's info; `ExtTokenInfo` becomes a type shared by both tokens.
  - New data file: `dataDir/status-token.json` (the hash and its creation time, mode 0600). No migration: `ext-token.json` keeps its name and format.
  - No new environment variable or `config.yaml` option.

## Non-goals

- Actions from outside (approving, rejecting, interrupting, launching the next task): the status token is read-only.
- The client (the button box's script): it stays out of the repository.
- More than one status token, or tokens with an expiry.
- Panes that are not waiting or working (a Claude Code at rest, an ssh pane) and machine details beyond the connection status (load, usage limits).
