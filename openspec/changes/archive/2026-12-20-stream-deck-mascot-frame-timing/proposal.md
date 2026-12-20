# Proposal

## Why

The mascot of the «Agente esperando» Stream Deck key moves unevenly, while the panel's moves at a steady pace ([Issue #215](https://github.com/SantiagoSchez/tmux-web-bridge/issues/215)). The key picks the right frame for the pose's tempo, but the action redraws its keys on a fixed 120 ms interval, the shortest frame of any pose, instead of when the frame of the pose a key shows changes. So a frame of the busy pose (160 ms) is shown for 120 or 240 ms, one of the question pose (180 ms) likewise, and the attention pose (120 ms), in step with the interval, skips or repeats a frame whenever the timer is late. The owner sees it jerky since v1.49.0.

## What Changes

- An animated key is redrawn when the frame of the mascot it shows changes, at the boundary of that pose's frame, not on a fixed interval. Every frame lasts a quarter of its pose's tempo, as on the panel.
- Keys in different poses keep their own pace: each is drawn at its own frame boundaries, and a key whose image did not change is still not sent to the app again.
- No timer stays on once no animated key is on screen.

No contract changes: no hub route, payload, key setting or stored data changes. The plugin keeps working with the same hub.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `stream-deck-plugin`: a new requirement, «Every frame of the agent key lasts as on the panel», says each frame of the key lasts a quarter of its pose's tempo, evenly, and that no timer is left once the keys are gone.

## Impact

- Layer: `stream-deck-plugin` only (`src/actions/status-action.ts`, `src/actions/agent.ts`, `src/keys.ts` and their tests). No external service.
- The fix reaches the owner with the `.streamDeckPlugin` of the next release, installed by hand.

## Non-goals

- Changing the poses, their tempos, the particles or the four frames: the key keeps the drawing it has.
- Adding the panel's continuous motion (the figure's transform, the ring) to the key, which shows four stepped images.
- Measuring or working around how fast the Stream Deck app paints an image it receives.
