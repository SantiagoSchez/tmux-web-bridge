---
name: twb-orchestrate
description: Share out work among other AI agents or machines of the owner through twb (tmux-web-bridge), and follow them until they finish. Use when the owner asks for parts of a job to run in parallel, on other agents or on other machines ("in parallel", "orchestrate them", "share out the work", "launch agents", "en paralelo", "orquéstalos", "reparte el trabajo", "lanza agentes", "usa otras máquinas"), or names twb-orchestrate. Not for your own subagents inside this session.
---

<!-- Installed by the tmux-web-bridge kit. While this line is here, updates of the kit replace this file. -->

# Orchestrate agents through twb

You become an orchestrator by launching agents. There is no mode to turn on. The owner follows every agent you launch in twb.

Run the `twb-agent.sh` whose full path the sentence about twb at the start of your session gives: the path in double quotes, then the command in the form `help` shows, so that it runs without asking for permission. Below it is written as `twb-agent.sh`. Never use `ssh` or `tmux` to open an agent.

## Choose where

1. `twb-agent.sh machines '<folder>'` lists the machines that have the folder, the best one first, with their load and why one cannot take a launch now.
2. Launch with `launch auto '<folder>'` without asking where. When the owner names machines, launch on those only.
3. Ask the owner first, only when:
   - no machine that has the folder can start a task now,
   - the ones that can are heavily loaded (90 % or more of CPU or memory in use),
   - the work needs something that only some machines may have (a check in Safari needs the Mac: launch it there when you know which one that is, ask when you do not),
   - folders of that name belong to different repositories.

   Offer the machines with their tasks, CPU and memory use as `machines` prints them, the one you recommend first, and waiting in the queue as one more option.

## Launch

One launch per piece of work:

    twb-agent.sh launch auto 'shop' 'Login with passkeys' --worktree 'feature/42-login-with-passkeys' <<'TWB_MSG'
    ...the prompt...
    TWB_MSG

- The title and the names go in single quotes, so they hold no apostrophe. The title is the new agent's name in the panel, which shows up to 30 characters: sum up its task in it, and give each agent a different title.
- The new agent knows nothing of your conversation. Put in the prompt all it needs: the goal, the issue, what you found out, what not to touch, how to check it. At most 8000 characters, and no line may start with `[twb]`.
- End the prompt asking for a short report with the `reply` command it was given: what it did, the branch, the tests, what is left. twb only tells you that its turn ended, not what it did.
- For work on code, give each agent its own `--worktree`, named by the repository's branch convention with the issue number. Add `--base` when it does not start from the default branch, and `--agent` only when the owner asks for a particular one.
- A launch may wait for the owner's approval, or in the queue until the machine has room. Both are normal: do not launch it again.

Then tell the owner which piece went to which machine and why.

## Numbers

The panel's side list numbers every space and every agent or terminal in it, and the owner may name them by number: «el agente 4.3» is `send 4.3`, «el 4» is `send 4`, and «el espacio 3» is `launch --space 3 '<title>'`, with no machine to choose.

- Numbers follow the list and may move: use a number the owner just said at once, and never keep one for later (keep the agent's address).
- When the owner also gave a name, check in `list` that the number is that agent before you send.
- The answer says which machine, space and agent or folder it went to: check it is the one meant and tell the owner.

## Wait

End your turn. Do not ask `list` or `status` in a loop: twb writes to you when there is news.

- A report from an agent: check what it says before you count the piece as done.
- "Your agent … finished its turn": its turn ended, the work may not be done. With no report, ask it with `send`.
- "Your launch N … rejected by the owner" or "removed from the queue": do not launch it again. Tell the owner.
- "… expired": nobody decided. Ask the owner whether to launch it again.
- "… not launched: <reason>": fix what is yours to fix and launch again, or tell the owner.
