# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

The line the hub types to start Copilot CLI SHALL be its command, with `COPILOT_ALLOW_ALL=true` and `--yolo` when the launch skips permissions and, with a prompt, `-i` and the prompt as one shell-quoted word. Without skipping permissions Copilot CLI SHALL start in its own mode, which asks. With a folder the hub prepared, the line SHALL start with `cd <folder> &&`, and it SHALL never carry `--worktree`.

#### Scenario: A task with a prompt

- **GIVEN** a machine whose «Comando al abrir» is `copilot`
- **WHEN** the owner launches a task with the prompt «arregla el login»
- **THEN** the hub types `NODE_OPTIONS=--title=copilot copilot -i 'arregla el login'`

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

When Copilot CLI is installed, installing or updating the kit SHALL write its hooks as a file of its own, `hooks/tmux-web-bridge.json`, in Copilot CLI's folder (`$COPILOT_HOME`, else `~/.copilot`), and SHALL touch nothing else there. Without Copilot CLI, or when the owner told the kit to leave the agents alone, the kit SHALL create nothing of it. Uninstalling SHALL remove that file, unless it is shared through the owner's dotfiles.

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

### Requirement: The kit finds Copilot CLI's folder as its panes do

The kit SHALL take `COPILOT_HOME` from its own environment or, when the hub runs it, from the machine's tmux server. It SHALL remember a folder that is not `~/.copilot`, use it in later updates that do not have the variable, and remove its file from it when it is uninstalled.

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
