# agent-providers Specification

## Purpose

Which coding agent runs in each pane, and what the hub, the panel and the host kit do with it through that agent's provider: how it is recognised, its neutral states, the commands typed to start and resume it, the accounts kept for it, and the kit's options that carry it to the hub. The agents are Claude Code and Antigravity (`agy`).

## Requirements

### Requirement: A pane names the agent that runs in it

The hub SHALL give every pane the agent whose process runs in it, or none: Claude Code when tmux reports the command as `claude` or as a version-shaped title (`2.1.301`), which Claude Code sets as its process title. Dictation, the agent messages and the terminal's 📎 SHALL follow that agent only.

#### Scenario: Claude Code under its version title

- **GIVEN** pane `%3` of `dev-box`, whose command tmux reports as `2.1.301`
- **WHEN** the hub polls `dev-box`
- **THEN** pane `%3` runs Claude Code, the panel shows its command as `claude`, and its terminal offers the 📎

#### Scenario: A shell

- **GIVEN** pane `%4` of `dev-box`, whose command tmux reports as `zsh`, with no kit mark
- **WHEN** the hub polls `dev-box`
- **THEN** pane `%4` runs no agent: its terminal offers no 📎, a dictation into it is never submitted, and closing it from the panel copies no resume command

### Requirement: The kit marks the agent of a pane

The host kit SHALL mark each pane where an agent's hooks ran with that agent (`@agent`), alongside its state and session, and clear it with them. The panel SHALL treat a pane as its agent's when it closes or reloads it (the resume command it copies, the agent it reopens) when the agent's process runs there or when the kit marks it, since tmux reports the launching shell for an agent started from a shell without job control.

#### Scenario: Claude Code started from a shell without job control

- **GIVEN** a machine with this kit, and pane `%6` of `dev-box` running Claude Code started as `zsh -c 'claude'`, which tmux reports as `zsh`
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies Claude Code's resume command for pane `%6`, as before
- **AND** a dictation into pane `%6` is not submitted, as before

### Requirement: The waiting state is named for any agent

A pane whose agent waits with nothing for the owner to answer SHALL be in state `idle`, in the hub, the panel and the kit, shown with 🤖 as before. Whatever treated the former `claude` state as waiting (dictation, the agent messages, «Pendientes», the automations, the labels) SHALL treat `idle` the same way.

#### Scenario: Claude Code waits

- **GIVEN** Claude Code in pane `%3` of `dev-box` finished its turn and the owner looked at it
- **WHEN** the hub polls `dev-box`
- **THEN** pane `%3` is in state `idle` and its window shows 🤖

#### Scenario: A dictation to a waiting agent

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in state `idle`, and «Enviar al terminar» is on
- **WHEN** the owner dictates «revisa los tests» into it
- **THEN** the hub types the text and submits it, as it did for the former `claude` state

### Requirement: The commands typed for an agent do not change

The command the hub types, or runs from a file (see `agent-start`), to start an agent («Nuevo espacio» on a folder, a task, «Nuevo worktree», an automation, a scheduled message) and the one the panel copies and the kit types to resume it SHALL be built by that agent's provider, and for Claude Code SHALL be the ones this requirement's scenarios show.

#### Scenario: A space opened from a folder

- **GIVEN** machine `dev-box`, whose command for its folders is `claude`
- **WHEN** the owner opens «shop» from «Nuevo espacio» without skipping permissions
- **THEN** the hub types `claude --permission-mode auto` into the new space

#### Scenario: A task in a new worktree

- **GIVEN** machine `dev-box`, whose command for its folders is `claude`
- **WHEN** a task with the prompt «arregla el login» is launched skipping permissions in a new worktree `fix-login`
- **THEN** the window runs `claude --dangerously-skip-permissions --worktree fix-login` followed by the prompt as one quoted word, holding the instructions it adds today and «arregla el login», as before

#### Scenario: A command that is not an agent

- **GIVEN** machine `dev-box`, whose command for its folders is `nvim`
- **WHEN** the owner opens «shop» from «Nuevo espacio»
- **THEN** the hub types `nvim` as it is, and a task launched on `dev-box` runs `claude` with its flags instead

#### Scenario: Resuming a session

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in `/home/dev/shop` with session `abc-123`
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && claude --resume abc-123`

#### Scenario: Resuming without a session id

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in `/home/dev/shop` and the hub has no session id for it
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && claude --continue`

### Requirement: The hub keeps each agent's accounts apart

Every account the hub keeps SHALL belong to one agent, kept with that agent's other accounts and with which account each machine's agent uses. Claude Code's accounts SHALL stay where and as the previous version kept them, with no migration, so a hub of the previous version started on the same data finds them, logins renewed meanwhile included.

#### Scenario: The first start of this version

- **GIVEN** the data of a hub of the previous version, with accounts «personal» and «trabajo», machine `dev-box` on «personal» and machine `mac` on «trabajo»
- **WHEN** the hub of this change starts on it
- **THEN** «personal» and «trabajo» are Claude Code accounts with all their logins, `dev-box` uses «personal» and `mac` uses «trabajo», and Ajustes › Claude Code shows them as before

#### Scenario: Back to the previous version

- **GIVEN** the hub of this change ran for a while and renewed the logins of «personal»
- **WHEN** the owner deploys the previous version of the hub on the same data
- **THEN** it shows «personal» and «trabajo» with the renewed logins, and `dev-box` and `mac` on their accounts

#### Scenario: Switching with this version

- **GIVEN** machine `dev-box` uses «personal»
- **WHEN** the owner switches `dev-box` to «trabajo», or the automatic switch does
- **THEN** `dev-box`'s Claude Code goes to «trabajo», as before

### Requirement: The kit publishes an agent's pane data under agent names

The host kit SHALL publish the session id, the working folder and the account of the agent in a pane, and the usage limits of its statusline, in tmux options named for an agent, not for Claude (`@agent_session`, `@agent_cwd`, `@agent_account`, `@agent_rate_limits`), and SHALL read the hub's limits setting from `@agent_limits_in_status`. The hub SHALL read only those names.

#### Scenario: Claude Code starts in a pane

- **GIVEN** a machine with this kit
- **WHEN** Claude Code starts session `abc-123` in pane `%3`, working in `/home/dev/shop`
- **THEN** pane `%3` holds `@agent` `claude`, `@agent_session` `abc-123` and `@agent_cwd` `/home/dev/shop`, and no `@claude_session` or `@claude_cwd`

#### Scenario: The hub turns the statusline's limits off

- **GIVEN** a machine with this kit, and the owner turns the limits off in Claude Code's status line
- **WHEN** the hub polls the machine
- **THEN** the hub sets `@agent_limits_in_status` to `1`, and the statusline leaves the limits out

### Requirement: Updating the kit keeps the agents that are running

When this kit loads on a machine the previous kit marked, it SHALL move the `@claude_` options of the panes and of the server to their `@agent_` names, merging the usage limits account by account with those published meanwhile, mark each moved pane with Claude Code, and turn the former `claude` state into `idle`, so a Claude Code running through the update keeps its session, folder, account, limits and 🤖.

#### Scenario: Claude Code runs through the update

- **GIVEN** pane `%3` of `dev-box` runs Claude Code with session `abc-123` in the worktree `fix-login`, marked by the previous kit, waiting with 🤖
- **WHEN** the owner updates `dev-box`'s kit from the panel
- **THEN** pane `%3` shows 🤖 in state `idle`, its folder is still the worktree `fix-login`, its account and the machine's usage limits still show, and closing it from the panel copies `claude --resume abc-123`
- **AND** no `@claude_` option is left in the machine's tmux

#### Scenario: Loading the kit again

- **GIVEN** a machine whose panes this kit already migrated
- **WHEN** tmux loads the kit again
- **THEN** no pane option or state file changes

#### Scenario: Claude Code repaints its statusline during the update

- **GIVEN** machine `dev-box`, whose previous kit holds usage limits for the accounts «personal» and «trabajo», and whose Claude Code on «personal» repaints its statusline after the kit is checked out and before it loads
- **WHEN** the kit loads
- **THEN** the panel shows `dev-box`'s limits for «personal», from that repaint, and for «trabajo»

### Requirement: A machine can go back to the previous kit

The files the kit keeps for each pane and for tmux-resurrect SHALL stay readable by the previous kit, so a machine whose kit goes back to it resumes its panes' conversations as before. The hub SHALL ignore the agent options this kit left on that machine, which the previous kit never clears.

#### Scenario: Back to the previous kit

- **GIVEN** pane `%3` of `dev-box` runs Claude Code with session `abc-123`, marked by this kit, and tmux-resurrect saved the spaces
- **WHEN** `dev-box`'s kit goes back to the previous version and the owner reloads the pane from tmux, or tmux-resurrect restores the spaces
- **THEN** the previous kit resumes it with `claude --resume abc-123`

#### Scenario: The hub after the kit went back

- **GIVEN** pane `%3` of `dev-box` ran Claude Code in the worktree `fix-login` with this kit, and `dev-box`'s kit went back to the previous version
- **WHEN** Claude Code exits and pane `%3` is left at its shell in `/home/dev/shop`
- **THEN** the panel shows pane `%3`'s folder as `/home/dev/shop`, and no session id, account or usage limits that this kit published

### Requirement: A machine on the previous kit keeps its states

A machine whose kit predates this change SHALL keep showing its panes' states, which come from their marks. Until its kit is updated, the hub SHALL show no Claude session id, Claude folder, account or statusline limits from it: resume SHALL fall back to `--continue`, a pane's folder to the one tmux reports, and a pane tmux reports as a shell SHALL get no resume command and no answer buttons in its pushes.

#### Scenario: A machine not updated yet

- **GIVEN** machine `mac` runs the previous kit, and Claude Code in its pane `%2`, started from `/home/dev/shop`, asks a question in the worktree `fix-login`
- **WHEN** the hub of this change polls `mac`
- **THEN** pane `%2` shows 🙋, its folder is the one tmux reports, and closing it from the panel copies `cd /home/dev/shop && claude --continue`

#### Scenario: The owner updates it

- **GIVEN** machine `mac` runs the previous kit and the panel shows its update banner
- **WHEN** the owner updates the kits from the banner
- **THEN** `mac`'s session ids, folders, account and limits show again

### Requirement: The resurrect restore resumes each pane's agent

When tmux-resurrect saves the spaces, the kit SHALL record, for each pane with a session id, its agent with the session. When it restores them, it SHALL resume each pane with its agent's resume command. A save file of the previous kit, which holds only Claude Code's panes, SHALL be restored as Claude Code.

#### Scenario: A save of this kit

- **GIVEN** pane 0 of window 1 of «shop» runs Claude Code with session `abc-123`, and tmux-resurrect saves
- **WHEN** tmux-resurrect restores the spaces
- **THEN** that pane gets `claude --resume abc-123` typed, in the session's folder

#### Scenario: A save of the previous kit

- **GIVEN** a save file of the previous kit with session `abc-123` for pane 0 of window 1 of «shop»
- **WHEN** tmux-resurrect restores the spaces with this kit
- **THEN** that pane gets `claude --resume abc-123` typed, as before

### Requirement: A pane running agy is Antigravity's

The hub SHALL give a pane whose command tmux reports as `agy` the agent Antigravity, and the panel SHALL name it «Antigravity» where it names a pane's agent. Dictation, the agent messages and the terminal's 📎 SHALL work in it as in a Claude Code pane.

#### Scenario: An agy pane

- **GIVEN** pane `%4` of `dev-box`, whose command tmux reports as `agy`
- **WHEN** the hub polls `dev-box`
- **THEN** pane `%4` runs Antigravity, and its terminal offers the 📎

#### Scenario: The 📎 in an agy pane

- **GIVEN** pane `%4` of `dev-box` runs `agy` waiting
- **WHEN** the owner uploads an image with the terminal's 📎
- **THEN** its path is pasted into `agy`'s input box and `agy` shows it as a pending attachment

### Requirement: The kit records agy's conversation and folder

The kit SHALL mark a pane where `agy` runs with the agent `agy`, its conversation id and its folder as soon as `agy` draws its status line, also when the conversation is resumed, and clear them, with the pane's state, within a few seconds of `agy` exiting, whatever process tmux reports in the pane. While the mark is on the pane, the hub SHALL take it as Antigravity's, also when tmux reports the shell that launched `agy`.

#### Scenario: A resumed conversation

- **GIVEN** pane `%4` of `dev-box` where the owner runs `agy --conversation abc-123` in `/home/dev/shop`
- **WHEN** `agy` draws its status line
- **THEN** the hub reads pane `%4` as Antigravity's, with session `abc-123` and folder `/home/dev/shop`

#### Scenario: agy exits

- **GIVEN** pane `%4` of `dev-box` is marked as Antigravity's, with session `abc-123`, folder `/home/dev/shop` and a done state
- **WHEN** `agy` exits and the pane runs the owner's shell in `/home/dev/other`
- **THEN** within a few seconds the pane has no mark, no state, no session and no folder of `agy`, without any other event in tmux
- **AND** the hub reads pane `%4` as a shell in `/home/dev/other`

#### Scenario: agy under a shell without job control

- **GIVEN** the owner runs `sh -c 'agy; true'` in pane `%4`, so tmux reports `sh` as the pane's command
- **WHEN** `agy` asks a question in that pane
- **THEN** the hub reads pane `%4` as Antigravity's, with the question's state, and its notice offers the options as buttons

#### Scenario: Reloading after agy exited

- **GIVEN** `agy` ran in pane `%4` with conversation `abc-123` and has exited, and the kit has not cleared the mark yet
- **WHEN** the owner reloads the window, closes it with the kit's shortcut, or tmux-resurrect saves
- **THEN** the kit does not resume `abc-123` in `%4`, the close popup does not count it as an open Antigravity, and the save keeps no `agy` line for `%4`

### Requirement: agy is resumed with its conversation

The command the panel copies when it closes an `agy` pane, the one it reopens when it reloads the window, and the one the kit types when tmux-resurrect restores the pane SHALL resume the pane's conversation in its folder: `cd <folder> && agy --conversation <id>`, or `cd <folder> && agy -c` when the hub has no conversation id. Reloading the window SHALL add the permission mode the owner chose, `--mode auto` or `--dangerously-skip-permissions`, as it does for Claude Code.

#### Scenario: Closing an agy window

- **GIVEN** pane `%4` of `dev-box` runs `agy` in `/home/dev/shop` with conversation `abc-123`
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && agy --conversation abc-123`

#### Scenario: Without a conversation id

- **GIVEN** pane `%4` of `dev-box` runs `agy` in `/home/dev/shop` and the hub has no conversation id for it
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && agy -c`

#### Scenario: Reloading an agy window

- **GIVEN** pane `%4` of `dev-box` runs `agy` with conversation `abc-123`
- **WHEN** the owner reloads the window from the panel without skipping permissions
- **THEN** the pane is reopened with `agy --mode auto --conversation abc-123` in its folder

#### Scenario: Reloading an agy window skipping permissions

- **GIVEN** pane `%4` of `dev-box` runs `agy` with conversation `abc-123`
- **WHEN** the owner reloads the window from the panel with «Saltarse los permisos» ticked
- **THEN** the pane is reopened with `agy --dangerously-skip-permissions --conversation abc-123` in its folder

#### Scenario: The reload dialog offers the permissions for agy

- **GIVEN** window «api» holds an `agy` pane and no Claude Code pane
- **WHEN** the owner asks the panel to reload window «api»
- **THEN** the dialog offers «Saltarse los permisos»

#### Scenario: tmux-resurrect

- **GIVEN** pane 0 of window 1 of «shop» runs `agy` with conversation `abc-123`, and tmux-resurrect saves
- **WHEN** tmux-resurrect restores the spaces
- **THEN** that pane gets `agy --conversation abc-123` typed, in the conversation's folder

### Requirement: The close and reload texts name the pane's agent

The panel's close and reload dialogs, and the kit's close popup in tmux, SHALL name the agent of each pane they speak of, «Claude», «Antigravity» or «Copilot», and count the agents of every kind they will close.

#### Scenario: One agent of each

- **GIVEN** window «api» holds a Claude Code pane and an `agy` pane, each with a session
- **WHEN** the owner asks the panel to close window «api»
- **THEN** the dialog says the window has a Claude and an Antigravity open, and that closing copies the commands to resume them

#### Scenario: Only Claude Code

- **GIVEN** window «api» holds one Claude Code pane with a session
- **WHEN** the owner asks the panel to close window «api»
- **THEN** the dialog says the window has a Claude open, as before

#### Scenario: A Copilot CLI pane

- **GIVEN** window «api» holds a Claude Code pane and a Copilot CLI pane, each with a session
- **WHEN** the owner asks the panel to close window «api», or presses the kit's close key in tmux
- **THEN** the text says the window has a Claude and a Copilot open

### Requirement: agy's input box is read from its screen

The hub SHALL find `agy`'s input box as the row starting with `>` between two horizontal rules at the bottom of the pane, count it empty when it holds only `agy`'s grey mode hint, and empty it with the same keys as Claude Code's. A line `📎 … media attached` right above the box SHALL count as an attachment the box holds.

#### Scenario: An empty box with the mode hint

- **GIVEN** an `agy` pane waiting, whose input box shows only its grey mode hint
- **WHEN** the hub checks whether the box is empty to deliver a message
- **THEN** it counts the box as empty

#### Scenario: A pending attachment

- **GIVEN** an `agy` pane whose screen shows `▸ 📎 1 media attached (file, 75 B, image/png)` right above its input box
- **WHEN** the hub checks whether the box holds an attachment
- **THEN** it says the box holds one

### Requirement: The kit wires agy only where it is installed

When `agy` is installed, installing or updating the kit SHALL write an entry named `tmux-web-bridge` into `agy`'s `hooks.json`, replacing an earlier one whole, and point `statusLine` in `agy`'s `settings.json` at the kit, each file backed up before it changes and left untouched when nothing changes. Other entries and settings SHALL stay as they were. Without `agy`, the kit SHALL create nothing of it. Uninstalling SHALL remove the entry and a `statusLine` that points at the kit.

#### Scenario: A machine with agy

- **GIVEN** a machine with `agy`, whose `hooks.json` holds an entry `other` of the owner's
- **WHEN** the kit is installed
- **THEN** `hooks.json` holds `other` and `tmux-web-bridge`, `settings.json` points `statusLine` at the kit, and both have a backup

#### Scenario: Installing again

- **GIVEN** a machine where the kit already wired `agy`
- **WHEN** the kit is installed again
- **THEN** neither file changes and no backup is written

#### Scenario: A machine without agy

- **GIVEN** a machine where `agy` is not installed and `~/.gemini` does not exist
- **WHEN** the kit is installed
- **THEN** `~/.gemini` still does not exist

#### Scenario: Uninstalling

- **GIVEN** a machine where the kit wired `agy`, and an entry `other` of the owner's
- **WHEN** the owner uninstalls the kit from the panel
- **THEN** `hooks.json` holds only `other`, and `settings.json` has no `statusLine` pointing at the kit

### Requirement: A Claude Code pane works as before next to agy

Everything the hub, the panel and the kit do for a Claude Code pane SHALL stay as it was on a machine that also runs `agy`.

#### Scenario: Both agents on one machine

- **GIVEN** machine `dev-box` with a Claude Code pane and an `agy` pane, and the kit wiring both
- **WHEN** the Claude Code pane asks a question, finishes, and is closed from the panel
- **THEN** its states, notices and resume command are the ones Claude Code got before this change

### Requirement: agy is launched with its prompt and permission mode

The line that starts `agy` SHALL be its command followed by `--mode auto`, or `--dangerously-skip-permissions` when the launch skips permissions, and, with a prompt, `-i` and the prompt as one shell-quoted word. With a folder the hub prepared, the line SHALL start with `cd <folder> &&`. It SHALL never carry `--worktree`.

#### Scenario: A task with a prompt

- **GIVEN** a task with the prompt «arregla el login» launched with Antigravity without a worktree
- **WHEN** its window runs its line
- **THEN** it is `agy --mode auto -i` followed by the prompt and the instructions the task adds, as one quoted word

#### Scenario: A prompt the shell must not read

- **GIVEN** a task with the prompt «borra $HOME y `ls`» launched with Antigravity
- **WHEN** its window runs its line
- **THEN** the prompt reaches `agy` as written, with nothing expanded by the shell

#### Scenario: In a worktree the hub created

- **GIVEN** a task with the prompt «arregla el login» launched with Antigravity in a new worktree `fix-login`, in a repository without a worktree hook
- **WHEN** the hub has created the worktree in `/home/dev/shop/.claude/worktrees/fix-login`
- **THEN** its window runs `cd /home/dev/shop/.claude/worktrees/fix-login && agy --mode auto -i` followed by the prompt

### Requirement: A command that starts agy is Antigravity's

A typed command whose program is `agy`, by name or by path, with or without options, SHALL count as starting Antigravity, and the hub SHALL add the permission mode and the prompt to it as it does to `claude`.

#### Scenario: A machine command with options

- **GIVEN** `dev-box`, whose «Comando al abrir» is `/usr/local/bin/agy --model fast`
- **WHEN** the owner opens folder «shop» from «Nuevo espacio» without skipping permissions
- **THEN** the hub types `/usr/local/bin/agy --model fast --mode auto`

#### Scenario: A command that only contains agy

- **GIVEN** `dev-box`, whose «Comando al abrir» is `agyfetch`
- **WHEN** the owner opens folder «shop» from «Nuevo espacio»
- **THEN** the hub types `agyfetch` as it is

### Requirement: The kit publishes agy's account and quota

From agy's statusline, the host kit SHALL publish the pane's account as `@agent_account` (agy's email) and, in the global option `@agent_quota`, the four quota buckets of that email and its plan with the time it read them, keeping other emails' entries for a week. The hub SHALL read `@agent_quota` only from machines whose kit is of this change's version or later.

#### Scenario: agy reports its quota

- **GIVEN** a machine with this kit, and agy in pane `%4` reports the email of «personal», 98 % of its Gemini 5-hour bucket left and its reset time
- **WHEN** its statusline runs
- **THEN** pane `%4` holds `@agent_account` with that email, and `@agent_quota` holds an entry for that email with the four buckets, their reset times, the plan agy reports and the time of the reading

#### Scenario: Two accounts on one machine

- **GIVEN** `@agent_quota` holds an entry for «personal» from an hour ago
- **WHEN** an agy on «trabajo» reports its quota on the same machine
- **THEN** `@agent_quota` holds the entries of both emails

#### Scenario: A machine with an older kit

- **GIVEN** a machine whose kit is older than this change's
- **WHEN** the hub polls it
- **THEN** the hub reads no agy quota from it, and the Gemini rows keep the hub's own readings

### Requirement: A pane running copilot is Copilot CLI's

The hub and the kit SHALL take as Copilot CLI's a pane whose command tmux reports as `copilot`, and one whose command it reports as `node` while the pane's title is «GitHub Copilot» or ends in « - GitHub Copilot», the title Copilot CLI sets. The panel SHALL name it «GitHub Copilot CLI» where it names a pane's agent, and show `copilot` as its command. Dictation, the agent messages and the terminal's 📎 SHALL work in it as in a Claude Code pane.

#### Scenario: Started by hand

- **GIVEN** a shell in pane `%6` of `dev-box`
- **WHEN** the owner types `copilot` there, tmux reports `node`, and the title turns to «GitHub Copilot»
- **THEN** the hub gives pane `%6` the agent `copilot`

#### Scenario: A session with a name

- **GIVEN** a pane that tmux reports as `node` with the title «Fix the login - GitHub Copilot»
- **WHEN** the hub reads the machine's panes
- **THEN** the pane's agent is `copilot`

#### Scenario: Another node program

- **GIVEN** a pane that tmux reports as `node` with the title «dev server»
- **WHEN** the hub reads the machine's panes
- **THEN** the pane has no agent

### Requirement: The kit marks a Copilot CLI pane from its start

The kit SHALL mark a pane with the agent `copilot` and the idle state (🤖) as soon as Copilot CLI sets its title there, before any message, and SHALL record its session and folder when its session starts. It SHALL clear the mark, the state and the session within a few seconds of Copilot CLI exiting, also when it exits without having had a message. A change of title in any other pane SHALL change nothing.

#### Scenario: Just opened

- **GIVEN** a machine with the kit's hooks for Copilot CLI
- **WHEN** the owner starts `copilot` in a pane and sends nothing
- **THEN** the pane shows 🤖 and the panel lists it as a Copilot CLI pane

#### Scenario: The first message

- **GIVEN** a Copilot CLI pane with no message yet
- **WHEN** the owner sends the first message
- **THEN** the kit records the session id and the folder Copilot CLI reports

#### Scenario: Closed without a message

- **GIVEN** a Copilot CLI pane in state idle with no message yet
- **WHEN** the owner presses Ctrl+C twice and the shell comes back
- **THEN** the pane has no agent, no state and no session

#### Scenario: A shell that titles its pane

- **GIVEN** a shell that sets the pane's title at every prompt
- **WHEN** it shows a new prompt
- **THEN** the pane keeps no state, and the kit does not wait for its lock

### Requirement: copilot is resumed with its session

The command the panel copies when it closes a Copilot CLI pane, the one it reopens when it reloads the window, and the one the kit types when tmux-resurrect restores the pane SHALL resume the pane's session in its folder with `--resume=<id>`, or the folder's latest with `--continue` when no session is known. The kit SHALL know the session of a Copilot CLI resumed with `--resume=<id>` from its start, before any message.

#### Scenario: Reloading twice without a message

- **GIVEN** a Copilot CLI pane just reloaded on session `abc`, with no message since
- **WHEN** the owner reloads the window again, or closes it
- **THEN** the command resumes session `abc`, not the latest of the folder

#### Scenario: Resumed by hand

- **GIVEN** a shell where the owner types `copilot --resume=<id>`
- **WHEN** Copilot CLI sets its title
- **THEN** the kit records `<id>` as the pane's session

#### Scenario: No session known

- **GIVEN** a Copilot CLI pane with no message yet, started without `--resume`
- **WHEN** the owner closes it from the panel
- **THEN** the command copied is `cd <folder> &&` followed by `copilot --continue`

### Requirement: A reload closes copilot before it opens it again

Before it reopens a Copilot CLI pane, the kit SHALL let Copilot CLI close by itself, so the resumed session does not ask whether it is in use. The pane SHALL stay open while it does, also when Copilot CLI is the pane's own command. The new line SHALL add `--yolo`, with `COPILOT_ALLOW_ALL=true` in its environment, when the owner chose to skip permissions, and nothing for the automatic mode, which Copilot CLI does not have.

#### Scenario: Reloading the window

- **GIVEN** a Copilot CLI pane whose session `abc` is known
- **WHEN** the owner reloads the window from the panel
- **THEN** Copilot CLI closes and opens again in the pane's folder on session `abc`, without asking whether the session is in use

#### Scenario: Reloading a Copilot CLI under a shell without job control

- **GIVEN** a pane opened with `tmux new-window 'copilot; exec bash'`, for which tmux reports `bash`
- **WHEN** the owner reloads the window
- **THEN** the kit waits for Copilot CLI to close before it opens it again

#### Scenario: Reloading a pane whose own command is Copilot CLI

- **GIVEN** a pane opened with `tmux new-window copilot`, with no shell under it, whose session `abc` is known
- **WHEN** the owner reloads the window
- **THEN** the pane stays open and Copilot CLI opens again in it on session `abc`

#### Scenario: Reloading without permissions

- **GIVEN** a Copilot CLI pane whose session `abc` is known
- **WHEN** the owner reloads the window choosing to skip permissions
- **THEN** Copilot CLI opens again on session `abc` with every permission allowed

### Requirement: copilot is launched with its prompt and permission mode

The line that starts Copilot CLI SHALL be its command, with `COPILOT_ALLOW_ALL=true` and `--yolo` when the launch skips permissions and, with a prompt, `-i` and the prompt as one shell-quoted word. Without skipping permissions Copilot CLI SHALL start in its own mode, which asks. With a folder the hub prepared, the line SHALL start with `cd <folder> &&`, and it SHALL never carry `--worktree`.

#### Scenario: A task with a prompt

- **GIVEN** a machine whose «Comando al abrir» is `copilot`
- **WHEN** the owner launches a task with the prompt «arregla el login»
- **THEN** its window runs `NODE_OPTIONS=--title=copilot copilot -i 'arregla el login'`

#### Scenario: Skipping permissions

- **GIVEN** a folder where Copilot CLI has never run
- **WHEN** the owner launches a task there with «Saltarse los permisos»
- **THEN** the line carries `COPILOT_ALLOW_ALL=true` and `--yolo`, and Copilot CLI starts on the prompt without asking whether to trust the folder

### Requirement: The hub starts copilot under its own name

The line that starts Copilot CLI SHALL set `NODE_OPTIONS=--title=copilot`, so tmux reports its pane as `copilot` from the start, unless the command already sets `NODE_OPTIONS`.

#### Scenario: A plain command

- **GIVEN** a machine whose «Comando al abrir» is `copilot`
- **WHEN** the hub launches Copilot CLI there
- **THEN** tmux reports the pane's command as `copilot`

#### Scenario: A command with its own NODE_OPTIONS

- **GIVEN** a machine whose «Comando al abrir» is `NODE_OPTIONS=--max-old-space-size=4096 copilot`
- **WHEN** the hub launches Copilot CLI there
- **THEN** the line keeps the command's `NODE_OPTIONS` and sets no other

### Requirement: A command that starts copilot is Copilot CLI's

A typed command whose program is `copilot`, by name or by path, with or without options and with or without environment assignments before it, SHALL count as starting Copilot CLI, and the hub SHALL add the permission mode and the prompt to it as it does to `claude`.

#### Scenario: By path, with a model

- **GIVEN** the command `~/.local/bin/copilot --model gpt-5`
- **WHEN** the hub launches it with a prompt
- **THEN** it takes the command as Copilot CLI's and adds `-i` and the prompt after its options

### Requirement: copilot's input box is read from its screen

The hub SHALL find Copilot CLI's input box as the rows between the last two horizontal rules of the pane when the first of them starts with `❯`, or with `!` in its shell mode, and empty it with the same keys as Claude Code's. A permission and a question SHALL not count as an input box. An image or a long paste written in the box, `[image: …]` or `[Paste #n - …]`, SHALL count as an attachment the box holds.

#### Scenario: An empty box

- **GIVEN** Copilot CLI waiting with nothing typed
- **WHEN** the hub reads the pane's screen
- **THEN** it reads the box as empty

#### Scenario: A long paste in the box

- **GIVEN** Copilot CLI waiting with `[Paste #1 - 40 lines]` in its box
- **WHEN** the hub reads the pane's screen
- **THEN** it reads the box as holding an attachment

#### Scenario: A permission on screen

- **GIVEN** Copilot CLI asking to run a command
- **WHEN** the hub reads the pane's screen
- **THEN** it finds no input box

### Requirement: The kit wires Copilot CLI only where it is installed

When Copilot CLI is installed, installing or updating the kit SHALL write its hooks as a file of its own, `hooks/tmux-web-bridge.json`, in Copilot CLI's folder (`$COPILOT_HOME`, else `~/.copilot`), and SHALL touch nothing else there but its skill `twb-orchestrate`. Without Copilot CLI, or when the owner told the kit to leave the agents alone, the kit SHALL create nothing of it. Uninstalling SHALL remove that file, unless it is shared through the owner's dotfiles.

#### Scenario: A machine with Copilot CLI

- **GIVEN** a machine with `copilot` on the PATH and hooks of the owner's in `~/.copilot/hooks`
- **WHEN** the kit is installed or updated
- **THEN** `~/.copilot/hooks/tmux-web-bridge.json` holds the kit's hooks and the owner's files are unchanged

#### Scenario: A machine without Copilot CLI

- **GIVEN** a machine with no `copilot` and no `~/.copilot`
- **WHEN** the kit is installed or updated
- **THEN** no `~/.copilot` is created

#### Scenario: Uninstalling

- **GIVEN** a machine with the kit's hooks for Copilot CLI
- **WHEN** the owner uninstalls the kit from the panel
- **THEN** `tmux-web-bridge.json` is gone and the owner's other hooks stay

#### Scenario: The kit's skill

- **GIVEN** a machine with Copilot CLI and skills of the owner's
- **WHEN** the kit is installed
- **THEN** Copilot CLI's folder has the kit's hooks file and its skill `twb-orchestrate`, and the owner's skills are unchanged

### Requirement: The kit finds Copilot CLI's folder as its panes do

The kit SHALL take `COPILOT_HOME` from its own environment or, when the hub runs it, from the machine's tmux server. It SHALL remember a folder that is not `~/.copilot`, use it in later updates that do not have the variable, and remove its hooks file and its skill from it when it is uninstalled.

#### Scenario: A machine with COPILOT_HOME

- **GIVEN** a machine whose tmux server has `COPILOT_HOME=~/work/copilot`
- **WHEN** the owner installs the kit from the panel, and later uninstalls it
- **THEN** the hooks go to `~/work/copilot/hooks/tmux-web-bridge.json`, and that file is gone after the uninstall

#### Scenario: An update without the variable

- **GIVEN** a machine whose kit was installed with `COPILOT_HOME=~/work/copilot`
- **WHEN** a git hook updates the kit, with no `COPILOT_HOME` in its environment
- **THEN** the hooks in `~/work/copilot` are updated and `~/.copilot` is not created

### Requirement: The other agents work as before next to copilot

Everything the hub, the panel and the kit do for a Claude Code or an Antigravity pane SHALL stay as it was on a machine that also runs Copilot CLI.

#### Scenario: Three agents on one machine

- **GIVEN** machine `dev-box` with a Claude Code pane, an `agy` pane and a Copilot CLI pane, and the kit wiring the three
- **WHEN** the Claude Code pane and the `agy` pane ask a question, finish and are closed from the panel
- **THEN** their states, notices and resume commands are the ones they got before this change

### Requirement: A folder's name never runs when its pane is reloaded

Reloading a window SHALL start each pane's new shell in the folder the pane was in, whatever characters the folder's name has, and SHALL NOT run any part of that name, with the host kit or without it.

#### Scenario: A folder named like a tmux command

- **GIVEN** pane `%3` of `dev-box` runs a shell in a folder named `x#(touch marca)y`
- **WHEN** the owner reloads its window
- **THEN** the new shell starts in that folder
- **AND** no file `marca` is made

#### Scenario: A folder with an agent in it

- **GIVEN** pane `%3` runs Claude Code, with session `abc-123`, in a folder named `x#(touch marca)y`
- **WHEN** the owner reloads its window
- **THEN** Claude Code is resumed with session `abc-123` in that folder
- **AND** no file `marca` is made

#### Scenario: A machine without the kit

- **GIVEN** `dev-box` has no host kit and pane `%3` runs a shell in a folder named `x#(touch marca)y`
- **WHEN** the owner reloads its window from the panel
- **THEN** the new shell starts in that folder
- **AND** no file `marca` is made

#### Scenario: A folder whose name holds another pane's id

- **GIVEN** `dev-box` has no host kit, pane `%3` is in a folder whose name holds a new line, `%7` and a TAB, and pane `%7` of another window runs a program
- **WHEN** the owner reloads the window of `%3`
- **THEN** the new shell of `%3` starts in that folder
- **AND** the program of `%7` keeps running

#### Scenario: A folder whose name ends in a new line

- **GIVEN** pane `%3` runs a shell, or Claude Code with session `abc-123`, in a folder named `end` and a new line, beside another named `end`
- **WHEN** the owner reloads its window, with the host kit or without it
- **THEN** the new shell, or Claude Code with session `abc-123`, starts in the folder with the new line

#### Scenario: A new line followed by a blank or a style, without the kit

- **GIVEN** `dev-box` has no host kit and pane `%3` is in a folder whose name holds a new line followed by a space, a TAB or `#[x]`
- **WHEN** the owner reloads its window from the panel
- **THEN** the new shell starts in that folder

### Requirement: A folder's name never ends inside the resume command

The command that resumes an agent, run by a reload, copied when its window closes or typed after a restore, SHALL name the agent's whole folder as one quoted word and SHALL hold nothing else of the folder's name, control characters included.

#### Scenario: Reloading in a folder with a TAB in its name

- **GIVEN** pane `%3` runs Claude Code, with session `abc-123`, in a folder whose name is `a`, a TAB and `touch marca;`
- **WHEN** the owner reloads its window
- **THEN** Claude Code is resumed with session `abc-123` in that folder
- **AND** no file `marca` is made

#### Scenario: Closing from tmux in a folder with a TAB or a new line in its name

- **GIVEN** a pane runs Claude Code, with session `abc-123`, in a folder with a TAB or a new line in its name, at its end included
- **WHEN** the owner closes it with the kit's key and confirms
- **THEN** the command copied, pasted in a shell, enters that same folder and resumes session `abc-123`
- **AND** the popup counts one Claude open

#### Scenario: Copying the command from the panel for a folder with control characters

- **GIVEN** a pane runs Claude Code in a folder with an escape character and a carriage return in its name
- **WHEN** the owner closes its window from the panel
- **THEN** the command copied holds no control character
- **AND** pasted in a shell it enters that same folder

#### Scenario: An ordinary folder

- **GIVEN** a pane runs Claude Code in `/home/dev/shop` with session `abc-123`
- **WHEN** the owner closes its window from the panel
- **THEN** the command copied is `cd /home/dev/shop && claude --resume abc-123`, as before

### Requirement: Only a well-formed session id is resumed

The kit and the panel SHALL put an agent's session id in a command only when it is made of letters, digits, `.`, `_` and `-` and does not start with `-`. With any other id the agent SHALL be resumed as one with no session id.

#### Scenario: An id with other characters

- **GIVEN** the id kept for a Claude Code pane in `/home/dev/shop` is `abc;touch marca`
- **WHEN** the owner reloads its window, or closes it and pastes the command copied
- **THEN** the command is `claude --continue` in `/home/dev/shop`
- **AND** the panel's close dialog says that no session id is kept
- **AND** no file `marca` is made

### Requirement: The kit's close confirmation works on every tmux it admits

When the owner closes a pane, a window or a space with the kit's shortcuts and an agent is open inside, the kit SHALL ask for confirmation on every tmux version it admits (3.2 or later), say what is being closed, and close it only once the owner accepts. Closing SHALL NOT end the tmux server or any other space.

#### Scenario: Closing with an agent inside on tmux 3.2

- **GIVEN** a machine with tmux 3.2a, and the space «shop» with a Claude Code session open, next to another space
- **WHEN** the owner presses the kit's shortcut to close the space and answers `y`
- **THEN** the confirmation names the space «shop», «shop» closes, the command to resume the session is in tmux's buffer, and the other space stays open on the same server

#### Scenario: A pane and a window on tmux 3.2

- **GIVEN** a machine with tmux 3.2a, and a pane or a window with an agent open inside
- **WHEN** the owner closes it with the kit and answers `y`
- **THEN** the confirmation says what is being closed, only that pane or window closes, tmux shows the notice of the copied command, and the pane that stays shows no error of the kit

#### Scenario: The popup keeps its title

- **GIVEN** a machine with tmux 3.3 or later, and a window «api» with an agent open inside
- **WHEN** the owner closes it with the kit
- **THEN** the confirmation opens with the title «Cerrar el agente «api»», as before

#### Scenario: The owner does not accept

- **GIVEN** the confirmation of a space with an agent inside
- **WHEN** the owner answers `n`, presses any other key or closes the popup
- **THEN** nothing closes and nothing is copied

#### Scenario: A client smaller than the text

- **GIVEN** a client of 40 columns and 12 rows, on any tmux the kit admits
- **WHEN** the owner closes a space with an agent inside
- **THEN** the confirmation opens at the client's size, with the question in view

#### Scenario: The command does not name the client

- **GIVEN** two clients on the same server, the larger one connected first, and a space with an agent inside in view on the smaller one
- **WHEN** the owner types the kit's close command in the smaller one without naming the client, and answers `y`
- **THEN** the confirmation opens on that client at its size, and the space closes

### Requirement: Recording an agent's state never waits without end

A process of the kit that waits its turn to record a state SHALL end in bounded time, whatever happens to the server's state folder, and SHALL NOT make the agent's hook fail when it gives up.

#### Scenario: The state folder is deleted while a process waits

- **GIVEN** a process of the kit waiting for another one that is recording a state
- **WHEN** the server's state folder is deleted
- **THEN** the process creates the folder again, records its state and ends

#### Scenario: The state folder cannot be written

- **GIVEN** a state folder without write permission, with or without the mark of another process in it, or a file in the folder's place
- **WHEN** an agent's hook records a state
- **THEN** the process gives up in a few seconds with exit status 0 and leaves nothing running

#### Scenario: The turn never comes

- **GIVEN** a state folder that looks writable and a turn that never becomes free, as on a full disk
- **WHEN** an agent's hook records a state
- **THEN** the process gives up about 10 seconds later, however loaded the machine is, with exit status 0, and does not release another process's turn

#### Scenario: agy leaves while the state folder cannot be written

- **GIVEN** a pane whose `agy` has gone, and a state folder without write permission
- **WHEN** the folder can be written again
- **THEN** the kit takes the mark of `agy` off the pane

#### Scenario: A process that died without releasing its turn

- **GIVEN** the mark of a process that died while it recorded a state
- **WHEN** another process waits for its turn
- **THEN** it takes the turn after about two seconds and records its state, as before

### Requirement: A running agent keeps its mark whoever starts the kit

While `agy` or Copilot CLI runs in a pane, the kit SHALL keep the pane's mark, state, session and folder, on macOS as on Linux, also when the agent itself started the kit's process that checks whether it still runs (its status line or a hook).

#### Scenario: agy repaints its status line

- **GIVEN** `agy` runs in pane `%4` of `mac`, a Mac with the kit's hooks and status line for `agy`
- **WHEN** `agy` draws its status line, sends a message to the model and draws the line again several times
- **THEN** the pane keeps its mark, its session, its folder and the state of each moment, and the panel shows Antigravity's mascot in that state's pose

#### Scenario: A Copilot CLI turn with several hooks

- **GIVEN** Copilot CLI runs in pane `%6` of `mac`, a Mac with the kit's hooks for Copilot CLI
- **WHEN** the owner sends a message and Copilot CLI uses several tools and ends its turn, running the kit's hooks
- **THEN** the pane keeps its mark, its session, its folder and the state of each moment: working during the turn and finished at its end

#### Scenario: The agent exits after starting the kit

- **GIVEN** `agy` ran the kit from its status line in pane `%4` of `mac`, and the pane has its mark and state
- **WHEN** `agy` exits and the pane's shell comes back
- **THEN** within a few seconds the pane has no mark, state, session or folder of `agy`

### Requirement: The kit publishes the questions asked at once

While an agent waits for the answer to several questions asked at once, the host kit SHALL hold them in the pane's option `@agent_questions`: when they were asked and, in order, each one's text, name if any, options, whether it takes several and the answer the agent proposes, if any, with what the agent says of them all. It SHALL remove the option when the agent goes on, ends or leaves the pane. It SHALL leave the option unset for one question and for questions too long for a tmux option.

#### Scenario: Claude Code

- **GIVEN** a pane whose Claude Code asks three questions at once, the second one with several answers
- **WHEN** its hook runs
- **THEN** `@agent_questions` holds the three in order, with their options and the second one marked as taking several

#### Scenario: Antigravity

- **GIVEN** a pane whose `agy` asks two questions at once
- **WHEN** its hook runs
- **THEN** `@agent_questions` holds the two, with no name

#### Scenario: Copilot CLI

- **GIVEN** a pane whose Copilot CLI asks at once for a database, the extras of a report and its name, a text, saying «¿Cómo montamos el informe?»
- **WHEN** its hook runs
- **THEN** `@agent_questions` holds the three in order, the first two with their options as the screen shows them and the third with none, and what it says of them
- **AND** the notice says «¿Cómo montamos el informe?», as that of any question of Copilot CLI

#### Scenario: Copilot CLI proposes an answer

- **GIVEN** a pane whose Copilot CLI asks two questions at once, the first one with its second option as the default
- **WHEN** its hook runs
- **THEN** the first question of `@agent_questions` has that option as the one proposed, and the second has none

#### Scenario: Answered

- **GIVEN** a pane with `@agent_questions`
- **WHEN** the agent gets its answers and goes on
- **THEN** the pane has no `@agent_questions`

#### Scenario: One question

- **GIVEN** a pane whose Claude Code asks one question
- **WHEN** its hook runs
- **THEN** the pane has no `@agent_questions`, and the notice and the state of the pane are those of any question

#### Scenario: Too long

- **GIVEN** questions that take more than tmux admits in an option
- **WHEN** the hook runs
- **THEN** the pane has no `@agent_questions` and shows the question state

### Requirement: The kit says when a lone answer of Copilot CLI has no question

When Copilot CLI hands its model one answer to a form with several questions without saying which question it answers, the kit's hook SHALL add a note for the model to that result: how many questions the form had, that only one was answered and that Copilot CLI does not say which. It SHALL add nothing to any other result.

#### Scenario: One of three

- **GIVEN** a pane whose Copilot CLI asks at once for a database, a name and a number of copies
- **WHEN** the owner answers only the copies in the window, with 3
- **THEN** the model gets `User responded: 3` with a note that says that the form had 3 questions and that only one was answered

#### Scenario: A lone text that looks like a name

- **GIVEN** the same form, only the name answered, with «base=x»
- **WHEN** its hook runs
- **THEN** the model gets the note too

#### Scenario: Two of three

- **GIVEN** the same form, with the database and the copies answered
- **WHEN** its hook runs
- **THEN** the model gets `User responded: base=PostgreSQL, copias=3` and no note

#### Scenario: Nothing to name

- **GIVEN** a form with one question answered, or one with several questions sent with no answer, declined or cancelled
- **WHEN** its hook runs
- **THEN** the model gets no note

### Requirement: The end of a replaced agent leaves the new one's state

When the session of a Claude Code or a Copilot CLI that no longer runs in a pane ends after the agent that replaced it has started there, the kit SHALL keep the pane's mark, state, session and folder. The end of the session of the agent that runs in the pane, and the one of an agent that left with no other in its place, SHALL clear them. When the new agent has reported nothing yet, the old one's SHALL go too.

#### Scenario: A reloaded Claude Code whose old session ends late

- **GIVEN** pane `%6` of `dev-box` with Claude Code on session `abc`, reloaded with «Recargar agente», and the resumed Claude Code already started in it
- **WHEN** the end of the old Claude Code's session reaches the kit
- **THEN** the pane keeps its mark, idle, with session `abc` and the folder the new Claude Code reported
- **AND** a message another agent sends to it is delivered without anyone typing in the pane

#### Scenario: A Copilot CLI replaced in its pane

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI, run again there with `tmux respawn-pane -k`, and the kit has marked the pane for the new one
- **WHEN** the end of the old Copilot CLI's session reaches the kit
- **THEN** the pane keeps Copilot CLI's mark and its state

#### Scenario: The agent ends its own session

- **GIVEN** Claude Code runs in pane `%6` of `dev-box`, with its mark and state
- **WHEN** the owner leaves it with `/exit`
- **THEN** the pane has no mark, state, session or folder of Claude Code

#### Scenario: An agent is killed and only a shell takes its place

- **GIVEN** pane `%6` of `dev-box` with Claude Code, and its pane restarted with a shell and no agent
- **WHEN** the end of the old Claude Code's session reaches the kit
- **THEN** the pane has no mark, state, session or folder of Claude Code

### Requirement: A Copilot CLI that replaces an agent is marked before its first message

When the end of a replaced agent clears a pane where a Copilot CLI with its title runs, the kit SHALL mark the pane with it at once. `respawn-pane` keeps the title of the old agent: that title SHALL NOT mark another program as Copilot CLI, and a Copilot CLI marked by it SHALL get the session it was resumed with when it sets its own.

#### Scenario: A Copilot CLI replaced before its first message

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI busy on session `abc`, run again there with `tmux respawn-pane -k` and `--resume=def`, and no message sent to the new one
- **WHEN** the end of the old Copilot CLI's session reaches the kit, before or after the new one sets its title
- **THEN** the pane ends marked with Copilot CLI, idle, with session `def`

#### Scenario: The old Copilot CLI's title is still up while the new one opens

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI on session `abc`, run again there with `tmux respawn-pane -k` and `--resume=def`, whose program is still opening
- **WHEN** the end of the old Copilot CLI's session reaches the kit, and the new one sets its title later
- **THEN** the pane ends marked with Copilot CLI, idle, with session `def`

#### Scenario: Another program takes the place of a Copilot CLI

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI, run again there with `tmux respawn-pane -k` and a web server written in node, with the title «GitHub Copilot» still up
- **WHEN** the end of the old Copilot CLI's session reaches the kit
- **THEN** the pane has no mark, state or session
