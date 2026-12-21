# Design

## Context

See proposal.md for why. The code each part builds on:

- **Change graph.** `GraphCanvas` (`web/src/components/ChangeGraph.tsx`) renders `.cg-canvas`, a column with the scroller `.cg-scroll`, whose inline height is the graph's at 100 % plus 18 px, and the toolbar `.cg-zoom`, positioned absolutely 8 px from the bottom right. The toolbar floats over the scroller, so it covers whatever node is there. `.cg-row` is a column at most as tall as the tab (`max-height: 100cqh`), and `.cg-scroll` shrinks inside it. The details of a node (`.cg-details`) lie over the tab's lower half on a phone.
- **Search.** `web/src/components/Palette.tsx` holds the whole search: `entries()`, `search()` and the sheet. It opens through the signal `paletteOpen`, which `shortcuts.ts` toggles and `backButton.ts` closes.
- **Panel actions.** They live in `web/src/menus.ts`, `shortcuts.ts`, `Header.tsx`, `Files.tsx` and `Automations.tsx`. The settings sections come from `settingsBlocks(passwordLogin)` in `shared/settings-sections.ts`; Issue #142 calls that list `SECTIONS`, a name that no longer exists. The action the issue calls «Trello» is today the «Tareas» board.
- **Files of a window.** `paneFolders()` and `resolvePath()` (`server/src/files.ts`) find the pane's folder. `GET /api/git/changes?mode=head` already answers `branch`, `defaultBase` and `branches`, with no fetch.
- **Worktrees.** `server/src/worktree-base.ts` finds Claude Code's `WorktreeCreate` hooks with a shell script (`hookScript`, `PLUGIN_HOOKS`) and parses them (`worktreeHook`); the event's name is written into both. `parseGit` (`server/src/git.ts`) tells a linked worktree by its git dir, `…/worktrees/<id>`.
- **Closing.** `killWindow` and `killSession` of `web/src/menus.ts` open the `confirm` dialog and send the action. Only `web/src/menus.ts` sends the operations `killWindow` and `killSession`, and only `runAction` (`server/src/actions.ts`) carries them out.
- **Actividad.** `ActivityLog` keeps the events in `activity.json` and sends them as `activity` and `activityAdd`. `Activity.tsx` filters them, shows at most 300 and splits them by day.
- **Interrupted work.** `ScheduledMessages` saves its state before a launch and reports as failed, on start, what the last run left halfway.

What Claude Code 2.1.354 does with a worktree's lock, checked in a throwaway repository with non-interactive runs:

- A worktree made by a `WorktreeCreate` hook is not locked.
- One Claude Code makes itself, in `.claude/worktrees/<name>`, is locked with the reason `claude session <name> (pid <pid> start <ticks>)`. The lock stays after the session ends. On Linux, `<ticks>` is the process's start time, field 22 of `/proc/<pid>/stat`.
- An interactive session leaves the same lock (task 6.6): closing its window ends the process in well under a second, and the script then unlocks and deletes.

### The flow of a deletion

```
panel: «Cerrar ventana»
  │ ws action windowWorktrees { window }
  ▼
hub ── ssh: read script ──► machine: git state, lock, WorktreeRemove hooks
  │ adds the other windows that use each worktree (snapshot)
  ▼
panel: confirm dialog with one checkbox per worktree
  │ ws action killWindow { window, worktrees: [{ path, dirty, untracked, commits }] }
  ▼
hub: reads the worktrees again ─► kill-window ─► notes the deletion in worktree-removals.json
  │                                                └─► answers the panel
  ▼ (background)
hub ── ssh: delete script ──► machine: changes? lock? ─► hook, or git worktree remove + git branch -D
  │ removes the note
  ├─► ActivityLog.add({ kind: 'worktree', … }) ─► activityAdd ─► panels
  └─► failure only: PushService.send()
```

What Claude Code 2.1.354 and `agy` 1.6.1 do with a paste while they work, checked with real sessions in an isolated tmux:

- Both take the paste and its Enter, show it as queued and go on with the turn. Claude Code reads it at its next step, `agy` when the turn ends.
- `Ctrl+U` and `Backspace` pairs empty only what is before the cursor. `Ctrl+K` and `Delete` pairs then empty the rest. The four keys take the box out of its shell mode (`!`), and none of them interrupts the turn.
- Those keys delete Claude Code's attachments, which are text in its box, but not `agy`'s, a line above the box. Only `Escape` takes that one out, and in a working `agy` `Escape` interrupts the turn and leaves the file.
- On a permission of Claude Code, the four keys and a bracketed paste do nothing. An Enter would accept it.

## Goals / Non-Goals

**Goals:**

- The search stays as fast as today for windows: no request, no extra tap.
- A worktree is deleted only when the owner ticked it, and never with a loss the dialog did not mention.
- An accepted message reaches a receiver that works or holds a draft at the hub's next check, and never answers a permission or a question.
- The rules that decide something (ranking, grouping, what a hook definition gives) are pure functions with tests.

**Non-Goals:**

- A registry where other modules add their actions to the search: one list in one file is enough for some twenty entries.
- Resuming a deletion after a restart.

## Decisions

### D1. The zoom buttons sit in a row above the graph

`.cg-zoom` leaves its absolute position and becomes the first child of `.cg-canvas`, `flex: none`, aligned right. `.cg-scroll` keeps `flex: 0 1 auto`, so on a tall graph it gives up the height of the buttons' row and the whole still fits the tab. The box keeps one height at any zoom, because neither the row nor the scroller's height depends on the zoom.

The row goes above the graph and not below: on a phone the details of a node cover the tab's lower half, and buttons below the graph would be covered. Padding inside the scroller was discarded: it lets the last nodes scroll clear of the buttons, but the buttons still cover whatever is under them.

With the details open over the tab, `revealNode` scrolled the list for what the graph could not, and took the buttons' row out of view. The list now goes no further than the row reaching its top, and the graph scrolls the rest into room added at its end (`--cg-under`), which goes when the details close.

### D2. The search's rules live in `shared/search.ts`

`shared/search.ts` holds two pure functions, tested from `server/src/search.test.ts`: `rankActions(list, query)` and `rankFiles(files, query, max)`. Both use `fold`. Every word typed has to be in the entry, in any order. For files, a name that starts with the text goes first, then a name that contains it, then a path that contains it; ties go to the shorter path, then to alphabetical order. An empty text gives the first entries as they are. The folded paths are computed once per list, not per key typed.

The rule for windows (`search()` in `Palette.tsx`) does not change.

### D3. The tabs are part of the sheet and keep the focus in the field

The tab lives in the component's state: it starts at «Ventanas» each time the search opens. The row under the field is a `role="tablist"` whose buttons are not in the Tab order (`tabIndex={-1}`), since Tab in the field moves between tabs. Escape closes the search, so the focus is not trapped. The sheet has one height whatever it lists, so the tabs do not move under the finger. On a touch screen the buttons do not take the focus from the field, so the keyboard stays as it was.

«Ficheros» and «Ramas» use the pane `paneOf(window, routePane)` gives when the search opens.

### D4. The actions are one list in `web/src/actions.ts`

`panelActions(context)` returns `{ id, label, hint?, icon, shortcut?, run }[]` and calls the functions that already exist (`newSession`, `newWindow`, `openChanges`, `toggleSidebar`, `openTasks`, `openSettings`…). No behaviour is copied. The code that runs an automation and shows its result leaves `Automations.tsx` for a function that the settings and the search share. The automations are read when «Acciones» is first entered; when that fails, the list goes without them.

**Consequences.** A new panel action gets its entry in that file. The web standards say so.

### D5. `GET /api/files/list` lists names, bounded on the machine

`listProjectFiles(host, cwd)` in `server/src/files.ts` runs one script. In a repository it goes to its top folder and runs `git ls-files -z --cached --others --exclude-standard` less the names of `git ls-files -z --deleted`, since the index keeps a file deleted or renamed without `git add`; they are taken out on the machine, before the cut, so they use none of the 20 000 names. Elsewhere, `find` with hidden entries and `node_modules` pruned, `-type f -print0`. The stream then goes through `tr '\n\0' '\001\n' | head -n 20002`: it swaps line breaks inside a name for a byte no name has in practice, and cuts on the machine (the folder's line, the 20 000 names and one more) with tools a stock macOS has (`head -z` is missing there). The hub undoes the swap, drops duplicates (a file in conflict is listed more than once) and sets `truncated` when there is one more than 20 000.

The script runs through `runBytes`, with 16 MiB at most and 15 seconds, as `gitStat`: `exec.shell` stops at 4 MiB, which 20 000 long paths can pass. A listing cut by the size is `truncated` too, without its last, partial name. The answer is `{ root, files, truncated }`, with the paths relative to `root`. A nested repository, which git names as a folder, is left out. When `git ls-files` fails the script prints an empty name, which no file has, and the request fails with git's message instead of giving an empty list.

The panel keeps the list while the search is open. `api()` gains an optional `AbortSignal` to drop the request when the search closes.

### D6. An open changes tab moves to the branch chosen in the search

`openChanges(origin, mode, base)` passes `base` in the tab's screen, `{ kind: 'changes', mode, base, at }`. A window has one changes tab. `openTab` keeps its screen when it is opened with no branch, as today, and replaces it with a new `at` when a branch comes; the tab's origin then becomes the pane the search was opened on, whose repository the branch is from. `ChangesView` starts from the screen's mode and branch, and takes them again when `at` changes. A branch the owner picks inside the tab does not touch the screen.

### D7. The worktrees are read by one script and offered by the hub

`{ op: 'windowWorktrees', window }` answers `WindowWorktree[]`, one per linked worktree among the folders of the window's panes:

```
{ path, name, branch?, dirty, untracked, ahead, hook: boolean, blocked?: { why: 'locked' | 'hook' } | { why: 'used', by: string } }
```

`ahead` counts the commits of `HEAD` in no `refs/remotes/origin/*`; with no branch, in no local branch either. `used` comes from the hub's snapshot: another window of the machine with a pane whose folder is the worktree or is inside it, with a `/` after the path so `login` does not match `login-2`. The script also prints the real path of those folders, since git gives real paths and a pane may have got there through a symlink. The script takes 10 seconds at most. The operation is in `READ_ONLY_OPS`.

`server/src/worktree-remove.ts` (new) holds the scripts, their parsers and the class of D9.

### D8. `hookScript` takes the event's name

**Context.** The search for `WorktreeCreate` hooks covers the user's settings, the project's and the enabled plugins. `WorktreeRemove` hooks are declared in the same places.

**Decision.** `hookScript`, `hookFile` and `PLUGIN_HOOKS` take the event's name in place of the literal. A new `commandHooks(out, event)` returns every `command` hook with its `timeout`, its plugin's root and its file, without repeats (a plugin enabled in two settings files is printed twice); `worktreeHook` becomes its first element with the errors it throws today. When definitions exist and none is a `command`, the worktree is `blocked: 'hook'`.

**Consequences.** One search serves both events, with its known limit: a hook declared somewhere else is not seen, and git deletes the worktree. The scripts for `WorktreeCreate` print what they print today, which the existing tests check.

### D9. `WorktreeRemovals` closes, notes, deletes and reports

`killWindow` and `killSession` accept `worktrees?: { path: string; dirty: number; untracked: number; commits: number }[]` (`WorktreeRemoval`): how many files with changes, untracked files and commits no branch holds the dialog showed when the box was ticked, which is the most the deletion may lose. They are numbers and not a yes or no, since the window's agent keeps working while the dialog is open: a yes given for one file would cover whatever came after it. Anything in the request but a whole number from zero counts as zero, and of two entries for one path the smaller numbers count. When it is there, `index.ts` hands the action to `WorktreeRemovals.close()` in place of `runAction`, as it does with `launchTask`. In order:

1. It reads the worktrees again. For `killSession`, the space must have one window.
2. It runs the close itself through `runAction`. If tmux refuses, the panel gets the error and nothing is deleted.
3. It notes each deletion in `worktree-removals.json` (atomic write, mode 0600) and answers.
4. It deletes them one after another, since they may share a repository, and takes each note off when it ends. The queue is of the repository (the machine and the main folder) and not of the close: two windows closed in a row wait for each other, and two repositories do not. The wait can last what the hooks ahead take, so a deletion that waited refreshes the snapshot and reads the worktree once more when its turn comes: one that another window uses by then, or that is blocked for another reason, or that cannot be read, is not deleted and ends as a failure with that reason. A folder gone meanwhile goes on to the script, which counts it as deleted.

A path that is not among the worktrees read in step 1, or that is blocked there, is not deleted: it ends as a failure with its reason. The client's path is only ever compared, never run. If the reading fails, the window closes and each deletion ends as a failure.

The class is an `EventEmitter`. `index.ts` listens to its `done` event to add the activity event and, on a failure, call `push.send()` with the tag `worktree:` and a hash of the machine and the path: the push service reads 32 letters and digits of a tag, which the worktrees of one repository would share. `stop()`, called when the hub shuts down, keeps the notes of the deletions it cuts. `start()`, called once the listeners and the push service exist, reports the notes left by the last run and removes them.

**Consequences.** Bootstrap wiring changes: the change needs a boot smoke test. A deletion cut by a restart may have finished on the machine; the entry says the hub restarted, not that the folder is there.

### D10. The delete script checks first, then uses the hook or git

The script gets the worktree, its main folder, the numbers of `WorktreeRemoval` and the hooks, and prints tagged lines. In order:

1. **Changes.** It always counts. More files with changes than `dirty`, or more untracked ones than `untracked`, end it with the numbers found. The window is already closed, so this is the last word. It applies with a hook too: the hook may delete the files. In the same way, a worktree with no branch whose `HEAD` has more commits in no branch than `commits` ends it: the window's agent may have committed after the dialog showed, and nothing else holds those commits. Both checks run again after the wait of step 2, since the session that closes may write.
2. **Lock.** When the reason is `claude session … (pid N start T)`, it waits up to 10 seconds for that process to end. The process counts as alive while `kill -0 N` works and, where `/proc` exists, its start time is `T`, so a reused pid does not block. Then it runs `git worktree unlock`. If it is alive, it ends with «lo usa otra sesión de Claude Code». Any other lock ends it.
3. **With hooks.** It runs each one in order from the main folder with `sh -c`, with `CLAUDE_PROJECT_DIR`, and `CLAUDE_PLUGIN_ROOT` for a plugin's. Each gets on its input `{ session_id, cwd, hook_event_name: "WorktreeRemove", worktree_path }`, which reaches the script by stdin and not in its text. `session_id` is the pane's agent session, else a new UUID. Each hook has its own limit (600 seconds by default) through a variant of `bounded` that keeps its input and tells a timeout from an exit code. At the end it looks at whether the folder is there.
4. **Without hooks.** `git worktree remove` from the main folder, with `--force` only when the last count found changes within the numbers. Then `git branch -D` when no commit of the branch is missing from `origin`; a repository without `origin` keeps every branch.

The hub gives the process the sum of the hooks' limits plus 60 seconds. The reason of a failure is the exit code or «tiempo agotado» with the limit, and the first 300 characters of the error output, all of the first hook that failed.

**The hook's `PATH`.** A hook runs programs of the owner (`node`, a version manager's shims) that a non-interactive SSH session does not find. The script puts first the `PATH` of the tmux server's global environment (`show-environment -g PATH`), the one the owner's windows start with, then its own. It also takes the SSH agent with keys, through `prelude`, since a hook may fetch.

### D11. `ActivityEvent` gains the kind `worktree`

`ActivityEvent.worktree` is `{ path, name, branch?, removed, branchKept? }` and `text` holds the reason of a failure, as in an error. It follows the pattern of `account` and `message`: one kind with one field. The event carries the machine, the space's name and the window's name, without the window's id, which no longer exists. The filter «Tareas» includes it. Its row has no window to open, so it is not a button.

### D12. The grouping is a pure function over the events on screen

`groupActivity(events, textOf)` in `shared/activity-groups.ts` receives the filtered events of one day, newest first, and the panel's function that writes an event's text, because `sameText` compares what the owner reads (180 and 185 seconds are both «3 min»). It returns `{ events, count, from, to, sameText }[]`. The key of an event is its kind with `host` and `pane` for `question`, `attention` and `done`, and its kind with `host`, `source` and `windowName` for `skipped` and `error`. The other kinds have no key and are never grouped; nor is an event without its pane or its name. Kinds with buttons of their own (`account`) are among those.

`Activity.tsx` calls it after the filter and the day split, so the hub stores and sends what it does today. The expanded groups are a set of the oldest event's ids, which do not change when a new event joins. The 300 events on screen are the ones before grouping.

### D13. The confirm dialog takes a worktree section

`confirm` gains `worktreesOf?: { host, window }`. With it, `ConfirmDialog` asks for the worktrees when it opens, shows the section when the answer comes and passes the ticked ones to `onSubmit(worktrees)`. The confirm button works from the start, so a slow machine does not delay a close. The checkbox is named after its worktree, its warnings are tied to it with `aria-describedby`, and the section is announced politely when it arrives, because it shows up after the dialog. `killSession` sets it only for a space with one window.

### D14. The narrowest bar gets a step for six buttons

The bar's buttons are 32 px wide up to 380 px and 28 px up to 300 px. In the list's narrowest column (240 px), six buttons of 28 px leave 36 px for the fold button and the pending count, which need some 50. Below 270 px the buttons become 24 px and the bar's sides 8 px, which leaves more room than five buttons leave today. That width only exists in a computer's column; a phone never gets there. 24 px is the minimum target size of WCAG 2.2. The container query measures inside the bar's padding (28 px in all), so it reads `max-width: 241px`, and since it cannot change that padding, the margins of the bar's children do.

### D15. A message is delivered over whatever the input box holds

**Context:** a receiver was free only when it waited or had finished with its box empty, so a message could wait for hours. The owner decided that it never waits for the turn to end nor for a draft, and that the draft is lost. **Decision:** `AgentMessenger` takes a pane whose agent is working, waiting or finished, out of copy mode and with its input box on the screen. That predicate on the pane is the one a dictation already uses (`takesCleanText`), so it moves to `shared/agents.ts` as `inputBoxFree` and both use it.

The provider reads the box with `readBox(screen)`, which replaces `boxIsEmpty`: `null` when there is no box, else `empty`, `text`, `shell` (the box starts with `!`, with or without a command) or `attachment` (a file pending in an empty box of `agy`). `findInputBox` does not change, since the terminal's taps use it. The delivery, in `server/src/paste.ts`, does:

1. Read the screen. While the box holds `text` or `shell`, send the provider's `emptyBoxKeys` (`Ctrl+U`, `Backspace` pairs, then `Ctrl+K`, `Delete` pairs) and read again, a bounded number of times, so a draft longer than one run of keys goes too.
2. With `attachment`, send `Escape` only to an agent that waits or has finished. In a working one the file stays and goes with the message.
3. Paste only with the box `empty` (or `attachment` in a working agent). Otherwise wait for the next check.
4. Right before the Enter, read the screen until the box holds `text`, for a short time. When it never does, because a permission took its place, send no Enter: the message goes back to `accepted`, and the next check empties the box of the paste and starts again.

A box taller than the pane is still a box, and `readBox` reads it as `text`. Claude Code 2.1.354 draws it in two ways: in its full-screen mode it scrolls the text and writes how much is hidden on its rules (`─── ↑ 10 more ───`, `─── ↓ 5 more ───`), so `readBox` takes a rule with a label, and a box whose upper rule hides its first row; in its normal mode the upper rule, and often the `❯` row, stay above the screen, so `readBox` takes a closing rule with nothing but rows of the box from the top of the screen down to it. In both, no row under the closing rule may start with `❯` or be a numbered option: a permission or a question draws a rule above itself and always shows its selected option under it, while the conversation above that rule can look like rows of a box. `agy` scrolls its text and keeps both rules and its `>`, so its `readBox` does not change. The older box of Claude Code (`╭─╮`) is not read when it is cut: its permissions had the same border.

**Alternatives:** submitting without reading when the box is not found, which would accept a permission; interrupting the turn, which would lose work; leaving the box as it is and pasting after the draft, which would send the owner's words as the sender's; sending `Escape` always, which interrupts a working `agy`. **Consequences:** «delivered» means the agent has the message in its queue, not that it has read it. A message still waits on a permission, a question, copy mode and any menu that hides the box, and expires after 24 hours.

### D16. A notice from twb never empties a box

The owner's decision is about messages between agents. A notice only tells a sender that its message was rejected, expired or not delivered, so it is not worth the owner's draft: it goes to a working agent, but waits for an empty box. A notice also makes the check before the Enter.

### D17. The rest between two pastes into a pane drops to one check

The rest of 5 seconds let the kit mark the turn before the next message. The mark no longer matters, but the box does: an agent that has not yet taken the Enter still shows the last message, and the next delivery would empty it. The rest becomes 2 seconds, one check, enough for the agent to take the Enter.

## Risks / Trade-offs

- **The owner loses what they were typing in a pane that receives a message** → the owner's explicit decision. Claude Code still offers `Ctrl+Y` for the last text deleted; `agy` offers nothing.
- **A key typed by the owner between the last reading and the Enter goes with the message** → accepted: the interval is a fraction of a second.
- **A permission that shows up between the last reading and the Enter would be accepted** → the reading right before the Enter leaves only the trip of one `send-keys` to the machine. Waiting for the turn to end had the same interval on a pane whose mark was late.
- **A permission that shows up during the paste of a notice leaves the notice typed in the sender's box** → it waits there like any draft, until the owner sends or deletes it or the notice is dropped after 24 hours. Emptying it could delete what the owner typed after it.
- **A message that went back to `accepted` with its text still in the box, and that the owner submits by hand** → the receiver gets it twice. It needs a permission in the instant between the paste and the Enter; losing the message would be worse.
- **An agent that draws its box in a form the parser does not know** → the message waits and expires, as before, and never goes in blind.

- **A worktree deleted by mistake** → the checkbox is unticked, the hub reads the state twice, git's own refusals stay in force and commits outside `origin` keep their branch.
- **Files swapped or edited again while the dialog is open** → the numbers do not tell one file from another: a file the dialog counted is lost with its latest content, and so is one that took the place of another of its kind. Comparing names and contents would stop the deletion each time the agent touched a file already announced.
- **A detached worktree with commits in no branch loses them** → the dialog says so before the owner ticks.
- **Ignored files are deleted without a warning** (a local `.env`) → out of scope, as Issue #143 decided; the hook or `git worktree remove` treats them as always.
- **A sparse checkout, or a tracked file replaced by a folder of its name** → `git ls-files --deleted` does not name those files, so «Ficheros» lists them, and opening one says it does not exist or that it is a folder. Checking 20 000 names one by one would cost more than the two rare cases are worth.
- **A hook killed by its limit may leave children** → the script kills the hook and its direct children, as `bounded` does; the failure says «tiempo agotado».
- **Another window may enter the worktree between the second reading and the deletion** → accepted: it takes a window opened in that second, since a deletion that waited its turn reads the worktree once more, and more changes than the dialog showed still stop it.
- **The lock's reason is text of Claude Code** → if its form changes, the lock counts as any other lock: the dialog says the worktree is locked and nothing is deleted.
- **A panel loaded before the update does not know the kind `worktree`** → its row shows with no icon nor text until that panel reloads; nothing else in it breaks.
