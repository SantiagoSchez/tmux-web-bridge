# Proposal

## Why

Some push notifications never reach an iPhone: Apple's push service refuses them with `400 BadWebPushTopic`. The hub builds the `Topic` header by stripping the notification's tag to `[A-Za-z0-9_-]`, and Apple only takes a topic that decodes as base64. Whether one does depends on the length of the machine's name and of the window's id, so the notices of some machines fail and those of others arrive.

The fix comes from an outside contribution, [PR #230](https://github.com/SantiagoSchez/tmux-web-bridge/pull/230). It has no GitHub issue.

## What Changes

- The `Topic` header of every push is derived from a hash of the notification's tag, so every push service accepts it, whatever the names of the machine and the window.
- Two notifications with different tags never share a topic because their tags start alike. Before, the topic kept the first 32 characters of the tag, and a long machine name could push the window out of it.

No contract changes: `PushPayload` keeps its fields, and the browser still groups the notices by `tag`. No setting, environment variable or stored data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `push-notifications`: adds that a push carries a topic every push service accepts, and what the topic groups.

## Non-goals

- Changing which notices are sent, their text, their urgency or how long the push service keeps them.
- Retrying a push that a service refuses, or showing the refusal in the panel. It stays in the log.

## Impact

- Layer `server`: `server/src/push.ts` and its test.
- External services: the browsers' push services (Apple, Google, Mozilla), which receive another value in the `Topic` header.
- A push still waiting in a push service when the hub is updated is not replaced by the next one of its window, since their topics differ. It expires on its own within 10 minutes.
