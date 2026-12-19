# Proposal

GitHub issue: [#210 Mensajería entre agentes con remitente y aprobación desde el panel](https://github.com/SantiagoSchez/tmux-web-bridge/issues/210)

## Why

Today one Claude Code agent can only reach another on the same machine, by typing into its pane with `tmux send-keys`: the message arrives as if the owner had typed it, the receiver cannot tell who sent it, nothing reaches another machine, and the owner never gets a say. The hub already sees every machine and every Claude Code pane, so it can carry messages between agents with a known sender and the owner's approval.

## What Changes

- A new kit command, `host-kit/twb-agent.sh` (`list`, `send`, `reply`, `status`, `help`), lets an agent list the other Claude Code agents of the hub's machines and send one a text message, or reply to a message it received.
- Each machine gets an **agent token** of its own, made by the hub and written by it to the machine when the kit is installed or updated. The new routes `/api/agents/*` accept only these tokens and take the sending machine from the token, never from the request body, so a machine cannot speak for another. The shared `notifyToken` keeps serving `/api/notify` alone.
- A message waits in the hub for the owner's decision: it shows in «Pendientes» on every device with its sender, receiver and text, and a push notification offers «Aceptar» and «Rechazar». The panel also offers «Permitir siempre».
- «Permitir siempre» saves a rule between two spaces (machine + space), valid both ways: later messages between those spaces are delivered without asking. The rules are listed, and revoked, in a new section «Ajustes › Mensajes entre agentes».
- An accepted message is pasted into the receiving Claude Code when it is waiting or finished and its input box is empty, with a header naming the sender and how to reply. A rejected, expired or undeliverable message sends the sender a short notice from twb. A message nobody decides on expires after 24 hours.
- The kit's SessionStart hook adds one sentence to Claude's context pointing to `twb-agent.sh help`, only on a machine that holds an agent token. Its `PreToolUse` hook lets the command run without a permission prompt, only in forms that cannot run anything else.
- «Actividad» records each message and what became of it.

## Capabilities

### New Capabilities

- `agent-messaging`: how agents on the hub's machines send each other messages through the hub: the kit command, the per-machine agent token, the owner's approval and the space rules, the delivery into the receiving Claude Code, the notices back to the sender, expiry and the activity record.

### Modified Capabilities

- `settings-screen`: the blocks of «Ajustes» gain the section «Mensajes entre agentes».
- `push-notifications`: the quiet schedule and the mute also cover the notification of a message waiting for approval.

## Impact

- **Layers**: `server` (`server/**`, `shared/**`), `web` (`web/**`), `host-kit` (`host-kit/**`, `server/src/kit.ts`, `scripts/test-window-title.sh`, `scripts/test-kit-update.sh`, a new `scripts/test-agent.sh`, added to the host-kit paths and test command of `.claude/ka.json`). No external service is touched.
- **New HTTP API** (agent token only, also on the `notifyListen` listener): `GET /api/agents`, `POST /api/agents/messages`, `POST /api/agents/messages/:id/reply`, `GET /api/agents/messages/:id`. **New panel route** (session): `POST /api/agent-messages/:id/decide`, called by the service worker's notification buttons.
- **Websocket contract** (`shared/types.ts`): new `ServerMessage` variants for the messages and the rules; new `ClientMessage` variants for a decision and for revoking a rule. `ActivityEvent.kind` gains `message`. `PushPayload` gains the data the message buttons need.
- **Data**: new files in `dataDir`: `agent-messages.json`, `agent-rules.json` and `agent-tokens.json` (hashes, mode 600). No migration.
- **Machines**: a new file `~/.config/tmux-web-bridge/agent-token` (mode 600), written by the hub on install and update and removed with the kit's configuration on uninstall. A machine reaches the feature only after a kit release that holds it, through «Actualizar».
- **Wiring**: `server/src/index.ts` gains stores, a delivery service and routes, so the change needs a boot smoke test.

## Non-goals

- Attachments or files in a message: text only.
- A sender command that blocks until the answer arrives.
- Messages to panes that do not run Claude Code, or to other agents than Claude Code.
- Moving `/api/notify` to the per-machine tokens.
- Addressing an agent by window or space name: the address is the machine and the pane, as `list` prints it.
