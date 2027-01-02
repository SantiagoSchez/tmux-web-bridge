# Design

## Context

Each failure was reproduced before any change, or its cause confirmed by forcing the moment it needs. The load runs used a systemd scope with a CPU quota and busy loops inside it, so the rest of the machine was not affected.

| Test | Before the change | Cause | Where |
|---|---|---|---|
| `task-seen.test.ts` (#278) | 0 of 8 runs pass with load, 10 of 10 without | a fixed 300 ms wait for the kit | product |
| `gemini-accounts.test.ts` (#237) | 0 of 20 runs pass with load | a reading older than the switch's write; fixed 200 ms waits in the tests | product and tests |
| `files.test.ts` (#261) | 12 of 12 pass with load: not reproduced | the log of a fake tool is read between its creation and its writing, which the issue's empty input shows | test |
| `task-replies.test.ts`, texts to the task `idle` | 2 tests fail in 1 run of the whole suite with the machine loaded; not seen again in the file alone | past 100 ms on a line, tmux 3.8 stops expanding its format; the hub dropped the line (22 of 36,600 in a probe with load) and took its window as closed | product |
| `task-replies.test.ts`, tests 2, 13 and 14 | fail with load | the test starts 500 ms after the hub's first `list-panes`, not once the hub has its reading | test |
| `task-replies.test.ts`, tests 1 and 23 | 5 captures of a pane instead of 3, with load | a reading still running was shared only for its first 1.5 s, so the second device read every pane again; and the two requests of the test could arrive far apart | product and test |
| `task-replies.test.ts`, test 9 | the window made tall once more, with load | the test takes the tries the hub makes on a loaded machine for a window made tall at every reading | test |
| `host-refresh.test.ts`, reads asked for soon | 4 of 10 fail with load, 2 of 5 without | waits of 50 and 100 ms against a pause of 150 ms | test |
| `test-window-title.sh`, lock of a dead process | the state is not recorded, with load | the lock is broken only every 100 attempts, which take longer than the 10 s the wait lasts | product |
| `board-messages.spec.ts`, text sent to a finished turn (#281) | 169 of 169 pass; fails in Chromium and WebKit with effects delayed 500 ms | the detail takes the focus after the paint | product |
| `vocabulary.spec.ts`, menus and search (WebKit) | 40 of 40 pass; fails in 3 of 4 with effects delayed 500 ms | the sheet listens to Escape after the paint | product |
| `board-messages.spec.ts`, rows of a message (Firefox) | 140 of 140 pass; a probe read a detached button in 1 of 12 | the card moves to another column about a second later and is mounted again | test |
| `board-messages.spec.ts`, the envelope leaves once the card is back (WebKit) | 7 of 15 fail with load | the three seconds after which the envelope flies anyway pass while the test waits in real time | test |
| `board-messages.spec.ts`, three other tests of the envelope (WebKit) | each fails 1 of 15 with load | the same: the board's second of grace, or the four seconds of the receiver's mark, pass before the test acts or looks; one runs out of its 30 seconds while it waits in real time | test |
| `board-back.spec.ts`, filtered board (Chromium) | 690 of 690 pass with load, and the whole file 12 times more: not reproduced | a click lost on a button of a drawer that is still sliding, read from the failed run; not proved | test |
| `scripts/test-spaces.sh` | 0 of 5 runs pass with load | fixed waits; the real agents start in the test's panes and their lock folder vanishes while `find` walks (forced: 1 of 195) | test |
| `scripts/test-window-title.sh`, the hook that does not wait for the hub, and the only watcher of a pane | both seen failing with load | a limit of 1.5 s on a loaded machine (it took 1,752 ms); the subshells of the watcher show in `ps` with its same arguments and are counted as watchers | test |
| `scripts/test-window-title.sh`, the order of a hook that leaves with 0 | seen failing with load (exit 141) | with `pipefail`, the `printf` that feeds the hook dies of SIGPIPE when the hook leaves without reading its input | test |

## Earlier decisions

- `2026-12-31-board-agent-messages`, D7: it stays. The envelope waits at most three seconds for its sender's card; the test controls the clock instead of the product waiting longer.
- The layout effects of `useEscape` (`AgentTalk.tsx`) and of the form of a new task (`NewTask.tsx`) stay, and D5 applies the same to the rest.
- The limit of one rewrite of a machine's login a minute (`INSPECT_MIN` in `gemini-accounts.ts`) stays: D2 stops a stale reading from using it up.

## Goals / Non-Goals

**Goals:**

- Every test of the table passes under the load that made it fail, and each fix is seen failing first.
- A wait ends with the condition it is for.

**Non-Goals:**

- Raising a timeout, retrying, skipping or removing a test.
- Changing how the suites run.

## Decisions

### D1. The kit's `focus` runs in the foreground of the hub's tmux command

`markTurnsSeen` runs `tmux-window-title.sh focus` with `run-shell` without `-b`: tmux answers the hub's client once the script has ended, and the machine is read then. `FOCUS_MS` goes away. The tmux server is not blocked, since `run-shell` without `-b` holds only the queue of the client that asked. `focus` ends with 0 and waits at most 10 seconds for its lock; `TmuxExec.run` gives up at 10 seconds too, and the route then answers that the turn could not be marked. `refresh` and `reload` keep `-b`: nobody waits for their result, and `reload` restarts an agent.

**Alternatives.** Polling the mark until it changes needs a limit of its own and cannot tell a mark that stays (an agent working again) from a slow kit. Listening to `tmux wait-for` would need a newer kit on every machine.

### D2. A reading of a login older than the hub's last write is discarded

Each machine has a count of the logins the hub has written there, raised when a write ends, whether it went well or not, in `switch`, `rewriteLogin` and `restartAgy`. `inspect` keeps the count it started with. If it has changed when the script answers, the job updates what it read of the system and of agy and does not observe the login. It needs no care with `checkPending`: a writer waits for the running reading while it still keeps `carryOn` out. The three writers already read the login again after writing. When the write fails, `writeLogin` itself has the machine read again, so a discarded reading never leaves a login unread until the next round.

`switch` also keeps `carryOn` out from before its write until it has read the login back, as `restarting` does for a restart, and runs `checkPending` at its end. Without it, a pane that changes in that interval finds the old account in the store and uses up the rewrite of that minute. Two switches of one machine can overlap, so the last one to end lifts it.

**Alternatives.** Cancelling the running script would need to kill a remote command. Writing the account in the store without reading it back would hide a write that the machine did not keep.

### D3. With no agy left, the switch is complete when the machine is on its account or has just been given its login

`carryOn` completes the switch of a machine with no agy pane when `store.hostEmail` is the pending account, or when this same pass wrote the login: nobody is left to write another one over it, and a login that cannot be read must not leave the switch pending for ever. Otherwise (the minute between two rewrites has not passed, or the write failed) it stays pending, and the next look, at most five minutes later, writes it and completes it.

### D4. What a fake tool of `files.test.ts` received is read once it is whole

The fake tool writes its log beside its place and moves it there, so the log exists only when it is complete.

### D5. The focus and the Escape of what opens go in a layout effect

`useEffect` runs after the paint, and under load well after: the owner, or a test, can already be typing. In the components that open over the panel, the listener of Escape and the first focus move to `useLayoutEffect`, which runs before the paint: `Sheet`, `TaskDetail`, `AgentTalk` (focus), `Palette` (focus), `Dialogs` (three focuses), `Scratchpads` (focus of the quick note), `LaunchDialog` (keys), `Explorer` and `ChangeGraph` (Escape of the preview).

One Escape reaches every sheet that is listening, and Preact can take the top one away between two listeners: the next one then sees itself on top and closes too. It happened with a dialog over the phone's settings once the screen turned under it. `Sheet` keeps the events a sheet has already taken in a `WeakSet`, and the others leave them alone.

No guard is needed against the Escape that opened the layer: nothing under `window` opens a sheet with Escape, and a listener added to `window` during its own dispatch does not hear that event.

**Alternatives.** Making the tests wait for the focus would leave the owner's bug in place.

### D6. Browser tests locate the card in the column they measure it in, and the envelope's tests move the clock

The test of the rows waits for the card inside «Te esperan» with its decisions before it measures, as the card is mounted again when it moves there. The same is checked for every test of the file that measures or reads a card right after opening the board.

The envelope's tests run with `page.clock`, so the product's times (the second of grace, the settle second, the three seconds of D7 and the four of the mark) pass only when the test says so, and «no envelope leaves» is checked after moving the clock past them. The one of the card that goes back lets the settle second pass, sees the card in flight, runs the looks that happen meanwhile and checks that no envelope has left, and lets the flight end before it runs the next look.

### D7. `board-back.spec.ts` presses the drawer's button once the drawer is still

The helper that opens the drawer waits until the slide has ended (the animations of `.drawer-list` have finished) instead of 50 ms. Playwright checks what is under the pointer at the press and not at the release, so a button that moves between the two loses the click while Playwright reports it done. This is the only step of the failed run that fits its error, the URL unchanged for five seconds after the click. It could not be reproduced, and the pull request says so.

### D8. `test-spaces.sh` starts no real agent and waits for what it checks

Fakes of `claude` and `agy` are first in the `PATH` of every pane from the start. `find` counts the `marca` files even when another entry vanishes while it walks. Each fixed `sleep` that stands for «it has happened by now» becomes a wait for the thing itself; a check that nothing ran waits for a mark the same shell leaves afterwards. `test-window-title.sh` has the same `find` and gets the same change.

### D9. A list of panes that tmux left unfinished is not applied

tmux 3.8 stops expanding the format of a line once it has spent 100 ms on it (`FORMAT_TIME_LIMIT`), so the line comes out up to some field, or empty, and the command still ends well. `parse` dropped it, its window disappeared with the same server pid, and the board took a task at work as done. `poll` now looks for such a line before it parses: a row with fewer fields than asked for, or an empty one. A folder can have line breaks in its name, so a row is not a line: it ends at the server's pid, the last field, and the next one starts after it with a session id. Over SSH, what the machine's shell prints before the list is not a row and is left out. That reading changes nothing, and the permission notices it carried go to the next one.

Readings cut for longer than the minute the hub gives a machine that stops answering (`OFFLINE_GRACE_MS`) count as a failed poll, with the reason as its error. Without that limit, a machine that always cut them would show its last tree for ever with no sign of it.

**Alternatives.** Taking only the whole lines and keeping the previous state of the missing ones would mix two moments of the machine. Asking for fewer fields would make the cut rarer without ending it.

### D10. A reading of a question that is still running is shared however long it takes

`QuestionReader` shared a reading for 1.5 s from its start. On a loaded machine the capture alone takes longer, so a second device that asked meanwhile started another, with more load for the same answer. A reading still running is now shared whatever its age; one that has ended is kept for 1.5 s from its start, as before. `TmuxExec` ends a command at 10 seconds, so none is shared for ever, and an answer sent to the agent still drops the reading of its pane.

### D11. The kit breaks a dead process's lock by attempts or at half of its wait

`lock` broke the lock of a dead process every 100 attempts, about 2 s, and gave up at 10 s. On a loaded machine 100 attempts take longer than 10 s, so nobody ever broke it: every hook of the server waited 10 s and lost its state. It is now also broken once the wait has lasted 5 s. The attempts stay, as they stretch with the load like the work of a live process that holds the lock.

**Alternatives.** A limit of 2 s by the clock alone would break, on a loaded machine, the lock of a process that is still working. Writing the pid in the lock would tell for certain, but the lock would no longer be one atomic `mkdir`, and the kits of two versions share it.

## Risks / Trade-offs

- [A kit that hangs in `focus` makes «Marcar como leída» take up to 10 seconds before it fails] → The same limit as any other tmux command; the card stays as it was.
- [The focus moves before the paint and a phone's keyboard could open at another moment] → The same elements get the focus under the same conditions; only the moment changes. The browser tests of the three engines cover it.
- [A pending switch on a machine nobody can write stays pending] → It already did with an agy open, and the panel shows it with its action.
