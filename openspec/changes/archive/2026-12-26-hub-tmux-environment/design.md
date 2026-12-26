# Design

## Context

See proposal.md for the motivation. The hub runs every tmux command through `TmuxExec` (`exec.ts`): locally, or as `ssh … tmux …`. A `new-session` that finds no server starts one, whose global environment is a copy of that SSH session's. The `-E` of the hub's `new-session` only stops the client's variables from reaching the session; it does not affect the server it starts.

Three calls create a space: `openSpace()` and `newSession` in `actions.ts`, and `openTempSpace()` in `temp.ts`. Tasks, automations, scheduled messages and the agents' messages all reach one of them. The `new-session` of `terminal.ts` joins an open space, so its server is always running.

Reproduced on Linux with zsh and tmux 3.8 on a socket of its own: with no locale, or with one that is not installed, `send-keys -l 'estás'` reaches the command as `est??s`. With `LC_CTYPE=C.UTF-8` alone it arrives unchanged. bash passes the bytes through in every case.

## Goals / Non-Goals

**Goals:**

- One place that decides what a tmux server's environment lacks, used when a space is created and when a server is first read.
- No extra tmux command when nothing is missing.

**Non-Goals:**

- A setting to turn it off.
- Session environments: a client that attaches without an agent can still mark `SSH_AUTH_SOCK` as removed in its own session, as tmux's `update-environment` does.

## Decisions

### D1. A server that is starting takes the variables from its client; a running one, from `set-environment`

A new module `server/src/tmux-env.ts` has the script that reports what is missing and the one function that opens a space: the three callers hand it their `new-session` and it runs it, in one `exec.run()`, in one of two ways.

- **No server is running.** The variables go in the environment of the tmux client that runs `new-session`: `exec.run()` takes them and puts `env <name>=<value>…` before tmux over SSH, or adds them to the process's environment on the hub's own machine. The server is born with a copy of them and then loads `tmux.conf`, so what the owner sets there wins, as it does when they start tmux from a terminal.
- **A server is running.** `set-environment -g <name> <value>` goes before `new-session`, separated by `';'`. The client's environment would not reach that server.

In both, the first pane is born with the variables. Verified on tmux 3.8.

Alternatives: `set-environment -g` in both cases runs after `tmux.conf` has been loaded, so it would replace the agent or the locale the owner sets there, which the script cannot see before the server exists. `new-session -e` sets them only in that session, and the next space would lack them. Setting them after `new-session` leaves the first pane without them, which is the one the task is typed in.

### D2. The script reads the server's environment, or its own when there is no server, and says which

With a server running, it reads each variable with `show-environment -g`. Without one, it reads its own environment, which is the one the server would inherit, since `shell()` and `run()` reach the machine over the same connection. It prints which of the two it read, which decides how D1 gives the variables, and one `<name>\t<value>` line per variable to set. The hub accepts only the two names it knows.

### D3. The encoding is judged by `locale charmap` and repaired with LC_CTYPE

The effective value is `LC_CTYPE`, else `LANG`. It is right when `LC_ALL= LANG=C LC_CTYPE=<value> locale charmap` prints `UTF-8`, which is also false for a locale that is not installed. The value is tried as `LC_CTYPE` alone because macOS's `setlocale()` rejects every category when one fails: its `UTF-8` locale, which some terminals set, has no other category, so as `LC_ALL` it would look broken, and so would any candidate beside a `LANG` that is not installed. The name alone proves nothing: `localEnv()` gives the hub's own machine `en_US.UTF-8` whether or not it is there. The first of `C.UTF-8`, `en_US.UTF-8` and `UTF-8` that passes the same test is used. A machine without the `locale` command is left alone.

`LC_CTYPE` instead of `LANG`: it changes only how characters are read, so the programs of the pane keep their language, sorting and date formats. A `LANG` in the owner's startup files still works. `LC_ALL` wins over `LC_CTYPE`, so when it is set there is nothing to repair without overriding the owner.

### D4. Only a missing agent or a dead one of a login session is replaced, by macOS's own when it answers

The current value is kept when it names a socket (`-S`) of the user (`-O`); it is not asked anything, so an agent that hangs delays nothing. One that does not is replaced only when its path is of those a login session makes with a random name, which never come back: `*/com.apple.launchd.*/Listeners`, `*/ssh-*/agent.*` and, since OpenSSH 10.1, `*/.ssh/agent/s.*`. Any other path was written by the owner, in `tmux.conf` for example, and its agent (gpg-agent, a password manager) may start later, so it stays; replaced, the owner's agent would not come back to the new windows until tmux is restarted. Filling the variable only when it is missing was discarded: a server left with the socket of a closed session would never get an agent.

When it has to be replaced, or there is none, the script tries `/var/run/com.apple.launchd.*/Listeners` and `/private/tmp/com.apple.launchd.*/Listeners`, and takes the first of the user's own for which `ssh-add -l` ends with 0 or 1 within `AGENT_SECONDS`. Exit 1 is an agent with no keys, which is right for a pane: ssh can add the key on its first use. This differs from `sshAgent()`, which needs keys at once for a fetch nobody watches.

The two search the same folders, kept in one exported constant. Reading the path from `launchctl print` was discarded: its output is not meant to be parsed.

### D5. The readings check a running server once per server pid

`HostMonitor.poll()` already reads `serverPid`. When it differs from the last one checked, the hub runs the check in the background and sets what is missing with one `exec.run()`. The pid is noted before the check starts, so two polls never run it twice, and dropped when SSH could not reach the machine (exit 255), so the next poll tries again. A check that runs out of time counts as done: repeated on every poll, it would hold a connection and fill the log for ever, and opening a space checks again anyway. The poll does not wait for it.

Checking on every poll was discarded: it adds an SSH call per second and would undo what the owner removes on purpose.

### D6. A failed check never stops the space

The check has a timeout of its own (8 seconds, above what two silent agents take). On any error the space opens with the plain `new-session`, and the hub logs a `[tmux]` warning in Spanish without the values.

## Risks / Trade-offs

- [Opening a space makes one more SSH call] → It goes over the connection already open, and most machines have nothing missing, so nothing else runs.
- [macOS cannot be tested here] → The tests run the script against fake folders, `ssh-add` and `locale`; the owner checks it on a real Mac when the branch is tried on the hub.
- [A program reads `LC_CTYPE=C.UTF-8` and passes it over SSH to a machine that lacks it] → That machine falls back to its default, as it does today with no value.
- [`run()` gives `ssh` a default `LANG` and `shell()` does not, so where SSH passes `LANG` on, the server could get a locale the check did not see] → The hub then also sets an `LC_CTYPE` that is UTF-8, which changes nothing for the panes.
- [With no server running, an agent forwarded by the hub's SSH connection counts as valid and goes away with that connection] → It is how it works today, and the next space opened replaces the dead socket with macOS's own agent.
- [A server that starts or ends between the check and `new-session`] → One that starts meanwhile ignores the client's variables, and the first reading of it repairs it (D5). One that ends meanwhile is started again by a command that sets the variables over its `tmux.conf`, until that server ends.
- [A `tmux.conf` that sets a locale that is not UTF-8] → The server keeps it for the first space, and the first reading of that server repairs it (D5).
- [A path the owner chose that looks like a login session's, with a folder `ssh-…` and a file `agent.…` below it] → It is replaced while its agent is not listening. Such names are unlikely, and the pattern has to cover several versions of OpenSSH.
- [A path the owner chose whose agent never starts] → The panes have no agent, as the owner's configuration says; the hub does not replace it (D4).
- [Older tmux versions] → `set-environment -g` and command lists predate 3.2, the oldest the kit accepts. Only 3.8 is tested.

## Migration Plan

None. The hub repairs each running server the first time it reads it. Reverting the change leaves the variables set until that tmux server ends.
