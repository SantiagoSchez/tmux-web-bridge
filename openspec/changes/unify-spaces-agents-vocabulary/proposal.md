# Proposal

## Why

twb calls the same thing by several names. The panel lists «espacios» (tmux sessions) and «ventanas» (tmux windows), the board calls their occupants «agentes» and «sesiones», and what twb tells agents speaks of `session` and `window`. An agent that the owner tells «escribe al agente tests del espacio api» has to translate it. The owner wants one vocabulary: spaces hold agents. No GitHub issue: the owner asked for it in the chat.

## What Changes

- **Agents read `space` and `agent`**: the `[twb]` headers and notices, the errors of messages and launches, the help and output of `twb-agent.sh`, and the `twb-orchestrate` skill. The program (Claude Code, Antigravity or Copilot CLI) stays in parentheses.
- **The panel says «agente» or «terminal»** for a tmux window, by what runs in it: its menus, confirmations, dialogs, notices, settings and shortcuts. «Nueva ventana» becomes «Nuevo agente», and its option «Vacía», «Terminal». Counts say «2 agentes y 1 terminal».
- **Two names that clashed**: «Vista de ventanas» becomes «Cuadrícula», and the search tab «Ventanas», «Abiertos».
- **The board** names the origin of a card nobody launched «Agente» instead of «Sesión», «Ver ventana» becomes «Ver agente» or «Ver terminal», and «También en la ventana», «En otros paneles».
- **The same words** in the kit's prompts inside tmux, the comments left on a card or an issue, the extension, the Stream Deck plugin, the README and the feature catalogue.
- A table of the vocabulary in the development standards, for the texts to come.

## Non-goals

- No identifier changes: variables, types, routes, JSON fields (`session`, `window`), stored values (the `session` kind of a card) and tmux options stay.
- No behaviour changes beyond the words, and none in what counts as an agent.
- The changelog of past versions and the archived changes keep their words.

## Capabilities

### New Capabilities

- `vocabulary`: the words for tmux sessions and windows in the panel, in the kit and towards agents.

### Modified Capabilities

- `agent-launch`: the first lines of a launched agent name its launcher by space and name.
- `agent-messaging`: the header, the command, its list and its errors name space and agent.
- `agent-providers`: the literals of the texts it fixes.
- `board-sessions`: the literals of the texts it fixes.
- `github-issue-launch`: the literals of the texts it fixes.
- `launch-agent`: the literals of the texts it fixes.
- `new-space-dialog`: the literals of the texts it fixes.
- `palette`: the literals of the texts it fixes.
- `pane-folder`: the literals of the texts it fixes.
- `settings-screen`: the literals of the texts it fixes.
- `space-list`: the literals of the texts it fixes.
- `task-agent-reply`: the literals of the texts it fixes.
- `task-board`: the literals of the texts it fixes.
- `top-bar-views`: the literals of the texts it fixes.
- `trello-card-launch`: the literals of the texts it fixes.
- `window-details`: a space's tooltip counts its agents and its terminals.
- `space-terminal`: a terminal that ends without a reason says «Terminal desconectado».
- `window-title`: the literals of the texts it fixes.
- `worktree-base`: the literals of the texts it fixes.

## Impact

- **Layers**: `server` (and `shared/`), `web`, `browser-extension`, `stream-deck-plugin` and `host-kit`.
- **External services**: the comment twb leaves on a Trello card and on a GitHub issue changes one word. Nothing reads it back.
- **Contracts**: none changes. The error texts of the API do; no client compares them.
- **Versions side by side**: the kit reaches the machines with a release, after the hub. An older kit keeps printing the old words and keeps working.
