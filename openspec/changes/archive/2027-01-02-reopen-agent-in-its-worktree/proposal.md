# Proposal

## Why

When an agent closes and a message or a reply arrives for it, twb opens its window again in the space's folder, usually the main checkout on the main branch, even when the closed agent worked in a linked git worktree that is still there. The agent opened again does not know the earlier conversation, so nothing tells it that its work lives elsewhere, and it may change files on the main branch. The hub keeps which window closed, and nothing of the folder its agent worked in.

There is no GitHub issue: the owner asked for the fix directly and approved the change of behaviour.

## What Changes

- The hub keeps, with each end of a message or a launch, the linked worktree its agent was last seen working in, and keeps it when the window closes, tmux restarts or the hub restarts.
- A window opened again starts at the top folder of that worktree when it is still a linked worktree of the same repository; otherwise it opens where it does today.
- When the machine does not answer that check, no window opens and the message ends as undeliverable, with the reason, instead of opening on the main checkout.
- Under a team permission, the worktree is used only when it belongs to the repository of the space's added folder.
- The header given to the agent opened again names the folder it starts in, says when its worktree is gone, and names the other agents open in that worktree.
- `twb-agent.sh send`, `reply` and `status` print the worktree the agent would open in and, once it opened, the folder it started in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-messaging`: where the window of a closed agent opens again, what a team permission covers of it, what the agent opened again is told, and what the command prints.

## Impact

- **Layers**: `server` (with `shared/`) and `host-kit` (`twb-agent.sh`). The `web` layer compiles against the shared types and shows nothing new.
- **External services**: none. The check runs `git` on the machine, as the hub's reading of the panes' folders already does.
- **Contracts**, all additions of optional fields:
  - `PaneInfo.worktreeAt`, in the tree the hub sends the panel.
  - `AgentRef.worktree` and `AgentMessage.openedIn`, in `agent-messages.json`, `agent-launches.json` and the panel's websocket. What is stored without them keeps working and opens as today.
  - `AgentSendResult.worktree` and `AgentSendResult.folder`, in the answers to the kit. An older kit ignores them, and a newer kit prints nothing of them with an older hub.
- No migration, no new endpoint and no new environment variable.

## Non-goals

- A message sent by space and agent name to a window that is not open still opens a new agent in the space's folder: a name alone says nothing of which earlier agent is meant.
- The agent opened again does not resume the earlier conversation.
- twb does not make a deleted worktree again, and does not trust a folder on the owner's behalf.
- The panel's cards do not show the folder.
