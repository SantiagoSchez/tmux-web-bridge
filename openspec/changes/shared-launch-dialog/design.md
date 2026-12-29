# Design

## Context

The panel's launch fields are Preact components of `web/src/components/`: `Select`, `Sheet`, `Mascot`, `AgentPicker`, `LaunchFields` and `BaseBranch`. The extension draws its own form by hand in `browser-extension/src/content.ts`, with `<select>` elements, and the rules that turn the hub's targets into that form are in its `logic.ts`. The mail client has a third copy.

The first design of this change moved the components to a layer of their own and attached a compiled module to each release, which every client copied. The owner found it too much for what it gives, and on 2026-12-29 chose a frame instead: the hub serves the dialog, and the client shows it.

What was checked with a prototype before this design, on 2026-12-29, in Chrome 156 and, where it says so, Firefox 159:

| Case | Result |
|---|---|
| Extension page in GitHub and Trello, with the hub's page inside it | Loads under both sites' policies. Keys reach the inner page only, and Escape does not close the outer `<dialog>` |
| The same with a hub on `http://` and a private address, in GitHub | Loads and works; Chrome logs a mixed content warning. The prototype's page had its script inside. The built page, with its files apart, failed there: GitHub's `upgrade-insecure-requests` reaches the pages inside the extension's, and Chrome asked for those files on `https://`. D1 takes them into the page |
| The same with a hub on `https://` and a private address | Loads, with no question about the local network and no host permission for the frame |
| A page of the same network, in a `<dialog>` that moves and clips, Chrome and Firefox | Loads and works; keys and Escape stay in the frame |
| A page served from a public address | Chrome asks for the local network permission |
| A plain `<iframe>` in Trello, outside the top layer | Fails: Trello takes the focus back and the keys go to the page |

Then the built page, on 2026-12-29, with the test client of the browser tests (`web/browser-tests/`) in Playwright's Chromium 161, Firefox 162 and WebKit 27.2 on Linux (no Safari on a real Apple device):

| Case | Result |
|---|---|
| The focus on the page's field at `init` | Chromium and Firefox: yes. **WebKit: no.** It ignores the page's `focus()` in a frame of another origin that has had no press of its own, whether the client focuses the frame element, the frame's window or both. The keys still reach the frame's document, and a click on the field focuses it |
| In WebKit, the page focusing its field inside the first `keydown` that types a character | Tried outside the tracked files: the character lands in the field. D6 does this |
| Escape and one-letter keys with the dialog open | The three: they stay in the frame, and the client's dialog stays open |
| The frame around the card, a light or dark dialog over a light or dark page | The three: the client's page shows through, dimmed, in the four cases |

In Chromium and Firefox as automated here the field takes the focus even when the client never focuses the frame, so the browser tests do not tell whether that step of D6 is still needed; the prototype's finding in Chrome stands.

## Goals / Non-Goals

**Goals:**

- The dialog is made once, with the panel's components, and updated with the hub.
- A client needs a frame and some messages, with no library.
- The page is worth nothing to who opens it without being a client: no session, no token, no data.
- The panel looks and behaves as before.

**Non-Goals:**

- Sharing the panel's own forms, which edit tasks, automations and scheduled messages.
- Working in a client whose browser cannot reach the hub.
- The mail client's side.

## The full flow

1. The owner presses the client's button. The client opens its `<dialog>` with a frame at `<hub>/launch-dialog.html` that covers the window.
2. The page posts `ready`. The client checks where it comes from, gives the frame the focus and answers `init` with the texts and the theme.
3. The page draws the dialog and asks `context`. The client reads `GET /api/ext/targets` with its token, in its service worker or its server, and answers with the targets and what it remembers.
4. The page works out the folders, the machine and the agent with `shared/launch-choices.ts`. With the worktree box ticked, it asks `branches` at each change of place and drops an answer that is no longer the current one.
5. On «A la cola» or «Ejecutar ya» the page posts `add` with the task and what to remember. The client adds the origin, posts `/api/ext/tasks`, keeps what to remember when it succeeds, and answers.
6. The page posts `done` with what to say. The client removes the frame and says it.

In the extension there is one page more between the two: content script → the extension's `shell.html` → the hub's page (D7).

## Decisions

### D1. A second page of the panel's build

**Decision.** `web/launch-dialog.html` with its entry in `web/src/launch-dialog/`, built by the same Vite build as `index.html`. It imports the components from where they are and the whole `styles.css`, plus a small stylesheet of its own.

The page is one file, with its script and its styles inside: a site that sends `upgrade-insecure-requests`, as GitHub does, has the browser ask on `https://` for any file the page loads, also through the extension's page, and a hub on `http://` does not answer there. So it has a build of its own, after the panel's, that puts the two in the page and writes its policy (D2).

**Consequences.** No new layer, package or release file. The page weighs about 270 KB and travels at each opening, since it is never stored: in the network of the hub that is nothing. Its fonts stay apart, since one weighs 1 MB: with a hub on `http://`, GitHub leaves the worktree and branch fields in the system's monospaced font. The components do not move, so the panel keeps its own.

**Alternatives.** The compiled module of the first design: a layer, a release file, a shadow root, copied keys and a copy to update in each client. A frame of the panel itself, with its session: the session cookie does not travel to a frame of another site, and any page could then show the owner's panel in its frame.

### D2. The page has no session, no storage and no network

**Decision.** The page cannot use the hub, by three means:

- The page carries, in a `<meta>` before anything else, the policy `default-src 'none'; script-src <hash>; style-src <hash>; font-src 'self'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'`. The build writes the hashes of the script and the styles it has just put in, so they cannot differ, and the hub does not need to know them. Any client may show the page, so there is no `frame-ancestors`, which a `<meta>` could not carry.
- A rule of `.dependency-cruiser.cjs` forbids the entry to reach, through any chain of imports, `api.ts`, `ws.ts`, `auth.ts`, `router.ts`, `notices.ts` and `prefsStore.ts` (below).
- The page is a static file, public as `index.html` already is, and holds nothing.

`prefs.ts` reads the device's settings from `localStorage` when it is imported and writes them back at each change. In a client of the hub's own site the frame shares that storage, so the client's theme would overwrite the panel's. The reading and the writing move to `prefsStore.ts`, which `main.tsx` imports before anything else; `prefs.ts` keeps the signal with its defaults. This changes the panel's start, so its group carries a boot smoke test.

`web-cache.ts` counts the page among the files that are never stored, or a browser could show the dialog of an older build.

### D3. The launch fields take their data from a source

`useLaunchFields` gets a second argument, and the components under it read from it what they read today from the panel's modules:

```ts
interface LaunchSource {
  targets(): Promise<ExtTargets>;
  branches(host: string, target: ExtLaunchTarget): Promise<BranchList>;
  loadOf(host: string): HostLoad | undefined;
  /** The machines known before the targets arrive, for a saved place. */
  hosts(): readonly HostName[];
  agentProposal(host: string, place?: LaunchPlace): AgentId;
  proposingMachine(): string | undefined;
  failed(message: string): void;
}
```

The panel's source is a module of its own, with `/api/targets`, `hub.action`, the board's loads and the toasts. The page's answers from the client's messages: the load and the agent of each machine come in the targets. The names of the types are settled against `shared/types.ts` when it is written.

The functions of the extension's `logic.ts` that build the form go. Those that read or write the remembered choice and shape the request move to `shared/launch-dialog.ts`, with their tests, because both the page and the extension use them.

### D4. The messages

`shared/launch-dialog.ts` holds the types, and `docs/launch-dialog.md` explains them to who writes a client. Every message is an object with `twb: 'launch-dialog'` and `type`.

From the page to the client:

| `type` | Fields | When |
|---|---|---|
| `ready` | `version` | The page has loaded and listens |
| `request` | `id`, `what: 'context'` | The machines and the remembered choice are needed |
| `request` | `id`, `what: 'branches'`, `host`, `target` | The branches of a folder are needed |
| `request` | `id`, `what: 'add'`, `request`, `remember` | A button was pressed |
| `list` | `open` | A list or a sheet opened or closed |
| `action` | `id` | A button given by the client was pressed |
| `close` | `pending` | The owner wants out. With `pending`, a task is being added: the client hides the frame and waits for `done` |
| `done` | `notices: { text, kind }[]`, `saved?` | It is over: the client removes the frame and says the notices. `saved` is the destination, in that mode |

From the client to the page:

| `type` | Fields |
|---|---|
| `init` | `title`, `subtitle?`, `promptHelp?`, `theme`, `mascots?` (default `true`), `notice?`, `mode?: 'task' \| 'destination'` (default `'task'`) |
| `answer` | `id`, and `ok: true, data` or `ok: false, error, action?: { id, label }` |
| `update` | `theme?`, `mascots?`, `notice?` (`null` removes it) |
| `closeList` | none |

- `data` of `context` is `{ targets, item?: { subtitle?, prompt?, worktree? }, remembered? }`. The item can come here and not in `init` because the extension learns the card's prompt from its service worker, with the dialog already open.
- `remembered` and `remember` are `{ place?: { host, folder, name?, temp?, base? }, agents, worktree, skipPermissions }`. The page checks what comes in, field by field.
- The page asks for `context` once, so the counts of the machines are those of the moment the dialog opened, as in the extension's form until now. The owner chose this over a message with new targets, which would have every client ask the hub again every few seconds.
- `request` of `add` is the body of `POST /api/ext/tasks` without `origin`; its `data` is the hub's answer. The page writes the notices from it with `addedNotices` of `shared/board`.

**Compatibility.** The page and the client update apart. Each side ignores the messages and fields it does not know, new fields are optional, and a break is named in the changelog. A test plays a recorded conversation of the first version against the page of each later one.

### D5. Who may talk to whom

- The page takes messages only when `event.source` is `window.parent`. The first `init` fixes the client's origin: from then on it accepts and posts to that origin only. `ready`, posted to `*`, carries nothing but the version.
- Opened at the top level (`window.parent === window`), the page shows a line that says what it is.
- The client takes messages only when `event.source` is its frame and `event.origin` is the hub.
- A site that shows the page in a frame without being a client gets an empty form: the machines come from the client, and only a client has a token.

### D6. What the client does with the frame

- The frame covers the window and has no border. The page draws the backdrop, the card, the lists and the sheets, so nothing is clipped by the client.
- It goes inside a modal `<dialog>`, the client's own if it has one. The top layer keeps the page from taking the focus back, as Trello does.
- **Focus.** Chrome does not let a frame of another origin take the focus on its own. The client focuses the frame at `ready` and only then sends `init`; the page focuses its field at `init`. WebKit ignores that last step until the owner presses something inside the frame, though the keys do reach the page. So when a key that writes a character arrives with no field focused, the page focuses the prompt during that `keydown`, and the character lands in it. There the prompt shows no caret until then.
- **Transparency.** A browser paints a frame opaque when its colour scheme differs from its page's. The frame element and the page's document therefore always have the same one, `light`, whatever the theme; the theme's own scheme goes on the card. `styles.css` sets it on `:root`, and the page's stylesheet overrides it.
- **Escape.** The page closes its open list, else posts `close`. One press does one of the two: the repeats of a key held down do nothing, and each press forgets one whose release never came. The key does not leave the frame, so the client's `cancel` does not fire.
- **The back button.** The client knows from `list` whether a sheet is open, and posts `closeList`.
- **The on-screen keyboard.** Inside a frame the page cannot measure it. The client keeps the frame as high as its own `visualViewport`.
- **The hub does not answer.** The client gives up when `ready` does not come in a few seconds.

The client page of the browser tests does all of this in one short file, and the documentation shows that file.

### D7. The extension puts a page of its own in between

**Context.** GitHub's policy allows frames of a few sites only, and the hub is not one. A frame of the extension is exempt, and the site's list does not reach what is inside it. Its `upgrade-insecure-requests` does, and D1 answers it.

**Decision.** `content.ts` keeps the buttons on the page, the toasts and the site's theme. On a press it opens a modal `<dialog>` in a closed shadow root with `shell.html`, which holds the hub's page and plays the client of D4 with the service worker.

- `shell.html` is a web accessible resource for Trello and GitHub only, with `use_dynamic_url`.
- The content script registers each opening with the service worker, which keeps its source (the card or the issue) in `chrome.storage.session` under a random key. The key goes in the shell's address. The service worker answers `context`, `branches` and `add` only to the extension's own page and with a key it knows, so a page that shows `shell.html` by itself gets nothing.
- Once the shell loads, the content script gives it one end of a `MessageChannel`, posted to the frame's window alone. The theme goes in by it, and the notices and the closing come out: nothing goes through the site's `window`.
- The content script stays able to say a late refusal: with `pending` it hides the dialog and keeps it until `done`.
- While the dialog is open and the focus is outside the frame, the keys are kept from the page, as today, and the focus goes back.
- It adds nothing to the tab's history: an entry behind each open list would drop the pages ahead in a tab that is not twb's. Where the browser has a back button, its press reaches the modal `<dialog>` as `cancel`, which closes the open list first.

**Consequences.** `content.js` gets smaller in every page of both sites: Preact and the mascots are in the hub's page. The mixed content warning of an `http://` hub stays in the console. If Chrome ever blocks those frames, such a hub needs `https://`, or `shell.html` in a window of its own.

### D8. What the extension says when there is no dialog

The shell asks the service worker for the context at the same time as it loads the frame, and draws a small card of its own, with plain elements, when the dialog cannot open:

| Case | How it is known | Card |
|---|---|---|
| No address, or no permission for it | The service worker's check, before the frame | The message of today and «Abrir opciones» |
| The hub does not answer | The request fails | «No se ha podido conectar con twb» and «Cerrar» |
| The hub does not admit the browser | It answers its `/launch-dialog.html` with 401 or 403: behind Tailscale, at an address that does not say who asks, while its API takes the token | «twb no ha admitido este navegador. Comprueba en las opciones que la dirección es la misma con la que abres el panel.» and «Abrir opciones» |
| Older hub | It answers, and its `/launch-dialog.html` is a 404 | «Actualiza twb para usar esta versión de la extensión» and «Cerrar» |
| No `ready` in 8 seconds | A timer | The same as when it does not answer |

A refused or read-only token is not in the table: the dialog opens and shows the message with «Abrir opciones». The notice of a newer extension goes in `init`, with «Recargar».

### D9. A destination is a mode of the dialog

The mail client needs folder, machine and agent in its settings, to save where its tasks go. Loose fields would need a frame in the flow of its form, whose lists cannot leave it. So `mode: 'destination'` shows the same dialog with those three fields and «Guardar», and a client puts a button in its settings that opens it.

This changes what the request asked for, which was the fields on their own, and gives the same result.

### D10. Browser tests for the page

The `web` layer gets a `test` command with Playwright: a test client serves a page of another origin that shows the built dialog, and the tests use the real mouse, keyboard and touch in Chromium, Firefox and WebKit. A small static server sends the page with the hub's own headers, taken from the module the hub uses. They need no hub, no tmux and no agent.

A browser whose system libraries are missing is skipped with a line that names it, and Chromium cannot be skipped. The owner chose these tests, run before the merge and not in the release. They are not an E2E suite: step 8 of the workflow still does not apply.

### D11. The buttons wait for GitHub

**Context.** GitHub sends its pages built and React takes them over (hydration) in the first second. Measured on 2026-12-29 on an issue and on an issue list, in Chromium: the extension put its button at about 0.45 s. On an issue GitHub replaces the title at about 0.8 s, with the extension or without it, and the button with it: a press that falls there is lost, and a press before it makes React take the page over at that moment, so it is lost too. On a list, only the buttons make GitHub build the page again: they are elements React does not expect.

**Decision.** The extension adds nothing inside a `react-app` element until that element has the class `loaded`, which GitHub sets once the page is its own, some hundredths of a second after it replaces that title. A few seconds after it first waits for one, it adds the buttons anyway: the class is GitHub's, and a redesign that drops it must not take the button away. A place outside a `react-app` waits for nothing.

**Alternative.** To follow the press from the button that goes to the one that comes. The list would still be built twice.

### D12. What an option adds to its name stands at the right

The owner asked for it on 2026-12-29, trying the dialog: the folder at the left and its machines at the right, the machine at the left and its count at the right. The sheet of a touch screen already showed them so. `Select` now draws the label and the `detail` as two elements in its three places, the closed drop-down, the mouse's list and the sheet, with the same classes, instead of one text joined with «·» in the first two. `optionText` stays only for the search, whose text goes on holding both.

It is a change of `Select`, so every drop-down of the panel with a `detail` shows it too: the launch forms, the machine of Ajustes › Carpetas, «Rama base» and the keys of the keybar. A variant only for the dialog would leave two looks of one piece, which this change exists to avoid.

## Risks / Trade-offs

- **The dialog depends on the browser reaching the hub, and on the hub admitting it at that address** → both clients meet it, the documentation says both, and D8 and the timeout of D6 say what happens otherwise.
- **An extension newer than its hub stops working until the hub is updated** → the owner updates the hub first and the kit brings the extension from it, so it only happens after going back to an older hub. D8 says it in words.
- **Browsers tighten the rules for frames** (local network, mixed content) → the page is an ordinary address, and it can open in a window of its own with the same messages.
- **Moving the settings out of `prefs.ts` breaks the panel's start** → the boot smoke test, with settings already stored.
- **`useLaunchFields` changes under four forms of the panel** → screenshots before and after, and a task, an automation and a scheduled message added and edited by hand.
- **A site takes the focus or the keys in a way not seen yet** → the check of group 6 in both sites, with the extension loaded.

## Migration Plan

- The hub: nothing to migrate. The page arrives with the release.
- The extension: what it has stored is read as it is. It arrives with the release through the kit, as always.
- Going back is reverting the merge and releasing: no stored data changes shape.
- After the release, the mail client's own change starts. It adds the hub to its `frame-src`.

## Open Questions

None.
