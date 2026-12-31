# Design

## Context

Several hundred texts name a tmux session or a tmux window, across five layers, in Spanish for the owner and in English for the agents. «Ventana», `session` and «sesión» have other meanings too (a browser window, a usage limit's window, a sign-in session), so no text can be replaced blindly. Nothing parses the `[twb]` header or the output of `twb-agent.sh list`: only tests compare them.

The owner decided the scope (the panel and the kit too), «terminal» for a window with no agent, «Cuadrícula» and «Abiertos» for the two names that clashed, and «Agente» for the origin of a card nobody launched.

## Goals / Non-Goals

**Goals:** one word for each thing, the same in the panel, the kit and the agents' texts, and a written rule for the texts to come.

**Non-Goals:** renaming identifiers, JSON fields, stored values, routes or tmux options; changing what counts as an agent.

## Flow

A window's noun is worked out where its text is drawn or written, from the panes the hub already publishes:

- `shared/vocabulary.ts` holds the rule and the counts. It has no dependencies.
- `web` calls it for menus, confirmations, tooltips and accessible names; `server`, for errors and notices.
- `host-kit` has its own texts in bash. It only names a window with an agent inside, or both words when it cannot tell.
- `browser-extension` and `stream-deck-plugin` take the texts of `shared/` and change their own literals.

## Decisions

### D1. The noun of a window comes from its panes, in one shared function

**Context:** a window changes between agent and terminal while it is open, and the panel's icon already tells them apart.

**Decision:** `shared/vocabulary.ts` exports whether a window holds an agent (a pane with a marked agent, or with an agent state other than `ssh`, the rule the window's icon follows), its noun («agente» or «terminal») and the text of a count («2 agentes y 1 terminal»). Every text that depends on it calls that function. The icon uses it too, so the two cannot disagree.

**Consequences:** a menu that opens as the agent exits says «terminal» the next time it is shown. An old kit that marks no agent but publishes its state still counts as an agent. Both nouns are masculine, so the articles do not change.

### D2. Texts change, exchanged and stored names stay

**Context:** the kit reaches the machines after the hub, and extensions and plugins update on their own.

**Decision:** `session` and `window` stay in every JSON body, in the `session` kind of a card and in the options of tmux. `twb-agent.sh` reads `session` and `window` and prints `space` and `agent`.

**Consequences:** no migration and no version check. The code keeps tmux's words, and the standards say which word goes where.

### D3. Towards agents, `agent` is the window's name and the program goes in parentheses

**Context:** the header says `machine «mac» · session «api» · window «tests» (Claude Code, mac:%5)`, and other texts call the program "the agent in window tests".

**Decision:** `machine «mac» · space «api» · agent «tests» (Claude Code, mac:%5)`, and «agent "tests"» in running text. The owner says «el agente tests», and the agent finds that same name in the header, in the list and in `send`.

**Consequences:** an agent that remembers the old header reads the new one with no help. A window with no agent is a `terminal`, and the error of a message to it says so.

### D4. «Nuevo agente», and «Nuevo terminal» only where no agent can be chosen

**Context:** the dialog opens an agent in a folder, or an empty window. On a machine with no folders, the same entry asks for a name and opens a shell.

**Decision:** the entry says «Nuevo agente» when it opens the dialog and «Nuevo terminal» when it opens the shell. In the dialog, «Vacía» becomes «Terminal».

**Consequences:** the entry's name depends on the machine's folders. The shortcut's name in Ajustes, which names no machine, is «Nuevo agente en este espacio».

### D5. A split window's other agents are told apart by their panel

**Context:** a window with two agents is one «agente» in the list, and the board's card lists the others under «También en la ventana».

**Decision:** those texts speak of «otro panel»: «En otros paneles», «El agente de otro panel te pregunta».

**Consequences:** «panel» keeps the meaning it has in «Cerrar panel».

### D6. Scenario titles that quote an old name are renamed in the main specs

**Context:** OpenSpec takes a renamed scenario of a MODIFIED requirement for a dropped one and refuses it.

**Decision:** this branch renames ten scenario titles, and the words of one Purpose, in `openspec/specs/`; everything else goes in the deltas. English prose of the specs may keep "window" for what tmux does: only the quoted texts are fixed by them.

**Consequences:** those titles are ahead of their requirements until the archive, which is in the same pull request.

## Risks / Trade-offs

- [A text is missed or a «ventana» of another meaning is changed] → every remaining match of the old words in the sources is listed and judged one by one, and the review gets the list of those kept.
- [Work on other branches adds texts with the old words] → `master` is merged in often, and the new texts are checked before the review closes.
- [The kit on a machine is older than the hub] → D2; the old words are still understood.
- [A longer label breaks a layout] → «Terminal» is wider than «Vacía»; the browser tests of the dialog and the side list run at phone width.
