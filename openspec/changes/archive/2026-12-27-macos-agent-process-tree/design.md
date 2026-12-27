# Design

## Context

See proposal.md for the motivation. `agent_gone` (`host-kit/lib.sh`) says whether the agent the kit marked a pane with has left. It asks `tree_runs`, which walks the pane's process tree with one `ps -p` and one `pgrep -P` per process. `state_of_pane` calls it on every refresh, and deletes the pane's state (`forget_pane`) when the answer is yes.

BSD's `pgrep`, the one of macOS, leaves out its own ancestors unless it gets `-a`; procps's, on Linux, leaves out only itself. `agy` starts the kit from its status line and its hooks, and Copilot CLI from its hooks. The pane's shell is above both, so `pgrep -P <shell>` does not list the agent, and the walk ends there.

The kit runs on the Bash 3.2 of macOS (no associative arrays) and on Linux, and already uses `ps` and `awk`.

## Goals / Non-Goals

**Goals:** the same answer from any process of the machine, and no more processes started than today.

**Non-Goals:** a cache of the process list between calls of the kit.

## Decisions

### D1. One listing of `ps` gives a pane's process tree

A new function of `lib.sh`, `process_tree <pid>`, prints the command line of each process of the tree of `<pid>`, one per line, each parent before its children. It takes them from one `ps -A` with the pid, the parent's pid and the command line, and `awk` walks it. `ps -A` lists every process on both systems. Each column goes in an `-o` of its own (`-o pid= -o ppid= -o args=`), because an empty header in a comma list is not read the same by every `ps`; `-ww` keeps the lines whole. `awk` runs with `LC_ALL=C`: macOS's stops at a command line of any process that is not valid UTF-8.

One listing is also a picture of a single moment: with a query per process, one that starts or ends during the walk can hide a branch.

Alternatives:

- `pgrep -a -P`: on Linux `-a` means «print the command line», so it needs a branch per system, and the Linux tests would not run the macOS one.
- `ps -A -o pid= -o ppid=` at each level: keeps the recursion, and lists every process once per process of the tree.

### D2. `tree_runs` and `copilot_session` read the same tree

Both walk the tree with the same loop today. Both read `process_tree` line by line, with their rule for a line unchanged: `tree_runs` compares the name of the first two words, and `copilot_session` takes the `--resume` of a process whose program is `copilot`. `copilot_session` runs from a tmux hook, which no agent starts, so it did not fail; it changes so the kit has one walk and not two.

### D3. The other `pgrep -P` stay

- `ssh_host_for_pid` looks for an `ssh` child of the pane. The kit's processes on this machine never descend from that `ssh`: what it starts runs on the other machine.
- `bounded` (`server/src/worktree-base.ts`) and `hooked` (`server/src/worktree-remove.ts`) ask for the children of a command from a watchdog that is that command's sibling, so none of those children is its ancestor.

### D4. The test runs the kit from inside the agent

`scripts/test-window-title.sh` calls the kit from outside the agent's tree, so it passes with the fault, also on a Mac. The new cases put in the pane an agent that itself runs the kit's status line or hook, as the real ones do. On Linux a `pgrep` placed first in the `PATH` leaves its ancestors out of the real one's answer, as macOS's does, so the cases fail there with the previous code. The rest of the kit and the processes are the real ones.

### D5. The whole test script runs on macOS

The fault only shows on macOS, and there `scripts/test-window-title.sh` stopped before the cases of D4, for causes of the script itself:

- **A fake agent is a copy of a program, not a link.** tmux on macOS names a pane's command after the file a link points to, so an `agy` linked to `sleep` is `sleep`. macOS also kills a copy of its own binaries (`/bin/bash`, `/bin/sleep`), so the copy is of the `bash` first in the `PATH`, which has to be one installed apart, as tmux is. When that copy does not start, the script says so at the beginning and stops, instead of failing case by case.
- **The test folder is used by its physical path**, as the host-kit standards already ask: `/tmp` is a link there.
- **A variable followed by a character that is not ASCII takes braces** (`${title}»`). In a UTF-8 locale, macOS's Bash takes the first byte of the character as part of the name, and `set -u` ends the script. The kit's scripts have the same fault in two error messages, fixed with it.
- **A command that fails does not end the script**: its cases run without `set -e`, the command counts as a failed check and the rest run.

What only shows on a Mac is found there: an agent on the owner's Mac runs the script and hands back what is left. `scripts/test-spaces.sh` does not finish there either, for causes of its own that are older than this change; it does not guard this fault and stays out.

Alternative: a separate issue. The owner asked for it here.

## Risks / Trade-offs

- [On a machine with many processes, listing them all costs more than asking for one] → It replaces two processes started per process of the tree by two in total. Task 3.5 measures both on Linux.
- [`ps` gives no answer] → The agent counts as gone, as today. A machine without `ps` already had that answer.
- [The diagnosis was not traced inside a real `agy`, and Copilot CLI was not tried on macOS] → Group 4 checks both on a real Mac before the human review.

## Migration Plan

The kit reaches each machine with the release that holds the change, through «Actualizar». A pane whose state was deleted gets it back at the agent's next event or repaint. Going back is checking out the previous tag.
