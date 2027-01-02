# Design: dictate the prompt when launching an agent

## Context

Today a dictation belongs to a tmux pane from end to end. `web/src/dictation.ts` opens `/ws/dictate?host&pane`, `server/src/live-dictation.ts` pastes each phrase into the pane and, at the end, replaces them with the cleaned text. The hub already sends each phrase to the browser too (`{ t: 'phrase' }`), which ignores it.

The shared launch dialog is a page of the hub inside an iframe of its client (`docs/launch-dialog.md`). It makes no request: its policy says `connect-src 'none'`, and a rule of `.dependency-cruiser.cjs` keeps the panel's session, API and storage out of its bundle. In the extension it sits two frames deep: the site, `shell.html` of the extension, the hub's page.

Three facts of the browser decide the design:

- A frame of another origin gets the microphone only when every frame above delegates it with `allow`.
- The session cookie is `SameSite=Lax`, so it does not travel from the dialog inside another site.
- Only Chromium lets a page ask whether its frame has the microphone.

**A prototype checked the first one on 2027-01-02**, with Chromium 161 headless, a fake microphone and a test extension built as ours is (closed shadow root, modal `<dialog>`, `shell.html` with `use_dynamic_url`), on a public pull request list of GitHub and a public board of Trello. Neither page sends a `Permissions-Policy` header.

| `allow` of the outer frame (site to shell) | Microphone in the hub's page, on both sites |
|---|---|
| none | `NotAllowedError`, permissions policy violation |
| `microphone` | `NotAllowedError`: the delegation names the dynamic address, not the frame's real origin |
| `microphone *` | Works, and so do the worklet and the websocket |

The inner frame (shell to hub) needed only `allow="microphone"`. A policy with `script-src <hash> 'self'; connect-src 'self'` let the worklet and the socket through, and the socket's `Origin` was the hub's.

**Checked with the built extension (task 7.6)**: a real hub over HTTPS at 127.0.0.1, and the name under which Chrome asks for the microphone, which is the site's. Pages with a signed-in account stay unchecked.

## Goals / Non-Goals

**Goals:**

- One recorder and one 🎤 for panes, for the panel's forms and for the shared dialog.
- The dialog dictates with no session and without ever seeing the access token.
- What the owner has in the field is never lost to a phrase or to the cleanup.
- Any mix of old and new hub, client and extension keeps working, with no 🎤 when a side lacks it.

**Non-Goals:** those of the proposal.

## Earlier decisions

- `2026-12-29-shared-launch-dialog`, D2, **changed in one point**: the dialog's page gets one connection to the hub, the dictation's (D3). It still has no session and no storage, and the boundary rule stays. Its policy opens `connect-src` and `script-src` to the page's own origin, no further.
- `2026-12-29-shared-launch-dialog`, D3 to D7, stay: who may talk to whom, the source of the launch fields, one Escape for one thing, and the extension's page in between.
- `2026-12-13-live-dictation`, D2 to D5 and D7, stay for a pane: one socket per dictation, its messages, the order of the phrases and the notices. `/ws/dictate` gains a target with no pane.
- `2026-12-06-claude-composer`, D6, was a dictation that returned its text, for a composer over the terminal that is gone. It put the whole text in at the end. Here the phrases go in one by one, so D10 tracks where they are.
- `2026-12-21-access-tokens-and-mail-tasks`, D2, stays: `GET /api/ext/targets` needs only read. It gives the permit to a read-write token alone, and handing it over changes nothing.
- `2026-12-14-read-only-status-route`, D2, stays: a pure function of `auth.ts` decides what opens a route, and it is where the new scope is tested.
- `2026-11-17-quick-note-shortcuts`, stays: the dictation shortcut belongs to the hub, which is why the dialog can receive it.

## The flow

In the shared dialog:

```mermaid
sequenceDiagram
  participant C as Client (extension or mail client)
  participant D as Dialog (page of the hub)
  participant H as Hub
  D->>C: ready
  C->>D: init { microphone: true }
  D->>C: request targets / context
  C->>H: GET /api/ext/targets (access token)
  H-->>C: ExtTargets { dictation: { permit, button, shortcut } }
  C-->>D: answer, passed on as it came
  Note over D: the owner presses 🎤
  D->>H: websocket /ws/ext/dictate (permit as subprotocol)
  D->>H: audio frames
  H-->>D: { t: 'phrase', text }, once per pause
  Note over D: each phrase goes in at the cursor
  D->>H: { t: 'stop', context }
  H-->>D: { t: 'done', text, fallback? }
  Note over D: the cleaned text replaces the phrases
```

In the panel's forms the socket is `/ws/dictate?to=text`, opened with the session, and the rest is the same.

## Decisions

### D1. The hub's dictation gets a target: a pane or text

**Context.** `LiveDictation` mixes what is common (the voice process, the order of the phrases, the discard, the cleanup) with what is the pane's (pasting, reading the screen, replacing, Enter).

**Decision.** The pane's part moves behind an interface with two implementations. Its three operations are: take a phrase, give the context for the cleanup, and finish. The pane's keeps today's behaviour, its errors and its log line. The text one sends the phrases, takes its context from the `stop` message and returns the clean text in `done`. `DictateFallback` does not change: `pane` and `attachment` never come from it.

`context` is the text of the field without what was dictated. The hub cuts it to its last 4,000 characters. It serves only for the cleanup model to spell names as the field does, as the screen does for a pane.

**Consequences.** The tests of `live-dictation.test.ts` on panes must pass unchanged: they prove that the move changed nothing.

### D2. The panel's forms use `/ws/dictate` with `to=text`

**Decision.** The same route, with the session it has today. With `to=text`, `host` and `pane` are not read. A request with neither `to=text` nor a valid pane is refused as now.

**Consequences.** A panel newer than its hub cannot happen: the hub serves the panel.

### D3. The shared dialog dictates through a route and a permit of its own

**Context.** The dialog has no cookie, and the contract says it never gets the access token. Passing the audio through the client was the alternative: it would put the whole dictation protocol in the contract and make every client write it, with binary frames crossing two frames of `postMessage`.

**Decision.** `/ws/ext/dictate` opens with a permit and only dictates to text. The permit belongs to the client's access token and is permanent, as the owner asked on 2027-01-02: it has no expiry and outlives a restart of the hub.

- It is worked out, never stored: an HMAC-SHA256 of a fixed text, keyed with the hash of the access token that the hub already keeps, in base64url. The same token always gives the same permit, and nobody can get the token or its hash from it.
- `GET /api/ext/targets` hands it over when dictation is on and the token is read-write. `GET /api/targets`, the panel's, does not.
- When the socket opens, `AccessTokenStore` compares what came with the permit of each read-write token, in constant time and against all of them. There are at most 20.
- Revoking the token ends its permit at once, and closes the sockets opened with it.

**Alternative.** A random ticket in the hub's memory, with 12 hours of life. It limits what a leaked one is worth, but a dialog left open stops dictating after that time or after a restart of the hub, and the hub would need a store with its limits.

**Consequences.** A leaked permit serves until the owner revokes its token. What it gives is turning sound into text on the hub, which costs it processor time. It reads nothing, launches nothing and types nowhere. The hub keeps no new data, and there is no ticket to renew.

### D4. The permit travels as a websocket subprotocol

**Context.** A browser cannot set headers on a websocket. In the address, the permit would reach the log of the hub, whose `LOG_LEVEL=info` writes each URL, and that of any proxy in front.

**Decision.** The dialog opens the socket with the subprotocols `twb-dictate` and the permit. The hub reads the header `Sec-WebSocket-Protocol` and answers `twb-dictate`, never the permit.

**Consequences.** base64url fits the characters a subprotocol allows, so nothing is encoded.

### D5. The permit is checked in every authentication mode, and so is the origin

**Context.** With Tailscale, the owner's identity travels with any request of their browser, whatever page makes it.

**Decision.** `/ws/ext/dictate` gets a scope of its own in `bearerScope`. Its check is always the permit and then `sameOrigin`, and it never looks at the session or at Tailscale's identity. A permit is looked at on no other route.

Another origin is refused before the socket opens. A permit that no longer works is refused just after, with `{ t: 'error' }` and a close, as `/ws/dictate` refuses today: a browser does not tell the page why a socket failed to open, and the dialog has to say that the access token was revoked.

**Consequences.** A site that frames the dialog's page with an invented permit gets a refusal. A site that got hold of a real one is refused too, by its origin. A program outside a browser can pretend the origin, so against it only the permit counts.

### D6. `ExtTargets.dictation` carries the settings the browser needs, and no more

**Decision.** `dictation?: { permit: string; button: DictationButton; shortcut: string }`. The model, the glossary, the cleanup and its limit stay in the hub, which applies them. It comes with the machines because every client already asks for them and passes the answer on as it is: the extension's `dialogContext` needs no change for it.

The state of the voice model is not in it. It would be old by the time the owner presses: the hub answers when the socket opens, with «Descargando el modelo de voz: 40 %» or the reason it has.

**Consequences.** A setting changed while the dialog is open applies the next time it opens.

### D7. The client says that its frame has the microphone

**Context.** A 🎤 that always fails is worse than none. Asking the browser works only in Chromium.

**Decision.** `init` gains `microphone?: true`. The dialog shows the 🎤 when three things are true: the client said so, `dictation` came with the machines, and the browser offers `navigator.mediaDevices`, which it does only on a secure page.

**Consequences.** Clients of today show no 🎤 until they add the attribute and the field. `docs/launch-dialog.md` says how, with the `microphone *` that a redirected address needs.

### D8. The extension delegates with `microphone *` to its shell, and plainly to the hub

**Decision.** `content.ts` sets `allow="microphone *"` and `shell.ts` sets `allow="microphone"`, and adds `microphone: true` to its `init`. The manifest asks for no new permission, so Chrome does not stop the update to ask the owner.

**Consequences.** `*` lets any page that the outer frame shows use the microphone. That frame sits in a closed shadow root and only ever shows `shell.html`, which shows only the hub. The browser still asks the owner first.

### D9. One recorder in the browser, which knows neither panes nor forms

**Decision.** `web/src/dictation.ts` splits in two:

- `web/src/recorder.ts`: the microphone, the worklet, the socket, the phases, the keys and the 🎤's gestures. It gets a target and a configuration (recording mode, shortcut, notices). It imports nothing of the panel's session, API or storage, so the dialog can use it under its boundary rule.
- `web/src/dictation.ts`: the panel's configuration, from `hubSettings`, and the target of a pane.

A target says which socket to open, what to do with a phrase, with the end and with a failure. There are two: the pane, which does nothing with a phrase since the hub typed it, and the field (D10). `dictating` stays one signal for the page and holds its target, so `panelBuild.ts` still holds a reload while anything is being dictated.

`MicButton` takes a target in place of `hostId` and `paneId`, and its labels drop «enviar» for a field: «Parar el dictado», «Suelta para terminar el dictado».

**Consequences.** The comment of the boundary rule says that the page makes no request. It is corrected; the rule stays.

### D10. The field keeps track of what was dictated

**Context.** The owner can write while they dictate, and the cleanup arrives seconds later. An offset taken at the start would be wrong by then.

**Decision.** `shared/prompt-dictation.ts` holds pure functions over `{ text, start, end, touched }`, the range of what was dictated:

- **Begin**: the range is empty, at the cursor. A selection is not replaced: the range starts at its end. A field that never had the focus starts at its end.
- **Phrase**: it goes in at `end`, with a space on each side where there is neither space nor line break nor the field's edge.
- **Edit**: the change is found by the common start and end of the two texts. Before the range it moves it, after the range it does nothing, and inside it sets `touched`. With nothing dictated yet there is nothing to change: the range moves and `touched` stays unset.
- **Finish**: with `touched`, or with no clean text, the phrases stay. Otherwise the clean text replaces the range.

The cursor stays where the owner has it, and follows the text when it was at the end of the range. A selection does not: it would grow over each phrase, and the next key would erase what was dictated. It keeps the text it had: no phrase goes inside it, and where the clean text replaces part of it, only what is outside stays. One that held all of the replaced text holds the clean text. Which of the two goes in is said by who puts it: a clean text that only adds a full stop looks like one more phrase. An edit that the form makes itself, such as the item's text arriving late, goes through the same function.

**Consequences.** With `touched`, the form says «Has cambiado lo dictado: va tal y como se oyó». The field's native undo does not cover a phrase, as it does not cover other changes made by the page today.

### D11. The form on top owns the dictation's keys

**Context.** `WindowView.tsx` listens to the shortcut for the open pane, and the panel's forms open over it.

**Decision.** A field with a 🎤 registers itself while it is mounted, in a stack. One listener for the page, in the capture phase, gives the key to the top of the stack, else to the open pane. The dialog's page has the same listener with its one field.

Escape goes to a dictation that records before it reaches `Sheet.tsx`, `TaskDetail.tsx` or the dialog's `useDialogKeys`, and its release is claimed too, since the dialog closes on the release. An Escape or a phone's back button that reaches the client and not the frame follows the same rule with the messages there are: from its first press to its end, the dialog reports a dictation as an open list (`list`), and `closeList` discards it while it records. Every client, those of today included, then discards before it closes. A `closeList` that leaves something open, as one while the hub finishes does, is answered with `list` open again: a client that counted it as closed would close the dialog on the next press and lose the text. While the hub is finishing a field's dictation, Escape does nothing: closing would lose the cleaned text, and the wait has its own limit. A pane's Escape is its program's then, as before.

A dictation into the pane that is recording when a form opens stays the pane's: the keys stop it or discard it before they are the form's. The form's 🎤 follows the keys: it shows the pane's dictation, with the words of a pane's (its end may send), and a press ends it. With «Dictar» on it, a tap would have sent an unfinished sentence to the agent. In hold mode too, a press ends it, as a press on the window's button ends one started with the shortcut. A pane's button never shows a field's dictation: the field goes away with its form, and its dictation with it.

The end of a pane's dictation gives its terminal the keyboard, for the Enter that sends it. With a form over the window it does not, by the rule that `terminal-focus` has for a window that opens: what the owner types in the prompt would reach the agent.

**Consequences.** The shortcut still gives way to another one with its combination, as `keyboard-shortcuts` says.

### D12. A form waits for its dictation

**Decision.** Launch, add and save are disabled from the press that starts a dictation into the form's field until it ends (`dictationInto`), so also while the microphone opens, and Ctrl+Enter follows the button. Only the shared dialog has Ctrl+Enter. Stopping the dictation and launching at once was the alternative. It would launch a text that the owner has not read, which is what «Enviar al terminar» does and what this change leaves out.

Closing the form discards the dictation and releases the microphone. In the shared dialog the page also does it on `pagehide`, for a client that removes the frame by itself.

### D13. Notices go where each page shows them

**Decision.** The recorder hands its notices to its configuration. The panel uses `toast`. The dialog has none: it shows the notice under the prompt, in a `role="status"` line that the next dictation clears.

For a blocked microphone in the dialog, the text names the page the owner is in: «El micrófono está bloqueado para este sitio. Actívalo en los ajustes del navegador para la página en la que estás.»

## Risks / Trade-offs

- **Trello or GitHub could send a `Permissions-Policy` with no microphone** → the 🎤 fails with the blocked notice and the form works as before. Nothing in the extension can get round it.
- **The browser may remember the permission for the site, not for twb** → then Trello or GitHub could use the microphone without asking again. It does: Chrome asks under the site's name (task 7.6), so the extension's README and `docs/launch-dialog.md` say so.
- **The owner's hub on `http://`** → no 🎤 in the dialog, and the documents say why.
- **Two dictations at once, one in the panel and one in a dialog** → the voice process already takes several sockets, as with two devices today.
- **The split of `dictation.ts` can break dictating into a pane** → its behaviour gets browser tests before the split (task 4.2). It has none today.

## Migration Plan

Nothing stored changes. The order of release does not matter:

| Hub | Client | Result |
|---|---|---|
| new | old | no 🎤: `init` has no `microphone` |
| old | new | no 🎤: `targets` has no `dictation` |
| new | new | 🎤 |

To go back, the previous release of the hub is deployed: the dialog loses its 🎤 and the rest works.

The mail client adds the attribute and the field in its own repository, after the release.

## Bootstrap

The hub's start gains a websocket route, and the `onRequest` hook a scope. Task 3.7 is its boot smoke test.

## Open Questions

None.
