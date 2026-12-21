# Spec Delta

## ADDED Requirements

### Requirement: The voice model does not weigh on the rest of the hub

With dictation on, the hub SHALL keep the voice model and the pause detector in a process of their own, apart from the one that polls the machines and serves the panel, whose memory SHALL stay as with dictation off. That process SHALL end when dictation is turned off, and whenever the hub ends, however it ends.

#### Scenario: Idle hub with dictation ready

- **GIVEN** a hub with its machines connected and nobody using the panel
- **WHEN** dictation is on and ready
- **THEN** the process that polls the machines takes about the same memory and CPU as with dictation off

#### Scenario: Dictation turned off

- **GIVEN** dictation on and ready
- **WHEN** the owner turns it off in Ajustes › Dictado
- **THEN** the voice process ends and its memory is free

#### Scenario: Turned off while the model loads

- **GIVEN** dictation just turned on, its voice model still loading
- **WHEN** the owner turns it off
- **THEN** the voice process ends, and dictation stays off

#### Scenario: The hub is stopped or killed

- **GIVEN** dictation on, its voice model loading, ready or transcribing
- **WHEN** the hub is stopped, or its process is killed
- **THEN** no voice process is left running

### Requirement: Dictation comes back when its voice process ends

When the voice process ends unexpectedly, the hub SHALL keep serving everything else, SHALL end each dictation in progress with an error, the phrases already transcribed typed and kept, with no cleanup and no Enter, and SHALL start the process again on its own. It SHALL wait before each start, longer after each consecutive failure, up to a minute. Until the model is ready again, dictation SHALL say that it is not ready.

#### Scenario: The voice process ends during a dictation

- **GIVEN** a dictation recording into a pane, with one phrase already typed
- **WHEN** the voice process is killed
- **THEN** the dictation ends with an error, the typed phrase stays with no cleanup and no Enter, and the panels, terminals and polls go on

#### Scenario: The system runs out of memory

- **GIVEN** a hub installed as a systemd service or in Docker, with dictation ready
- **WHEN** the system kills the voice process for lack of memory
- **THEN** the hub keeps running, its panels and terminals still open, and loads the model again

#### Scenario: Ready again without the owner doing anything

- **GIVEN** a voice process that was ready and has just been killed
- **WHEN** a few seconds pass
- **THEN** the hub has loaded the model in a new process, and the owner can dictate again

#### Scenario: Dictating while it comes back

- **GIVEN** a voice process that ended and has not loaded its model again
- **WHEN** the owner presses the 🎤 or the dictation shortcut
- **THEN** nothing is recorded, and the panel says that the voice process ended and is starting again, or that the model is loading

#### Scenario: It ends again and again

- **GIVEN** a voice process that ends every time it loads the model
- **WHEN** the hub starts it again
- **THEN** each wait is longer than the one before, up to a minute, and the hub goes on polling and serving the panel meanwhile

#### Scenario: Turned off while waiting

- **GIVEN** a voice process that ended, the hub waiting to start it again
- **WHEN** the owner turns dictation off
- **THEN** it is not started again

### Requirement: Turned on during a download, dictation shows it

While the voice models download, dictation turned off and on again SHALL say that they are downloading, with the progress of that download, and SHALL not start another one.

#### Scenario: Turned off and on during the download

- **GIVEN** dictation turned on for the first time, its voice models half downloaded
- **WHEN** the owner turns it off and on again
- **THEN** the panel says that the voice model is downloading and how much of it has arrived, and dictation gets ready when that download ends
