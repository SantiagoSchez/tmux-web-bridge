# Proposal

## Why

On Android, the notification of an agent's message often offers only «Rechazar»: «Aceptar» shows only when the whole text fits in 140 characters, which few messages do. And no notification leaves the phone when what it asks for is settled elsewhere: a message decided in the panel, a question answered at the computer or a finished turn already seen stay there until the owner swipes each one away. The only notice the panel closes today is that of the window it opens.

There is no GitHub issue for this change: the owner asked for it in the chat, and chose both behaviours below.

## What Changes

- The notification of an agent's message always offers «Aceptar» and «Rechazar». Its text grows from 140 to 1000 characters, and when it is still cut it says how many characters are missing. The owner accepts that a message can be accepted without having read its end.
- The hub keeps which notices are still open. A notice closes on every device once it is resolved:
  - a window's, when its pane leaves the state the notice was about (answered, working again, seen or closed);
  - an agent message's, when the message no longer waits for the owner (accepted, rejected, expired);
  - one about something kept in «Actividad» (an automation or a scheduled message that could not launch, an account's limit or switch, a worktree that could not be deleted), when the owner opens «Actividad» on any device, or uses the page that had it open.
- The panel closes the resolved notices of its device at once while it is connected, and as soon as it opens or reconnects.
- With the panel closed, the hub sends a push that shows nothing and closes the notice. It goes only to browsers subscribed through Google's push service (Chrome on Android and on a computer), only to devices that were sent the notice and are not known to have closed it. Chrome limits pushes that show nothing: when the allowance runs out, it may show «Este sitio se ha actualizado en segundo plano» for a moment. The owner accepts that.
- A pane that waits for a permission stays in «Pendientes» while its menu is on screen, also when a subagent works meanwhile. Until now the window turned 🔨 and left the list with the permission unanswered. The owner asked for it in the chat while the pull request was in review.

## Non-goals

- The icon in tmux's own bar and `prefix + g` on the machine, which follow the kit's mark: they may still show 🔨 while a permission waits.
- Closing a notice on an iPhone or in Firefox with the panel closed. Safari revokes the subscription of a site whose push shows nothing, and Firefox counts it against a quota. There a notice closes when the panel opens.
- The notice of a Copilot threshold and the test notification: nothing resolves them and they leave no entry in «Actividad», so they stay until the owner dismisses them, as today.
- Changing when a notice is sent, to which devices, or what the mute and the quiet schedule hold back.
- «Permitir siempre» on the notification: Android shows two buttons.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-messaging`: the notification of a waiting message always offers «Aceptar» and says how much text is missing; it closes when the message no longer waits.
- `push-notifications`: a notice closes on every device once it is resolved, and a pane waits for the owner while its permission menu is on screen.

## Impact

- **Layers**: `server` (with `shared/`) and `web`. `browser-extension` and `stream-deck-plugin` only typecheck against `shared/types.ts`. `host-kit` is not touched.
- **External services**: the browsers' push services, through `web-push`. A new kind of push, one that only closes, goes to Google's (`fcm.googleapis.com`, and `jmt17.google.com` for Chrome's Beta, Dev and Canary channels).
- **Contract changes**:
  - `PushPayload` gains `at`, and the service worker takes a second payload, `PushClose`.
  - `/ws`: the hub sends `openNotices`; the panel sends `activitySeen`.
  - New `POST /api/push/gone`, under the session.
- **Data**: a new file `push-notices.json` in the data directory. It needs no migration: without it, no notice is open.
- **Environment variables**: none.
- A browser that has not loaded the panel since the update runs the previous service worker, which would show the first closing push as an empty notification. Opening the panel once on the device updates it.
