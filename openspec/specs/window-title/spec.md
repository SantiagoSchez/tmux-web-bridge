# window-title Specification

## Purpose

How a tmux window running Claude Code gets a short title from the first prompt of its session, so the list says what each window is doing, without ever replacing a name the owner or a task gave it.

## Requirements

### Requirement: The first prompt of a new session asks Claude to title its window

On a machine with the kit, the first prompt of a Claude Code session that started or was cleared inside tmux SHALL reach Claude with an instruction, in English, to rename its own window before anything else, with the command that does it, and then do what the prompt asks. The title SHALL be a summary of the prompt of 2 to 6 words, in the prompt's language, of at most 30 characters, cut at a whole word.

#### Scenario: A new session's first prompt

- **GIVEN** a window named «shop» by the kit, running a Claude Code session that has just started, with the setting on
- **WHEN** the owner sends «arregla el login en el móvil, que no guarda la sesión»
- **THEN** Claude receives the instruction to rename its window first, with a summary of 2 to 6 words in Spanish of at most 30 characters
- **AND** the window is marked as holding a generated title

#### Scenario: Only the first prompt carries the instruction

- **GIVEN** a session whose first prompt already carried the instruction
- **WHEN** the owner sends a second prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A session outside tmux

- **GIVEN** a Claude Code session started in a terminal outside tmux
- **WHEN** the owner sends its first prompt
- **THEN** Claude receives no instruction to rename

### Requirement: A resumed or compacted session gets no new title

A resumed session, and a session compacted after its first prompt, SHALL NOT receive the instruction on its next prompt. A session compacted before its first prompt SHALL still receive it with that first prompt. A prompt that is only a command, a single word starting with `/` and nothing after it, SHALL NOT count as the first prompt: the instruction goes with the next prompt that is not one.

#### Scenario: A resumed session

- **GIVEN** a session resumed with `claude --resume`
- **WHEN** the owner sends a prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A session compacted after its first prompt

- **GIVEN** a session whose first prompt carried the instruction, and that has then been compacted
- **WHEN** the owner sends a prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A session compacted before its first prompt

- **GIVEN** a session that has just started and is compacted before any prompt
- **WHEN** the owner sends its first prompt
- **THEN** Claude receives the instruction to rename

#### Scenario: A lone command first

- **GIVEN** a session that has just started
- **WHEN** the owner sends `/model`, and then «revisa los tests del parser»
- **THEN** `/model` carries no instruction, and «revisa los tests del parser» carries it

#### Scenario: A command with text is a prompt

- **GIVEN** a session that has just started
- **WHEN** the owner sends `/review revisa el parser`
- **THEN** Claude receives the instruction to rename

### Requirement: A name the owner or a task gave is never replaced

The instruction SHALL be given only for a window whose name is not pinned, or whose pinned name is a generated title. A name set by hand, and the launch name of a Trello or GitHub task, SHALL never get the instruction.

#### Scenario: A name set by hand

- **GIVEN** a window renamed by hand to «deploy»
- **WHEN** a new Claude Code session in it gets its first prompt
- **THEN** Claude receives no instruction to rename, and the window keeps «deploy»

#### Scenario: A task launched from GitHub

- **GIVEN** a window launched by the board for the issue 42, named «feat/42-arreglar-login-movil»
- **WHEN** its Claude Code session gets its first prompt
- **THEN** the kit adds no instruction to rename

### Requirement: A window the panel names when it opens it is titled too

A window the hub opens with a name of its own choosing SHALL be marked as holding a generated title from the start, so the first prompt of its new session gives it a title as for a window with no pinned name: the window of an automation run, of a scheduled message, of a worktree opened or created from the panel, and of a «Carpeta temporal» opened in a space. A name typed by the owner for a new window, and the window of a Trello or GitHub task, SHALL NOT be marked.

#### Scenario: An automation run

- **GIVEN** an automation named «Revisión diaria» that launches «revisa los PR abiertos y dime cuáles están bloqueados»
- **WHEN** it runs, and its Claude Code session gets that prompt
- **THEN** the window opens as «Revisión diaria», and Claude receives the instruction to rename it

#### Scenario: A worktree opened from the panel

- **GIVEN** an existing worktree «feat-login» opened from «Nuevo espacio»
- **WHEN** the owner sends the first prompt of its Claude Code session
- **THEN** Claude receives the instruction to rename the window «feat-login»

#### Scenario: A temporary folder in a space

- **GIVEN** a «Carpeta temporal» opened as a window of an open space, named «tmp-a1b2»
- **WHEN** the owner sends the first prompt of its Claude Code session
- **THEN** Claude receives the instruction to rename the window

#### Scenario: A name typed for a new window

- **GIVEN** a window opened with «Nueva ventana» and the name «deploy» typed by the owner
- **WHEN** a Claude Code session in it gets its first prompt
- **THEN** Claude receives no instruction to rename, and the window keeps «deploy»

### Requirement: Renaming by hand makes a generated title the owner's

Renaming a window by hand, from the kit's rename command or from the panel's «Renombrar ventana», SHALL make its name the owner's: a later new session in that window SHALL NOT replace it. Clearing the name by hand SHALL give the window back its automatic name, and with it the next new session's title.

#### Scenario: A generated title renamed by hand

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the owner renames it to «login» and later runs `/clear` and sends a prompt
- **THEN** Claude receives no instruction to rename, and the window keeps «login»

#### Scenario: A generated title after tmux is restored

- **GIVEN** a window with the generated title «Login en el móvil», saved and restored with tmux-resurrect
- **WHEN** the owner runs `/clear` in it and sends a prompt
- **THEN** Claude receives the instruction to rename the window again

#### Scenario: A generated title after a clear

- **GIVEN** a window with the generated title «Login en el móvil», not renamed by hand
- **WHEN** the owner runs `/clear` and sends «ahora revisa el registro»
- **THEN** Claude receives the instruction to rename the window again

### Requirement: A missed rename is not asked again

When Claude does not rename its window after the instruction, the window SHALL keep the name it had, and the session SHALL NOT receive the instruction again. A rename that fails SHALL NOT stop Claude from doing what the prompt asked.

#### Scenario: Claude does not rename

- **GIVEN** a window named «shop» whose session got the instruction on its first prompt
- **WHEN** Claude answers without renaming, and the owner sends another prompt
- **THEN** the window is still named «shop», and the second prompt carries no instruction

### Requirement: The panel can turn the titles off for every machine

Ajustes › Claude Code SHALL hold a switch, «Título de las ventanas a partir del primer prompt», on by default, that turns the instruction off on every machine of the hub. A machine the hub has not told it is off, or whose kit has no hub, SHALL keep it on. A kit older than this change SHALL give no instruction, whatever the setting.

#### Scenario: Turned off in the panel

- **GIVEN** the switch turned off in Ajustes › Claude Code
- **WHEN** a new session on any connected machine gets its first prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A machine whose tmux restarted

- **GIVEN** the switch turned off and a machine whose tmux server restarted
- **WHEN** the hub reads the machine again
- **THEN** the machine has the titles off again before long, without the owner doing anything

#### Scenario: Turned back on

- **GIVEN** the switch turned off, then on again
- **WHEN** a new session gets its first prompt
- **THEN** Claude receives the instruction to rename

### Requirement: The panel does not show a generated title as a pinned name

The list, the window header and the grid SHALL show a generated title as they show a name the kit chose, not with the mark of a name set by hand. «Renombrar ventana» SHALL open on a generated title as it opens on an automatic name.

#### Scenario: A generated title in the list

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the panel shows it in the list
- **THEN** its name does not carry the mark of a pinned name

#### Scenario: Renaming a generated title from the panel

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the owner opens «Renombrar ventana» on it
- **THEN** the field is empty, with the current title as its placeholder

### Requirement: The kit allows Claude to rename its window without asking

Inside tmux, the kit's `PreToolUse` hook SHALL allow, with no prompt, a Bash call whose whole command is `tmux rename-window -t "$TMUX_PANE" '<title>'`: the title one argument in single quotes, of 1 to 100 characters, holding no single quote, `;`, backslash, `#` or control character. Every other command, a rename followed by others included, SHALL be left to Claude Code's permission rules, unless another kit rule decides it. The kit SHALL write no permission rule into Claude Code's settings.

#### Scenario: The rename the instruction asks for

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook allows it, and Claude Code asks for no permission

#### Scenario: A rename chained with another tmux command

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not allow it, and Claude Code's permission rules decide as usual

#### Scenario: A title that could end a tmux command

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `tmux rename-window -t "$TMUX_PANE" 'Login;'`
- **THEN** the hook does not allow it

#### Scenario: Any other command

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `git status`, or renames another window with `tmux rename-window -t 2 'x'`
- **THEN** the hook does not allow it

#### Scenario: No rule in Claude Code's settings

- **GIVEN** a machine whose Claude Code settings have no rule for `tmux rename-window`
- **WHEN** the kit is installed, updated or uninstalled
- **THEN** the settings still have no such rule, and every other rule is as it was

### Requirement: The first message of a new agy conversation asks agy to title its window

On a machine with the kit, the first message of a new `agy` conversation inside tmux SHALL reach `agy` with the same instruction Claude Code gets, as a system message, under the same conditions: the window not named by the owner or a task, and the titles not turned off in the panel. A resumed conversation SHALL get no instruction.

#### Scenario: A new conversation's first message

- **GIVEN** a window named «shop» by the kit, running `agy` with no conversation yet, with the setting on
- **WHEN** the owner sends «arregla el login en el móvil, que no guarda la sesión»
- **THEN** `agy` receives the instruction to rename its window first, with a summary of 2 to 6 words in Spanish of at most 30 characters
- **AND** the window is marked as holding a generated title

#### Scenario: A resumed conversation

- **GIVEN** a window running `agy --conversation abc-123`
- **WHEN** the owner sends a message
- **THEN** `agy` receives no instruction to rename

#### Scenario: A window the owner named

- **GIVEN** a window the owner renamed to «api», running `agy` with no conversation yet
- **WHEN** the owner sends the first message
- **THEN** `agy` receives no instruction to rename and the window keeps «api»

### Requirement: agy's own title stands in when agy does not rename its window

When the first turn of a new `agy` conversation ends and the window still waits for its generated title, the kit SHALL rename it to the title `agy` gave the conversation, cut at a whole word to 30 characters, and mark it as a generated title.

#### Scenario: The model ignores the instruction

- **GIVEN** a new `agy` conversation whose first message carried the instruction, and `agy` titled the conversation «Fix mobile login session»
- **WHEN** the first turn ends without the window being renamed
- **THEN** the window is named «Fix mobile login session», marked as a generated title

#### Scenario: The model renamed the window

- **GIVEN** a new `agy` conversation whose window `agy` renamed to «Login en el móvil» during its first turn
- **WHEN** the first turn ends
- **THEN** the window keeps «Login en el móvil»

### Requirement: The kit allows agy to rename its window without asking

Inside tmux, the kit's `PreToolUse` hook of `agy` SHALL approve, with no permission prompt, exactly the rename command it allows Claude Code, and leave every other command to `agy`'s own permissions, unless the kit allows or refuses it for another reason. The kit SHALL write no permission rule into `agy`'s settings.

#### Scenario: The rename the instruction asks for

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit
- **WHEN** `agy` runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook approves it, and `agy` asks for no confirmation

#### Scenario: A rename chained with another tmux command

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit
- **WHEN** `agy` runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not approve it, and `agy` asks the owner

#### Scenario: Any other tool, whichever jq the machine has

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit and `jq` 1.6
- **WHEN** `agy` runs `rm -rf build`, or uses a tool that is no command
- **THEN** the hook does not approve it, and `agy` asks the owner

### Requirement: The first message of a new Copilot CLI session asks it to title its window

On a machine with the kit, the first message of a new Copilot CLI session inside tmux SHALL reach it with the same instruction Claude Code gets, under the same conditions: the window not named by the owner or a task, and the titles not turned off in the panel. A resumed session SHALL get no instruction.

#### Scenario: A new session

- **GIVEN** a window named «shop» by the kit, running Copilot CLI with no message yet, with the setting on
- **WHEN** the owner sends «arregla el login en el móvil»
- **THEN** Copilot CLI receives the instruction to rename its window first, with a summary of 2 to 6 words of at most 30 characters

#### Scenario: A resumed session

- **GIVEN** a window running `copilot --resume=<id>`
- **WHEN** the owner sends a message
- **THEN** Copilot CLI receives no instruction to rename

#### Scenario: A named window

- **GIVEN** a window the owner renamed to «api», running Copilot CLI with no message yet
- **WHEN** the owner sends the first message
- **THEN** Copilot CLI receives no instruction to rename and the window keeps «api»

### Requirement: The kit allows Copilot CLI to rename its window without asking

Inside tmux, the kit's hook SHALL approve, with no permission prompt, exactly the rename command it allows Claude Code, and leave every other command to Copilot CLI's own permissions, unless the kit allows or refuses it for another reason. The kit SHALL write no permission rule into Copilot CLI's settings.

#### Scenario: The rename command

- **GIVEN** a Copilot CLI session in a tmux pane of a machine with the kit
- **WHEN** it runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook approves it, and Copilot CLI asks for no confirmation

#### Scenario: A rename with something else behind

- **GIVEN** a Copilot CLI session in a tmux pane of a machine with the kit
- **WHEN** it runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not approve it, and Copilot CLI asks the owner

#### Scenario: A rename and an agent opened around twb

- **GIVEN** Copilot CLI runs on a machine where the kit has its token for agents
- **WHEN** it asks to run `tmux rename-window -t "$TMUX_PANE" 'tests' && tmux new-window claude`
- **THEN** the hook does not approve it as a rename, and refuses it as an agent opened around twb

### Requirement: A window's or a space's name is kept as given

The name the panel or the kit gives a window or a space SHALL be the text the owner, an agent or the folder gave, `#` included. tmux SHALL NOT expand it as a format.

#### Scenario: Renaming a window from the panel

- **GIVEN** window `api` of `dev-box`
- **WHEN** the owner renames it `issue #{42} #(date)` in the panel
- **THEN** the window is named `issue #{42} #(date)`

#### Scenario: Renaming a space from the panel

- **GIVEN** space `shop` of `dev-box`
- **WHEN** the owner renames it `shop #{2}` in the panel
- **THEN** the space is named `shop #{2}`

#### Scenario: A window the kit names after its folder

- **GIVEN** a window whose name is not pinned
- **WHEN** Claude Code starts in it in a folder named `x#{pane_id}y`
- **THEN** the kit names the window `x#{pane_id}y`

#### Scenario: A name that ends in a semicolon

- **WHEN** the owner names a window or a space `done;`, from the panel or from tmux
- **THEN** it is named `done;`

#### Scenario: A name with a tmux style in it

- **WHEN** the owner names a window or a space `notes #[x]`, from the panel or from tmux
- **THEN** it is named `notes #[x]`, with one `#`

#### Scenario: Confirming the name a prompt offers

- **GIVEN** a space or a window named `x#(touch marca)y`, after its folder
- **WHEN** the owner presses the kit's shortcut to rename the space, or `prefix + ,` for the window, and then Enter
- **THEN** the name stays `x#(touch marca)y`
- **AND** no file `marca` is made

#### Scenario: A name typed in a prompt of the kit

- **WHEN** the owner types `it's #{42} "x"; $HOME` in the kit's prompt for a new space, or in the one to rename a space or a window
- **THEN** the space or the window is named `it's #{42} "x"; $HOME` on tmux 3.5 or later, and `it's #{42} "x"; \$HOME` on an older one, which writes that `\` itself

#### Scenario: A name that would end the prompt's command

- **GIVEN** a machine with any tmux the kit admits (3.2 or later)
- **WHEN** the owner types `%%"; run-shell "touch marca"; set -g @x "` in one of those prompts
- **THEN** the space or the window has that name
- **AND** no file `marca` is made

#### Scenario: A window renamed with tmux's key

- **GIVEN** a window with a generated title on a machine with the kit
- **WHEN** the owner renames it `deploy` with `prefix + ,`
- **THEN** the name is the owner's and a later session does not replace it

#### Scenario: Taking the kit out

- **WHEN** the owner uninstalls the kit from a machine
- **THEN** `prefix + ,` is tmux's own prompt again

#### Scenario: Antigravity's own title

- **GIVEN** an Antigravity conversation whose title is `Fix #{42}` and whose window it did not rename
- **WHEN** the kit puts that title on the window
- **THEN** the window is named `Fix #{42}`
