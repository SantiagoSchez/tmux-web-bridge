## Why

An agent that receives a message through twb reads one long header line that names only the sender, and the owner reads the machine of each end only when the hub has more than one. Nobody sees at a glance which machine, session and window a message leaves and which ones it reaches. A message can also go only to a pane that is open right now: an agent cannot write to a window that is not there, nor answer one that closed. And on the phone a waiting message shows only in the list, so the owner does not see it while a window is open, as they do with an agent that waits for them.

## What Changes

- The header of a delivered message names both ends on lines of their own: machine, session, window, agent and address of the sender and of the receiver. The notices from twb to the sender name the receiver the same way.
- The card of «Pendientes», the push notification and «Actividad» name the machine, the space and the window of both ends always, also with a single machine.
- `twb-agent.sh send`, `reply` and `status` print both ends of the message.
- `twb-agent.sh send <machine> '<session>' '<window>'` names the receiver by its session and window, besides the address `<machine>:%<pane>`. `list` also prints the open sessions of each machine.
- A message to a window that does not exist is taken, and twb opens the window once the message is accepted: in the open session of that name or, when it is not open, in a new one from the machine's added folder of that name. It starts the machine's agent there, without skipping permissions, and delivers the message to it. With neither session nor folder, the send is refused, naming those there are.
- **BREAKING** (agents' behaviour, no migration): a reply to a sender whose window closed, and an accepted message whose receiver's window closed, are no longer refused or undeliverable: twb opens the window again and the header says that its agent starts without the earlier conversation.
- «Permitir siempre» also covers opening the window, rules already saved included.
- A waiting message shows on the phone in the strip under the terminal where the other agents that wait for the owner show, first of all. A tap opens its card over the terminal, with «Aceptar», «Rechazar» and «Permitir siempre».

### Contract changes

- `POST /api/agents/messages`: `to` is the address, as now, or `{ machine, session, window }`.
- The answers of `send`, `reply` and `status` gain `from`, `to` and `opens`; `GET /api/agents` gains `machines`. Only fields are added, so an older kit keeps working.
- `AgentMessage.to.pane` and `.window` may be `null` while the window is not open, in the websocket's `agentMessages` and in `data/agent-messages.json`. Messages already stored are read as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-messaging`: both ends named everywhere, the receiver named by session and window, missing and closed windows opened, the strip under the terminal.

## Impact

- **server** (with `shared/`): `shared/agent-messages.ts`, `shared/types.ts`, `server/src/agent-messenger.ts`, a new module that opens an agent's window, `server/src/actions.ts` and the messenger's construction and routes in `server/src/index.ts`.
- **web**: the message card of `Tree.tsx`, the strip of `Assist.tsx`, a sheet in `Dialogs.tsx`, `Activity.tsx` and the text of `AgentRules.tsx`.
- **host-kit**: `twb-agent.sh` and the permission forms of `tmux-window-title.sh`, which Claude Code, Antigravity and Copilot CLI share. The new forms reach a machine when its kit is updated.
- External services: none new. The push notifications change their text only.
- There is no GitHub issue: the owner asked for it in the chat.

## Non-goals

- Giving a reopened window its earlier conversation, or its earlier folder when that was a worktree.
- Opening a window in a session with neither an open space nor an added folder, or making folders.
- Starting an agent in an open window that runs none: that message is still refused.
- Opening a window to deliver twb's own notices: they are still dropped when the sender is gone.
- Choosing the agent or the permission mode of the new window from the command.
- Changing what the strip shows on wide screens, where the list is always in view.
