# Design

## Context

`TaskBoard.launch()` (`server/src/board.ts`) composes the request of every task's launch. For any origin with a worktree it takes the window's name from `worktreeWindowName(t.worktree)`, and only without one from the origin's title. `launchTask()` (`server/src/tasks.ts`) then cuts the name with `taskWindowName()` (30 characters, the last one «…»), names the window and pins it.

For the origins `trello`, `github`, `mail` and `own`, the prompt starts with an instruction to rename the window after a summary, so the worktree's name lasts only until the agent obeys. For `agent` there is no such instruction, on purpose: the launching agent already wrote the summary. The worktree's name therefore stays for good. The branch only names the window by the order of that condition, not by a need of anything that reads the name.

What reads the name of these windows was checked in the code:

| Reader | How it finds the window | With spaces, accents or a repeated title |
|---|---|---|
| The task and its window (`taskWindow`, `follow`) | tmux ids and the server's pid | not affected |
| The tie with the orchestrator (`tie`) | tmux ids | not affected |
| `send` by address or number, `reply` with the pane open | pane id | not affected |
| `send` by name (`findAgentWindow`) | `plainName()` equality in the space | exact match with spaces and accents; several give 409 with their addresses |
| Opening a closed agent again (`openAgentWindow`) | the name kept in the message | opens with that same name |
| The family ties after tmux restarts (`takeRestartedTies`) | machine, space and name | two of one name are left without guessing, as «Two windows with the same name» of `agent-families` says |

## Goals / Non-Goals

**Goals:**

- One rule for the name of a launched agent's window, whatever its place or its agent.

**Non-Goals:**

- Touching `launchTask()`, `taskWindowName()` or `worktreeWindowName()`, which other launches share.

## Decisions

### D1. The board names a launched agent's window after its title

In `TaskBoard.launch()`, the name is `o.title` when `o.kind === 'agent'`, and stays as it is for every other origin. A launch on a machine, with `auto` and with `--space` all become a task of origin `agent`, so the one condition covers the three, and the agent that runs plays no part in it.

Alternative: pass the title and mark it as a generated name (`@name_auto`), so that the agent renames it from its first prompt. Refused: it asks for a second summary of a text that already is one, and the name would change under the owner's eyes.

### D2. A repeated title gives a repeated name

Two launches of one title open two windows of that name. It already happens without a worktree, and every reader above either goes by id or refuses to guess.

Alternative: add a number to the second one («Página de pagos (2)»). Refused: the name would no longer be the title the launching agent knows, it would eat into the 30 characters, and two worktrees with a long common start already share their cut name today.

### D3. The help and the skill say what the title is for

An agent writes a better title when it knows it is the name the owner reads. One short sentence goes in the first `launch` form of `cmd_help()` (the `--space` one says «The same») and in the bullet on the title of the skill. The help also prints the skill, and both keep their sentence: an agent with the skill may never read the help.

## Risks / Trade-offs

- [Two agents of one title in one space, one of which has closed: a message to the closed one goes by name and reaches the other] → It happens today to any two windows of one name, and the orchestrator is told to use addresses. The titles of one orchestrator's pieces of work differ, and the case is reported to the owner as a possible follow-up rather than changed here, since a window that takes over the name of a closed one is a rule of `agent-messaging`.
- [Two long titles that share their first 29 characters look the same in the list] → The help and the skill say how much fits, and the row's second line shows the branch.
- [A machine with an older kit does not tell its agents how long the title may be] → The name is cut in the hub, so it works all the same.
