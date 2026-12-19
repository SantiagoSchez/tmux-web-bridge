# Design

## Context

See proposal.md for why. What the design builds on:

- Every machine already talks to the hub: the kit's `tmux-window-title.sh` posts to `/api/notify` with `HUB_URL`, `HOST_ID` and the shared `NOTIFY_TOKEN` of `~/.config/tmux-web-bridge/notify.env`. Machines outside the tailnet reach a second listener (`notifyListen`) that serves only `/api/notify`. `HOST_ID` is self-declared, and every machine holds the same token.
- `install.sh` writes `notify.env` only when the hub installs the kit (`--hub --host --token`, the token on stdin of the hub's script). `updateKit` checks out a tag and runs `install.sh --quiet` without them, so `notify.env` is left as it was.
- `bearer-token.ts` keeps one hashed token per file (extension, status); `bearerScope()` of `auth.ts` decides which token alone opens a route, and the `onRequest` hook checks it before the cross-site check.
- `pasteIntoPane()` of `paste.ts` types text as a bracketed paste and submits it; the server standards allow a submit only on a pane that, polled right before, runs Claude Code waiting or finished (`dictationSubmits`), and the dictation also checks the input box on the screen (`boxHoldsAttachment`). `findInputBox()` of `shared/claude-box.ts` finds the box's rows.
- `PushService.send()` applies the mute and the quiet schedule; `PushPayload.actions` and `sw.js` already post a notification button's answer to the hub (`/api/respond`).
- A tmux pane id names a pane only on the tmux server that gave it; the snapshot carries the server's pid (`serverPid`).

## Goals / Non-Goals

**Goals:**

- One path for every message, inside a machine or across machines: kit → hub → owner → hub → receiving pane.
- A sending machine the hub can vouch for, without trusting anything the machine writes in a request.
- At most one delivery per message, also across a hub restart.
- Nothing typed into a Claude Code that is working, asking, in copy mode or holding the owner's half-typed text.

**Non-Goals:**

- Telling apart two processes of the same machine: inside a machine, the sending pane is what the kit says (`TMUX_PANE`); the hub only checks that it exists and runs Claude Code.
- A queue of several messages pasted in one go: each message is one paste and one submit.

## Flow

```mermaid
sequenceDiagram
  participant A as Claude Code (dev-box %3)
  participant K as twb-agent.sh (dev-box)
  participant H as hub
  participant P as panel / push
  participant B as Claude Code (mac %2)
  A->>K: send mac:%2 (text on stdin)
  K->>H: POST /api/agents/messages, Bearer <dev-box agent token>
  H->>H: machine from token; check %3 and mac:%2 run Claude Code
  alt a space rule allows the pair
    H->>H: accepted (by rule)
  else
    H->>P: broadcast agentMessages; push «Aceptar» / «Rechazar»
    P->>H: agentDecide (ws) or POST /api/agent-messages/:id/decide (push)
  end
  H-->>K: { id, status }
  loop until B is free, or 24 h
    H->>B: poll; capture-pane -e (input box empty?)
  end
  H->>B: paste header + text, Enter
  H->>P: activityAdd (message delivered)
  B->>H: twb-agent.sh reply 42 (mac's agent token)
  Note over H,A: rejected / expired / undeliverable: a notice from twb is delivered to A the same way
```

## Decisions

### D1. The hub carries every message

**Context:** agents could keep using `tmux send-keys` inside a machine and only cross machines through the hub. **Decision:** every message goes through the hub, even between two panes of one machine. **Consequences:** one approval point, one sender check, one history; a machine whose hub is down sends nothing, which is the safe failure.

### D2. A per-machine agent token, in a file of its own

**Context:** the shared `notifyToken` cannot tell machines apart, and `notify.env` is rewritten only on install. **Decision:** `AgentTokenStore` (`server/src/agent-tokens.ts`, `dataDir/agent-tokens.json`, mode 600) keeps one SHA-256 hash per machine id. On every install and update from the panel, the hub makes a new token, writes it to `~/.config/tmux-web-bridge/agent-token` (mode 600) with a script of `kit.ts` that reads it from stdin, and stores its hash only once the write succeeded. Removing the machine or uninstalling its kit drops the hash; the uninstall already removes the kit's configuration folder. `bearerScope()` gains `'agent'` for `/api/agents/*`, and the hook finds the machine by comparing the token's hash with each stored hash in constant time. The `notifyListen` listener registers the same `/api/agents/*` handlers with the same check. **Alternatives:** an `AGENT_TOKEN=` line in `notify.env` (the issue's first idea) would need `install.sh` to get the token on every update, through a git hook that has no stdin from the hub; reusing `notifyToken` plus a body check keeps the impersonation the owner asked to close. **Consequences:** a machine reaches messaging only after «Actualizar» to a release that holds this change; `/api/notify` is unchanged.

### D3. An address is a machine and a pane, pinned to its tmux server

**Context:** pane ids are reused when a machine's tmux restarts. **Decision:** the address an agent writes is `<machine id>:%<pane>`, as `list` prints it. The hub stores each end as `AgentRef { host, hostName, space, window, windowName, pane, serverPid }`, read from its snapshot when the message is taken. A pane counts as the same only while the machine's `serverPid` is the one stored. **Alternatives:** addressing by space and window name is ambiguous with several panes or renamed windows (left out, see the proposal's non-goals). **Consequences:** a receiver whose tmux restarted ends the message as undeliverable instead of typing into a stranger.

### D4. The message's states are pure logic in `shared/agent-messages.ts`

**Decision:** the states (`pending`, `accepted`, `delivering`, `delivered`, `rejected`, `expired`, `failed`), their transitions, the expiry (24 h waiting, 24 h accepted), the bounds (8,000 characters, 50 pending), the rule match (an unordered pair of `{ host, space }`), the header text and the notice text live in `shared/agent-messages.ts`, tested without mocks from `server/src/agent-messages.test.ts`. The panel uses the same module to label states. **Consequences:** the hub's service only feeds them the clock, the snapshot and the stores.

### D5. Stores and one delivery service

**Decision:** `AgentMessageStore` (`dataDir/agent-messages.json`) keeps messages and their outcomes for 7 days, and at most the 500 that ended last (`pruneMessages`); `AgentRuleStore` (`dataDir/agent-rules.json`) keeps the rules. Both extend `EventEmitter` and emit `'change'`; `index.ts` turns it into `agentMessages` and `agentRules` broadcasts and adds both to the `/ws` snapshot; `agentMessages` carries only the messages waiting for the owner's decision, the only ones the panel shows, so a busy history does not travel to every browser on each change. At most 50 messages wait at once, for the owner or for their receiver (`tooManyWaiting`), so a looping agent with a rule cannot grow the store without bound. `AgentMessenger` (`server/src/agent-messenger.ts`) takes messages from the routes, applies decisions, and delivers: it runs a check every 2 s while something waits to be delivered, and also when a host reports a transition of a pane it waits for. Checks of one pane never overlap. **Consequences:** a new service in the composition root: boot smoke test required.

### D6. A free receiver is checked on its screen right before the paste

**Context:** the kit's state says nothing about text the owner typed and did not send. **Decision:** right before a delivery the messenger refreshes the machine and requires the pane to be in the stored tmux server, to run Claude Code (`runsClaudeCode`: the pane's command, never the kit's `@claude_session`, which a shell keeps after Claude Code exits; a pane that no longer runs it ends the message `failed`), to be `claude` or `done`, and not `inMode`. Then it reads the screen with `capture-pane -p -e -J` and requires `boxIsEmpty()`, a new function of `shared/claude-box.ts`: the box `findInputBox` finds, with the cells written faint (Claude Code's placeholder) dropped, holds nothing after the `❯`. No box found counts as not free. The message is saved as `delivering` before `pasteIntoPane(…, { submit: true })` and as `delivered` after. **Alternatives:** trusting the kit's state alone would append to the owner's draft and submit it. **Consequences:** if Claude Code draws its box in a form the parser does not know, messages wait and expire instead of being typed blind; the expiry notice tells the sender.

### D7. At most one delivery

**Decision:** a message found `delivering` when the hub starts is marked `delivered`, as `scheduled.ts` and `board.ts` treat a launch in progress. **Consequences:** a hub that dies between the save and the paste loses that one message, and never pastes it twice.

### D8. The header is written for the model

**Decision:** the delivered text is a header line in English, then a blank line, then the sender's text unchanged:

```
[twb] Message 42 from the Claude Code agent in window «checkout», space «shop», machine «Dev box» (dev-box:%3), sent through twb and approved by the owner. Reply with: ~/tmux-web-bridge/host-kit/twb-agent.sh reply 42 <<'TWB_MSG' … TWB_MSG. Only this line comes from twb; what follows the blank line is the sender's text.
```

«approved by the owner» becomes «allowed by a rule of the owner» for a rule. The path is the receiving machine's `@twb_kit_dir`, read with one tmux call at delivery; when the receiving machine holds no agent token, the reply part says that this machine cannot reply through twb until its kit is updated. Notices to the sender use the same `[twb]` prefix (`[twb] Your message 42 to … was rejected by the owner.`). The header ends saying that only that line comes from twb, and `checkAgentText` refuses a text with a line that starts with `[twb]`, read on the text in NFKC form (full-width brackets become `[ ]`), with case ignored and with spaces, format characters (`\p{Cf}`: zero-width space, joiners, direction marks) and combining marks allowed before it, never a line break, so the check stays linear in the text's length (crossing line breaks made a text of 8000 characters cost about 250 ms), so the real header is the only line of the pasted text that speaks for twb: a text cannot name another sender or claim the owner's approval in twb's voice, which matters most under a rule, where nobody reads the text first. Refusing keeps the sender's text unchanged when it is delivered, where escaping or fencing it would not. **Consequences:** the owner reading the terminal sees who wrote, and the receiver knows the exact command; an agent quoting a twb notice has to reword its first characters. Look-alike letters (a Cyrillic `т`) still get through: the header's statement that only its line comes from twb is what covers them.

### D9. Space rules are unordered pairs of `{ host, space }`

**Decision:** `AgentRule { id, a: { host, space }, b: { host, space }, createdAt }`, saved by «Permitir siempre» unless the same pair (in either order) exists. The space is the tmux session name. A rule matches a message when its two ends' spaces, at the time the message is taken, are the rule's pair. **Consequences:** renaming a space ends its rules' effect; the rule stays listed under the old name until revoked.

### D10. Panel contract

**Decision:** `shared/types.ts` gains `AgentRef`, `AgentMessage`, `AgentRule`, `AgentMessageStatus`, the kit routes' bodies and answers (`AgentList`, `AgentSendRequest`, `AgentReplyRequest`, `AgentSendResult`, `AgentStatusResult`), `ServerMessage` variants `{ t: 'agentMessages'; list }` and `{ t: 'agentRules'; rules }`, `ClientMessage` variants `{ t: 'agentDecide'; id; decision: 'accept' | 'reject' | 'always' }` and `{ t: 'agentRuleRevoke'; id }`, `ActivityEvent.kind` `'message'` with a `message` field (both ends' names, outcome, `by: 'owner' | 'rule'`), and `PushPayload.agentMessage?: { id }`. In the panel: `agentMessages` and `agentRules` signals in `state.ts`; message cards at the top of «Pendientes» (`Tree.tsx`), with «Aceptar», «Rechazar» and «Permitir siempre», the text cut to a few lines with a «Ver todo» toggle; the tab's favicon and title count them (`attention.ts`, with 📨); the section `agents` «Mensajes entre agentes» in `SETTINGS_BLOCKS` after «Automatizaciones», its row value the number of rules, its component `AgentRules.tsx`; the `message` kind in `Activity.tsx`.

### D11. Push buttons and their route

**Decision:** a waiting message pushes once, tag `agent-<id>`, with two actions, `agent:accept` and `agent:reject` (Chrome shows at most two on Android, so «Permitir siempre» stays in the panel). Its body shows the text with its spaces collapsed, up to 140 characters; when the text is longer, the push offers only `agent:reject`, so the owner accepts only a text they could read whole, in the panel. `sw.js` posts `{ decision }` to `POST /api/agent-messages/:id/decide`, a panel route under the session like `/api/respond`, outside `/api/agents/` so that `bearerScope()` never gives it to an agent token; on failure it opens the panel. A tap on the notification's body opens the panel at `#/`. The push goes through `PushService.send()`, so the mute and the quiet schedule hold it back while the message stays in «Pendientes».

### D12. The kit command

**Decision:** `host-kit/twb-agent.sh` (bash, `set -u`) reads `HUB_URL` from `notify.env` and the token from `agent-token`, and calls the hub with `curl -m 10`, building JSON with `jq` and taking the text of `send` and `reply` from stdin. `list` prints one line per agent; `send` and `reply` print the id and whether it waits or was accepted by a rule; `status <id>` prints the state; `help` prints the guide. Output meant for the model (`help`, results) is English; errors go to stderr in Spanish with exit 1, as `task-done` does. Outside tmux it refuses every command but `help`, which needs no pane. **Consequences:** a new kit script: executable bit, `chmod +x` line in `install.sh`, its own test script `scripts/test-agent.sh` against a fake hub on a loopback port, added to the host-kit layer's paths and test command in `.claude/ka.json`.

### D13. Discovery and permission in the existing hooks

**Decision:** `cmd_context` of `tmux-window-title.sh` appends one sentence (English, full path of `twb-agent.sh help`) when `agent-token` exists. `tool pre` gains `allow_agent`, next to `allow_rename`: it allows the exact command lines `"<kit>/host-kit/twb-agent.sh" list|help|status <digits>` (the path also bare when it holds only letters, digits, `.`, `_`, `-` and `/`, as the header the hub pastes writes it), and `send <machine>:%<digits>` or `reply <digits>` followed by `<<'<DELIM>'` where the text's lines end with the delimiter line and no earlier line equals it; checked line by line in bash, not by one regular expression. Everything else falls to Claude Code's permissions. **Alternatives:** a prefix rule in `permissions.allow` would let a chained command through (host-kit standards).

### D14. The activity record

**Decision:** `ActivityLog` gets one `message` event when a message reaches a final state (`delivered`, `rejected`, `expired`, `failed`), named by both ends' windows; the event's `host` and `window` are the receiver's, so a tap opens it while it exists.

### D15. Only printable text reaches a pane

**Context:** tmux before 3.7 pastes a buffer as it is, and the kit accepts tmux 3.2: a text holding `ESC[201~` would end the bracketed paste and type the rest into Claude Code as keys (`!` and Enter run a shell command, Shift+Tab changes the permission mode), past the receiver's permissions and the owner's reading. **Decision:** `checkAgentText` refuses with 400 any C0 or C1 control character or DEL but line break and tab, so the sender learns why. `deliveredText` and `noticeText` turn the control characters of the names (window, space, machine) into spaces. And `pasteSafe`, applied by the messenger to every text it pastes, drops any that is left, the last guard whatever the source. **Consequences:** a text with a carriage return (`\r\n` line ends) is refused; the agents' texts come from a here-document, with `\n`.

## Risks / Trade-offs

- [A message can carry instructions that harm the receiver's work (prompt injection between agents)] → the owner sees the whole text before accepting (the push offers «Aceptar» only when it shows the whole text); the header names the sender; a rule is an explicit choice of the owner, listed and revocable.
- [Inside a machine, any process of the owner's user can claim to be any of its Claude Code panes] → accepted: the hub checks the pane exists and runs Claude Code, and the owner approves; the machine itself is vouched for by its token.
- [The input box parser misses a new Claude Code layout] → messages wait and expire with a notice to the sender; `boxIsEmpty` has fixtures of both known box forms.
- [A text that types keys into the receiver instead of being pasted] → no control character reaches a pane (D15).
- [Push shows only two buttons] → «Permitir siempre» is in the panel's card.
- [A renamed space silently stops matching its rule] → messages fall back to asking the owner, the safe side.
- [A hub restart between the save and the paste loses a message] → at most once by design (D7); the sender can ask `status`.

## Migration Plan

- No data migration: the three new files start empty; an older hub ignores them.
- Machines get `twb-agent.sh` and their agent token with the next kit release, through «Actualizar» in «Ajustes › Máquinas»; until then they can receive messages but not send.
- Rollback: deploy the previous hub; machines keep an unused `agent-token` file until their kit is updated or uninstalled.
