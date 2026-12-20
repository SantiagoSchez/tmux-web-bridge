# Design

## Context

See proposal.md, Why. The «Agente esperando» action (`stream-deck-plugin/src/actions/agent.ts`) sets `animate = FASTEST_FRAME_MS` (120 ms, the attention pose's frame), and the base action (`src/actions/status-action.ts`) starts one `setInterval(drawAll, animate)` while a key of it is on screen. `agentView` (`src/keys.ts`) takes the frame from the clock: `floor(now / frameMs) % 4`, `frameMs` being the pose's `tempo / 4`. The frame is right at any moment; only the moments the keys are drawn are off. `draw` sends an image only when it differs from the one the key shows.

The layer is the Stream Deck plugin alone. No wiring or bootstrap changes: the actions are registered as before.

## Goals / Non-Goals

**Goals:**

- Draw each animated key at the start of each of its frames, so every frame lasts `tempo / 4`.
- Keep one timer per action at most, and none once no animated key is on screen.

**Non-Goals:**

- Changing how a frame is drawn (`src/svg.ts`) or the poses (`shared/mascots.ts`).

## Decisions

### D1. The next draw is scheduled at the nearest frame boundary of the keys on screen

**Context.** A fixed interval cannot match frames of 120, 160, 180, 900 and 1000 ms at once; a shorter one only makes the uneven frames less visible and sends more work to the app.

**Decision.** The view of an animated key says, with its image, when its frame changes next: for a mascot, the next multiple of its `frameMs` after `now`, since frames are counted from the clock. The action replaces the interval by a `setTimeout` to the earliest of those moments among its keys, plus a margin of a few milliseconds so that `floor` lands in the new frame; when it fires it draws its keys (unchanged images are still skipped) and schedules the next one. A change of the hub's data draws the keys and reschedules too, since the poses on screen may have changed.

**Alternatives.** One timer per key: as exact, but more timers to keep and clear with no gain, since one action's keys share the clock. A faster fixed interval (say 40 ms): frames would err by up to 40 ms and the plugin would rebuild every key's image 25 times a second.

**Consequences.** Keys showing the same pose stay in step, as they are drawn from the same clock at the same moments. `FASTEST_FRAME_MS` and `animate` go away: an action animates when one of its keys' views has a `nextFrameAt`, so no action declares it.

### D2. The timer is driven by the views, tested with mocked timers

**Decision.** The time to the next frame comes from the views (`KeyView` gains an optional `nextFrameAt`, in ms on the clock `now`), so the base action knows nothing about mascots. The test drives the action with `mock.timers` (`setTimeout` and `Date`), as `actions.test.ts` already does, and records the moments `setImage` is called.

## Risks / Trade-offs

- [The Stream Deck app paints an image some milliseconds after it is sent] → Each frame is late by the same delay, so its length stays even; the non-goals of the proposal leave the app's own pace out.
- [A timer that fires early lands in the old frame] → The margin of D1, and the frame taken from the clock at the moment of drawing: a draw a few ms early repeats the old image, which `draw` skips, and the next timeout is computed again from `now`.

## Migration Plan

None: the plugin is installed again from the release's `.streamDeckPlugin`, and nothing it stores changes.
