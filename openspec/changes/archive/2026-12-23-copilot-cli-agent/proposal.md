# Proposal

## Why

The panel follows Claude Code and Antigravity, and treats GitHub Copilot CLI (`copilot`) as any other program: no state, no notices, no buttons to answer, no resume when a window is reloaded or a machine restarts. An owner who also works with Copilot CLI has to watch its panes by hand.

The support comes from an outside contribution, [PR #231](https://github.com/SantiagoSchez/tmux-web-bridge/pull/231), written without an OpenSpec change. It has no GitHub issue. Trying it against the real Copilot CLI (1.0.129) showed that it works, and also the gaps this change closes.

## What Changes

What the contribution brings:

- Copilot CLI is the third agent, through its own provider: the hub recognises its panes, launches it with its prompt and permission mode, resumes its session, reads its input box and answers its permissions and questions.
- The kit installs its hooks where Copilot CLI is: they give the pane its state, its session and its folder, send its notices, title its window and tell it about links and messages between agents.
- Copilot CLI has a mascot of its own in the panel and on the Stream Deck.

What the check of the contribution adds:

- The browser extension offers only the agents the hub says it launches. With the contribution as it came, an updated extension offered Copilot CLI on a hub that would refuse it, and the extension's test failed.
- The usage strip and «Cuentas de Claude» take a Copilot CLI pane as no pane of a Claude account: neither marks the machine's Claude account as the open window's nor offers «Usar aquí» there. The same now holds in the strip for an Antigravity pane, where the settings card already did so.
- Copilot CLI starts in a temporary folder of twb without asking whether to trust it, as the other two agents do.
- A window reloaded twice, or closed right after a reload, resumes the same session: the kit keeps the session id of a Copilot CLI resumed with `--resume=<id>`, which reports none until its next message.
- The dictation's cleanup leaves the input box alone when it holds an image or a long paste, which Copilot CLI writes in it as `[image: …]` and `[Paste #n - …]`.
- The Stream Deck's «Mascota por defecto» offers Copilot CLI's mascot.
- The texts of the panel, the extension and the plugin that name the agents name the three.

Contracts:

- `AgentId` takes the value `copilot`. It appears wherever a payload carries an agent: `HubStatus` (`/api/status`), `AgentList` (`/api/agents`), `ExtTargets` and `ExtTask` (`/api/ext/*`), the tasks, automations and scheduled messages.
- `ExtTargets` gains the optional field `agents`: the ids of the agents the hub launches.
- The kit writes one new file on the machines, `~/.copilot/hooks/tmux-web-bridge.json` (or under `$COPILOT_HOME`), and one new tmux hook, `pane-title-changed`.
- The hub adds one entry to `trustedFolders` in Copilot CLI's `config.json` the first time it launches Copilot CLI in a temporary folder of a machine.

No environment variable is added and no stored data changes shape.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-providers`: Copilot CLI's pane, session, resume, launch, input box, menus and kit wiring; the close and reload texts name it.
- `launch-agent`: the launch dialogs offer it, and a machine's «Comando al abrir» can start it.
- `worktree-base`: the hub prepares its worktrees.
- `temp-folders`: it starts in a temporary folder without the trust question.
- `browser-extension`: the dialog offers the agents the hub launches.
- `usage-limits`: a pane of another agent marks no Claude account.
- `push-notifications`: its work, permissions, questions and end of turn set its pane's state and send notices.
- `window-title`: it titles its window with its first message.
- `terminal-links`: it is asked for paths as links.
- `agent-messaging`: it sends and receives messages.
- `dictation`: the dictation works in its input box.
- `agent-mascots`: its mascot, and its colours in each palette.
- `status-api`: its panes are listed as `copilot`.
- `stream-deck-plugin`: its mascot can be the key's default.

## Non-goals

- Copilot CLI's usage limits and accounts: they are PR #232.
- Opening the images of a sent message from Copilot CLI's screen, as `[Image #n]` and `📎` do for the other agents.
- Its own worktrees (`--worktree`) and its cloud sessions: the hub prepares the worktree, as for Antigravity.
- A settings section for Copilot CLI: it has no setting of its own yet.

## Impact

- Layers: `server` (with `shared/`), `web`, `browser-extension`, `stream-deck-plugin` and `host-kit`.
- External services: none. Copilot CLI talks to GitHub on its own; the hub and the kit only read its screen, its hooks and its session file.
- A machine gets the hooks with the next update of its kit. Until then its Copilot CLI panes are recognised by their title, without states or notices.
- An extension already installed keeps offering Claude Code and Antigravity until it is updated.
