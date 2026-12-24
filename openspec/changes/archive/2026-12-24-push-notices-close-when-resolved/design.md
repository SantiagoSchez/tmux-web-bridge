# Design

## Context

Every push leaves through `PushService.send()` (`server/src/push.ts`), which forgets it once the push services accept it. `web/public/sw.js` shows it, tagged so that a newer one of the same tag replaces it. A notification leaves the device only when it is tapped, or when the panel shows its window (`web/src/components/App.tsx`). The hub does not know which notices are still on a device.

What the browsers allow, read in their documentation and source:

- **Chrome** counts each push that shows nothing against an allowance, unless a tab of the site is visible or another notification of the site stays shown. Without allowance, it shows a generic silent notification of its own.
- **Safari** revokes the subscription of a site whose push shows nothing.
- **Firefox** counts such pushes against a quota that a visit renews.
- A push service takes a body of at least 4096 bytes, encryption included.

The panel's service worker is plain JavaScript that no bundler touches, and `web` has no test runner.

## Goals / Non-Goals

**Goals:**

- One rule, in the hub, says when a notice is resolved. The panel and the closing push both follow it.
- A hub restart loses no open notice.
- Closing never removes a notice newer than the one resolved.

**Non-Goals:**

- See the proposal. This design adds no setting: closing is not optional.

## Flow

1. Something needs the owner. Its producer calls `push.send(payload, only, { about })`, where `about` says what the notice depends on (D2).
2. `PushService` records the notice as open with its time `at`, broadcasts `openNotices`, and sends the payload with `at` in it. Each endpoint that accepts it is added to the record.
3. `sw.js` shows it and keeps `tag` and `at` in the notification.
4. The owner settles it: in the terminal, in any panel, or from a notification. The hub sees the new state and takes the notice off the list (D3).
5. The hub broadcasts `openNotices` at once. Each connected panel closes its device's notifications that are not in the list and are older than it (D4), and tells the hub which ones it closed (D6).
6. Two seconds later the hub sends `{ close, at }` to the endpoints of the record that belong to Google's push service and have not told the hub that the notice is gone (D5). `sw.js` closes it and shows nothing.

## Decisions

### D1. The hub keeps each open notice, with its devices, in a file of its own

`server/src/open-notices.ts` holds `OpenNotices`: one record per push that has `about`, `{ at, tag, about, devices }`, saved in `push-notices.json` (mode 0600) of the data directory with a temporary file and a rename. `PushService` owns it.

- `at` identifies the notice. It comes from the hub's clock and always grows: the later of the clock and the last `at` plus one.
- The record exists before the push leaves, so a list sent meanwhile already names it.
- A device shows one notice per tag. An endpoint that accepts a notice joins its record and leaves the older ones of the tag. The newer notice may go only to the computer: the phone then stays in the record of the earlier one, which closes on its own terms.
- A record without endpoints, with no push of it on its way, is dropped: nobody accepted it, every device said it is gone, was unsubscribed, or moved to a newer notice. One read from the file without endpoints was on its way when the hub stopped, and some device may show it: it stays listed until it is resolved.
- `unsubscribe`, and an endpoint its service answers 404 or 410 for, leave every record.
- A file that is missing or cannot be read counts as no open notices, with a warning when it cannot be read. An entry without the shape of a notice is left out, with a warning too, and the others stay.

**Consequence**: a deploy keeps the list. Without the file, the panel would close notices still waiting after each restart, or could never close those sent before it.

**Alternatives rejected**: deriving the list from the panes' states at each moment, which cannot tell which devices were sent a notice, so the closing push would go to all of them. One record per tag, taken over by the newest notice: a question on the phone, answered at the computer, would stay there while the finished turn that followed waits only on the computer.

### D2. A notice says what it depends on

`send()` takes `about`, one of:

| `about` | Producers |
|---|---|
| `{ kind: 'pane', host, serverPid, pane, state }` | `Notifier` (question, permission, finished turn), with the state the notice is about and the pid of the machine's tmux server, `null` when the reading has none |
| `{ kind: 'message', id }` | `AgentMessenger` |
| `{ kind: 'activity' }` | account switch, Gemini warning and restart, automation and scheduled message that could not launch, failed deletion of a worktree |

A payload sent without `about` carries no `at` and is neither recorded nor closed: the test notification, the Copilot threshold and the notice of a pane the hub cannot find in its tree. The notifications a device already shows when this version arrives carry no `at` either, so they stay.

### D3. A notice is resolved by the state of things, not by an event

`PushService.settle(resolved: (about) => boolean)` takes off the list the open notices the predicate names. `server/src/index.ts` calls it when something that may resolve one changes:

- **Pane**: at each `change` of a host whose reading is good, for the notices of that host. Resolved when the pane is gone, or when its state is not the one of the notice, unless one is a question and the other a permission request. A pane id names a pane only on the tmux server that gave it: when both pids are known and differ, the notice is resolved. A host without a good reading resolves nothing. Removing a machine from the panel resolves all of its notices.
- **Message**: at each `change` of the messages, and once at start. Resolved when the message is not `pending`.
- **Activity**: at the panel's `activitySeen`.

The rule compares with the state of the notice because a finished pane may show 🤖 from the first moment: an idle terminal shows its window, so the kit does not mark it ✅, and its notice goes out all the same. That notice is recorded with 🤖 and stays until the agent works again.

**A permission request whose pane shows 🔨** needs no rule here: the hub's reading of the machine already says 💬 while the menu is on screen (D9).

`send()` runs the pane's rule once more after recording a notice, since the owner may have answered while the hub read the question's options. `index.ts` gives it the rule.

**Consequence**: a restart, a closed pane and a missed transition need no code of their own. **Alternative rejected**: resolving on `transition`, which a closed pane and the first reading after a restart do not emit.

### D4. The panel closes what the hub's list leaves out

A new `ServerMessage`, `{ t: 'openNotices', open, at }`, goes to every panel when the list changes and in the snapshot of each connection. `open` holds the `at` of each open notice, which identifies it, and `at` is the hub's time of the list, from the same growing clock.

`shared/notices.ts` holds the pure rule `resolvedNotices(shown, open, at)`: the shown notifications that carry an `at` older than the list's and not in it. `web/src/notices.ts` reads `registration.getNotifications()`, applies it, closes them and reports them (D6). It runs whether the page is visible or not.

A notice may be resolved before its notification shows, and the list that leaves it out finds nothing to close. So `sw.js` posts `{ type: 'noticeShown' }` to its windows after it shows a notice that has `at`, and the panel applies the last list again. Without it, the notice would stay in Firefox and Safari, which get no closing push.

The comparison with `at` is what protects a phone that wakes with an old list still to be read: a notice sent after that list is newer than it.

The effect of `App.tsx` that closes the notice of the window on screen stays, and reports what it closes.

### D5. The closing push goes only to Google's push service

After a notice is resolved, the hub waits 2 seconds and sends `PushClose`, `{ close: tag, at }`, with the notice's `at`. It goes to the record's endpoints of Google's push service: the hosts `fcm.googleapis.com` and `jmt17.google.com`, which Chrome's Beta, Dev and Canary channels use. Both are compared whole, never by a part of the name.

- **Why 2 seconds**: a connected panel closes the notice and reports it first, which spends none of Chrome's allowance. A device that accepts a newer notice of the tag inside those seconds leaves the record and gets no closing push, since the new notice replaces the old one by itself.
- **Headers**: the topic of the notice, so it replaces one still pending for a phone without connection; urgency `normal`; TTL of 24 hours, so a phone that was off gets it.
- **Order**: the pushes of one tag to one endpoint run one after another, and each closing push checks again, when its turn comes, that the endpoint is still in the record. Otherwise a closing push still on its way could replace, by their shared topic, a newer notice pending in the service.
- **Mute and quiet schedule**: they do not hold it back. It shows nothing and removes something from the screen.
- **A failure that may pass** (no answer, a network error, 429 or 5xx): the endpoint stays in the record and the hub tries again 1 minute and 10 minutes later, each time through the queue of its tag and with the same check. After the third failure it gives up, and the notice closes when the panel opens. Any other refusal is not tried again.
- **A restart inside the 2 seconds, or before a retry,** loses that push. The notice then closes when the panel opens. Accepted: the wait is short.

`sw.js` tells the two payloads apart by `close`, closes the notifications of that tag whose `at` is not newer, and shows nothing.

**Alternative rejected**: sending it to every browser. Safari would end the subscription, and with it every notice on the iPhone.

### D6. The device says when a notice has left it

`POST /api/push/gone` with `{ endpoint, tag, at }` takes that endpoint out of the tag's records, resolved or not, whose `at` is not newer than the given one. A device may say so before its push service has answered the hub: a push on its way remembers it. It answers 204, also for an unknown tag or endpoint, and 400 for a malformed body. It sits behind the session, as the other `/api/push` routes.

`sw.js` calls it on `notificationclick` and on `notificationclose` (the owner swiped it away), and `web/src/notices.ts` when the panel closes some. A call that fails is dropped: the cost is one closing push that finds nothing to close.

### D7. «Actividad» counts as seen when the owner opens it, comes back to it or touches it

The panel sends `{ t: 'activitySeen' }` when the sheet opens and when a page with the sheet open becomes visible. The hub then settles every `activity` notice.

An event that arrives with the sheet open, live or with a reconnection, may find nobody in front of the screen. The panel remembers it and sends `activitySeen` at the first sign of the owner on that page: a key, a tap, the wheel or a pointer that moves. A `pointermove` counts only when the screen position changed, since a browser may send one after a layout change with the mouse still. Closing the sheet forgets it. An `activitySeen` sent while the socket is not open, or while a ping waits for its answer, may be lost, so the panel sends it again once it reconnects, if the sheet is still open and visible. The owner chose this over closing as the event arrives, which hid from the phone a failure nobody had seen.

Every producer adds its event and calls `send()` in the same turn, and `send()` records the notice before it waits for anything. So by the time the panel gets the event and answers `activitySeen`, the notice is already recorded and settles.

### D8. The message's notification shows up to 1000 characters and always both buttons

`pushOf()` of `server/src/agent-messenger.ts` stops choosing the buttons by length. The text, in one line, is cut at 1000 characters (code points, so none is split), or earlier when the whole payload in JSON would pass 3800 bytes, which leaves room for the encryption within 4096. A cut text ends with «… (faltan N caracteres)», or «… (falta 1 carácter)», N counted on that same one-line text.

The receiver always gets the message whole: the cut is only in the notification. How many lines Android shows when the notification is expanded depends on the phone; the documentation gives no figure.

**Consequence**: the owner can accept a message without having read its end, which the previous rule prevented on purpose. The owner chose it, and the notification says that text is missing.

### D9. The hub's reading of a pane follows the permission's menu, not only the kit's mark

The kit goes from 💬 to 🔨 with any tool of the pane, a subagent's included, while the menu still waits. The pane then left «Pendientes» with nothing answered. So `HostMonitor` corrects the state as it reads the machine, before it publishes it: a pane marked 🔨 whose agent has a menu on screen (its `parseChoices`) stays 💬. Its window and its space take the corrected state too.

- **Which panes it reads**: the ones the hub last published as 💬, on the same tmux server; the ones whose permission request the kit told the hub of (`POST /api/notify`) since the last reading, whether or not a push followed, since a subagent may change the mark before the hub reads it; and, in the first reading after the hub starts or the machine comes back from having no sessions held, every pane marked 🔨 with an agent. The last case is what keeps the state across a restart of the hub. In that first reading, a pane with a permission notice still open for that tmux server (`push-notices.json`) counts as published 💬: the hub does know that it waited. A pane that works from the start of its life is not read: the kit marks its permission 💬 first.
- **When**: at each poll, for as long as the pane is marked 🔨 and published 💬. Once the menu is gone, the pane is 🔨. A screen without the menu is read once more, 150 ms later, before the pane is let go, in a first reading too: one read while the agent redraws would lose the permission for good. The screens of one poll are read at the same time, and a pane shown in several spaces once.
- **A screen that cannot be read**, or a pane whose agent is not known, leaves 💬 a pane published so or told of by the kit. Any other pane of a first reading keeps the kit's mark and is read again at each reading until its screen can be read: the hub does not know yet whether it waits. If its menu then shows, it turns 💬 with no notice, as in a first reading that finds the menu: it waited already.
- **A question** needs none of this: the kit leaves 🙋 alone until it is answered.

Everything that reads the state follows: «Pendientes», the tabs and the tree, the page's icon, the status route with the Stream Deck, «Actividad», and the notices, which no longer read the screen on their own.

**What stays as it is**: tmux's own bar and `prefix + g` on the machine use the kit's mark, so they still show 🔨. **Alternative rejected**: fixing the kit. Claude Code's hooks do not say which agent of the pane asked, rejecting a permission runs none, and each machine would need the new kit.

## Payloads

| Payload | Change | Producers | Consumers |
|---|---|---|---|
| `PushPayload` | `at?: number` | `PushService.send` | `sw.js` |
| `PushClose` | new: `{ close: string; at: number }` | `PushService` | `sw.js` |
| `ServerMessage` | `{ t: 'openNotices'; open: number[]; at: number }` | `index.ts` | `web/src/ws.ts` |
| `ClientMessage` | `{ t: 'activitySeen' }` | `web` | `index.ts` |
| `POST /api/push/gone` | new: `{ endpoint, tag, at }` | `sw.js`, `web/src/notices.ts` | `index.ts` |

The change touches the wiring of `index.ts`, so it needs a boot smoke test, and the audit of every producer and consumer above.

## Tests

- `OpenNotices`, `PushService` with the push service as the only mocked boundary, and `shared/notices.ts`: from `server/src/*.test.ts`.
- `sw.js`: `server/src/service-worker.test.ts` runs the real file in `node:vm`, with the browser's API (registration, clients, `fetch`) as the mocked boundary.
- What a real Chrome does with a closing push is checked by hand on a phone, in the trial on the hub.

## Risks / Trade-offs

- **Chrome's allowance runs out** → it shows «Este sitio se ha actualizado en segundo plano» for a moment. The 2 seconds, D6 and the endpoints of the record keep the closing pushes to those a device needs. The owner accepted the rest.
- **A device with the previous service worker** gets a closing push → it shows an empty notification. It lasts until the panel is opened once on that device after the update. The release notes say so.
- **`getNotifications()` on an iPhone** is documented but was not tried → check it on a real one. If it returned nothing, notices there would stay as today.
- **A window with two agents** shares one tag: on a device, the second agent's notice replaces the first's, as today. The first one is not shown again when the second is resolved.

## Migration Plan

Deploying creates `push-notices.json`. Going back to the previous version leaves the file unused, and a page of either version ignores the messages it does not know.

## Open Questions

None.
