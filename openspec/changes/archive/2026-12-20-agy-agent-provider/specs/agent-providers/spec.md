## ADDED Requirements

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

The command the panel copies when it closes an `agy` pane, the one it reopens when it reloads the window, and the one the kit types when tmux-resurrect restores the pane SHALL resume the pane's conversation in its folder: `cd <folder> && agy --conversation <id>`, or `cd <folder> && agy -c` when the hub has no conversation id.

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
- **WHEN** the owner reloads the window from the panel
- **THEN** the pane is reopened with `agy --conversation abc-123` in its folder

#### Scenario: tmux-resurrect

- **GIVEN** pane 0 of window 1 of «shop» runs `agy` with conversation `abc-123`, and tmux-resurrect saves
- **WHEN** tmux-resurrect restores the spaces
- **THEN** that pane gets `agy --conversation abc-123` typed, in the conversation's folder

### Requirement: The close and reload texts name the pane's agent

The panel's close and reload dialogs, and the kit's close popup in tmux, SHALL name the agent of each pane they speak of, «Claude» or «Antigravity», and count the agents of every kind they will close.

#### Scenario: One agent of each

- **GIVEN** window «api» holds a Claude Code pane and an `agy` pane, each with a session
- **WHEN** the owner asks the panel to close window «api»
- **THEN** the dialog says the window has a Claude and an Antigravity open, and that closing copies the commands to resume them

#### Scenario: Only Claude Code

- **GIVEN** window «api» holds one Claude Code pane with a session
- **WHEN** the owner asks the panel to close window «api»
- **THEN** the dialog says the window has a Claude open, as before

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
