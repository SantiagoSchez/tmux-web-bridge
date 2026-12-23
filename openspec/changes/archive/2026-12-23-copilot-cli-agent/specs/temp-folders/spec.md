# Spec Delta

## ADDED Requirements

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
