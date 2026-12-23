# Design

## Context

An agent is one provider in `shared/`, listed in `shared/agents.ts`; the hub, the panel, the extension and the plugin iterate that list. The contribution adds `shared/agent-copilot.ts` to it, with the kit's side in `host-kit/copilot-hook.sh` and `host-kit/copilot-hooks.json`. This document records the decisions of the contribution that the code does not explain by itself (D1 to D4) and those of the gaps found while checking it (D5 to D11).

Facts checked against Copilot CLI 1.0.129, in an isolated tmux with a local model:

- It runs as `node`, and tmux reports its command as `node` unless its process title is set. It titles its pane «GitHub Copilot», or «<session> - GitHub Copilot».
- `SessionStart` arrives with the first message, not when it opens. `SessionEnd` does not arrive when it exits without a message.
- Killed instead of closed, it leaves a lock on the session, and the next `--resume` stops at «Session in use».
- Its questions have no numbers: arrows and Enter answer them. Its permissions do.
- It asks to trust a new folder, unless `COPILOT_ALLOW_ALL=true` or the folder, or one above it, is in `trustedFolders` of its `config.json`. `--add-dir` does not avoid the question.
- `config.json` starts with two `//` comment lines. A `config.json` with only `trustedFolders` works too.
- A running Copilot CLI keeps an entry another process adds to `trustedFolders`.
- An image pasted into the box is written there as `[image: red.png]`, and a long paste as `[Paste #1 - 40 lines]`.

## Goals / Non-Goals

**Goals:**

- Every behaviour a Claude Code or Antigravity pane has, except accounts and limits, in a Copilot CLI pane.
- Nothing changes for the other two agents.
- An extension newer than the hub never offers an agent the hub refuses.

**Non-Goals:**

- Usage limits and accounts of Copilot CLI (PR #232).
- Copilot CLI's own worktrees.

## Flow

```
launch dialog / task / extension
  └─ server: actions.ts, tasks.ts ── provider.launch() ──> line typed in tmux
       └─ temporary folder: agent-trust.ts ──> trustedFolders in config.json (D7)
Copilot CLI in the pane
  ├─ sets its title ──> tmux hook pane-title-changed ──> tmux-window-title.sh title-changed
  │                       marks 🤖, @agent=copilot, @agent_session from --resume=<id> (D8)
  └─ hooks ──> copilot-hook.sh ──> state, session, folder, notice, context
hub (host.ts) reads the pane's options ──> panel, /api/status, Stream Deck, notices
notice button ──> notifications.ts ──> provider.answerKeys() or the option's number
```

## Decisions

### D1. The pane is recognised by its title when tmux says node

**Context**: Copilot CLI runs under `node`, as many programs do.

**Decision**: a pane is Copilot CLI's when tmux reports `copilot`, or `node` with the title Copilot CLI sets. The hub starts it with `NODE_OPTIONS=--title=copilot`, so tmux reports `copilot` from the start.

**Consequences**: a Copilot CLI typed by hand is recognised too. Another node program that sets exactly that title would be taken for it; nothing the kit does then is destructive.

### D2. A tmux hook marks the pane, since no hook of Copilot CLI runs at its start

**Context**: `SessionStart` waits for the first message, so a pane just opened would have no agent.

**Decision**: the kit adds the tmux hook `pane-title-changed`, which marks the pane when Copilot CLI's title appears and clears it when the title changes and its process is gone.

**Consequences**: the hook runs at every title change of every pane, so it returns at once, before the lock the hooks of every agent share, for a pane that is not Copilot CLI's. It exists from tmux 3.2 on, the oldest the kit supports.

### D3. The provider says which keys answer a menu

**Context**: `respondToChoice` typed the option's number, and Copilot CLI's questions have none.

**Decision**: `parseChoices` says whether a menu is answered with arrows, and a provider may give `answerKeys(prompt, choice)`. Without it, the number is typed as before.

A question's options are read from its screen, where Copilot CLI wraps a long one with its own line breaks: a row one space in that is no option continues the one above. Only the last row, with the exact text «Other (type your answer)», is left out, so the place of an option in the list is its place on screen, which the arrows count.

A question is looked for before a numbered menu. Its footer (`↑/↓ select · enter accept`) names it without doubt, while a numbered menu is recognised only by its numbers, which a message still on screen or the options' own text may have too. With that footer on screen the numbers are never read: a question that cannot be read has no buttons, rather than buttons that type a digit into it.

**Consequences**: Claude Code and Antigravity keep their path untouched. If Copilot CLI words that last row otherwise, it is offered as one more option, and pressing it opens the free text.

### D4. The kit lets Copilot CLI close before it reopens the pane

**Context**: `respawn-pane -k` kills it and leaves the session locked.

**Decision**: a reload of a Copilot CLI pane first asks it to quit and waits for its process to end, with a limit, then respawns the pane. It looks for the process in the pane's tree (`agent_gone`), not in what tmux reports: under a shell without job control tmux names the shell. Meanwhile the pane has tmux's `remain-on-exit`, so one whose own command is Copilot CLI does not close with it.

**Consequences**: a reload takes up to that limit when Copilot CLI does not answer; the resumed session may then ask whether it is in use.

### D5. The hub lists the agents it launches

**Context**: the extension updates on its own, apart from the hub. It deduced from `ExtHostTargets.agent` that the hub knew Antigravity, and offered every agent of its own list.

**Decision**: `ExtTargets` gains `agents?: AgentId[]`, the ids of the hub's `AGENTS`. The dialog offers the agents it knows among them. Without the field, it offers Claude Code and Antigravity when a machine says its agent, and only Claude Code otherwise. The note names what is left out: «Actualiza el hub para lanzar GitHub Copilot CLI».

**Consequences**: the next agent needs no new rule. The field is optional because hubs without it exist. An extension that does not know the field ignores it.

### D6. One rule says whether a pane is about a Claude account

**Context**: three places asked `pane.agent !== 'agy'`: the account that stands out, the strip's «Usar aquí» (which did not even ask) and the settings card's. A third agent breaks the three.

**Decision**: a function in `shared/limits.ts` answers it: the pane runs Claude Code or no agent. The three use it. No pane open is not about any account.

**Consequences**: «Usar aquí» of a Claude account disappears from the strip over an Antigravity pane, where it switched the account of a program the owner was not looking at. The settings card already did so.

### D7. The trust of a folder has one writer and one file per agent

**Context**: `claude-trust.ts` adds twb's folder to Claude Code's account file with a hash check, a lock and retries. Copilot CLI needs the same in another file, whose text starts with comments.

**Decision**: the module becomes `agent-trust.ts`. What differs per agent is data: the file (`config.json` in `COPILOT_HOME` of the machine's tmux server, else `~/.copilot`), its name in the messages, and the function that returns the text with the folder trusted. For Copilot CLI that function keeps the leading lines that are blank or start with `//`, parses the rest as JSON and appends the folder to `trustedFolders`. Any other form of the file (comments further down, a `trustedFolders` that is no list) is left as it is.

**Alternatives**: `COPILOT_ALLOW_ALL=true` on the launch line, discarded because it also allows every tool; `--add-dir`, discarded because the question still appears.

**Consequences**: one entry per machine is written once, and every temporary folder inherits it. The read, the hash and the swap are the same tested code for both agents. When it fails, Copilot CLI asks, as it did.

### D8. The session of a resumed Copilot CLI is read from its command line

**Context**: after a reload the kit clears the pane and marks it again from the title, with no session, until the next message. A second reload then used `--continue`, which can open another conversation of the folder.

**Decision**: when the title marks the pane, the kit looks for the `copilot` process under it and takes the id of its `--resume=<id>` option, reading only what comes before the prompt.

**Alternatives**: writing the session during the reload, discarded because the title of the shell that starts in between clears it.

**Consequences**: a `copilot --resume=<id>` typed by hand is known too. The id is checked against the form of an id before it is stored. After a `/clear` in a resumed Copilot CLI the pane keeps the session it was resumed with until the next message, so a reload in between brings that conversation back.

### D9. An attachment in the box is recognised by its text

**Context**: the dictation's cleanup empties the box and types the clean text, and it must not delete an image or a paste.

**Decision**: the provider's `boxHoldsAttachment` looks in the box for `[image: …]` and `[Paste #n - …]`, as Claude Code's does for its own marks. A screen where the box cannot be found counts whole.

**Consequences**: a text the owner types with exactly that form is taken for an attachment, and the cleanup leaves it as heard.

### D10. The hooks file outlives the kit's clone

**Context**: Copilot CLI refuses a tool whose `PreToolUse` hook fails, and `hooks/tmux-web-bridge.json` is outside the clone. A deleted clone, or one back at a release without `copilot-hook.sh`, left Copilot CLI refusing every tool, also outside tmux.

**Decision**: each command of the file runs the script only when it is there, and otherwise answers `{}` and ends well.

**Alternatives**: removing the file when the kit goes back a release, discarded because the older `install.sh` does not know the file.

**Consequences**: a machine whose clone is gone keeps a file that does nothing.

### D11. The kit remembers the folder of Copilot CLI

**Context**: the hub runs `install.sh` over SSH, or from its service, where `COPILOT_HOME` is not set although the panes have it from the tmux server. The hooks went to `~/.copilot`, which that Copilot CLI does not read, and the uninstall looked there too.

**Decision**: the hub's scripts take `COPILOT_HOME` from the tmux server's global environment, as `agent-trust.ts` does. `install.sh` uses the variable, else the folder it remembers in `~/.config/tmux-web-bridge/copilot-dir`, else `~/.copilot`, and remembers it when it is not the default one. The uninstall removes the kit's file from each of the folders it knows.

**Alternatives**: `install.sh` asking tmux itself, discarded because it only knows the default socket.

**Consequences**: an update from the git hook, with no variable, keeps the folder. A `COPILOT_HOME` exported only in the shell's files reaches the kit when the owner runs `install.sh` from that shell. When the folder changes, the kit's file leaves the previous one, unless that one is in shared dotfiles. A relative `COPILOT_HOME` is ignored: each pane would resolve it from its own folder.

### D12. The agent selector is a grid of equal columns, with each mascot over its name

**Context**: the selector was one row that never broke. Two agents fitted a phone; with «GitHub Copilot CLI» the row is wider than the screen, and the dialog's buttons, aligned to the right, push its start out of view. On a computer the dialog is 460 px wide at most, and with a wide system font the row goes past its margin too.

**Decision**: at every width `.agent-picker` is a grid of equal columns, as many as fit at a minimum width, which takes the whole row up to the width of a computer's dialog. Each button puts the mascot over the name, which may break into two lines, and is at least `--tap` high.

**Alternatives**: the short names (`shortName`), discarded because the owner asked for the agent's official name; a drop-down, discarded because it hides the choices and the mascots; the grid only on phones and a row that wraps elsewhere, discarded after seeing it: the third agent was left alone on a second row.

**Consequences**: the selector looks the same on a phone and on a computer. A fourth agent goes to a second row by itself instead of overflowing.

## Risks / Trade-offs

- [Copilot CLI changes its screen, its title or its hooks between versions] → the fixtures under `server/src/fixtures/copilot/` hold real screens of 1.0.129. What the hub cannot read counts as no box and no menu, so it types nothing.
- [Copilot CLI refuses a tool when its hook fails] → the hook always exits 0 with valid JSON, tested without `jq`, with broken input and without its script (D10).
- [Writing in Copilot CLI's `config.json`] → only when a launch goes to a temporary folder, only one entry, and only while the file hashes to what was read.
- [A Copilot CLI with no message yet under a shell without job control] → tmux reports the shell, so the kit does not see it until its first hook, and reloading that pane before then kills it like any other program.
- [An owner with an older extension] → keeps the two agents it knows.

## Wiring and payloads

No dependency-injection wiring changes. `ExtTargets` gains `agents`: its only producer is `extTargets()` in `server/src/tasks.ts`, which also serves `GET /api/targets`, and its consumers are the extension and that route's clients. `AgentId` gains a value: the plugin already draws Claude Code's mascot for an agent it does not know, and the panel is served by the hub itself.
