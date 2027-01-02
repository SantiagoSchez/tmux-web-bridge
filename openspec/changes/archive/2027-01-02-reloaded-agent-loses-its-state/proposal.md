# Proposal

## Why

An agent reloaded with «Recargar agente», or with `tmux respawn-pane -k`, can be left with no state, no mascot and no session in the panel until something is typed in it. Meanwhile it sends no notices, and the messages of other agents stay accepted and undelivered ([Issue #286](https://github.com/SantiagoSchez/tmux-web-bridge/issues/286)). The old agent ends its session while it dies, and when its `SessionEnd` hook finishes after the new agent's `SessionStart`, the kit deletes the state the new one has just written.

## What Changes

- The end of a session no longer clears the pane when it comes from an agent that has left the pane, and the one that replaced it has started there and still runs. The kit keeps which process of the pane each agent started in.
- When the new agent has reported nothing yet, the old state goes, and a Copilot CLI that has already set its title is marked at once.
- It applies to Claude Code and to Copilot CLI, whose hooks end a session through the same verb of the kit.
- `/clear`, `/exit` and an agent that leaves with no other in its place do what they did.
- `scripts/test-window-title.sh` gets the cases of a late end, which fail with the previous code, and its Copilot CLI case that ends a session from outside the agent runs it from inside, as the real one does.

No API, payload, stored data or environment variable changes. No external service is touched.

## Non-goals

- Antigravity (`agy`), which runs no hook when it exits.
- Other late hooks of the old agent (an end of turn, a notice).
- A second agent that an agent runs as a command in its own pane (`claude -p`): its end still clears the pane, as before.
- How the hub delivers messages: it waits for the pane's state, which this change keeps.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-providers`: the end of the session of an agent that was replaced leaves the mark, state, session and folder of the one that runs in the pane.

## Impact

- Layer `host-kit`: `host-kit/tmux-window-title.sh` (`cmd_clear`, and where an agent marks its pane as it starts) and `scripts/test-window-title.sh`.
- Machines get the fix when their kit is updated to the release that holds it. The hub needs nothing.
