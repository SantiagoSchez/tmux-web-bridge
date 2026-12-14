# Design

## Context

See proposal.md for the motivation. The code this change builds on:

- `server/src/ext.ts` holds `ExtTokenStore`: one bearer token, generated with a `twbx_` prefix, kept as its SHA-256 hash in `dataDir/ext-token.json` (mode 0600, temporary file and rename), checked with `timingSafeEqual`. Settings › Extensión (`ExtTokenSettings` in `web/src/components/Extension.tsx`) generates, replaces and revokes it through `GET /api/ext-token`, `POST /api/ext-token` and `POST /api/ext-token/revoke`.
- Authentication lives in the `onRequest` hook of `server/src/index.ts`. `/api/notify` and `/api/ext/*` are decided first, on their own token, before the cross-site check (`fromAnotherSite`), the password session and the Tailscale identity. Route handlers have no tests: the behaviour behind a route is tested in its module.
- The hub holds each machine's last poll as `HostInfo` (`HostMonitor.snapshot`), in the panel's order through `hostOrder.list`. Pane states come from the kit: `PaneState` is `question | attention | done | busy | claude | ssh`.
- The panel's pending list (`pending` in `web/src/state.ts`) already orders panes by `PRIO` (question > attention > done > busy), then machine, space number, window index and pane index, and skips machines whose status is not `ok`. `windowHref()` of `web/src/router.ts` builds `#/h/<host>/w/<window>/p/<pane>`.
- The «Tareas» board (`TaskBoard` in `server/src/board.ts`) exposes its tasks as `board.list`; each has a `column` (`inbox | doing | done`).

## Goals / Non-Goals

**Goals:**

- A status answer cheap enough to be asked once a second by every indicator: built from what the hub already holds in memory, with no SSH call.
- One implementation of a bearer token, used by both tokens.
- The hash link and the urgency of each state (`PRIO`) shared by the hub and the panel; the rest of the pane order (space number, window index, pane index) is written in each, as D4 says.

**Non-Goals:**

- Pushing changes to the indicator (a websocket or server-sent events): polling is what the client does.
- Rate limiting the route: it reads memory, and only a holder of the token reaches it.

## Decisions

### D1. One bearer-token store serves the extension's token and the status token

**Context.** The status token needs exactly what `ExtTokenStore` does: generate, keep the hash with mode 0600, check an `Authorization` header, revoke.

**Decision.** `ExtTokenStore` becomes `BearerTokenStore` in a new `server/src/bearer-token.ts`, constructed with the data folder, its file name, the token's prefix and the area tag of its log lines. `index.ts` makes two: `ext-token.json` with `twbx_` and `status-token.json` with `twbs_`. `server/src/ext.ts` is deleted and its token test moves to `server/src/bearer-token.test.ts`, which also proves that two stores in the same folder keep apart. `ExtTokenInfo` in `shared/types.ts` becomes `TokenInfo`, used by both info routes and by the panel.

**Alternatives.** A copy of the class for the status token: two copies of security code that drift. One store holding a token with scopes: a bigger change to a file in production and no gain with two fixed tokens.

**Consequences.** `ext-token.json` keeps its name and format, so the extension's token survives the update. The different prefix lets the owner tell the two tokens apart at a glance.

### D2. A pure function decides which token governs a request

**Context.** The hook decides `/api/ext/*` inline, and the hook is not tested. The status route adds a second token whose scope must be exact: the status token opens only `/api/status`, and the extension's token never opens it.

**Decision.** `auth.ts` gets `bearerScope(matchedRoute, rawUrl): 'ext' | 'status' | null`: `'status'` for the matched route `/api/status`, or for a raw path equal to `/api/status` when no route matched; `'ext'` for `/api/ext/*` as today; null otherwise. The hook calls it right after `/api/notify`. With `'status'`, an `OPTIONS` request passes to its route without a token, and any other method needs the status token, else 401 with `Access-Control-Allow-Origin: *`. A request with null goes on to the cross-site check and the session or identity, as today: a status token on another route is an unknown bearer, so it opens nothing. `auth.test.ts` tests `bearerScope` with the paths that matter: `/api/status`, `/api/status?x=1`, `/api/statusx`, `/api/status/more`, `/api/ext/tasks`, `/api/ext-token`, `/api/status-token`.

**Alternatives.** A route test that boots the whole app: `index.ts` starts every store and the machines' monitors, a cost the layer chose not to pay. The pure function, the boot smoke test and the manual `curl` checks cover the hook.

### D3. The status answer is built in a module of the hub from the snapshots and the board

**Decision.** `server/src/status.ts` exports `hubStatus(hosts: HostInfo[], tasks: BoardTask[], now: number): HubStatus`, a pure function tested in `server/src/status.test.ts` with built `HostInfo` and `BoardTask` values. The route answers `hubStatus(treeView(checkNow()), board.list, Date.now())`: the same machines, in the same order, that the panel gets. A machine lists panes only when its status is `ok`, as the panel's pending list does. Tasks are counted by their `column`, so a task being launched counts in Inbox, where the board shows it.

The answer, in `shared/types.ts`:

```ts
/** The pane states the status route reports: waiting for the owner, or working. */
export type StatusPaneState = 'question' | 'attention' | 'done' | 'busy';

export interface StatusPane {
  host: string;          // machine id
  hostName: string;
  space: string;         // the tmux session's name
  spaceNum: number | null;
  window: string;        // @3
  windowIndex: number;
  windowName: string;
  pane: string;          // %12
  paneIndex: number;
  state: StatusPaneState;
  since?: number;        // epoch ms, when the hub saw it get this state
  link: string;          // #/h/<host>/w/<window>/p/<pane>
}

export interface StatusMachine {
  id: string;
  name: string;
  status: HostStatus;    // 'connecting' | 'ok' | 'error'
  error?: string;
  panes: StatusPane[];   // most urgent first
}

/** GET /api/status */
export interface HubStatus {
  at: number;            // epoch ms of the answer
  machines: StatusMachine[];
  counts: Record<StatusPaneState, number>;
  tasks: { inbox: number; doing: number };
}
```

**Consequences.** The answer is a contract with programs outside the repository: a later change to these fields is a breaking change for them, and is treated as one.

### D4. `PRIO` and the hash link move to `shared/`

**Context.** The hub needs the panel's urgency of each state and its link; a second copy of either would drift.

**Decision.** `PRIO` moves from `web/src/state.ts` to `shared/window-details.ts`, next to `STATE_LABEL`, and `windowHref()` moves from `web/src/router.ts` to a new `shared/panel-links.ts`. `state.ts`, `Palette.tsx` and `router.ts` import them from `shared/`; nothing keeps the old exports. `server/src/host.ts` held a copy of `PRIO` for a window's most urgent state: it imports the shared one too. The link stays a hash, relative to the panel's address: the hub does not know the address its clients reach it by, and the client already knows it. The tie-breakers of the pane order (space number, `99` without one, window index, pane index) stay written in `server/src/status.ts` and in `pending` of `web/src/state.ts`: the two lists are built from different shapes (the hub's flat `StatusPane`, the panel's nested `PaneRef`) and `pending` also orders by machine, so a shared comparator would need an adapter on each side for three subtractions.

### D5. CORS: any origin may read the route, no credential rides on it

**Decision.** Every answer of `/api/status` (200 and 401) carries `Access-Control-Allow-Origin: *` and `Cache-Control: no-store`. `OPTIONS /api/status` is a route that answers 204 with `Access-Control-Allow-Methods: GET`, `Access-Control-Allow-Headers: Authorization` and `Access-Control-Max-Age: 600`. No `Access-Control-Allow-Credentials`: the route never reads the cookie or the Tailscale identity, so another site's page gains nothing it does not already hold.

**Alternatives.** No CORS headers: a script that runs JavaScript in a web view (a BetterTouchTool widget, a desktop widget) could not read the answer.

### D6. The route logs nothing per request

**Decision.** Generating and revoking the status token log one line each (`[estado] …`), never the token. Each status request logs nothing: an indicator asking once a second would fill the log.

### D7. Settings › Estado reuses the extension's token section

**Decision.** The body of `ExtTokenSettings` becomes `TokenSettings` in `web/src/components/TokenSettings.tsx`, taking the token's API path, its title, its description, the confirmation texts and what to show beside a new token. `ExtTokenSettings` (in `Extension.tsx`) renders it with the extension's texts and the panel's address. A new tab `status` («Estado», hint «Token de solo lectura para indicadores externos») renders `StatusTokenSettings` of `web/src/components/StatusToken.tsx`, which renders it with the status texts, the address `${location.origin}/api/status` and an example request, `curl -H 'Authorization: Bearer <token>' <address>` with the new token itself in it so that it runs as copied, each with a copy button. Its routes are `GET /api/status-token`, `POST /api/status-token` and `POST /api/status-token/revoke`, which go through the session and same-origin checks like every panel route.

## Risks / Trade-offs

- [The status token sits in plain text in the indicator's script] → It reads only, it is revoked at once from Settings, and generating another invalidates it.
- [A mistake in the hook opens a panel route to the status token] → `bearerScope` decides on the matched route and is tested; the scenarios of the spec are checked by hand with `curl` against a hub started for the check (opt-in endpoint testing).
- [Fields of `HubStatus` change later and break a client outside the repository] → The type's JSDoc says it is consumed outside the repository; the server standards say a change to it needs the owner's go-ahead.
- [Wiring change: a new store in `index.ts`] → Boot smoke test: start the hub, wait for its ready line, stop it.

## Migration Plan

No data migration: `ext-token.json` keeps its name and format. Deploy as usual. Rolling back leaves `status-token.json` in `dataDir`, which the older hub ignores.
