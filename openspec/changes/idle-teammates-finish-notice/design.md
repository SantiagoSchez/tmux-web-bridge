# Design

## Context

See `proposal.md` for the motivation. Today `background_wakeups` in `host-kit/tmux-window-title.sh` reads the `Stop` payload and holds the turn for any `background_tasks` entry of a type that wakes Claude, `teammate` included.

Observed with Claude Code 2.1.356 and `teammateMode: in-process`, on a tmux of its own with hooks that dumped their payload:

- An idle teammate's entry in `background_tasks` is the same as a working one's: `{"id":"ttp5btlo1","type":"teammate","status":"running","description":"Reply OK and finish"}`.
- `SubagentStart`, `SubagentStop` and `TeammateIdle` carry the teammate's `agent_id` (`aalfa-d18fb2b14f69cabc`), the same one each time a message wakes it. The `id` of `background_tasks` is another one. For an ordinary subagent both are equal.
- A teammate's `agent_id` is `a<agent_type>-<16 hex>`, its `agent_type` being its name (`aCode-Reviewer-d3a54cd751c510a9` for one asked for as «Code Reviewer»). A subagent's, one of a workflow included, is `a<16 hex>` with no dash.
- A teammate that finishes sends `SubagentStop` and then `TeammateIdle`. One stopped while it works sends `SubagentStop` alone. One stopped while idle sends neither. A stopped one leaves `background_tasks`, and so does one that accepts a shutdown request, after its `SubagentStop`.
- A teammate interrupted with `Esc` in its own view, in a tool or while it writes, sends `SubagentStop` and no `TeammateIdle`. It stays open and idle, listed as before, and takes messages, each with its `SubagentStart`. Claude wakes and its `Stop` follows within 2 s.
- An agent whose work ends in an error of the API sends `StopFailure` with its `agent_id`, and neither `SubagentStop` nor `TeammateIdle`. A subagent leaves `background_tasks`; a teammate stays there and takes messages, each with its `SubagentStart`. The `StopFailure` of the main session carries no `agent_id`.
- Every `TeammateIdle` that no hook blocked was followed by another `Stop` within 1.6 s, because the teammate's end wakes Claude. A message that wakes a teammate sent its `SubagentStart` before the `Stop` of that turn.
- When another hook blocks `TeammateIdle` (exit code 2), the teammate works on with no `SubagentStart`; its next `PreToolUse` carries its `agent_id`. The same happens when another hook blocks its `SubagentStop`.
- A subagent launched by another agent sends its own `SubagentStart`, and `background_tasks` does not list it. A teammate cannot launch one in the background, so it is not idle while one of its own runs.
- `/clear` runs `SessionEnd` with reason `clear` and `SessionStart` with source `clear`, and the teammates stay open.
- `Esc` on a foreground subagent moves it to the background, where `background_tasks` lists it.

## Goals / Non-Goals

**Goals:**

- Decide at the `Stop`, from what the pane's hooks already said, with no wait and no network.
- When in doubt, hold: a late notice is better than a false «Terminado».

**Non-Goals:**

- Pairing each teammate entry of `background_tasks` with its agent: Claude Code gives nothing to pair them by.

## Decisions

### D1. The kit follows each teammate of the pane by its hooks

**Context.** The `Stop` payload does not tell an idle teammate from a working one.

**Decision.** Three hooks in `claude-hooks.json` call a new verb of `tmux-window-title.sh`, `teammate <working|idle>`, which keeps one mark per teammate:

| Hook | Verb |
|---|---|
| `SubagentStart` | `working` |
| `SubagentStop` | `idle` |
| `StopFailure` | `idle` |

No mark is removed before the session ends: whatever made the teammate stop, it does not work, and when it was closed `background_tasks` no longer lists it.

Only teammates get a mark: those whose `agent_id` starts with `a<agent_type>-`. A subagent, or a payload with no `agent_id`, changes nothing.

**Alternatives.** The `status` of `background_tasks`: always `running`. Removing the mark at `SubagentStop` and setting idle at `TeammateIdle`: an interrupted teammate would be left with no mark, and the window in 🔨. A hook for `TeammateIdle`: it always comes after a `SubagentStop`, so it adds nothing. Only counting starts and stops, without ids: a blocked teammate would leave the count wrong for good. A mark for every agent, subagents too: one launched by another subagent passes for a teammate in the record.

**Consequences.** The kit depends on three more events of Claude Code and on the form of the teammates' `agent_id`, which its documentation does not promise. If the form changes there are no marks, and every teammate holds the turn, as before this change. The verb takes the script's lock (one per tmux server), like the others that change state files, and calls neither tmux nor the hub.

### D2. The marks live in a file of their own beside the pane's state

**Decision.** `$STATE_DIR/<pane>.teammates`, one line per teammate: `<working|idle>\t<agent_id>\t<name>`, the name from `agent_type`. Tabs and newlines are replaced in both, since the id carries the name. The pane's state file gains no column, as the host-kit standards ask. `forget_pane` removes the file with the rest.

The marks follow the life of the teammates, not that of the conversation: `clear` keeps them when the `SessionEnd` payload's reason is `clear`, and `start` keeps them for the sources `clear` and `compact` and removes them for any other. So `clear` now reads its payload.

**Alternatives.** Dropping them on `/clear`: the teammates stay open, so the window would go back to 🔨 for good after each `/clear`.

### D3. Teammates stop holding the turn only when the marks account for all of them

**Decision.** In `background_wakeups`, with T the teammate entries of `background_tasks`, W the working marks and I the idle ones:

| Marks | Teammates in the result |
|---|---|
| T > 0, W empty and I ≥ T | none: they do not hold the turn |
| T > 0, W not empty and W + I ≥ T | one entry per mark of W: `{id: <agent_id>, type: "teammate", status: "running", description: <name>}` |
| any other case, or a line that is not a mark | the entries of T as Claude Code gives them |

With no teammate in `background_tasks` the marks count for nothing, so one left behind never holds a turn on its own.

Every other task type and `session_crons` keep today's rule. The result is what `.pause` records, so the record needs no logic of its own.

**Consequences.** The machine holds when it missed the start of a teammate (a session older than the kit's update). A teammate that is closed leaves its idle mark until the session ends, and that mark can cover for one whose start the machine missed. Then the notice can go out early.

### D4. A tool used by a teammate marks it as working

**Context.** Another hook can block `TeammateIdle` or `SubagentStop`, and then the teammate works on with an idle mark, and no `SubagentStart` follows.

**Decision.** `tool pre`, when the payload comes from a teammate with no working mark, gives it one. The check runs before the fast path's exit, in bash alone: a payload without `agent_id`, or from a subagent, costs one comparison. Only a change takes the lock. A teammate with no mark, one whose start the machine missed, gets one too. The `agent_id` and the `agent_type` are looked for only before `"tool_input"`, so those inside a tool's input wake nobody.

**Consequences.** Between the block and the teammate's next tool (about 1 s in the captures) a `Stop` still counts it as idle. A teammate stopped while its first tool after a block waits for the lock would be marked as working, and hold the turns that have teammates until the session ends. The check relies on Claude Code writing both fields before `tool_input`, as in every capture; with another order the mark would stay as it was. An `agent_id` or `agent_type` with a backslash (a name with a quote or a control character) is ignored here, since bash alone does not decode it; Claude Code normalises the names, so no capture has one.

### D5. The new hooks end with `|| true`

**Context.** Claude Code reads exit code 2 of `SubagentStop` as «do not stop». A kit that does not know a verb exits 2, and the `install.sh` of an older kit leaves in `settings.json` the hooks of the events it does not have. A machine that goes back to an older kit would keep its agents from stopping. These hooks run for every agent, subagents too.

**Decision.** Each of the three commands in `claude-hooks.json` is `"@KIT@/tmux-window-title.sh" teammate <…> >/dev/null 2>&1 || true`: with exit code 0 and no output, whatever the kit's script does, Claude Code has nothing to act on nor to give to the agent. The command still matches `tmux-window-title.sh`, by which `install.sh` and `uninstallScript` recognise the kit's hooks.

**Alternatives.** Changing the exit code of an unknown verb: it does not reach the kits already released.

## Risks / Trade-offs

- [Another hook keeps a teammate from stopping or from going idle, and Claude ends its turn before the teammate uses a tool] → an early notice, followed by the right one. It needs a `SubagentStop` or `TeammateIdle` hook of the user's own; D4 bounds it.
- [A teammate's end wakes Claude twice, once with its reply and once with its idle report] → when the reply's turn ends after the teammate went idle, two finished turns are reported within a second. Both are real, and the hub keeps one notification per window, so the second replaces the first, though the device alerts again.
- [Claude Code changes these payloads] → with no `agent_id` or no hook, the marks do not account for the teammates and the window stays in 🔨, today's behaviour. The tests keep the captured payloads, with generic names.
- [A teammate ends in a way that sends neither `SubagentStop` nor `StopFailure`] → its working mark holds a turn that has teammates in 🔨 until the session ends. Not seen in the captures: a normal end, an error of the API, `Esc` in its own view, a stop from the list of teammates, `TaskStop` and an accepted shutdown request.
- [A hook per agent start and end] → one short `jq` run under the script's lock, no tmux and no network.

## Migration Plan

It ships with the next release and reaches a machine when its kit is updated. There is no data to migrate. Teammates already open at the update have no marks, so their window stays in 🔨 as today until each one works again and goes idle, or is closed. Going back to an older kit leaves three hooks that do nothing (D5).
