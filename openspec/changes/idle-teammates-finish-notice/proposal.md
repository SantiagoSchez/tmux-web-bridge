# Proposal

## Why

A window stays in 🔨, with no «Terminado» notice, when Claude Code finishes while it keeps idle teammates (named agents) open. A teammate stays open after it delivers, in case it is asked for more, so the window can stay like that until somebody closes it. The machine counts every teammate as work that will wake Claude, and an idle one does not wake it until it gets another message.

Issue: https://github.com/SantiagoSchez/tmux-web-bridge/issues/233

## What Changes

- An end of turn whose only pending work is idle teammates counts as a real finish: the notice goes out and the window shows ✅.
- A teammate whose work ended in an error of the API does not hold the notice back either: it waits for a message as an idle one does.
- A teammate at work still holds the notice back, and so does one whose state the machine does not know.
- The machine learns which teammates work from four more Claude Code hooks: `SubagentStart`, `SubagentStop`, `StopFailure` and `TeammateIdle`.
- The record of what held a notice back no longer lists idle teammates.
- The new hooks never stop or delay an agent, even on a machine that goes back to an older kit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `push-notifications`: a teammate holds the finish notice back only while it works or its state is unknown; the pause's record leaves idle teammates out; the hooks that follow the teammates never hold one back.

## Impact

- **Layers**: `host-kit` only (`host-kit/claude-hooks.json`, `host-kit/tmux-window-title.sh`, `scripts/test-window-title.sh`, `scripts/test-kit-update.sh`). `install.sh` and `uninstallScript` already install and remove the kit's hooks of any event.
- **Contracts**: `~/.claude/settings.json` gains four hook events of the kit. `POST /api/notify` does not change: no new field, no new state. No environment variable, no migration.
- **External services**: none. The change depends on the hook payloads of Claude Code, `agent_id` in `TeammateIdle` included (2.1.290 or later); an older version keeps today's behaviour.
- **Shipping**: it reaches a machine when its kit is updated to the next release.

## Non-goals

- Closing teammates from twb.
- A timer that turns the window to ✅ without Claude Code saying so.
- Sending the notice from `TeammateIdle`: the next end of turn decides.
- Teammates in tmux panes of their own (`teammateMode: tmux`): which hooks reach the main pane is unverified. If none does, the window stays in 🔨 as today.
