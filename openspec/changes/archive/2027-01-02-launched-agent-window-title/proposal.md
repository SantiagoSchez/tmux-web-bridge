# Proposal

## Why

An agent that launches another gives it a title that sums up its task, but with `--worktree` the new window takes the worktree's name («feat/team-rows-machine-badge»). The owner reads a branch in the side list, which already shows it on the second line of the row, and not what the agent is doing.

Names taken from titles also make it likelier that two agents of one space share a name, and that uncovers a fault of the messages between agents. A message to one of them goes by its tmux ids while its window is open. Once that window closes only its space and its name are left, and the message, or a reply to it, reaches the other agent of that name, which has nothing to do with it.

There is no GitHub issue: the owner asked for both changes directly.

## What Changes

- The window of an agent launched by another is named after the launch's title, with a worktree or without one, cut to 30 characters as any task's, and keeps that name.
- This holds for Claude Code, Antigravity and Copilot CLI, and for a launch on a machine, with `auto` and with `--space`.
- `twb-agent.sh help` and the skill `twb-orchestrate` say that the title names the agent and how much of it fits.
- Tasks of any other origin (a Trello card, a GitHub issue, an email, one written by hand) keep the names they have today.

- A message to one agent (by its address, its number, a reply, or a name that was then of one agent only) never reaches another agent that was open beside it. The receiver counts as closed: accepting the message opens it again, and its card in «Pendientes» says so.
- A window of that name opened after the receiver closed still takes its place, as today.
- After tmux restarts, a message whose receiver shared its name with another agent goes to nobody by guess: a reply is refused with 409 and the addresses, and an accepted message ends as undeliverable, with a notice that says why.
- The «Agentes» board follows the same rule when it looks for the card of each end of a message.

Each end of a stored message or launch gets two optional fields: what the hub knew when its window closed, and whether another agent had its name. Messages stored before keep working without them. No environment variable changes, and nothing outside the repository reads them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-launch`: «The launched agent knows who launched it» names the window after the title whether or not there is a worktree, and «Agents learn to open others through twb» has the help say what the title is for.
- `agent-messaging`: two new requirements say which window may take the place of a closed one, and what happens with a shared name after tmux restarts. «The receiver replies to a message», «A message can name its receiver by space and agent» and «The owner sees the machine, space and window of both ends» gain the cases of two agents of one name.
- `board-agent-messages`: a new requirement leaves out the card of another agent of the same name.

## Impact

- Layers: `server` (`server/src/board.ts`, `server/src/agent-messenger.ts`, `server/src/agent-store.ts`, `shared/agent-messages.ts`, `shared/board-messages.ts`, `shared/types.ts`), which the panel's board reads through `shared/`, and `host-kit` (`host-kit/twb-agent.sh`, `host-kit/skills/twb-orchestrate/SKILL.md`). No external service.
- The new text of the help and the skill reaches a machine with its next kit update; the new name comes with the hub alone.
- Windows already open keep the name they have.

## Non-goals

- Asking the launched agent for another summary of its task.
- Changing how tasks of other origins, automations and scheduled messages name their windows.
- Making window names unique: two launches with one title open two windows of that name, as two launches without a worktree do today.
