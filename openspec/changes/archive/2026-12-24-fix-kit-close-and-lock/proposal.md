# Proposal

## Why

Two faults of the host kit, both older than the change that found them ([Issue #241](https://github.com/SantiagoSchez/tmux-web-bridge/issues/241)):

- On tmux 3.2, which the kit admits, the shortcuts that close a pane, a window or a space do nothing when an agent is open inside. The kit opens its confirmation with `display-popup -T`, an option tmux only has from 3.3 on, and the error is lost.
- A `tmux-window-title.sh` that waits for the state lock never ends when its state folder is deleted while it waits, or cannot be written. Each stuck process keeps trying fifty times a second.

## What Changes

- The close confirmation opens on every tmux the kit admits. Where tmux cannot put a title on the popup, the question itself says what is being closed. Elsewhere the popup keeps its title.
- The kit closes once the popup has ended, not from inside it. On tmux 3.2a, closing a space from its own popup ends the whole tmux server, every other space included, so opening the popup without its title would have turned a shortcut that does nothing into one that loses everything.
- On tmux 3.2 the popup fits a client smaller than its text, and the notice of the copied command shows: both asked tmux for a client in a way 3.2 does not understand.
- The kit's focus and refresh hooks no longer print an error over the pane that stays when what they were painting has just closed.
- A process waiting for the state lock creates the state folder again when it is missing, and gives up after a bounded time without failing the agent's hook.

Layer affected: `host-kit` (`host-kit/tmux-window-title.sh` and its tests). No API payload, message, stored data or environment variable changes, and no external service is involved.

## Non-goals

- The server that the hub starts on macOS without an SSH agent (Issue #115).
- The state folders that ended servers leave in `/tmp`.
- The look of the confirmation on tmux 3.3 or later, and the panel's own close dialog.
- The plain confirmation of a space with no agent inside, which already works on 3.2.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-providers`: the kit's close confirmation works on every tmux the kit admits, and recording an agent's state never waits without end.

## Impact

- Machines get it with the kit of the next release. The hub does not call the code that changes.
- `close-popup`, internal to the script, only asks: it answers with its exit status and no longer closes anything.
