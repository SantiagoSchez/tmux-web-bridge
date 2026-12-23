# temp-folders Specification

## Purpose
The throwaway folders twb makes on a machine for «Nuevo espacio › Temporal» and for the tasks sent to a temporary folder: where they live, when they go away, and that the agent started in one starts without asking whether to trust it.

## Requirements

### Requirement: A temporary folder lives in twb's own folder of the machine's temp dir

A temporary folder SHALL be a new folder inside one folder of twb's own in the machine's temp dir (`$TMPDIR`, else `/tmp`), which only the machine's user can enter. The hub SHALL refuse to make a temporary folder when that folder of twb's own is a symbolic link or belongs to another user, saying why, and SHALL open nothing then.

#### Scenario: A new temporary space

- **GIVEN** the machine «linux-box», whose temp dir is `/tmp`
- **WHEN** the owner presses «Temporal» in «Nuevo espacio»
- **THEN** a space `tmp-xxxx` opens in a new folder `/tmp/twb-tmp/xxxx`, and `/tmp/twb-tmp` can be entered only by the machine's user

#### Scenario: Another user's folder in the way

- **GIVEN** a `/tmp/twb-tmp` on «linux-box» that belongs to another user
- **WHEN** the owner presses «Temporal» in «Nuevo espacio»
- **THEN** the panel says the temporary folder could not be made and why, and no space opens

### Requirement: A temporary folder is removed once nothing uses it

The hub SHALL remove a temporary folder once no window marked with it is open and no pane is in it, and, after it connects to the machine again, the temporary folders no window uses that are older than 2 minutes. Folders made before this change, directly in the temp dir as `twb-tmp-xxxx`, SHALL be removed the same way. The hub SHALL never remove a folder it did not make as a temporary folder.

#### Scenario: Closing the window

- **GIVEN** a task's window open in the temporary folder `/tmp/twb-tmp/k3f9`
- **WHEN** the owner closes that window
- **THEN** the hub removes `/tmp/twb-tmp/k3f9`

#### Scenario: A folder of the old layout

- **GIVEN** a window opened by an earlier version in `/tmp/twb-tmp-k3f9`, still open after the hub was updated
- **WHEN** the owner closes that window
- **THEN** the hub removes `/tmp/twb-tmp-k3f9`

### Requirement: Claude Code does not ask to trust a temporary folder

Claude Code started in a temporary folder, by a task or by «Temporal», SHALL start without asking whether to trust the folder. To that end the hub SHALL record twb's folder of temporary folders as trusted in the machine's Claude Code account file, in the Claude Code folder the machine's tmux server names, and SHALL keep everything else that file holds, including what a running Claude Code writes meanwhile. No other folder SHALL be recorded as trusted.

#### Scenario: A temporary task with Claude Code

- **GIVEN** «linux-box», where Claude Code has never run in a temporary folder of twb
- **WHEN** a task with Claude Code launches in a temporary folder
- **THEN** Claude Code starts with the task's prompt and does not ask whether to trust the folder

#### Scenario: An added folder still asks

- **GIVEN** an added folder «shop» where Claude Code has never run
- **WHEN** a task with Claude Code launches in «shop»
- **THEN** Claude Code asks whether to trust the folder, as before

#### Scenario: Another Claude Code writing the file

- **GIVEN** Claude Code running in another window of «linux-box», writing its account file
- **WHEN** the hub records the trust of twb's folder of temporary folders
- **THEN** the file keeps what that Claude Code wrote, or the hub leaves the file as it is and records the trust on a later launch

#### Scenario: An account switch at the same time

- **GIVEN** the owner switching the Claude Code account of «linux-box» in the panel, which rewrites its account file
- **WHEN** the hub records the trust of twb's folder of temporary folders meanwhile
- **THEN** the hub records it after the switch has written the file, and the file keeps both the new account and the trust

### Requirement: Antigravity does not ask to trust a temporary folder

Antigravity started in a temporary folder, by a task or by «Temporal», SHALL start without asking whether to trust the folder. The trust SHALL hold for that session only: the hub SHALL NOT write the folder into Antigravity's settings file.

#### Scenario: A temporary task with Antigravity

- **GIVEN** «linux-box» with Antigravity
- **WHEN** a task with Antigravity launches in a temporary folder
- **THEN** `agy` starts with the task's prompt, does not ask whether to trust the folder, and its settings file is unchanged

#### Scenario: «Temporal» with Antigravity

- **GIVEN** «Nuevo espacio» on «linux-box» with Antigravity chosen
- **WHEN** the owner presses «Temporal»
- **THEN** `agy` starts in the new temporary folder without asking whether to trust it

### Requirement: Copilot CLI does not ask to trust a temporary folder

Copilot CLI started in a temporary folder, by a task or by «Temporal», SHALL start without asking whether to trust the folder. No other folder SHALL become trusted by it.

#### Scenario: A temporary task with Copilot CLI

- **GIVEN** «linux-box», where Copilot CLI has never run in a temporary folder of twb
- **WHEN** a task with Copilot CLI launches in a temporary folder without skipping permissions
- **THEN** Copilot CLI starts with the task's prompt and does not ask whether to trust the folder

#### Scenario: An added folder still asks

- **GIVEN** an added folder «shop» where Copilot CLI has never run
- **WHEN** a task with Copilot CLI launches in «shop» without skipping permissions
- **THEN** Copilot CLI asks whether to trust the folder

### Requirement: The hub changes nothing else of Copilot CLI's settings

To trust the temporary folders, the hub SHALL add twb's folder of them to the trusted folders of the machine's Copilot CLI settings and SHALL keep everything else the file holds, its comments included. When it cannot read or change the file, it SHALL leave it as it is and launch all the same.

#### Scenario: What the file already held

- **GIVEN** a Copilot CLI settings file with its two comment lines, two trusted folders and other settings
- **WHEN** the hub records twb's folder of temporary folders
- **THEN** the file keeps the comments, both folders and the other settings, and holds one trusted folder more

#### Scenario: A file the hub cannot read as JSON

- **GIVEN** a Copilot CLI settings file the owner broke while editing it
- **WHEN** a task with Copilot CLI launches in a temporary folder
- **THEN** the file stays as it was, the hub's log says why, and Copilot CLI starts and asks
