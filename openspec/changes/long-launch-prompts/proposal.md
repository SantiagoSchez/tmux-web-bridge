# A launch starts its agent with its whole prompt, or says that it did not

## Why

A launch with a prompt of 5.6 KB left its window with half a command typed in the shell and no agent, while the hub counted it as done and told nobody. The hub types the whole command, prompt included, right after it opens the window. While the shell is still loading, the terminal is in canonical mode, where Linux keeps at most 4095 bytes of a line and drops the rest, the Enter included (macOS documents 1024). Reproduced with a shell that takes 2 seconds to start: 4000 bytes arrive and 5600 leave the agent with nothing. With a shell that is ready, the same prompt arrives, so only slow machines or busy moments show the fault.

The hub also has two ways to give a text to an agent it opens. A launch types it in the command line, and a message that opens its window waits for the agent's input box to paste it.

## What Changes

- **The text goes in a file.** The hub leaves the command that starts the agent, with its text, in a private temporary file of the machine, and types only a short line that reads it. The shell removes the file as it takes it.
- **A launch is done once its agent runs.** The hub looks at the window until it sees the agent. If the shell never reads the command, the command ends, the worktree hook fails or the window closes, the launch fails with that reason, and whoever launched it is told as for any failed launch: the card and its push, the launching agent's notice, «Actividad», the automation, the scheduled message or the panel.
- **One way for every agent the hub opens with a text**: tasks of the board, launches by agents, automations, scheduled messages, «Nuevo worktree» and the window opened for a message between agents. That message becomes the agent's first prompt instead of being pasted after it starts. A message to an agent that is already open is still pasted into its input box, which does not cut long texts.
- **The queue does not wait for an agent to start.** It goes on once the window is open, and a call that waits for its answer gets one within 25 seconds.

## Capabilities

### New Capabilities

- `agent-start`: how the hub starts an agent with a text: the text arrives whole, nothing of it is left behind, and the launch counts as done only once the agent runs.

### Modified Capabilities

- `agent-providers`, `launch-agent`, `worktree-base`: the command of each agent does not change, but a launch runs it from a file instead of typing it; a worktree hook that fails now fails its launch.
- `task-queue`: the queue goes on while an agent starts, and an agent that does not start leaves its task in the Inbox with the error.
- `agent-launch`: the launching agent learns that the agent did not start.
- `agent-messaging`: a message that opens its window is the first prompt of its agent.
- `task-board`: the card of a task being launched stays in «En cola» until its agent runs.
- `browser-extension`: the dialog may answer that the task is still being launched.
- `trello-card-launch`, `github-issue-launch`, `mail-task-launch`: they say what the agent's prompt holds, not what is typed.

## Impact

- **Layers**: `server` (`server/src/tasks.ts`, `agent-window.ts`, `agent-messenger.ts`, `agent-launcher.ts`, `board.ts`, a new `agent-start.ts`; `shared/` for the notices, the message's new field and its transitions). In `web`, the lists of automations and scheduled messages show the new status and the warnings. `browser-extension` and `stream-deck-plugin` read `shared/`, so their tests and typecheck run too.
- **External services**: none.
- **Contracts**: no endpoint changes. `POST /api/tasks` and `POST /api/tasks/:id/run` may answer with the task still `launching`, a state that clients already show. A stored message between agents gets an optional field, `prompted`. The run of an automation gets one more status, `launching`, and it and a scheduled message may hold a warning.
- **Rollout**: everything comes with the hub. The kit does not change, so no machine needs an update.

## Non-goals

- Hiding the prompt from `ps`: it is an argument of the agent's command, as before.
- Changing how messages, answers and notices reach an agent that is already open.
- «Nuevo espacio», «Nueva ventana» and resuming a session, whose short commands carry no text.
- Retrying on its own a launch whose agent did not start.
