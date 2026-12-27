# Proposal

## Why

On macOS, the window of a running Antigravity (`agy`) shows no mascot and no state, sends no notices, and messages from other agents wait for it forever ([Issue #254](https://github.com/SantiagoSchez/tmux-web-bridge/issues/254)). The kit writes the state and deletes it at once: its check of whether `agy` still runs does not see `agy` when `agy` itself started the kit, because macOS's `pgrep` leaves out its own ancestors. The check is the same for Copilot CLI.

## What Changes

- The kit finds the processes of a pane in a way that also lists the ancestors of the process that asks, on macOS and Linux. The state of a running `agy` or Copilot CLI stays, whoever asks.
- The reading of a resumed Copilot CLI's session walks the same tree and uses the same way.
- A test calls the kit from a process the agent started, and fails with the previous code on Linux too.
- `scripts/test-window-title.sh` runs to its end on macOS, where it stopped before reaching those cases, with the previous code too.
- Two error messages of the kit (`twb-agent.sh`, `twb-native-host.sh`) no longer end the script on macOS with an unset variable: Bash there took the quote mark after the variable as part of its name.

No API, payload, stored data or environment variable changes. No external service is touched.

## Non-goals

- The other uses of `pgrep -P`: the kit's search for an `ssh` in a pane, and the hub's scripts that stop a `git` command or a worktree hook that takes too long. None of them looks for an ancestor of the process that asks (see design.md, D3).
- When an agent counts as gone, and what the kit deletes then: unchanged.
- Claude Code, whose state does not depend on the process tree.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-providers`: the marks of `agy` and Copilot CLI stay while the agent runs, on macOS as on Linux, also when the agent itself started the kit's check.

## Impact

- Layer `host-kit`: `host-kit/lib.sh` (`tree_runs`), `host-kit/tmux-window-title.sh` (`copilot_session`), the error messages of `host-kit/twb-agent.sh` and `host-kit/twb-native-host.sh`, `scripts/test-window-title.sh` and `scripts/test-spaces.sh`.
- Machines get the fix when their kit is updated to the release that holds it. The hub needs nothing.
