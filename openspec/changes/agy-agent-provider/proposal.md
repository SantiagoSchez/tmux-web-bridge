# Proposal: agy as the second agent provider, and each agent's mascot in the panel

GitHub issue: [Issue #117](https://github.com/SantiagoSchez/tmux-web-bridge/issues/117), phase 2 of the agents epic ([Issue #116](https://github.com/SantiagoSchez/tmux-web-bridge/issues/116)). It builds on the provider layer of phase 1 ([Issue #122](https://github.com/SantiagoSchez/tmux-web-bridge/issues/122), PR #212).

## Why

An `agy` (Google's Antigravity CLI) running in a tmux pane is just another command today: twb does not see its state, sends no notice when it asks or finishes, and cannot resume it. Phase 1 left one agent provider, Claude Code, behind an interface meant for a second one; `agy` 1.6.1 has hooks and a status line rich enough to give it everything Claude Code has except launching it from the panel (Issue #118) and its accounts (Issue #119).

Once two agents share the panel, the owner has to tell their panes apart at a glance. The state emojis say what a pane does, not which agent it is, so the panel draws each agent's state as its mascot, animated.

## What Changes

- **The `agy` provider** (`shared/agent-agy.ts`): `AgentId` becomes `'claude' | 'agy'`. It recognises `agy` panes, builds `agy --conversation <id>` (or `agy -c`) to resume, reads its input box (`>` between two rules, the grey mode hint as empty), its pending attachment line (`▸ 📎 N media attached`), its numbered permission and question menus (without `Write-in...`), and its sent-image lines (`▸ 📎 N image(s) (T)`).
- **The kit wires `agy`** when it is installed, and only then:
  - an entry of its own, `tmux-web-bridge`, in `~/.gemini/config/hooks.json`, replaced whole on update and removed on uninstall;
  - `statusLine` in `~/.gemini/antigravity-cli/settings.json`, pointing at the clone;
  - both with a backup, as Claude Code's `settings.json`;
  - an adapter, `host-kit/agy-hook.sh`, that turns `agy`'s hook JSON into the verbs of `tmux-window-title.sh` with the agent `agy`, and `host-kit/agy-statusline.sh`, that updates the state from the status line and then draws it with `statusline.sh`.
- **`agy`'s states and notices**: 🔨 on `PreInvocation`/`PreToolUse`; 🙋 on `ask_question`; 💬 when the status line says a tool waits for confirmation; ✅ on a `Stop` that is fully idle; a `Stop` that is not stays 🔨 with no notice; 🤖 when the status line goes `idle` after an interruption. The notices carry the question, the tool, or the last message of the transcript, and the answer buttons of the menu on screen.
- **`agy`'s window title**: asked of the model in the first message, as for Claude Code, with the rename command approved by the hook (`auto_approve`); when the model does not rename the window by the end of the first turn, the kit uses `agy`'s own `conversation_title`.
- **Dictation, 📎, agent messages, reload, close and resurrect** work for `agy` through its provider; `agy` can run `twb-agent.sh` in its safe forms without a prompt, and learns about it when its conversation starts.
- **Images of `agy`**: tapping a sent-image line opens its images. The image route stops being Claude's only (`GET /api/claude-image` becomes `GET /api/agent-images`, answering a list of paths).
- **Texts name the agent**: the close and reload dialogs, and the kit's close popup, say «Antigravity» or «Claude» as the pane's agent is.
- **Each agent's mascot in the panel**: wherever the panel shows the state of an agent's pane, window or space as its own icon, the five agent states (question, attention, done, busy, idle) are drawn as that agent's mascot, animated: Clawd for Claude Code, and a mascot drawn from `agy`'s launch logo for Antigravity. The ssh state (📡) stays an emoji; tmux's status bar, the page's title and favicon, and the system notifications keep the emojis. Clawd's drawing moves from the Stream Deck plugin to `shared/`, so the key and the panel draw the same Clawd. At work, each mascot swings a hammer, as it carries a «z» asleep and a check mark when done. In the side tree, a window's number moves into a small square at the row's top-left corner, so the mascot can be drawn larger.
- **Mascots can be turned off** (owner's review): Ajustes offers «Mascotas de los agentes» among the device's settings, on by default; turned off, the panel on that device draws the state emojis it drew before (🙋 💬 ✅ 🔨 🤖) wherever it draws a mascot, and the side tree's number floats over the emoji as over the mascot.
- **The Stream Deck key «Agente esperando»** (owner's review): «Claude esperando» is renamed and shows the mascot of the agent whose pane it reports, in that pane's state pose with its mark, as the panel draws it; asleep, it shows the mascot its settings choose («Mascota por defecto», Clawd unless changed). Its keys already placed keep working. The status route names each pane's agent for it.
- **The mascots act out their state** (owner's review, variant C of a mascot lab): each state has a silhouette of its own (tilted and scratching its head, jumping with arms up, arms in a V, hammering an anvil, lying flat), a tempo set by its urgency, its «?», «!» or «✓» in a bubble of the state's colour, and particles (sparks, confetti, rising «z»), on a grid that fills the square box; the Stream Deck key draws the same poses in four frames. The side tree's number squares become translucent, so the mascot under them shows through.
- **Contract changes**: `WindowInfo` and `SessionInfo` gain `agent` (the agent of their most urgent pane), for the mascot; the image route is renamed and answers a list. Hub and panel deploy together; nothing outside the repository consumes either.

## Capabilities

### New Capabilities

- `agent-mascots`: the panel draws the state of each agent's pane, window and space as that agent's mascot, animated, where it shows a state icon.

### Modified Capabilities

- `agent-providers`: `agy` as a provider (recognised command, resume, reload, close, resurrect, input box, attachments), and the kit installing and uninstalling `agy`'s hooks and status line.
- `push-notifications`: the states and notices of `agy` (the pause of a `Stop` that is not idle, the interruption, the permission from the status line, the notice texts, the answer buttons).
- `window-title`: the title of an `agy` window, its fallback to `conversation_title`, and the rename allowed without a prompt for `agy`.
- `terminal-links`: the sent-image lines of `agy` open their images; the image route answers a list.
- `dictation`: the attachment check covers `agy`'s pending attachment line, and «Enviar al terminar» and the cleanup name any agent, Antigravity included.
- `agent-messaging`: messages go between any two agents of the panel, `agy` learns about the command when its conversation starts, and runs it in its safe forms without a prompt.
- `stream-deck-plugin`: «Claude esperando» becomes «Agente esperando», draws the reported pane's agent in its state's pose, and takes a default mascot in its settings.
- `status-api`: each pane names its agent.

## Impact

- **Layers**:
  - `host-kit`: `agy-hooks.json`, `agy-hook.sh`, `agy-statusline.sh`, `lib.sh` (`agent_resume`, `agent_of_command`), `install.sh`, `tmux-window-title.sh` (agent-aware state, texts, approvals), `tmux-spaces.sh` (nothing new: it already writes `<agent>-panes.tsv`).
  - `server`: `shared/agent-agy.ts`, `shared/agents.ts`, `shared/mascots.ts`, `shared/types.ts`, `server/src/kit.ts` (uninstall), `server/src/host.ts` (window and space agent), the image route in `server/src/index.ts` and its module, `server/src/agent-messenger.ts`.
  - `web`: a mascot component in place of the state emoji where the panel shows a state icon, the image link for `agy`'s lines, the close and reload texts.
  - `stream-deck-plugin`: `svg.ts` draws the mascots from `shared/mascots.ts`, with their marks; the «Agente esperando» action (renamed, same UUID `dev.twb.status.claude`), its property inspector («Mascota por defecto») and its README text.
  - `web` also: the device setting «Mascotas de los agentes» (`prefs.ts`, `Settings.tsx`) and the emoji fallback of the mascot component.
  - `server` also: `server/src/status.ts` adds each pane's agent.
- **External services**: none. Only the `agy` CLI installed on the machine, whose files under `~/.gemini` the kit edits.
- **Contract changes**:
  - HTTP: `GET /api/claude-image?host&pane&n` → `GET /api/agent-images?host&pane&…`, answering `{ paths: string[] }`.
  - Panel state payload: `WindowInfo.agent` and `SessionInfo.agent` (optional `AgentId`).
  - Status route: `StatusPane.agent` (`AgentId`), read by the Stream Deck plugin; a plugin reading an older hub takes a pane without it as Claude Code's, and an older plugin ignores it.
  - Files outside the clone: `~/.gemini/config/hooks.json` and `~/.gemini/antigravity-cli/settings.json`.
  - Kit data: `<pane>.agent` holds `agy`; tmux-resurrect writes `agy-panes.tsv`. No migration: an older kit does not know `agy` and skips those panes.
- No new environment variable, no data migration.

## Non-goals

- Launching `agy` from the panel, a task, an automation or a scheduled message: Issue #118.
- Gemini accounts, quota, the limits bar and account rotation: Issue #119. `agy`'s status line already carries its quota and email; they are not published until then.
- The portable hook format (Agent Plugins) and Antigravity's desktop app.
- Any `agy` setting other than `statusLine` (`altScreenMode` included).
- Mascots in tmux's status bar, in system notifications, in the page title or favicon, and a key per agent in the Stream Deck plugin: the «Claude esperando» key keeps counting every agent's panes, with Clawd.
