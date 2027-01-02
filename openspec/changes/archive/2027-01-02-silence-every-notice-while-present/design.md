# Design

## Context

Every push leaves through `PushService.send()` (`server/src/push.ts`), which applies the mute and the quiet schedule and records the notice as open when its caller says what it is `about`. Who gets it is a parameter of `send()`, `only`. `Notifier` (`server/src/notifications.ts`) is the only caller that fills it: it asks `ConnectionRegistry.pushRoute()` and sends again to all when nobody took it. The other nine callers leave it out, so they reach every device.

`pushRoute()` answers from the connections of the web app. A browser that reports presence sends `present`, `visible` and its push endpoint on each connection.

## Goals / Non-Goals

**Goals:**

- A caller of `PushService` cannot choose recipients nor skip the rule: there is no parameter for it.
- Forgetting to say what a notice is about never loses it.

**Non-Goals:**

- The messages between the web and the hub about presence stay as they are.

## Flow

1. A sender calls `push.send(payload, { about })`.
2. `send()` asks `held()`: the mute, the quiet schedule and then, for a notice the app shows, whether the app is in view where the owner is. A reason ends it here, with its log line, and it answers 0.
3. It asks `pushRoute()` for the recipients: every subscription, or the endpoints of the devices where the owner is, with a log line that names the devices.
4. It records the open notice, sends, and, when it chose devices and none accepted, asks `held()` again and sends to every subscription under the same record.
5. It answers how many browsers accepted.

## Decisions

### D1. The presence rule lives in `PushService.send()`

**Context**: the rule was in one caller, and each notice added later skipped it.

**Decision**: `PushService` takes the route source as a required argument of its constructor (`Pick<ConnectionRegistry, 'pushRoute'>`), and `send(payload, { about })` has neither `only` nor `evenWhenQuiet`. `Notifier` loses its `route()`, `quiet()` and `deliver()`. The three `Pick<PushService, 'send'>` dependencies keep working with the new signature.

**Consequences**: a new notice follows the rule by being sent. `index.ts` changes its wiring, so the change needs a boot smoke test.

**Alternative rejected**: a helper that each caller uses to get its recipients. It leaves the oversight possible, which is the bug.

### D2. `about` says whether the app shows a notice

**Decision**: a notice with `about` is shown by the app: a pane, a message and a launch in «Pendientes», an activity in «Actividad». A pane has two exceptions, since «Pendientes» lists neither: one whose notice waits on 🤖 (a finished turn a terminal had in front), a state `about` carries, and one whose machine has no good reading, which the hub keeps for a minute after the connection is lost. For the second, `PushService` takes a required `machine(id)` that answers the machine's current reading, and asks it each time. The same reading tells whether a pane's notice is resolved as it is recorded, so the optional `resolvedPane` goes away. One without `about` is not shown. `pushRoute(isSubscribed, inApp)` answers `none` only when `inApp` and a present connection is visible. Otherwise a present connection counts as a recipient, visible or not.

**Consequences**: no second field to keep in step with `about`. A new notice whose author forgets `about` reaches the owner's device, even with the app in view, instead of being lost. Copilot's thresholds and the notice of a pane the hub does not find are the two without `about` today.

**Alternative rejected**: an explicit `shownInApp` flag on each call. It repeats what `about` says, and a wrong value would lose a notice.

### D3. The test notification has a method of its own

**Decision**: `PushService.test(payload, endpoint?)` sends to that browser, or to all without one, with no rule at all. Only `POST /api/push/test` calls it.

**Alternative rejected**: keeping `evenWhenQuiet` as an option of `send()`: any caller could pass it.

### D4. Both sendings are one open notice

**Decision**: the fallback to every device happens inside `send()`, before the record's `sent()`, with the same `at`. It is skipped when the record is no longer open, and `held()` is asked again before it: the first sending can wait 15 seconds, time enough to mute or to come back to the app.

**Consequences**: before, the second sending opened a second record. With one, a notice resolved while the first sending waits does not appear on the phone afterwards, where its closing push would already have passed.

### D5. `held()` lets `Notifier` ask before it reads the pane

**Context**: `Notifier` captures the pane and may wait 2.5 s for its menu, making its window tall. It avoids that for a notice that will not go out, and `/api/notify` answers with the reason.

**Decision**: `PushService.held(title, about)` returns the `QuietReason`, `'present'` or null, and logs the reason. `send()` starts with it. `Notifier` calls it before the reading, and again after the wait for the menu, so a notice held back meanwhile has one log line and the right answer. Recipients are chosen in `send()` only, with the presence of that moment.

**Consequences**: the order stays: open in the web, quiet, in view.

### D6. A Copilot warning needs nothing of its own

A threshold is recorded as warned once a browser accepted it. Having no `about`, it is never held back by presence: it goes to the owner's device, or to all when that one does not take it. So it is accepted and recorded, and later readings do not repeat it. `copilot-usage.ts` keeps asking `quiet()` first, so the held-back warning writes no log line every ten minutes.

### D7. A tab writes only the settings it changed

**Context**: `prefsStore.ts` writes the whole `prefs` of its tab at each change. A tab that has not seen a change made in another one undoes it with its next write, even one about another setting.

**Decision**: the store keeps the `prefs` it last read or wrote. At each change it takes the fields that differ from them, puts them over what the storage holds at that moment and writes the result; with none, it writes nothing. A change the storage refused goes with the next one. Until then another tab's write does not undo it: what the storage holds is compared with what this tab last read or wrote, not with its `prefs`. It listens to the browser's `storage` event and takes in `silenceWhilePresent` only, marking it as already kept, so the tab that receives a change never writes it back.

**Consequences**: the last change of each setting stays, whichever tab made it. The fields that hold a map (`taskLaunch`, `launchAgents`…) are still written whole.

**Alternative rejected**: taking in every setting. The tabs would fold their lists and change of tab together, which nobody asked for.

### D8. Presence follows the setting

**Decision**: `presence.ts` follows `prefs.silenceWhilePresent` in every tab: on, it starts the detector when the permission is already granted, without asking; off, it stops it and tells the hub. Only the switch asks for the permission. It also follows the changes of that permission, so a tab that had the setting on without it starts when another tab obtains it, and stops when the browser takes it away. Each start has its own `AbortController`: after every wait it checks that it is still the current one, so a start overtaken by «off» neither shows the switch on, nor stores the setting, nor shows an error.

**Alternative rejected**: a `BroadcastChannel`. The setting already travels with the storage, and a second channel could disagree with it.

## Risks / Trade-offs

- [A browser that reports presence wrongly, such as a tab frozen by the browser with its socket alive, now holds back every notice and not only the panes'] → The hub cuts a connection that does not answer its ping within a minute, and what was held back stays in «Pendientes» or «Actividad».
- [A computer suspended with the app in view counts as attended until that ping, so a notice of that minute never reaches the phone] → Accepted: it was so for the panes, and the notice waits in the app.
- [A failed deletion or an automation's error with the app in view gives no push at all] → It is in «Actividad», which is what the setting promises.

## Migration Plan

None: no stored data changes. A deploy applies it, and going back to the previous version restores the old behaviour.
