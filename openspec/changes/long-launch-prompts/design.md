# Design

## Context

`launchTask` (`server/src/tasks.ts`) is the one path of the board's tasks, the launches by agents, the automations, the scheduled messages and the panel's «Nuevo worktree». It opens the window, types the whole line with `send-keys -l`, presses Enter and returns. `openAgentWindow` (`server/src/agent-window.ts`) opens the window of a message between agents and types its agent's command without a text; the messenger pastes the message once the input box is there.

What was measured before choosing, on Linux with tmux 3.8, a throwaway server and a fake agent:

| Way | Shell ready | Shell that takes 2 s |
|---|---|---|
| Whole line typed, 4000 bytes | whole | whole |
| Whole line typed, 5600 bytes | whole | the agent never starts |
| Line in a file read with `.`, 35 000 bytes | whole | whole |
| Paste into the box of an open agent, 30 000 bytes | whole | does not apply |

Both `zsh` and `bash` give the same results. With the file, aliases, Ctrl+Z and `fg` work, and the history holds only the short line.

An error thrown by `launchTask` already reaches whoever launched: the board keeps it on the task and pushes it, `AgentLauncher.sync()` tells the launching agent, and automations and scheduled messages record it.

## Goals / Non-Goals

**Goals:** the text arrives whole whatever the shell does; one path for every agent opened with a text; a launch counts as done only with its agent running; no agent starts after its launch was given up.

**Non-Goals:** hiding the text from `ps`; changing the paste into an open agent; changing the kit.

## Decisions

### D1. The whole start line goes in a file that the shell sources

A new module, `server/src/agent-start.ts`, writes the line that `taskCommand` builds to a file and types ` . '<dir>/go'` and Enter. The leading space keeps it out of the history of shells set to ignore such lines. The typed line has a constant length well under 1024 bytes, the limit macOS documents.

Sourcing runs the command in the window's own shell, so aliases, functions, `PATH` and job control are the ones of today.

- *Only the prompt in a file, `claude "$(cat file)"`*: the hook line, the `cd` and the agent's options stay on the typed line, whose length is then not bounded, and the hub cannot tell whether the shell took it.
- *Start the empty agent and paste into its box*: it needs each agent's box to be read, it stops at the trust dialog, and a launch would depend on the screen.
- *The command as the window's own process (`new-window <command>`)*: the window would close with the agent, and the aliases of the owner's shell would be lost.
- *Wait for the shell's prompt before typing*: no prompt can be recognised for every shell and theme.

### D2. A private directory whose files say how far the start got

One script, with the text on its standard input, runs `umask 077`, `mktemp -d "${TMPDIR:-/tmp}/twb-start.XXXXXXXX"`, writes the files and prints the directory. It also removes the user's own `twb-start.*` directories older than a day. The files are `go`, the line; `hook`, only when the line runs a worktree hook; and `run`. The marks around the command work in `sh`, `bash`, `zsh` and `fish`. The command itself is the one the hub has always built, quoted for `zsh` and `bash`: a text of several lines goes as `$'…'`, which `dash` and `fish` do not read.

```sh
command rm '<dir>/go' 2>/dev/null || return
<hook line>command rm '<dir>/hook' 2>/dev/null && <agent command>
command rm '<dir>/run' 2>/dev/null; command rmdir '<dir>' 2>/dev/null
```

The hub reads the state from what is left: `go` is there, the shell has not read it; `hook` is there, the hook runs; `run` is gone, the line ended. When the hook failed, `hook` stays without `run`, which tells it from a command that ended. Removing `go` or `hook` is also how the hub takes a launch back: `rm` succeeds for only one of the two, so an agent cannot start after its launch failed. The hub removes the directory once the agent runs.

The path of the directory comes from the machine, so it is checked (absolute, no control characters) and quoted. A shell that cannot read this syntax (`tcsh`) leaves `go` in place or ends, and the launch fails with its reason; before this change the same shells took the typed line. They are named in the risks.

### D3. Started means the agent seen in the pane for a second

The hub asks tmux for the pane's `pane_current_command`, `pane_title` and `@agent` mark, together with the state of the directory. The agent has started when its provider recognises the command and title, or the kit's mark names it, in two readings a second apart. It asks every 300 ms for the first seconds and every second after. An error of one reading is tolerated until the limit of its phase.

| Phase | Limit | When it runs out or ends |
|---|---|---|
| The shell reads `go` | 60 s | the hub removes `go`; the launch fails |
| The hook runs | 5 min | the hub removes `hook`; the launch fails, naming the hook |
| The agent shows | 60 s | the line ended: it fails. A program other than the window's shell still runs: it counts, with a warning |

The window's shell is told from a program it runs by the terminal's foreground group (`ps -o tpgid=` of the pane's process), which is the shell's own while it waits in a function and another while it runs a script, whose name tmux may give as `bash` too. Where `ps` does not say, the name decides.

The last case is a wrapper that tmux names otherwise, or a command that starts no agent twb knows. Failing it would leave the task ready to retry with an agent already at work, so it counts with a notice. An agent that asks whether it trusts the folder is running, and its state is on the board.

The window stays open after a failure, since it shows why, and the reason says so. An error before the line is typed (no room for the file, the machine not answering) fails the launch as today.

### D4. The queue waits for the window, not for the agent

`launchTask` calls `onTyped` once the line is typed. `Board.round()` goes on then, so it still opens one window and prepares one worktree at a time, but a hook of minutes on one machine does not hold the others. The task stays `launching`, which already counts against its machine's limit and is already skipped by the queue. Automations and scheduled messages whose time came go on in the same way, each result recorded when its launch ends. The run of an automation is saved as `launching` first, as scheduled messages already did, and with its window and pane once the line is typed: a hub that stops in those minutes finds it when it starts and turns it into an error. An error does not say that no agent works: the hub, or the machine, may have stopped after the line was typed. So the next run looks at the window of the last launched run and at those of the failed ones after it, and is skipped while an agent works in any. A pane id says nothing by itself, since each tmux server counts its own: a run also keeps its machine and the pid of its tmux server, read with its window, and only the runs of the automation's machine and of its running server are looked at. The history of 20 runs drops first the ones that check can never look at (skipped, without a window, or older than the last launched one on their machine), so the others stay in it, and so does the one being launched, whose window is not known yet. A run saved before this has neither: it counts as of the automation's machine and of the running server, as it did. While an agent starts, the other windows of its machine still get their cards: only the window of the launch waits for its own.

### D5. A call gets its answer in time

- `Board.add` with «Ejecutar ya» and `Board.run` answer when the launch ends or after 25 seconds, with the task still `launching`. Chrome drops an extension's call at 30 seconds. `addedNotices` gets a line for that case.
- `START_WAIT_MS` of `agent-launcher.ts` goes from 3 to 10 seconds and waits for the task to leave `launching`, so `twb-agent.sh launch` usually prints the new address. The command itself waits 30 seconds.
- «Nuevo worktree» from the panel passes `attended`: once the hook runs, `launchTask` returns with a notice, since the owner goes to that window. Nobody else would be told of a later failure, but the owner is looking at it.

### D6. A message that opens its window is its agent's first prompt

`openAgentWindow` only opens the window. The messenger then starts the agent through `agent-start.ts` with `pasteSafe(deliveredText(…))` as its prompt, in the background, holding the pane's lock until the start ends, so a pass never waits for it.

The message stays `accepted` with a new stored field, `prompted`, saved right before the line is typed. With `prompted`, the messenger never pastes it: it marks it `delivered` once the agent of its pane shows its input box or a state that only comes with work (`busy`, `question`, `attention`, `done`). `idle` does not count: Antigravity sets it while it still asks whether it trusts the folder. It ends as `closed` when the window closes first, and as `not-started` when the start fails or the agent leaves. A program twb does not recognise ends it as `not-started` too, with the warning as its reason, since twb could never see it take the message. An agent that replies from that pane before twb has seen it take the message has taken it. Because the field is stored, a hub that restarts goes on from there.

- *Mark it `delivering` while it starts*: the store turns `delivering` into `delivered` on load, and the kit's command prints it as delivered, both wrong while the agent asks whether it trusts the folder.

Other messages to that window wait until the first is delivered, and are then pasted, the oldest first. One window per message, the rules of the team permission, the place of the new space and the tie on the board do not change. When starting fails before the line is typed, the window is closed, as today.

### D7. The commands without a text stay typed

«Nuevo espacio», «Nueva ventana» and resuming type lines of tens of bytes and have the owner in front of the window. They do not go through the file.

## Risks / Trade-offs

- [A message that opens its window is now an argument of the agent's command, which other users of that machine can read with `ps`] → it is so for every launch already, the owner knows it, and nothing else of the message changes.
- [macOS and Copilot CLI are not tried on real ones] → the typed line is far under the documented limit, the scripts use only POSIX commands, and the test of the messenger covers Copilot CLI's command with a fake.
- [`dash` and `fish` do not read a text of several lines, and `tcsh` cannot source the file, as before this change] → the launch fails with its reason instead of being lost.
- [A temporary folder that fills up or cannot be written stops launches] → the launch fails before typing and says so.
- [The hub cannot take back a command whose shell already went past the last mark: an alias or a function that waits for something, or a machine that stops answering] → the launch fails, and its reason sends the owner to the window, which is still open.
- [Where the pane's process is not its shell but a parent of it, a `default-command` that does not `exec`, a function that waits for something counts as started] → with the warning that twb has not recognised the agent.
- [With «Nuevo worktree» and a hook, empty marks stay while the agent runs] → they hold no text, and the shell or a later launch removes them.
- [A machine that is slow answers launches later than before] → «Ejecutar ya» waits 25 seconds at most, and the card shows the launch meanwhile. «Ejecutar ahora» of an automation is the exception: it answers when its launch ends, as before, which with a hook of minutes keeps its button busy. The run's result goes to its history all the same.
- [A program that hides the agent's name delays its launch by 60 seconds] → it counts with a warning, and the kit's mark, when installed, recognises it at once.

## Migration Plan

It comes with a release of the hub. The machines need no kit update. Going back to an earlier release leaves at most a stored `prompted` field that it ignores: a message in that state would be pasted once more.
