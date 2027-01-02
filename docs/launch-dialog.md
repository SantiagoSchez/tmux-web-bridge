# The dialog that adds a task, for a program of your own

The hub serves a page, `/launch-dialog.html`, with the dialog that adds a task to the «Agentes» board. A program shows it in a frame over its own page, and gets twb's own drop-downs, mascots and colours without copying anything. The page is updated with the hub. This document is for whoever writes such a program, called the client here. The browser extension of this repository is one.

The page has no session and stores nothing. It asks its client for what it shows, with `postMessage`, and the client answers with what its own server gets from the hub. The access token stays in that server. The page connects to the hub only to [dictate the prompt](#dictating-the-prompt).

Two files complete this document:

- [`shared/launch-dialog.ts`](../shared/launch-dialog.ts) holds the type of every message, with a comment on each field.
- [`web/browser-tests/client.html`](../web/browser-tests/client.html) is a whole client in one page, and the one the tests use. Start from it.

## What it needs

- The hub's version has the page: an older hub answers 404.
- An access token with read and write permission, from «Ajustes › Tokens de acceso», in the client's server.
- The browser reaches the hub, not only the client's server.
- The hub admits the browser at the address of the frame: the one the panel opens at. Behind Tailscale, an address that does not say who asks answers the page with 401, and a user the hub does not allow gets 403. The client's server notices neither: its token works at that address too.
- The client's content security policy, if it has one, allows the hub's address in `frame-src`.
- A client on `https://` needs the hub on `https://` too: browsers block an `http://` frame there.
- A client served from a public address, with the hub on a private one, makes the browser ask the user for access to the local network.

## The conversation

Every message is an object with `twb: 'launch-dialog'` and a `type`.

1. The client creates the frame. When the page has loaded, it posts `ready` with the hub's `version`.
2. The client gives the frame the focus and posts `init`: the title, the theme and the rest of what the dialog is drawn with.
3. The page posts a `request` for `context`. The client posts an `answer` with the same `id`.
4. With each folder chosen for a worktree, the page asks for its `branches`.
5. The user presses a button, and the page asks to `add` the task.
6. The page posts `done`. The client removes the frame and shows its `notices`.

### From the page to the client

| `type` | Fields | What the client does |
|---|---|---|
| `ready` | `version` | Focuses the frame, then posts `init` |
| `request` | `id`, `what` and the fields of the next table | Posts an `answer` with that `id` |
| `list` | `open` | Remembers whether something is open that going back closes first: a list, a sheet or a dictation |
| `action` | `id` | Does what the button it gave, in a notice or an error, says |
| `close` | `pending` | Removes the frame. With `pending`, a task is on its way: hides it and waits for `done` |
| `done` | `notices`, `saved?` | Removes the frame and shows each notice (`text`, `kind`) |

### The requests

| `what` | Fields | Where the client's server gets the answer | `data` of the answer |
|---|---|---|---|
| `context` | none | `GET /api/ext/targets` | `{ targets, item?, remembered? }` |
| `branches` | `host`, `target` | `GET /api/ext/branches` | The hub's answer |
| `add` | `request`, `remember` | `POST /api/ext/tasks` with `request` and the task's `origin` | The hub's answer |

- `targets` is the hub's whole answer as it came, with the fields the client does not know, and `item` what the task starts from: `subtitle`, `prompt` and `worktree`.
- The client's server adds the `origin`, which the page does not know. The [README](../README.md#api-de-la-extensión-de-twb) describes the routes and each kind of origin.
- `remember` is what to keep once the hub has the task. The client hands the last one back as `remembered`, untouched: the page checks it.

An answer is `{ type: 'answer', id, ok: true, data }`, or `{ type: 'answer', id, ok: false, error, action? }`. The dialog shows `error` as it comes, so it is a sentence for the user. `action` is a button beside it, `{ id, label }`.

### From the client to the page

| `type` | Fields |
|---|---|
| `init` | `title`, `theme` (`light` or `dark`), and optionally `subtitle`, `promptHelp`, `mascots` (`true` when missing), `notice`, `mode` and `microphone` (`true` when the frame may use it) |
| `answer` | See above |
| `update` | `theme`, `mascots`, `notice` (`null` removes it), each optional |
| `closeList` | none: closes the open list or sheet, or discards the dictation that records |

### Choosing a destination only

With `mode: 'destination'` in `init`, the dialog chooses a folder, its machine and its agent, and adds nothing. Use it for a setting of the client that says where its tasks go. `done` then carries `saved`, with the choice and what to hand back as `remembered`.

## Dictating the prompt

The dialog has a 🎤 beside the prompt, and takes the hub's dictation shortcut, when all of this is true:

- Dictation is on in the hub, and its version can dictate into a form.
- The client's access token can write. The hub then adds `dictation` to the answer of `GET /api/ext/targets`, with a permit to dictate. The permit opens nothing else, and lasts until the token is revoked. The client passes it on inside `targets` and does nothing else with it.
- The client lets the frame use the microphone with `allow="microphone"`, and says so with `microphone: true` in `init`. Without that field there is no 🎤.
- The hub is on `https://`, and so is every page around the frame. Browsers give no microphone otherwise.

The recording mode, the shortcut, the models and the glossary are those of the hub's settings. The page sends the sound straight to the hub, and the client does not see it.

- **`microphone *`.** `allow="microphone"` delegates to the address in `src`. When that address redirects to another origin, or is one that Chrome gives a new name each time (an extension's page with `use_dynamic_url`), the microphone stays blocked: write `microphone *`. Every frame between the client's page and the hub's needs its own `allow`.
- **A `Permissions-Policy` header.** If the client sends one, it has to let the hub's origin use the microphone.
- **Who the browser says is asking.** Chrome asks for the microphone in the name of the page in the address bar, not of the hub, and what the user allows is allowed to that site.
- **The back button.** A dictation is announced with `list`, as a list is. While it records, `closeList` discards it and leaves the dialog open. While the hub finishes its text, `closeList` changes nothing, and the page says with `list` that something is still open.
- **Removing the frame.** It discards a dictation in progress.

## The frame

- **Size.** It covers the window, with no border. The page draws the veil, the card, the lists and the sheets.
- **Colour scheme.** The frame element has `color-scheme: light`, whatever the theme. With another one the browser paints it opaque, and the client's page does not show around the card.
- **A modal dialog.** It goes inside a `<dialog>` opened with `showModal()`, the client's own if it has one. Otherwise a client's page that manages the focus can take it back.
- **The focus.** Focus the frame before `init`: a frame of another origin cannot take the focus on its own.
- **The back button of a phone.** While the page says that a list is open, going back posts `closeList` and leaves the dialog open.
- **The on-screen keyboard.** The page cannot measure it inside a frame. Keep the dialog as high as `visualViewport`.
- **No answer.** A frame does not say that the hub is out of reach, nor that it refused the browser or is too old to have the page. Give up when `ready` has not come in 8 seconds. A page of another origin cannot read which of them it was: name the three in the message, with a link to `/launch-dialog.html`, which shows the hub's answer in a tab.

Escape needs nothing: the key stays in the frame, and the page posts `close` when it has nothing else open.

## Who may talk

- Take a message only when `event.source` is the frame's window and `event.origin` is the hub's.
- Post to the hub's origin, never to `*`.
- The page listens only to the window that holds it, and only to the origin of the first `init`.

## Versions

The hub and its clients are updated apart. Each side ignores the messages and the fields it does not know, and a new field is optional, so a client written today works with a later hub. A break would be named in the [changelog](../CHANGELOG.md). A test plays a recorded conversation of each version against every later page.
