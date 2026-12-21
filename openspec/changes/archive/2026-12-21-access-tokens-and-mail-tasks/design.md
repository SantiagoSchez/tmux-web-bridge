# Design

## Context

See proposal.md for the motivation. Today `server/src/index.ts` builds two `BearerTokenStore`s (`bearer-token.ts`): `extTokens` (`ext-token.json`, prefix `twbx_`) and `statusTokens` (`status-token.json`, prefix `twbs_`), each holding one SHA-256 hash. `bearerScope()` of `auth.ts` maps `/api/ext/*` to `'ext'` and `GET /api/status` to `'status'`, and the `onRequest` hook checks the matching store before the cross-site check. The panel manages each token through `TokenSettings` (`web/src/components/TokenSettings.tsx`), used by `ExtTokenSettings` (`Extension.tsx`) and `StatusTokenSettings` (`StatusToken.tsx`).

A task's origin is `TaskOrigin` (`shared/types.ts`), a union of `trello` and `github`. `parseOrigin` of `board.ts` validates it; `taskKey`/`duplicateError` of `shared/board.ts` deduplicate it; `Board.launch` reads the card or issue for the rename instruction (`TaskItem`, `renameInstruction` of `tasks.ts`); `Board.done` calls `afterDone` of Trello or GitHub. The panel's `Tasks.tsx` and `TaskForm.tsx` show it through `originKey`, `originPlace` and `originNumber`.

## Goals / Non-Goals

**Goals:**

- One token store and one bearer scope for the status route and the extension's API, with the permission decided in one place for every present and future route.
- An email origin that reuses the board's queue, limits, worktrees and launch, with no code path that reads mail.

**Non-Goals:**

- CORS for `/api/ext/*`: the mail client calls from its backend and the extension from its service worker.
- Any change to the agent tokens (`AgentTokenStore`) or `/api/notify`.

## Request flow

```
mail client backend                 hub (onRequest hook)                   board / tasks
-------------------                 --------------------                   -------------
GET /api/ext/targets  ── Bearer ──> bearerScope → 'access'
                                    AccessTokenStore.check → entry
                                    GET: read is enough ───────────────>  hostTargets
                    <── 200 targets
POST /api/ext/tasks   ── Bearer ──> bearerScope → 'access'
  { origin: { kind: 'mail', … },    entry.access === 'write'? else 403
    host, target, prompt, run }                         ──────────────>  Board.add → parseOrigin (mail)
                                                                          admit: openTaskOf (mail key), MAX_TASKS,
                                                                                 ready('mail') passes, checkTarget
                                                                          run 'now' → launch: TaskItem { mail, subject }
                    <── 200 TaskAddResult / 400 / 409                     renameInstruction + doneInstruction + prompt
                                                                          …window closes → done(): nothing for mail
Stream Deck plugin   GET /api/status ── Bearer ──> 'access', read ──>  hubStatus (CORS headers as today)
browser extension    /api/ext/* ── Bearer ──> 'access'; ping answers { ok, access }
```

## Decisions

### D1. One `AccessTokenStore` replaces both `BearerTokenStore`s

`server/src/access-tokens.ts` holds the list (`dataDir/access-tokens.json`, 0600, temporary file and `renameSync`, as server-standards asks of stores with secrets). It exposes `list` (`AccessToken[]` without hashes), `make(name, access)` returning the token once, `revoke(id)`, and `check(authorization)` returning the matching entry or null. `check` hashes the presented token once and compares it with every stored hash with `timingSafeEqual` (at most 20). `bearer-token.ts`, its test, `TokenInfo` and the four old routes are deleted.

- Context: two single-token stores cannot hold several clients.
- Alternative: a `BearerTokenStore` per token. Rejected: a dynamic number of files and stores in `index.ts`.
- Consequences: server-standards' «A new bearer token for a client outside the panel» workflow becomes «a new client gets a token of the list»; a new kind of bearer token is not needed for a new client.

### D2. The permission a request needs comes from its HTTP method

`bearerScope()` returns `'access'` for `GET /api/status` and anything under `/api/ext/` (matched route, or the raw path when no route matched, as today). A pure helper of `auth.ts`, `accessNeeded(method, route)`, answers `'read'` for `GET` and `HEAD` and `'write'` for anything else, with one exception: `GET /api/ext/branches` needs `'write'`, because it runs `git fetch --prune origin` on the machine before listing the branches. It keeps its method so an extension already installed keeps working (it holds a read-write token), and only the form of a new task needs it. The hook answers 401 `{ error: 'Token inválido o revocado' }` with no entry and 403 `{ error: 'Este token es de solo lectura', code: 'read-only' }` when the entry is read-only and the method needs write. The preflight `OPTIONS /api/status` keeps passing without a token, and both refusals of `/api/status` keep `statusHeaders`. The entry is set on the request (`req.accessToken`, declared beside `req.agentHost`) so `GET /api/ext/ping` can answer `{ ok: true, access }`.

- Alternative: a per-route `config.access` on each Fastify route. Rejected: a new write route that forgets it would be open to read-only tokens; the method is already the REST contract of every `/api/ext/*` route.
- Consequences: a future `/api/ext/*` route that changes state with `GET`, on the hub or on a machine, needs write: it goes in the exceptions of `accessNeeded`; the server-standards rule on authentication states the method rule and the exception.

### D3. The single tokens migrate in the store's constructor

When `ext-token.json` or `status-token.json` exists, the constructor adds «Extensión de Chrome» (write) or «Ruta de estado» (read) with the old hash and `createdAt`, unless an entry with that hash is already in the list, writes `access-tokens.json`, then removes the old files. A crash between the write and the removal leaves both, and the next start finds the hash already listed and only removes the files. An unreadable old file is skipped with a warning, as `BearerTokenStore` does today.

- Alternative: keep the old files so a hub put back on an earlier release still works. Rejected: a token revoked in the new list would come back alive on a downgrade, and the rule is to keep no old path alive. The cost (new tokens after a downgrade) goes in the changelog.

### D4. The last use is written at most once an hour per token

`check` sets `lastUsedAt` in memory on every match and saves the file only when the saved value of that entry is more than an hour older. The store takes `now?: () => number` so the test drives the clock. The panel shows the day.

- Alternative: save on every use. Rejected: the Stream Deck plugin polls `GET /api/status` every second.

### D5. New tokens start with `twbt_`; the migrated keep theirs

Only the hash is compared, so `twbx_…` and `twbs_…` keep working. The prefix only helps the owner tell a twb token apart.

### D6. The email origin is validated and keyed in the existing places

`TaskOrigin` gains `{ kind: 'mail'; account: string; messageId: string; title: string; url: string }` and `WorkItemKind` gains `'mail'`. `parseOrigin` of `board.ts` checks it as the `mail-task-launch` spec says, with `new URL()` for the address and its `protocol` in `http:`/`https:`. `taskKey` returns `mail:<account>#<messageId>` and `duplicateError` says «El correo». `Board.add` reads nothing for it, and `deps.ready` (in `index.ts`) only checks the Trello and GitHub kinds.

- Alternative: deduplicate by `Message-ID` alone. Rejected: two accounts can hold copies of one email, and the owner may want a task for each.
- Consequences: the address check keeps `javascript:` and `data:` out of the board's `<a href>`, since the board runs on the hub's origin.

### D7. An email's launch builds its `TaskItem` without a read

`Board.launch` resolves `item` to `{ kind: 'mail', title: o.title }` at once. `ITEM_WORDS` gets `mail: { item: 'este correo', number: null }`, and `renameInstruction` drops the «Sin <número>» clause when `number` is null. `Board.done` switches on the kind and calls nothing for `mail`. Every `if trello … else github` on the origin becomes an exhaustive switch, so the typecheck finds the call site a fourth origin would miss.

### D8. «Tokens de acceso» replaces the two token sections in the panel

`shared/settings-sections.ts` swaps the `status` id for `tokens` («Tokens de acceso», last in «Conectores»), with its icon in `SECTION_ICONS`. `web/src/components/AccessTokens.tsx` replaces `StatusToken.tsx` and `TokenSettings.tsx`: a `.setting` card explaining both permissions, a form with the name and the permission (default «Solo lectura») and «Crear token», the new token shown once with the extras of «A new token comes with what its client needs» (panel address, status address, `curl` example), and one row per token with its permission, «Creado el …», «Último uso: …» or «Sin usar», and «Revocar» through the `dialog` signal's `confirm`. The `extension` case of `SettingsSection` keeps only `ExtensionMachines`. `settingsTab` is a signal, not stored, so dropping the `status` id leaves nothing behind.

### D9. The panel's origin helpers get the email case

`originKey` → `mail:<account>`, `originPlace` → `Correo · <account>`, `originNumber` → `number | null` (null for mail, and the board and the form's title then show no `#`), the open button «Abrir el correo» in the form and «Correo» on the board. `defaultPrompt` returns an empty string for mail: the panel never creates an email task, it only edits one and keeps its prompt. `itemWorktreeName` already omits the number when it is missing.

### D10. The extension tells a read-only token from an older hub

`background.ts` checks a `HubRefusal` with status 403 and `code: 'read-only'` before the older-hub probe and throws a message that sends the owner to «Ajustes › Tokens de acceso» for a read-write token; `olderHub` is not consulted for it. `options.ts` reads `access` from `GET /api/ext/ping` and warns when it is `read`. Every text that sent the owner to «Ajustes › Extensión» for the token now names «Ajustes › Tokens de acceso».

### D11. Wiring changes need a boot smoke test

`index.ts` loses two stores and four routes and gains a store, three routes and a hook branch. Typecheck and unit tests do not catch a hook that throws at start or a route registered twice, so the tasks include starting the hub against a temporary data folder holding both old token files, waiting for its ready line, calling `GET /api/status` with the migrated status token, and stopping it.

## Risks / Trade-offs

- [The migrated status token can now read the extension's queries, including cards and issues through the hub's accounts] → Accepted in the issue; the section explains what «Solo lectura» opens, and the owner can make a narrower client its own token later.
- [A hub put back on an earlier release has no token] → Stated in the changelog entry; the owner makes new ones.
- [An earlier release cannot read `tasks.json` with an email task] → Same downgrade note.
- [The agent reads an email anyone could write, and the client may skip permissions] → Accepted by the owner; noted in the README section for API clients.
- [An address of a hostile email client is opened from the board] → Only `http:`/`https:` pass, with `rel="noreferrer"` as today.

## Migration Plan

1. The release that ships this moves the tokens on the hub's first start (D3); nothing changes on the machines, in the extension or in the Stream Deck plugin.
2. The kit's next update brings the extension's new texts; an extension of the earlier release keeps working with its migrated token.
3. Rollback: deploy the earlier release and make the extension's and the status route's tokens again in its sections.
