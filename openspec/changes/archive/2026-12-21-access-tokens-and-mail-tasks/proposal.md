# Proposal

GitHub issue: [Issue #222](https://github.com/SantiagoSchez/tmux-web-bridge/issues/222) (the refinement is in its body).

## Why

A self-hosted mail client wants an «Abrir en twb» button that adds a task to the board from an email, called from its own backend so it works on a phone too. Two things stop it today: the hub has one token for the extension's API, shared by any client that would use it, and a task can only come from a Trello card or a GitHub issue. The status route has a second token of its own, with the same one-of-a-kind limit.

## What Changes

- **BREAKING (panel API, same release)**: the two single tokens (`ext-token.json`, `status-token.json`) become a list of named access tokens in `access-tokens.json`, each read-only or read-write, made and revoked one by one. `GET|POST /api/ext-token`, `POST /api/ext-token/revoke`, `GET|POST /api/status-token` and `POST /api/status-token/revoke` are replaced by `GET /api/tokens`, `POST /api/tokens` and `POST /api/tokens/:id/revoke`. Only the panel calls them.
- A read-only token opens `GET /api/status` and the reads of `/api/ext/*` (`GET`, `HEAD`); a read-write token also opens their writes (any other method, today `POST /api/ext/tasks`). A read-only token on a write gets 403 with `code: 'read-only'`.
- On start, the hub moves the two existing tokens into the list: the extension's as «Extensión de Chrome», read-write; the status token as «Ruta de estado», read-only. Their clients keep working untouched.
- Each token shows its name, its permission, when it was made and when it was last used.
- «Ajustes › Tokens de acceso» replaces «Ajustes › Ruta de estado»; «Ajustes › Extensión» keeps only the machines that receive the extension.
- `GET /api/ext/ping` also answers the token's permission, and the extension's options warn when its token is read-only; the extension reports a read-only refusal as such, never as an older hub.
- **Payload**: `TaskOrigin` and `WorkItemKind` (`shared/types.ts`) gain `mail`: `{ kind: 'mail', account, messageId, title, url }`. `POST /api/ext/tasks` (and `POST /api/tasks`) accept it; the board deduplicates it by account and `Message-ID`, shows it as «Correo · <cuenta>» with a «Correo» link, launches it without reading anything and does nothing with the email when the task is done.
- The Stream Deck plugin's hints and README send the owner to «Ajustes › Tokens de acceso».

## Capabilities

### New Capabilities

- `access-tokens`: named bearer tokens for clients outside the panel, their two permissions, which routes each opens, how they are stored, migrated, made and revoked in «Ajustes › Tokens de acceso».
- `mail-task-launch`: tasks of the board whose origin is an email: what the hub accepts, how it deduplicates, launches and closes them.

### Modified Capabilities

- `status-api`: the status route is opened by any access token; the requirements of the single status token (its scope, its storage, its Settings section) move to `access-tokens`.
- `task-board`: a task's origin may be an email, shown with its account.
- `browser-extension`: its token comes from «Ajustes › Tokens de acceso»; «Ajustes › Extensión» holds only its machines; the extension reports a read-only token.
- `settings-screen`: the «Conectores» block lists «Trello», «GitHub», «Extensión», «Tokens de acceso».
- `stream-deck-plugin`: its token is an access token of «Ajustes › Tokens de acceso».

## Impact

- Layers: **server** (`server/src/access-tokens.ts` replacing `bearer-token.ts`, `auth.ts`, `index.ts` wiring and routes, `board.ts`, `tasks.ts`, `shared/types.ts`, `shared/board.ts`, `shared/settings-sections.ts`), **web** (`AccessTokens.tsx` replacing `StatusToken.tsx` and `TokenSettings.tsx`, `Extension.tsx`, `Settings.tsx`, `Tasks.tsx`, `TaskForm.tsx`), **browser-extension** (`options.ts`, `logic.ts`, `background.ts`, `static/options.html`), **stream-deck-plugin** (the hints of `ui/*.html`, README).
- Data: `dataDir/access-tokens.json` (new, 0600); `ext-token.json` and `status-token.json` are migrated and removed. A hub put back on an earlier release finds no token and needs new ones.
- `tasks.json` may hold `mail` tasks, which an earlier release cannot read.
- No external service: the hub never reads the email nor calls the mail client.
- No new environment variable.

## Non-goals

- The extension opening emails, or the hub reading mail through any account or server.
- Finer permissions (per route, machine or folder), or token expiry.
- The machines' agent tokens (`/api/agents/*`), which the kit manages.
- A prompt template for emails in Settings: the client sends the prompt.
- Browsing emails in the task explorer.
- Telling the mail client when a task launches or ends.
- Refusing `skipPermissions` on a mail task: the owner chose to accept it as on a card or an issue.
