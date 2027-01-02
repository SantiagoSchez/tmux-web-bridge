# Design

## Context

See proposal.md for the motivation.

- `Automations` (`server/src/automations.ts`, `automations.json`) and `ScheduledMessages` (`server/src/scheduled.ts`, `scheduled.json`) do the same work twice: a 20-second check, a run saved as started before it launches, a launch through `launchOnHost()` of `index.ts`, a report to «Actividad» and a push. They differ in the schedule, in what a hub that was stopped does, and in that only the second is broadcast to the devices.
- The messages between agents (`server/src/agent-messenger.ts`) already deliver a text to an agent at once, hold it while the agent asks its owner something, follow a renamed window, open a closed one again in its worktree and survive a restart. Each message has a sending agent: `AgentMessage.from` is an `AgentRef`.
- `WorktreeRemovals.close()` (`server/src/worktree-remove.ts`) closes a window and deletes its worktree, reading it again first and never losing more than the numbers it is given.
- `shared/rotation.ts` reads how much of its limits the Claude account of a machine has used, and names a weekly window with `windowKey()`.
- The right column (`web/src/components/SideTabs.tsx`) has two tabs, drawn as icons, and each device keeps its own in `prefs.padsTab`.

## Earlier decisions

- `2026-11-19-scheduled-messages`, D1: replaced. It rejected a `once` schedule inside `Automations` because each rule of a scheduled message needed a case of its own there. The owner now wants one list where a task can go from running once to repeating. Of those rules, saving the run before launching, the lock of an edit under way and the refusals with a status serve every automation. Only three stay particular to `once`: running late after a stop, being finished after a run, and leaving the list 7 days later.
- The same change, D2, D3, D5 and D7: replaced by D1, D2, D8 and D10 below. D4: it stays for `once`, with the 60 seconds that make a run late, the first check one interval after the start and the worktree named after the time it was due. D6: it stays, moved to `shared/schedule.ts`.
- `2026-12-19-agent-messaging`, D5, D7 and D8: they stay. One service delivers every message, each one once, and only the header speaks for twb. The sender can now be an automation.
- `2027-01-02-reopen-agent-in-its-worktree`, D1 to D4: they stay, and a closed agent an automation writes to follows them.
- `2026-12-20-agy-launch-everywhere`, D3: it stays for the stored launches, without the route of the scheduled messages. A message automation stores no agent to launch.
- `2026-12-28-folder-first-launch`, D6: it stays, for the form of every automation: a new one opens with no folder nor machine.
- `2026-12-21-palette-worktrees-activity-graph-zoom`, D7: it stays. The automations read and delete worktrees through its module.
- `2026-12-09-project-file-tree`, D4: it stays, with a third tab.

## Goals / Non-Goals

**Goals:**

- One store, one form and one list, with the rules of a schedule in `shared/`, tested without a hub or a browser.
- No second implementation of the delivery of a message, of the deletion of a worktree or of the reading of the limits.
- Nothing stored is lost or run twice by the migration.

**Non-Goals:**

- Changing how a message between two agents is accepted, delivered or shown.
- A scheduler finer than the check of every 20 seconds.

## Flow

```mermaid
sequenceDiagram
  participant P as Panel
  participant H as Hub (index.ts)
  participant A as Automations
  participant M as AgentMessenger
  participant T as Machine (tmux)
  P->>H: POST /api/automations
  H->>A: upsert (checks, saves)
  A-->>P: ws automations (every device)
  Note over A: every 20 s, or «Ejecutar ahora»
  A->>A: saves the run as launching
  alt launches an agent
    A->>H: launch (launchOnHost)
    H->>T: opens the window and starts the agent
    T-->>A: window, pane, worktree
    A->>H: closeEarlier (WorktreeRemovals.close)
  else writes to an agent
    A->>M: sendFromAutomation (to, text)
    M->>T: pastes it, or opens the agent again
    M-->>A: the message ended
  end
  A-->>P: ws automations (the run's result)
  A->>H: a failure: «Actividad» and push
```

## Decisions

### D1. An automation is a schedule plus what it does, in one type

`AutomationSchedule` is the `Schedule` of today (`days`, `every`, `cron`) plus `{ kind: 'once'; at }`, with `at` in epoch milliseconds, and `{ kind: 'limits'; hours; left }`. `Automation` becomes a union by `does`:

- `LaunchAutomation`: the fields of today and `closeEarlier?`. A stored one has no `does` and is one of these.
- `MessageAutomation`: `does: 'message'` and `to: AgentRef`, with `host` the one of `to`. The hub builds `to` again from the fields of `AgentRef`, each one checked, and drops the rest: a field of the wrong kind refuses the request. A stored message with one is left out when the file is read, with a line in the log, as any stored automation that is not valid. The check of every 20 seconds reads it, and that check logs an error instead of letting it out, which would stop the hub.

A one-off is finished when it has a run since it was set to run once. The hub keeps that moment in `onceSince` when it saves a repeating automation as a one-off, and clears it when it repeats again. Turning it into a one-off removes none of its runs, since closing the earlier ones (D7) reads them. Whether it is finished is derived and never stored, so there is no flag that can contradict the history. A one-off is never skipped for an earlier run still at work: it has no next time.

Alternative: keep two stores behind one list. Rejected: the owner would turn a one-off into a daily one by deleting it and writing it again, and every rule would still exist twice.

### D2. `Automations` absorbs `ScheduledMessages`, and the rules of each schedule live in `shared/schedule.ts`

`scheduled.ts` and `shared/scheduled.ts` go away. `nextRun()` answers for `once` too, and the suggestions of `limitSuggestions()` move to `shared/schedule.ts`. The difference after a stop is one rule: for `once`, a time in the past with no run is due, and runs late; for the others the next time is computed from the start of the hub, as today. Refusals are an `AutomationError` with its HTTP status (400, 404 or 409), as `ScheduledError` is now.

### D3. The schedule of the limits is a condition looked at on each check, not a time

`limitsDue(schedule, usage, ranIn, now)` in `shared/schedule.ts` is pure. It answers `run`, with the key of the weekly window, or why not: `unknown`, `early`, `spent` or `ran`. It runs when the reset is less than `hours` away and more than `left` % remains. `usage` comes from a new `machineAccountUsage()` of `shared/rotation.ts`, taken out of `machineAccountPast()`, which then uses it. The automation keeps in `ranIn` the keys of the last 10 windows it ran in, built with `windowKey()`, so two accounts that take turns on one machine count apart. That function rounds the reset, so two readings some seconds apart can fall on two steps: the look compares with the steps on both sides too (`windowKeys()`), which is safe because two weekly resets are days apart.

Before it looks at the condition, the check waits while the machine is not connected or the agent of the earlier run is at work. The other schedules record an error or a skip there. Here they would record one every 20 seconds, or lose the only attempt of the week.

`hours` goes from 1 to 96 and is 6 in a new automation; `left` goes from 5 to 95 and is 20. It is refused for an agent other than Claude Code, decided through the provider of `shared/agents.ts`.

Alternative: compute the time once, when the week starts. Rejected: the reset is only known once the week is under way, and what is left is only known near it.

### D4. An automation's message is an `AgentMessage` whose sender is the automation

`AgentMessage.from` becomes `MessageSender = AgentRef | AutomationSender`, with `AutomationSender { automation: string; name: string }`, and `by` gets `'automation'`. `AgentMessenger.sendFromAutomation(sender, to, text)` looks for the receiver as a reply does (`inWindow` with `'again'`) and adds the message as accepted. Everything after that is the code of today.

The type forces each place that reads `from` to say what it does with an automation:

- `deliveredText` writes the header without the reply command.
- `repliedTo` refuses with 409.
- `status`, `notify`, the rules, the team permissions, `tie` and `placeSpace` do nothing.
- `boardMail`, `CardMessages` and `AgentTalk` show the automation's name.
- `ended` records nothing in «Actividad»: the automation reports its own run (D5).

Pausing or deleting an automation withdraws its message: `AgentMessenger.withdraw(automation, id, reason)` ends as `rejected`, with the reason, one that is accepted and that no agent is being given (not `delivering`, `prompted` nor in a window being opened). For one that is, it keeps the reason and ends it the same way if the message goes back to waiting. Only this ends a message of an automation as `rejected`, so its run becomes `skipped` with that reason, which sends no push. A run paused or deleted while it is handing its message over withdraws it once it has its number.

Alternative: a delivery of its own in `automations.ts` over `pasteIntoBox`. Rejected: it would repeat the waits after a restart of tmux, the rest between two pastes, the lock of the pane and the agent opened again, and two deliveries to one pane would not know of each other.

Consequence: the text has the limit of a message (`AGENT_TEXT_MAX`, 8000) and not that of a prompt (10 000), and `checkAgentText` refuses a line that starts with `[twb]`.

### D5. A message run follows its message by its id

`AutomationRun.status` gets `sending` and `sent`, and a run gets `messageId`. The run is saved as `launching`, the message is added to its store, and the run is saved as `sending` with the id. `Automations` listens to the store: `delivered` makes the run `sent`, and `failed` or `expired` makes it `error` with the message's reason. When the hub starts, a run in `sending` is read again from the store, and one in `launching` is an interrupted one, as today. A run in `sending` makes the next one `skipped`.

A hub that stops between adding the message and saving its id delivers the message and records the run as interrupted. It is never sent twice, which is the rule that matters.

### D6. The automation keeps its agent up to date with the messenger's own look

The messenger already updates the two ends of each message with each reading of a machine (`seenEnd`). `follow(ref)` gives that and, for an agent that is open, the pane, the window and the names it has now, found as a message to it would be. The check of `Automations` saves the new `AgentRef` when it changed. So the row names a renamed agent, a closed one keeps its worktree, and no name is guessed by the automations.

### D7. Earlier runs close after the new one has launched, through `WorktreeRemovals`

`closeEarlier(host, runs)` is a module of its own, `server/src/automation-cleanup.ts`, called once the launch has ended well. It looks at every earlier run of the history whose window is still open on the same tmux server. It closes one when its window has a single pane, the pane is `idle` and no connection of `conns` shows it. `done` is finished and unseen, and a pane with no state (a machine without the kit) is not `idle`, so both stay.

With a worktree, it reads `windowWorktrees()` and goes on only when none has `dirty`, `untracked`, `ahead` or `blocked`. It then calls `removals.close()` with zeros, so that a change made between the two readings stops the deletion. Without one, it closes the window through `closeTarget` of `actions.ts`. The window and its worktrees are read again inside `removals.close()`, just before the window closes, so a change between the two readings leaves both. The run keeps `closed: true`, or `kept` with the reason in Spanish.

A worktree counts as the run's only when it was created after the run started (`run.at`): the one twb made for it, or one its agent made. Any other was there before, so it is the owner's: it is neither deleted nor a reason to leave the window open. The reading of the worktrees (`readWorktreesScript`) gives the age of each one in seconds, by the machine's own clock, from the date of the `commondir` file of its git folder, which git writes when it makes the worktree. The script takes the time of the machine before anything else, so the time git needs to read a large repository does not make a new worktree look older than the run. The hub compares that age with the time since the run started, read before asking, so two clocks that differ do not matter. An age that cannot be read counts as the owner's.

Alternative: keep in each run the folder it was launched in and spare the worktree of that folder. Rejected after the review: a run saved before this change has no folder, and the agent can move into another worktree of the owner.

It closes after the launch, so that a launch that fails leaves the last good run in place. `closeEarlier` missing means off: a stored automation never starts closing windows by itself.

Consequence: a branch merged by squash and deleted in origin has commits that origin lacks, so its worktree stays. That is the safe side, and the history says it.

The history keeps the last 20 runs whatever they are, and up to 30 older ones that are still of use: one whose window holds the next run (`checkedRuns`), one left open (`kept`), one `launching` and one `sending`. Past 30 the oldest `kept` goes first, then the oldest of the rest, and never one `launching` or `sending`. So neither a row of windows nobody looked at hides last night's failure, nor does the file grow without end.

A run skipped as an earlier agent was still at work keeps that agent's window with its machine and its tmux server, so its button never goes to another window with the same id. One kept by an earlier version has neither, and no button. That window belongs to the earlier run: closing looks only at the run that opened it, never at the skipped one.

### D8. The list is pushed to every device, and the routes are those of today

The routes live in `server/src/automation-routes.ts`, as the server standards ask of those with refusals worth a test. `{ t: 'automations', list: AutomationInfo[] }` replaces `{ t: 'scheduled' }`, in the snapshot of `/ws` and after each change. The panel keeps it in the signal `automations`, which the tab, the palette and the form read. `AutomationInfo` adds `limits` (the reset, what is left and why it waits) for that schedule; the panel writes the words.

| Route | Change |
|---|---|
| `GET /api/automations` | The same, with the new fields |
| `POST /api/automations` | Takes `once`, `limits`, `does`, `to` and `closeEarlier` |
| `POST /api/automations/:id/enabled` | New: `{ enabled }`, so a pause from a device with an old form never writes the rest |
| `POST /api/automations/:id/run`, `/:id/delete` | The same |
| `/api/scheduled` and its routes | Removed |

All of them carry `panelOnly`, since running one types into an agent for the owner. `POST /api/automations` checks that the machine and the folder exist only for a new automation or when the edit changes either, so one whose folder was removed can still be edited (`launch-place`, «What is saved keeps its place»).

### D9. The data moves once, in one write

`automations.json` gets `version: 2`. When it starts on a file without it, `Automations` copies it to `automations.v1.json`, reads `scheduled.json`, and writes the old automations and the converted messages together in one atomic write. Then it renames `scheduled.json` to `scheduled.v1.json`. With `version: 2` already there, a `scheduled.json` left by a stop is only renamed, never read again. So each message is converted exactly once, wherever the hub stops.

A converted message keeps its id and its time. Its result becomes the only run of its history, with `late` and the warning it had. «Actividad» keeps its old entries with the source `scheduled`, which are still shown.

### D10. The tab is the third of the right column, and the two old places go away

`prefs.padsTab` takes `'automations'`. The tabs are icons, so the third fits in the 240 px of the narrowest column. `web/src/components/AutomationsTab.tsx` has the list, the rows and their history, and `AutomationForm.tsx` the one form, in a `Sheet` as the forms of today. The form uses `LaunchFields.tsx` for the fields of a launch, and a `Select` with the open agents of `hosts` for a message. An agent that is not among them stays chosen, with the reason: closed, on a machine whose status is not `ok`, or gone from a window still open. `Automations.tsx`, `Scheduled.tsx`, the section of Ajustes, the clock button of `Tree.tsx` and `prefs.scheduledFolded` are deleted.

The order of the list and the words of each row are pure functions in `shared/automation-list.ts`.

## Risks / Trade-offs

- [A hub put back to an older version after trying the branch reads the new `automations.json` and drops what it does not know] → Copy `data/` before the trial, as the release standards already ask when a stored format changes. The `v1` copies hold what was there before.
- [An older hub reads a message whose sender is an automation] → The same copy. The messages also leave the store 7 days after they end.
- [Closing a window the owner still wanted] → It closes only one already seen, with one pane, that no device shows, and the switch is off for what was stored. Its conversation can still be resumed.
- [Another branch in progress adds dictation to the launch forms and touches `LaunchFields`, `Scratchpads.tsx` and `shared/types.ts`] → The second of the two to merge resolves it. This change keeps the interface of `useLaunchFields`.
- [The messenger is long and holds many cases] → The union type makes the compiler list every place that reads the sender, and the delivery itself does not change.

## Migration Plan

1. The release deploys the hub. On its first start it converts the data (D9).
2. An open panel loads itself again with the new build, as in any update.
3. To go back, stop the hub, put `automations.v1.json` and `scheduled.v1.json` back under their old names and start the older version. Remove first the one-off messages that ran meanwhile, since the older version would launch them late.

The wiring of `index.ts` changes, so the tasks include a boot smoke test, one of them on the data of the older version.
