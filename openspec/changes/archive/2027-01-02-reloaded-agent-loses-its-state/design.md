# Design

## Context

See proposal.md for the motivation. `cmd_clear` (`host-kit/tmux-window-title.sh`) runs on `SessionEnd`, for Claude Code directly and for Copilot CLI through `copilot-hook.sh`. It calls `forget_pane` with the pane of `TMUX_PANE`, without asking which agent ends. `TMUX_PANE` is the same for the old agent and the new one, and the verbs run one at a time (`lock`), so the last to arrive wins.

Measured with a real Claude Code on tmux 3.8: in the natural order the old `SessionEnd` ends about 0.2 s before the new `SessionStart`, and nothing is lost. With that hook delayed 0.8 s, the pane loses its state every time (5 of 5).

The kit runs on the Bash 3.2 of macOS, on tmux 3.2 or later.

## Goals / Non-Goals

**Goals:** the state belongs to the agent that runs in the pane, whatever the order of the two hooks.

**Non-Goals:** a record of which process wrote each state.

## Decisions

### D1. The hook's ancestry says whether the agent that ends is the pane's

The hook of the agent that runs in the pane descends from the pane's process (`#{pane_pid}`). `respawn-pane -k` gives the pane another process, so the hook of the old agent does not descend from it. `cmd_clear` walks up from its own pid with `ps -o ppid= -p`, and clears as before when it reaches the pane's process.

Alternatives:

- Compare the session id of the payload with the one of the state: `--resume` keeps the id, so a reload does not tell them apart.
- Wait in `reload` until the old agent has ended: it slows every reload down, and does not cover `tmux respawn-pane -k` run by hand.
- Ignore an end that comes soon after a start: how long depends on the machine.

### D2. An end from outside the pane clears unless the state is of the agent that runs there

A hook can also be outside the pane's process because its agent has just died with no other in its place, and then the pane has to be cleared. So an end from outside clears nothing only when both hold:

- The state was started by an agent of the pane's present process. The kit writes `#{pane_pid}` to `<pane>.panepid` when an agent reports that it starts there: `cmd_start`, the mark of a Copilot CLI by its title and the one of `agy` by its status line. `forget_pane` removes it. `respawn-pane` changes the pane's process, so a state from before it does not match.
- The agent the kit marks the pane with runs in the pane's tree (`tree_runs`). A shell that launched the agent outlives it, so the process alone is not enough.

The second condition alone keeps the old agent's state for a new one of the same kind that has not started its session. Copilot CLI starts it with the first message, so the pane would show the old state and session until then.

A state with no `<pane>.panepid` was written by a kit from before this change, so no agent has started there since: it goes.

The agent asked for is the one of the state (`read_state`, Claude Code when it has none), not the one whose session ends. With a Claude Code replaced by a Copilot CLI that is already marked, the state is Copilot CLI's and stays. When the new agent has not been marked yet, the state is still the old one's and goes, whatever its kind.

Alternatives:

- Ask for the agent that ends (`TWB_AGENT`). It deletes the state of a new agent of another kind.
- Write `<pane>.panepid` on every change of state (`write_state`). It adds a call to tmux to each hook, and `focus` would claim the old agent's state for the new process.

### D3. An end with no payload always clears

`tmux-window-title.sh clear` run by hand has no JSON on stdin and is an explicit order, so it keeps clearing without any check.

### D4. The tests run each end from where the real one runs

A late end is the hook run from outside the pane's process while an agent runs in it, which is how the test script already calls the hooks. An agent that ends by itself runs its hook from inside, so those cases use `new_inside`, with a fake `claude` added beside `agy` and `copilot`. The existing Copilot CLI case that calls `SessionEnd` from outside with the agent alive describes a late end now, so it moves inside.

### D5. An end that clears from outside marks a Copilot CLI already titled

The title is what marks a Copilot CLI before its first message, and `title-changed` does nothing while the pane has a state. When the new Copilot CLI sets its title before the old end arrives, clearing the pane would leave it with no mark. So after an end from outside clears the pane, `cmd_clear` runs `cmd_title_changed` for it, which marks a Copilot CLI with its title and nothing else.

That title can be the old agent's, since `respawn-pane` keeps it. Two things follow:

- `cmd_clear` marks only when a Copilot CLI runs in the pane's tree (`agent_gone copilot` says no). tmux calls any program of node `node`, which with the old title passes for Copilot CLI.
- The new Copilot CLI may be only its launcher yet, whose arguments do not show `--resume`. The pane is then marked with no session, and `title-changed` completes it: on a pane marked with Copilot CLI that has no session, a Copilot CLI title writes the one `copilot_session` finds and leaves the rest of the state alone. Copilot CLI always sets its title once its program runs, and tmux reports it even when it is the same text. With a session known, or none in the arguments, `title-changed` leaves without the lock, as before.

Until that title the session is not known, as in any Copilot CLI that is opening.

Alternative: mark only once the program runs, by its arguments. The launcher and a Copilot CLI with no options can look the same in `ps`.

## Earlier decisions

All of these stay:

- **`2026-12-23-idle-teammates-finish-notice` D2**: `clear` keeps the teammates' marks when the reason is `clear`. `/clear` ends the session from inside the pane, so it gets there as before. A late end leaves the marks alone with the rest of the state.
- **`2026-12-19-agent-provider-layer` D6**: the agent of a pane is in `<pane>.agent`, and a pane without it reads as `claude`. D2 reads it so.
- **`2026-12-20-agy-agent-provider`**: `agy` runs no hook when it exits, and its watcher clears the pane. It does not go through `cmd_clear`.

## Risks / Trade-offs

- [`ps` or tmux gives no answer] → The agent does not count as running and the pane is cleared, as today.
- [A `ps` per ancestor on each end of session] → About five short processes, once per session.
- [Another `ps` on macOS] → `ps -o ppid= -p` and `process_tree` are the same on both systems. The test script passes on a real Mac (4.3), where `ps` shows Claude Code as `claude` although tmux reports its version.
- [One more call to tmux when an agent starts] → Once per session, for `<pane>.panepid`.
- [No real Copilot CLI is tried in the late order] → Its cases use a fake one, whose title and hooks are those of the real one.

## Migration Plan

The kit reaches each machine with the release that holds the change, through «Actualizar». Going back is checking out the previous tag.
