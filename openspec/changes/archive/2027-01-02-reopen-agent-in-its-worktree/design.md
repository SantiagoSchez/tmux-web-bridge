# Design

## Context

- `AgentMessenger` (`server/src/agent-messenger.ts`) keeps each end of a message as an `AgentRef`. Every pass runs `seenEnd` (`shared/agent-messages.ts`) over the stored ends with the last reading of each machine, which is how `closed` and `namesake` are kept.
- `openAgentWindow` (`server/src/agent-window.ts`) opens the window of the space's added folder or, with none, in the current folder of the session. Under a team permission (`addedOnly`) only the added folder is valid.
- `GitScanner` (`server/src/git.ts`) reads each pane's folder apart from the poll, with one script per machine that already prints the top folder and the git dir. Only the worktree's name reaches `PaneInfo.git`, and the board keeps that in its cards: a name is not enough to open a folder or to tell repositories apart.
- A message may open its window hours after the end closed, so the worktree has to be stored with the end, not looked up.

Flow:

```text
GitScanner -> PaneInfo.worktreeAt -> seenEnd -> AgentRef.worktree (stored)
message accepted -> openAgentWindow(worktree) -> git check on the machine
   its worktree      -> window there
   gone / not added  -> window where it opens today
   no answer         -> no window, the message fails
-> AgentMessage.openedIn -> header of the first prompt, answers to twb-agent.sh
```

## Earlier decisions

- `2026-12-24-agent-messages-ends-and-missing-windows`, D2 and D5: they stay. One function finds a window, and twb opens one per message at most.
- The same change, D6: replaced in part. The window still opens in the background with its name pinned, and that of an agent that closed in a worktree starts there instead of in the project's folder.
- `2027-01-02-launched-agent-window-title`, D4: it stays, and D8 narrows it: a window opened later takes the place of a closed one, but one of another worktree does not. D5 stays whole.
- The same change, D7: the board keeps its rule, without the worktree (see Non-Goals).
- `2026-12-29-orchestrated-agents`, D14: it stays. The worktree comes from the same git scan.

## Goals / Non-Goals

**Goals:**

- The window of a closed agent opens in its worktree while that is still there, and never in another agent's.
- No failure of the check lands an agent on the main checkout.
- A team permission gives no way to start an agent in an arbitrary folder.

**Non-Goals:**

- Guessing the worktree of a receiver named only by its space and agent.
- Resuming conversations, restoring worktrees, trusting folders.
- Showing the folder in the panel.
- The board's cards. `endTask` finds the card of an end by its names too, and a card knows no worktree: with two agents of one name closed and only one opened again, its card can show a message that waits for the other. The message still reaches the right agent.

## Decisions

### D1. The stored end keeps the worktree its agent was last seen in

`WorktreeAt { folder, repo }` holds the absolute top folder of a linked worktree and the absolute common git dir of its repository (the git dir without `/worktrees/<id>`). `AgentRef.worktree` stores it. `PaneInfo.worktreeAt` carries the reading: the worktree, `null` in a repository outside a linked worktree (a detached main checkout included), and missing when the folder is in no repository or has not been read.

`seenEnd` updates it only from the end's own pane, on the tmux server that gave its ids, while that pane runs an agent:

| The pane's folder | `AgentRef.worktree` |
|---|---|
| in a linked worktree | that one |
| in a repository's own checkout | dropped |
| in no repository, or not read | kept |
| in another repository inside the kept worktree (a submodule) | kept |

Once the pane, its agent or its window is gone it is kept. `emptied` and `placed` keep it as well: an end that takes the ids of another window takes that window's worktree at the next reading that says one. The value is stored with the message, so a restart of tmux or of the hub does not lose it. An end stored without it gets it at the next look while its pane is open; otherwise the window opens as today.

**Alternatives.** The board's card holds only the worktree's name, its card may be gone, and an agent the owner opened has none that says it. Storing the pane's folder would need a guess at opening time of which repository it was of: with the folder deleted, git answers for whatever repository is above it.

### D2. The check runs on the machine right before the window opens, with the reading the scanner uses

`openAgentWindow` takes the worktree and runs `gitScript([folder], { changes: false })`, parsed by `parseGit`, with a limit of 10 seconds. The window opens there only when the folder is the top folder of a linked worktree whose repository is the stored one. One script and one parser give both sides of the comparison, so a symlink in the path (`/tmp` on macOS) cannot make them differ. It runs through `host.exec.shell`, over SSH on a remote machine.

- Deleted, no longer a worktree, or a worktree of another repository: the window opens where it does today.
- git fails although the folder is there and it, or a folder above it, holds a `.git` (a broken configuration, the repository's own folder out of reach, an owner git does not trust): that says nothing of the worktree, so it counts as no answer (D3). The script prints a line of its own for it, `F`, apart from the `N` of a folder in no repository, and the scanner goes on reading both the same. A folder where git does answer that it is in no work tree, as a project whose `.git` leads to a bare repository, stays `N`: as an added folder it would otherwise stop every opening under a team permission. The added folder of D5 gets the same rule.
- A subfolder: the window opens at the worktree's top folder, which is what is stored.
- The path goes to tmux through `tmuxArg`, which expands nothing of it.

### D3. A machine that does not answer the check opens nothing

The message ends as `not-opened` with the reason, and its sender is told. Opening in the main folder instead is the mistake this change fixes, and the sender can send or reply again. The check does not retry by itself: twb opens at most one window per message, and a silent wait of up to 24 hours tells the sender nothing.

### D4. A worktree another agent already uses is used all the same, and the agent is told

Three ways out: open there, open in the main folder, or open nothing. In the main folder the agent would change files on the main branch with no idea that its work is elsewhere, which cannot be told apart from correct work until someone looks. Two agents in one worktree can overwrite each other, yet everything stays on that branch, in a folder the owner already gave both, and the header lets them agree. Opening nothing would lose replies for a harmless case, such as an agent that only reads. So the window opens in the worktree and the header names the other agents open in it, taken from the last reading of the machine (`PaneInfo.worktreeAt.folder`) and, since that one knows nothing yet of a window twb opened a moment ago, from the messages whose window started in that folder (`openedIn`). Of two agents opened again at once, only the second is told: the first already has its prompt, and the second is asked to write to it.

### D5. Under a team permission the worktree has to be of the added folder's repository

Nobody is asked under that permission, so `addedOnly` keeps its rule that the space has exactly one added folder there, and the same script reads that folder too. The worktree is used when both have the same common git dir; otherwise the window opens in the added folder, as today. A worktree of an added repository may lie outside the added folder, since that is where tools put them. When the owner accepted the message, or a rule did, the worktree needs no added folder: the agent that closed already worked there.

### D6. No folder is trusted on the owner's behalf

The agent starts with the machine's command and no `trust`, as any window opened for a message. When it asks whether it trusts the worktree, the message waits for the owner's answer, as the existing scenario says.

### D7. The message keeps where its window opened, for the header and the command

`AgentMessage.openedIn` is `{ folder, worktree?: 'its' | 'gone' | 'not-added', left?: WorktreeAt, others?: string[] }`. `left` is the worktree the agent closed in when the window could not start there (D8). `folder` is tmux's `#{pane_start_path}` of the new pane, so it is right in the three ways a window opens. It is saved with the new ids, and goes with `openedAt` wherever another message takes it. `deliveredText` adds a line for an agent opened `again`, with the control characters of the paths taken out. `AgentSendResult` gets `worktree` while the window is still to open, and `folder` once it opened. `twb-agent.sh` prints a line for each when it is there.

### D8. A window of another worktree is another agent's

By name, a closed end takes any window of its name opened after it closed. With two agents of one name closed, the window twb opens for the first would take the message of the second, in the wrong worktree and with a header that says otherwise. So the search by name leaves out the windows that are of another agent by their worktree:

| The end closed in | The window works in | Another agent's |
|---|---|---|
| a worktree | another worktree | always |
| a worktree | the repository's own checkout | only if the end had a `namesake` |
| no worktree | a worktree | only if the end had a `namesake` |
| either | not read | no, as today |

The two middle rows need `namesake` because an owner who closes an agent in its worktree and opens it again in the main checkout goes on with the same agent, and a message stored before has no worktree. A window twb opened says its worktree by the message it was opened for, before any reading of its folder: `openedIn.left` when it could not start in it, else the worktree of that message's receiver. The same rule holds for a window still opening (`recentOpening`), for the card of a message that waits and for a reply.

After tmux restarts, a `namesake` still decides nothing («A shared name decides nothing after tmux restarts»): a message that finds a window of the name, also one twb has just opened for the other agent, ends as undeliverable with its notice, and never reaches the wrong agent.

**Alternative.** One id for each agent, kept through its closing, would need the hub to know that a window the owner opens by hand is the same agent, which nothing says.

## Risks / Trade-offs

- [A worktree deleted between the check and tmux opening the window] tmux falls back to another folder, normally the home folder. → The two calls follow each other, and the home folder is not the main checkout.
- [An agent that closes before its folder was ever read] has no worktree stored and opens in the main folder. → The scanner reads a folder as soon as it shows up, within seconds.
- [The worktree was deleted and made again at the same path for another task] passes the check. → It is a worktree of the same repository, and the header says which folder it is.
- [An agent that moved to the main checkout for a moment and closed there] opens in the main checkout. → The last reading is the only fact the hub has of where it worked.
- [Two agents of one name, one of which was opened again and then moved to the main checkout, or opened in the main checkout for want of its worktree and then closed] a later message for it can open one window more. → It starts in the right folder and no message reaches another agent.
- [A path in the tree of each pane in a worktree] makes the panel's data a little larger. → Only panes in a repository carry the field.
