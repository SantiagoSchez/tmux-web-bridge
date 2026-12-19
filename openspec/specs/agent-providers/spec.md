# agent-providers Specification

## Purpose

Which coding agent runs in each pane, and what the hub, the panel and the host kit do with it through that agent's provider: how it is recognised, its neutral states, the commands typed to start and resume it, the accounts kept for it, and the kit's options that carry it to the hub. Claude Code is the only agent so far.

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

The command the hub types to start an agent («Nuevo espacio» on a folder, a task, «Nuevo worktree», an automation, a scheduled message) and the one the panel copies and the kit types to resume it SHALL be built by that agent's provider, and for Claude Code SHALL be exactly the ones typed before this change.

#### Scenario: A space opened from a folder

- **GIVEN** machine `dev-box`, whose command for its folders is `claude`
- **WHEN** the owner opens «shop» from «Nuevo espacio» without skipping permissions
- **THEN** the hub types `claude --permission-mode auto` into the new space

#### Scenario: A task in a new worktree

- **GIVEN** machine `dev-box`, whose command for its folders is `claude`
- **WHEN** a task with the prompt «arregla el login» is launched skipping permissions in a new worktree `fix-login`
- **THEN** the hub types `claude --dangerously-skip-permissions --worktree fix-login` followed by the prompt as one quoted word, holding the instructions it adds today and «arregla el login», as before

#### Scenario: A command that is not an agent

- **GIVEN** machine `dev-box`, whose command for its folders is `nvim`
- **WHEN** the owner opens «shop» from «Nuevo espacio»
- **THEN** the hub types `nvim` as it is, and a task launched on `dev-box` types `claude` with its flags instead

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
