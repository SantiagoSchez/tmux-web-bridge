# Design

## Context

See `proposal.md` for the motivation. `PushService.send()` (`server/src/push.ts`) is the only place that sends a push. Its tags are `<machine>:<window id>` for a window's notices, and a prefix with an id for the rest (`automation:…`, `scheduled:…`, `account:…`, `agent-…`, `gemini:…`).

RFC 8030 limits the `Topic` header to 32 characters of the URL-safe base64 alphabet. `web-push` checks exactly that. Apple's service goes further and decodes the value: a length of 4n + 1 characters, as `mac-mini0` has, decodes to nothing and is refused.

## Goals / Non-Goals

**Goals:**

- A topic valid for every service by construction, not by the shape of the tag.

**Non-Goals:**

- A topic a person can read. Nothing reads it back: the browser groups by `PushPayload.tag`, which travels in the encrypted body.

## Decisions

### D1. The push topic is the start of the tag's SHA-256 in base64url

**Context.** The topic has to be valid base64 of at most 32 characters, the same for one tag and different for two.

**Decision.** The first 32 characters of the SHA-256 of the tag in base64url. They are exactly 24 bytes, so they always decode with no spare bits. A payload with an empty tag carries no topic, as before.

**Alternatives.** Encoding the tag itself in base64url is valid too, but 32 characters hold only 24 bytes of it, and two windows of a machine with a long name would share a topic. Padding the stripped tag to a valid length keeps both that collision and the one between tags that differ only in their symbols.

**Consequences.** The topic no longer shows the machine's name to the push service, which saw it before.

## Risks / Trade-offs

- [No test here reaches Apple's real service, so the header is checked for its format only] → The owner tries it on an iPhone in the human review, and the hub logs each refused push with its service.
