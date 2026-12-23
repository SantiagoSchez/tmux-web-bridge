# Design

## Context

See `proposal.md` for the motivation. Today `background_wakeups` in `host-kit/tmux-window-title.sh` reads the `Stop` payload and holds the turn for any `background_tasks` entry of a type that wakes Claude, `teammate` included.

Observed with Claude Code 2.1.356 and `teammateMode: in-process`, on a tmux of its own with hooks that dumped their payload:

- An idle teammate's entry in `background_tasks` is the same as a working one's: `{"id":"ttp5btlo1","type":"teammate","status":"running","description":"Reply OK and finish"}`.
- `SubagentStart`, `SubagentStop` and `TeammateIdle` carry the teammate's `agent_id` (`aalfa-d18fb2b14f69cabc`), the same one each time a message wakes it. The `id` of `background_tasks` is another one. For an ordinary subagent both are equal.
- A teammate that finishes sends `SubagentStop` and then `TeammateIdle`. One stopped while it works sends `SubagentStop` alone. One stopped while idle sends neither. A stopped one leaves `background_tasks`.
- Every `TeammateIdle` that no hook blocked was followed by another `Stop` within 1.6 s, because the teammate's end wakes Claude. A message that wakes a teammate sent its `SubagentStart` before the `Stop` of that turn.
- When another hook blocks `TeammateIdle` (exit code 2), the teammate works on with no `SubagentStart`; its next `PreToolUse` carries its `agent_id`.
- `/clear` runs `SessionEnd` with reason `clear` and `SessionStart` with source `clear`, and the teammates stay open.
- `Esc` on a foreground subagent moves it to the background, where `background_tasks` lists it.

## Goals / Non-Goals

**Goals:**

- Decide at the `Stop`, from what the pane's hooks already said, with no wait and no network.
- When in doubt, hold: a late notice is better than a false «Terminado».

**Non-Goals:**

- Pairing each teammate entry of `background_tasks` with its agent: Claude Code gives nothing to pair them by.

## Decisions

### D1. The kit follows each agent of the pane by its hooks

**Context.** The `Stop` payload does not tell an idle teammate from a working one.

**Decision.** Three hooks in `claude-hooks.json` call a new verb of `tmux-window-title.sh`, `agent <start|stop|idle>`, which keeps one mark per `agent_id`: `SubagentStart` marks it as working, `SubagentStop` removes its mark, `TeammateIdle` marks it as idle. Ordinary subagents get a working mark too, since `SubagentStart` does not tell them apart; their `SubagentStop` removes it. A payload with no `agent_id` changes nothing.

**Alternatives.** The `status` of `background_tasks`: always `running`. Only counting starts and idles, without ids: a stopped or blocked teammate would leave the count wrong for good. Only `SubagentStart` and `TeammateIdle`: a teammate stopped while it works would stay marked as working.

**Consequences.** The kit depends on three more events of Claude Code. The verb takes the script's lock (one per tmux server), like the others that change state files, and calls neither tmux nor the hub.

### D2. The marks live in a file of their own beside the pane's state

**Decision.** `$STATE_DIR/<pane>.agents`, one line per agent: `<working|idle>\t<agent_id>\t<name>`, the name from `agent_type` with tabs and newlines replaced. The pane's state file gains no column, as the host-kit standards ask. `forget_pane` removes the file with the rest.

The marks follow the life of the agents, not that of the conversation: `clear` keeps them when the `SessionEnd` payload's reason is `clear`, and `start` keeps them for the sources `clear` and `compact` and removes them for any other. So `clear` now reads its payload.

**Alternatives.** Dropping them on `/clear`: the teammates stay open, so the window would go back to 🔨 for good after each `/clear`.

### D3. Teammates stop holding the turn only when the marks account for all of them

**Decision.** In `background_wakeups`, with T the teammate entries of `background_tasks`, W the working marks whose `agent_id` is not the `id` of a `background_tasks` entry (that one is an ordinary subagent, already listed), and I the idle marks:

| Marks | Teammates in the result |
|---|---|
| T > 0, W empty and I ≥ T | none: they do not hold the turn |
| T > 0, W not empty and W + I ≥ T | one entry per mark of W: `{id: <agent_id>, type: "teammate", status: "running", description: <name>}` |
| any other case, or a line that is not a mark | the entries of T as Claude Code gives them |

With no teammate in `background_tasks` the marks count for nothing, so one left behind never holds a turn on its own.

Every other task type and `session_crons` keep today's rule. The result is what `.pause` records, so the record needs no logic of its own.

**Consequences.** The machine holds when it missed the start of a teammate (a session older than the kit's update, Claude Code before 2.1.290). An idle teammate that is closed leaves its idle mark until the session ends. That only matters when the machine also missed another teammate's start, and then the notice can go out early.

### D4. A tool used by an agent marked as idle marks it as working again

**Context.** Another hook can block `TeammateIdle`, and then no `SubagentStart` follows.

**Decision.** `tool pre`, when the payload has an `agent_id` with an idle mark, turns the mark into working. The check runs before the fast path's exit, in bash alone: a payload without `agent_id`, or a pane without the `.agents` file, costs one comparison. Only a change takes the lock. The `agent_id` is looked for only before `"tool_input"`, so one inside a tool's input wakes nobody.

**Consequences.** Between the block and the teammate's next tool (0.9 s in the capture) a `Stop` still counts it as idle. The check relies on Claude Code writing `agent_id` before `tool_input`, as in every capture; with another order the mark would stay idle.

### D5. The new hooks end with `|| true`

**Context.** Claude Code reads exit code 2 of `SubagentStop` and `TeammateIdle` as «do not stop». A kit that does not know a verb exits 2, and the `install.sh` of an older kit leaves in `settings.json` the hooks of the events it does not have. A machine that goes back to an older kit would keep its agents from stopping.

**Decision.** Each of the three commands in `claude-hooks.json` is `"@KIT@/tmux-window-title.sh" agent <…> >/dev/null 2>&1 || true`: with exit code 0 and no output, whatever the kit's script does, Claude Code has nothing to act on nor to give to the agent. The command still matches `tmux-window-title.sh`, by which `install.sh` and `uninstallScript` recognise the kit's hooks.

**Alternatives.** Changing the exit code of an unknown verb: it does not reach the kits already released.

## Risks / Trade-offs

- [Another hook blocks a teammate's idle and Claude ends its turn before the teammate uses a tool] → an early notice, followed by the right one. It needs a `TeammateIdle` hook of the user's own; D4 bounds it.
- [A teammate's end wakes Claude twice, once with its reply and once with its idle report] → when the reply's turn ends after the teammate went idle, two finished turns are reported within a second. Both are real, and the hub keeps one notification per window, so the second replaces the first, though the device alerts again.
- [Claude Code changes these payloads] → with no `agent_id` or no hook, the marks do not account for the teammates and the window stays in 🔨, today's behaviour. The tests keep the captured payloads, with generic names.
- [A `SubagentStop` never arrives] → its working mark holds a turn that has teammates in 🔨 until the session ends. Not seen in the captures, `Esc` and `TaskStop` included.
- [A hook per agent start and end] → one short `jq` run under the script's lock, no tmux and no network.

## Migration Plan

It ships with the next release and reaches a machine when its kit is updated. There is no data to migrate. Teammates already open at the update have no marks, so their window stays in 🔨 as today until each one works again and goes idle, or is closed. Going back to an older kit leaves three hooks that do nothing (D5).
