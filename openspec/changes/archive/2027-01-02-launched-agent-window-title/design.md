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
| `reply`, or the delivery of a message, with the window closed (`findAgentWindow`) | the space and the name kept in the message | reaches another window of that name: fixed by D4 to D7 |
| `send` by name (`findAgentWindow`) | `plainName()` equality in the space | exact match with spaces and accents; several give 409 with their addresses |
| Opening a closed agent again (`openAgentWindow`) | the name kept in the message | opens with that same name |
| The family ties after tmux restarts (`takeRestartedTies`) | machine, space and name | two of one name are left without guessing, as «Two windows with the same name» of `agent-families` says |

## Goals / Non-Goals

**Goals:**

- One rule for the name of a launched agent's window, whatever its place or its agent.
- A message for one agent never reaches another one that was open beside it, however they are named.

**Non-Goals:**

- Touching `launchTask()`, `taskWindowName()` or `worktreeWindowName()`, which other launches share.
- Telling apart two agents in panes of one window: a message whose pane closed still goes to the agent left in that window, as `agent-messaging` says.
- The family ties after tmux restarts (`takeRestartedTies`), which already leave repeated names alone.

## Decisions

### D1. The board names a launched agent's window after its title

In `TaskBoard.launch()`, the name is `o.title` when `o.kind === 'agent'`, and stays as it is for every other origin. A launch on a machine, with `auto` and with `--space` all become a task of origin `agent`, so the one condition covers the three, and the agent that runs plays no part in it.

Alternative: pass the title and mark it as a generated name (`@name_auto`), so that the agent renames it from its first prompt. Refused: it asks for a second summary of a text that already is one, and the name would change under the owner's eyes.

### D2. A repeated title gives a repeated name

Two launches of one title open two windows of that name. It already happens without a worktree, and every reader above either goes by id or refuses to guess.

Alternative: add a number to the second one («Página de pagos (2)»). Refused: the name would no longer be the title the launching agent knows, it would eat into the 30 characters, and two worktrees with a long common start already share their cut name today.

### D3. The help and the skill say what the title is for

An agent writes a better title when it knows it is the name the owner reads. One short sentence goes in the first `launch` form of `cmd_help()` (the `--space` one says «The same») and in the bullet on the title of the skill. The help also prints the skill, and both keep their sentence: an agent with the skill may never read the help.

### D4. A window takes the place of a closed one only when it opened later, told by its tmux id

tmux numbers its windows upwards and never gives an id twice on one run of its server. So the hub needs a single datum to know which windows may replace a closed one: the highest window id open in the first reading that no longer has it. A window with a higher id opened afterwards and takes its place. Any other was open beside it, or opened so close to its closing that nobody can tell, and is another agent. The datum goes in the end of the message itself, as an optional field of `AgentRef` (`closed`: the server's pid and that id).

- Each pass of the messenger, every few seconds and at each change of a pane, looks at the ends of the stored messages and launches whose window is gone from a reading of the same tmux server, and saves the datum in them. `reply` and the delivery do the same with the reading they use, so a closing no pass has seen yet counts too.
- When the hub was stopped, or the machine was out of reach, the first reading afterwards plays that part: what is open by then counts as open beside it. The doubt always falls on opening one window too many, never on writing to somebody else.
- An end whose pane moved to another window is open, and one that reappears loses the field.
- An end whose ids are emptied always keeps which window they named: `closed` when it has it, else `closed` with the server and the window id it had. It is so in every place that empties them: the card of a waiting message (`follow()`), the window about to be opened (`openWindow()`), a receiver twb could not start (`fail()` with `not-opened`) and the receiver of a reply whose sender's window is gone (`inWindow()`). It keeps `closed` until it gets the ids of another window, and `namesake` until the next reading of that one. A hub that stops while it opens the window keeps it too, and on the same server finds the window it opened, whose id is higher.

`findAgentWindow()` and `receiverWindows()` get that limit in their query, so the send, the reply, the delivery and the card of a waiting message still share one rule. `recentOpening()`, which finds a window twb is opening, applies it to the window of the opening, and for a receiver whose window is there takes only an opening of that same window. With two openings of one name under way, each message stays with its own.

The rule goes by window, not by pane, because a window is what has a name. The scenario «The receiver's pane closed and its window has another agent» stays as it was.

Alternatives:

- A register of each machine with every window seen and when it closed, in a file of its own. Refused: it repeats for all the windows what only the ends of the messages need, has to be pruned, and can disagree with the messages after a stop.
- Compare the names at the moment of the closing, so that only a window that shared the name is left out. Refused: the kit renames windows all the time, and one renamed later would take the message.
- Ask tmux when each window was created. Refused: tmux keeps that date for sessions, not for windows.
- Refuse every message whose receiver closed and shares its name. Refused: the owner asked for the usual rule, which opens it again.

### D5. After a restart of tmux, a shared name decides nothing

The ids of the previous server say nothing of the new windows, so only the name is left. While a window is open, each pass also keeps in the end of the message whether another agent of its space has its name (`namesake`, set only when true). The value of the last reading before the window closed or tmux stopped is the one that counts.

- With the mark and a new server, one window of that name is as doubtful as two: it may be either of them. The reply gets a 409 with its address, and the accepted message ends with the failure `unsure`, whose notice says that tmux restarted and that another agent had that name.
- Without the mark, one window of that name takes the message, as today, and several give 409 or `several`.
- With none after the 30 seconds, the window opens again: nobody else can get the message. While the message waits for the owner, though, the end keeps the mark and the server its ids were of, so a window of that name that comes back later is as doubtful as one that came back in time. From then on accepting the message opens nothing, so `follow()` removes only `opens`, for one such window (`unsure`) and for several: the card stops saying that a window will open and stops offering the team permission. `closed` and `namesake` stay. When no window of the name is left again, an end with `closed` opens `again`, never `new`, and the delivery says the same. A window of the name with no agent changes nothing, as until now: its agent may be starting.

### D6. Notices from twb were already safe

A notice to who sent or launched goes only to its pane, on the tmux server it was taken on, and is dropped when the pane is gone (`reach()`). The notices of finished turns go the same way. They get a test, and no change.

### D7. The board uses the same two fields

`endTask()` looks for the card of an end by its ids and then by its names. On the same tmux server it takes a card by name only for an end that closed, and only when the card's window has an id higher than `closed` says. On another server it takes the only card of that name unless the end has `namesake`. The card in «Hechas» of a closed end keeps its messages, as today.

## Risks / Trade-offs

- [The owner closes a window and opens another of the same name before the hub reads the machine again] → The message opens a second one instead of using it. The hub reads often, and the other choice would write to an agent that may have been there before.
- [An end stored before this change whose ids were already emptied has no `closed`] → It goes by its name, as until now, and only while that message lasts.
- [After a restart that brought no window of the name back, twb opens one for a message to an agent that had a namesake, and a second message to that agent is accepted later] → The second one ends as `unsure` too, though the window was opened for the same agent: it is found by its name, and nothing says which of the two it stands for. Messages accepted before that agent starts share the window.
- [A message accepted after a restart ends undelivered though the only window of that name was its receiver] → Its notice says why, and the sender can write to the address.
- [Each pass looks at every stored end, about a thousand at most] → It is a lookup in the reading the hub already has, and it writes only when something changed.
- [Two long titles that share their first 29 characters look the same in the list] → The help and the skill say how much fits, and the row's second line shows the branch.
- [A machine with an older kit does not tell its agents how long the title may be] → The name is cut in the hub, so it works all the same.
