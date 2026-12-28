# Design

## Context

`kitDirLines` of `server/src/kit.ts` writes the shell lines that find the kit's clone. It gets only the path of the machine's tmux and runs `"$t" show-options -gqv @twb_kit_dir`, without the socket arguments. Every other call goes through `TmuxExec`, which adds them. Two scripts use those lines: `checkScript`, for the check of a machine, and `kitVersionScript`, which `HostMonitor` runs when a machine has no panes to read the version from.

How that breaks the test of the issue: a `tmux` with no socket argument creates `$TMUX_TMPDIR/tmux-<uid>`, even when no server runs. In `terminal.test.ts`, `TMUX_TMPDIR` is the temporary folder. A script still running when the tests end creates that folder between the listing and the `rmdir` of `rmSync`, which then fails with `ENOTEMPTY`. A `tmux -S <path>` creates nothing there. Holding back only the calls with no `-S` until the cleanup reproduced the exact failure of the issue in one run of three; in 840 calls to tmux, those of this script were the only ones without `-S`.

## Goals / Non-Goals

**Goals:**

- One way to reach a machine's tmux server from a script: `TmuxExec.tmuxCommand`.

**Non-Goals:**

- Making the tests wait for every script a hub has in flight.

## Decisions

### D1. The kit scripts ask tmux through `tmuxFunction` and `tmuxCommand`

`kitDirLines` takes the machine's `tmuxCommand` (its tmux, `-u` and the socket arguments, quoted) and calls it with `tmuxFunction` of `exec.ts`, as the scripts of the accounts and of the tmux environment do. `kitVersionScript` needs nothing else. `checkScript` also gets the path of tmux, since it reports where tmux is and its version, which depend on no server.

Alternative: ask with `host.exec.run` first and give the folder to the script, as `hostKitDir` does. It costs a second SSH call at each check, so the script keeps asking.

### D2. The cleanup of the test keeps its retries

The fix is in the product, not in the test. The retries of `rmSync` stay for a tmux server that is still exiting and removes its socket. Only the comment changes, since a late reading of the hub no longer writes there.

Alternatives: more retries, or a wait before the cleanup. Both would hide the call to the wrong server.

## Risks / Trade-offs

- [A machine whose configuration names a socket had its kit found only through the default server] → `~/tmux-web-bridge` is still the fallback, where the hub installs the kit. The update and the installation already ask the machine's own server.
- [Another call without a socket added later brings the failure back] → the standards of the server layer already require `TmuxExec`; the question for the review goes into the standards of the layer that holds the bug.
