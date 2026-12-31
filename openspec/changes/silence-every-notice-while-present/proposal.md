# Proposal

## Why

The setting «Silenciar mientras lo uso» says that, while the owner works at a device, notifications reach only that device, and none while the app is in view there. Only the notices of a pane's state follow it: the rule lives in the class that sends those, and every other notice (an agent's message or launch, an automation, a scheduled message, an account switch, a usage limit, a worktree that could not be deleted) goes to every device, the phone in the owner's pocket included.

No GitHub issue: the owner asked for it directly.

## What Changes

- The rule moves to the hub's one way out for push notifications, so every notice follows it and a new kind of notice does so without code of its own. Only the test notification of «Enviar prueba» stays out.
- With the app in view where the owner is, the hub sends no notice that the app already shows in «Pendientes» or «Actividad».
- A notice the app shows in neither (a Copilot threshold, a pane the hub does not find, one of a machine that has just lost its connection, a finished turn whose pane shows 🤖) goes only to the device where the owner is, instead of being lost.
- When the device where the owner is does not take the notice, it still goes to every device, for every kind of notice now. That second sending is the same notice, so it closes with it once resolved.
- The mute and the quiet schedule still come first and hold back everything but the test.
- The hub's log says, for every notice, that it was held back because the app is in view, or which device it went to.
- The description of the setting says that a notice that is not in the app still arrives.
- Turning the setting on or off in one tab applies at once to the others of the same browser. Before, each tab kept its own until it was reloaded, so one could go on silencing notices with the setting off.
- A tab that changes a setting of the device no longer undoes the ones changed meanwhile in another tab.

## Non-goals

- How a browser decides that the owner is at the device (Idle Detection, the 5 minutes): it stays as it is.
- Taking in at once, in the other tabs, a change of any other setting of the device: they show it once reloaded, as now.
- Sending later a notice that was held back because the app was in view.
- The rule that holds back a pane's notice while that pane is open in a visible web app, whether or not the owner is there.
- New settings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `push-notifications`: who gets a notice while the owner works at a device, for every notice except the test, and what the log says about it; the setting holds in every tab of the browser.
- `settings-screen`: a change of a device's setting in one tab keeps those made in the others.
- `copilot-usage`: a warning reached while the app is in view goes to the device where the owner is and counts as sent.
- `scheduled-messages`, `account-auto-switch`, `gemini-accounts`, `worktree-removal`, `agent-messaging`, `agent-launch`, `agent-start`: the push each of them promises follows the rules of every push notification.

## Impact

- **server**: `push.ts`, `connections.ts`, `notifications.ts`, `index.ts` (wiring of the push service and the test endpoint) and every sender of a notice (`agent-messenger.ts`, `agent-launcher.ts`, `automations.ts`, `scheduled.ts`, `rotation.ts`, `copilot-usage.ts`, `gemini-watch.ts`, `worktree-remove.ts`), with their tests.
- **web**: the description of the setting in `Settings.tsx`, `presence.ts` and `prefsStore.ts`, with browser tests of two tabs.
- **Contracts**: no endpoint, payload, stored file or environment variable changes. `POST /api/notify` keeps its `reason` values.
- **External services**: the browsers' push services, through the same requests as before.
