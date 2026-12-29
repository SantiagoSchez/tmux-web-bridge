# panel-build Specification

## Purpose

The panel a device shows is the build the hub serves: how the hub lets browsers keep the panel's files, and how the panel notices that it runs another build and replaces it with the hub's.

## Requirements

### Requirement: Browsers never keep the panel's shell

The hub SHALL serve the panel's shell, its page `index.html`, its service worker `sw.js` and its manifest `manifest.webmanifest`, and the page of the dialog other programs show, `launch-dialog.html`, with `Cache-Control: no-store`. The panel's built files whose name carries their content's hash (under `assets/`) SHALL be served as cacheable for a year and immutable. Every other file of the panel (fonts, icons) SHALL be served with `Cache-Control: no-cache`.

#### Scenario: The page is never stored

- **WHEN** a browser asks the hub for `/`, `/index.html`, `/sw.js` or `/manifest.webmanifest`
- **THEN** the answer carries `Cache-Control: no-store`

#### Scenario: The dialog's page is never stored

- **WHEN** a browser asks the hub for `/launch-dialog.html`
- **THEN** the answer carries `Cache-Control: no-store`

#### Scenario: A hashed built file is kept

- **WHEN** a browser asks the hub for `/assets/index-1a2b3c.js`
- **THEN** the answer carries `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: A font or an icon is checked again

- **WHEN** a browser asks the hub for `/icons/icon-192.png` or a font under `/fonts/`
- **THEN** the answer carries `Cache-Control: no-cache`

### Requirement: The panel checks that it runs the hub's build

Each time the panel's connection to the hub opens, the first time and after every reconnection, the panel SHALL ask the hub for its page without using any cache and compare the built files that page names with those the panel's own page named when it loaded. A page that names no built file, or a request that fails, SHALL change nothing.

#### Scenario: The panel runs the hub's build

- **GIVEN** a panel loaded from the page the hub serves now
- **WHEN** its connection to the hub opens
- **THEN** the panel finds the same built files and does nothing

#### Scenario: A panel restored from an old copy

- **GIVEN** an installed app that Chrome restored from a copy of the page of an earlier build, against a hub that serves a newer one
- **WHEN** its connection to the hub opens for the first time
- **THEN** the panel finds other built files in the hub's page and loads itself again, and shows the hub's build

#### Scenario: The hub cannot say

- **GIVEN** a panel whose request for the hub's page fails, or gets a page that names no built file (a development server, an error page)
- **WHEN** its connection to the hub opens
- **THEN** the panel stays as it is

### Requirement: The panel replaces another build without interrupting the owner

When the check finds that the hub serves another build, the panel SHALL load itself again at once if the check ran on the first connection after the page loaded. Found on a later connection, the panel SHALL load itself again the next time its page goes to the background, or at once if it is already there.

#### Scenario: The hub was updated while the panel was open

- **GIVEN** a panel open on a computer, in front, when the hub restarts with a new build
- **WHEN** its connection opens again and the check finds the new build
- **THEN** the panel keeps showing what the owner is doing, and loads itself again when the owner switches to another window or tab

#### Scenario: A phone coming back from the background

- **GIVEN** a panel on a phone, in the background, whose hub restarted with a new build
- **WHEN** its connection opens again before the owner brings it to the front
- **THEN** the panel loads itself again at once

#### Scenario: The hub goes back to the panel's build before the reload

- **GIVEN** a panel in front waiting to load itself again for a new build of the hub
- **WHEN** the hub restarts serving the panel's own build again and the check finds it
- **THEN** the panel drops the pending reload and does not load itself again when its page goes to the background

### Requirement: The panel does not reload over what the owner would lose

The panel SHALL NOT load itself again while the owner has something it would lose: a file tab with unsaved changes, an open dialog or panel over the page, the focus in a text field other than the terminal, a text for the agent of a task or a task of «Nueva tarea» written and not sent, even with its form closed, a dictation being recorded or transcribed, files being uploaded, or the file picker open. Once none is left, it SHALL load itself again under the conditions of the requirement above.

#### Scenario: A file with unsaved changes

- **GIVEN** a panel with a file tab holding unsaved changes, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again, and does it once the changes are saved or discarded and its page next goes to the background

#### Scenario: A dialog being filled in

- **GIVEN** a panel with «Programar mensaje» open and a message typed in it, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again, and does it once the dialog is closed and its page next goes to the background

#### Scenario: A note being written

- **GIVEN** a panel with the focus in a scratchpad note, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again while the note keeps the focus

#### Scenario: Typing in the terminal

- **GIVEN** a panel with the focus in the terminal, where the owner typed «revisa» into Claude Code's input box, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel loads itself again, and Claude Code's input box still holds «revisa», since every key already reached the pane

#### Scenario: A dictation being transcribed

- **GIVEN** a panel whose check found a new build, with a dictation sent to be transcribed
- **WHEN** its page goes to the background before the text comes back
- **THEN** the panel does not load itself again before the text has arrived, and does it then if its page is still in the background

#### Scenario: Picking files on a phone

- **GIVEN** a panel on a phone whose check found a new build
- **WHEN** the owner taps 📎, the file picker sends the page to the background, and the files picked arrive before the page is back in front
- **THEN** the panel does not load itself again, and the files picked are uploaded to the pane

#### Scenario: Files being uploaded

- **GIVEN** a panel whose check found a new build, uploading files to a pane
- **WHEN** its page goes to the background before the upload ends
- **THEN** the panel does not load itself again before every file has been sent, and does it then if its page is still in the background

#### Scenario: An answer half written

- **GIVEN** a panel with a free answer half written on a task's card, whose owner went to another window of the panel, and whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again, and does it once the answer is sent or deleted and its page next goes to the background

### Requirement: The panel never reloads in a loop

The panel SHALL NOT load itself again for the build of the hub it last loaded itself again for in the same tab: if after loading itself again it still finds that the hub's page names that build, it SHALL stay as it is. Any other build, an earlier one included, SHALL get its own reload.

#### Scenario: A browser that keeps serving the old copy

- **GIVEN** a panel that loaded itself again because the hub serves another build, and came back with the same old build
- **WHEN** its check finds the same difference again
- **THEN** the panel does not load itself again

#### Scenario: A second update

- **GIVEN** a panel that loaded itself again for one build of the hub, in the same tab
- **WHEN** the hub later serves a newer build and the check finds it
- **THEN** the panel loads itself again for that build, under the same conditions

#### Scenario: The hub goes back to an earlier build

- **GIVEN** a panel that loaded itself again for a branch deployed on the hub for a trial
- **WHEN** the hub is put back on the release it ran before and the check finds it
- **THEN** the panel loads itself again for that release, under the same conditions
