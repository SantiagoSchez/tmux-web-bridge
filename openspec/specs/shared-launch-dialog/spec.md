# shared-launch-dialog Specification

## Purpose
The dialog that adds a task to twb from another program, such as the browser extension or a mail client: a page of the hub that the program shows over its own. What it shows, what the client gives it and gets back, and how it behaves over a page that is not twb's.

## Requirements

### Requirement: One dialog for every client

The hub SHALL serve one dialog to add a task to the board, which every client outside the panel shows in a frame over its own page. It SHALL hold the folder, the machine, the agent, the prompt, the new worktree with its name and base branch, and «Saltar permisos», and offer «A la cola» and «Ejecutar ya». Its folder, machine and base branch SHALL follow the rules of `launch-place`, and its drop-downs SHALL look and work as `panel-dropdowns` says of the panel's.

#### Scenario: The same dialog in two clients

- **GIVEN** two clients that show the dialog with the same targets, texts, theme and remembered choice
- **WHEN** the owner opens it in each
- **THEN** both show the same fields, with the same folder, machine and agent proposed and the same look

#### Scenario: On a phone

- **GIVEN** the dialog open in a client on a touch screen
- **WHEN** the owner touches the folder drop-down
- **THEN** the options open in a sheet from the bottom of the screen, as in the panel

#### Scenario: After an update of the hub

- **GIVEN** a client that has not changed, and a hub updated to a version with another agent
- **WHEN** the owner opens the dialog in that client
- **THEN** it offers the new agent

### Requirement: The client gives the texts and the starting values

The client SHALL be able to give the dialog its title, a subtitle, an initial prompt the owner can edit, a help text for the prompt and a proposed worktree name. A text the client does not give SHALL leave no gap. The prompt SHALL be sent as the owner leaves it.

#### Scenario: A client's help text

- **GIVEN** a client that opens the dialog with the prompt «Responde a este correo» and the help text «El correo va adjunto a la tarea»
- **WHEN** the owner opens the dialog and adds « con un borrador» to the prompt
- **THEN** the help text shows beside the prompt field, and the request carries «Responde a este correo con un borrador»

#### Scenario: Only a title

- **GIVEN** a client that gives a title and nothing else
- **WHEN** the owner opens the dialog
- **THEN** the prompt and the worktree name are empty, and no subtitle or help text shows

### Requirement: The dialog reads and sends only through its client

The dialog SHALL ask its client for the machines and folders and for the branches of a folder, and SHALL hand it the task to add. It SHALL make no request to the hub's API, SHALL use no session of the panel and SHALL never receive the access token. The task it hands over SHALL carry everything the hub needs but its origin, which the client adds.

#### Scenario: Adding a task

- **GIVEN** the dialog open for «shop» on «linux-box», with Claude Code chosen
- **WHEN** the owner presses «A la cola»
- **THEN** the client receives the machine, the folder, the prompt, the agent and that it goes to the queue, with no origin, and the dialog has made no request but for its own files

#### Scenario: Branches of the chosen folder

- **GIVEN** the dialog open with «En un worktree nuevo» ticked
- **WHEN** the owner chooses another folder
- **THEN** the dialog asks its client for the branches of that folder on the chosen machine, and offers the ones it answers

#### Scenario: With no session in the panel

- **GIVEN** a browser that has never signed in to the panel
- **WHEN** the owner opens the dialog in a client
- **THEN** the dialog works, and asks for no password

### Requirement: The dialog alone shows nothing

Opened with no client around it, the dialog's page SHALL show no machine, folder or task, and SHALL offer nothing to press. It SHALL listen only to the window that holds it, and SHALL send what the owner writes only to the site that opened the dialog with it.

#### Scenario: Its address opened in a tab

- **GIVEN** the hub's address of the dialog
- **WHEN** somebody opens it in a tab of the browser
- **THEN** the page shows no data of the hub and no form

#### Scenario: Another window sends messages

- **GIVEN** the dialog open in a client, with a prompt written
- **WHEN** a window other than the client's sends the dialog the messages a client sends
- **THEN** the dialog ignores them, and that window receives nothing

### Requirement: What fails is said inside the dialog

When reading the machines or adding the task fails, the dialog SHALL show the client's message, and the button the client gives with it, if any. A failed task SHALL leave the form as the owner had it, ready to try again. When the owner leaves the dialog before the answer comes, the client SHALL receive what there is to say once it does.

#### Scenario: The hub refuses the task

- **GIVEN** the dialog with a prompt the owner has rewritten
- **WHEN** the owner presses «A la cola» and the client answers that the item already has a task in the queue
- **THEN** the dialog shows that message, keeps the prompt and lets the owner press again

#### Scenario: An error with a button

- **GIVEN** a client whose error offers «Abrir opciones»
- **WHEN** reading the machines fails with it
- **THEN** the dialog shows the message with that button, and pressing it tells the client

#### Scenario: Closed before the answer

- **GIVEN** a task being added
- **WHEN** the owner closes the dialog and the hub then refuses the task
- **THEN** the dialog goes at once, and the client receives the message to show it itself

### Requirement: The client keeps what the dialog remembers

The dialog SHALL store nothing in the browser and SHALL NOT change the panel's settings of that device. It SHALL propose from what its client gives it: the last machine, folder and base branch, the agent of each machine and folder, and the two boxes. With each task, it SHALL hand the client what to keep for the next time. Remembered data that is missing, damaged or of another version SHALL count as not remembered.

#### Scenario: The next time

- **GIVEN** a task added for «shop» with the base «develop» and Antigravity, whose choice the client kept
- **WHEN** the client opens the dialog again with that choice
- **THEN** the dialog proposes «shop», «develop» and Antigravity

#### Scenario: Damaged data

- **GIVEN** a client that gives a remembered choice whose folder is not text
- **WHEN** the dialog opens
- **THEN** it opens as if nothing were remembered

#### Scenario: The panel in the same browser

- **GIVEN** a browser where the panel is set to the light theme with the mascots off
- **WHEN** the owner opens the dialog in a client in dark with the mascots on, and then reloads the panel
- **THEN** the panel is still in light with the mascots off

### Requirement: twb's colours in the theme the client says

The dialog SHALL always have twb's colours, light or dark as the client says, and SHALL change when the client says so with the dialog open, without losing what the owner filled in. Around its card and the veil behind it, the client's page SHALL stay visible, in any combination of the page's theme and the dialog's. The client SHALL be able to turn the mascots off.

#### Scenario: Changing the theme with the dialog open

- **GIVEN** the dialog open in light with a prompt half written
- **WHEN** the client changes the theme to dark
- **THEN** the dialog takes twb's dark colours and keeps the prompt and the focus

#### Scenario: A dark dialog over a light page

- **GIVEN** a client whose page is light
- **WHEN** it opens the dialog in dark
- **THEN** the page shows, dimmed, around the card, with no solid background over it

### Requirement: The dialog works inside its client's own dialog

The dialog SHALL work inside a modal dialog of its client that covers the window. Its lists and sheets SHALL show whole, beside their drop-down, wherever the drop-down is. While the dialog has the focus, no key pressed in it SHALL reach the client's page. What the owner types right after it opens SHALL go to its prompt, with no press on it first.

#### Scenario: Typing right after opening

- **GIVEN** a client's page with the dialog just opened from its button
- **WHEN** the owner types «hola» without pressing anything in the dialog
- **THEN** the prompt holds «hola», in Chrome, in Firefox and in Safari's engine

#### Scenario: A list near the edge

- **GIVEN** the dialog open inside a client's modal dialog, in a low window
- **WHEN** the owner opens the machine drop-down, near the lower edge
- **THEN** the list shows whole beside the drop-down, and a click on an option chooses it

#### Scenario: A page with one-letter shortcuts

- **GIVEN** a page that acts on `q` and on ↓, and the dialog open over it
- **WHEN** the owner types «q» in the prompt, opens the folder list and presses ↓
- **THEN** the prompt holds «q», the next folder is highlighted, and the page acts on neither key

### Requirement: The open list closes before the dialog

The client SHALL be told when a list or a sheet of the dialog opens and closes, and SHALL be able to close it. Escape SHALL close the open list and leave the dialog, and the client's own dialog around it, open. With no list open, Escape SHALL ask the client to close the dialog.

#### Scenario: Escape inside a client's modal dialog

- **GIVEN** the dialog inside a client's modal dialog, with a list open
- **WHEN** the owner presses Escape twice
- **THEN** the first press closes the list alone, and the second asks the client, once, to close the dialog

#### Scenario: Escape held down

- **GIVEN** the dialog in a client, with a prompt written and a list open
- **WHEN** the owner holds Escape down until the key repeats, and lets it go
- **THEN** the list closes, and the dialog stays open with the prompt

#### Scenario: An Escape whose release is lost

- **GIVEN** the dialog open with a prompt written, after an Escape whose release went to another window
- **WHEN** the owner opens a list and presses Escape
- **THEN** the list closes, and the dialog stays open with the prompt

#### Scenario: The back button of a phone

- **GIVEN** the dialog open in a client on a phone, with the sheet of a drop-down open
- **WHEN** the owner goes back and the client, which knows a sheet is open, asks the dialog to close it
- **THEN** the sheet closes and the dialog stays open

### Requirement: The client's page cannot use the dialog

No script of the client's page SHALL be able to read what the dialog shows or holds, nor to press its buttons or type in it by simulating keys or presses.

#### Scenario: A script presses the button

- **GIVEN** the dialog open with a prompt written
- **WHEN** a script of the page simulates Ctrl+Enter and looks for the dialog's fields and buttons
- **THEN** no task is added, and the script finds neither the prompt nor the names of the machines

### Requirement: A destination without a task

A client SHALL be able to open the dialog to choose only a folder, its machine and its agent, for its own settings. It SHALL then show neither prompt, worktree nor permissions, and offer «Guardar» in place of the buttons that add a task. Saving SHALL hand the choice to the client and add nothing. A saved destination that the machines no longer offer SHALL stay chosen and shown until the owner picks another.

#### Scenario: Saving a destination

- **GIVEN** a client's settings that open the dialog with «shop» on «linux-box» saved
- **WHEN** the owner chooses the folder «blog» and presses «Guardar»
- **THEN** the client receives «blog», its machine and its agent, and no task is added

#### Scenario: A saved machine that is gone

- **GIVEN** a saved destination on a machine removed since
- **WHEN** the client opens the dialog with it
- **THEN** it shows that machine as «sin conexión», still chosen

### Requirement: Clients and hubs of different versions

The dialog SHALL tell its client the version of the hub it comes from. What a client written for an earlier version gives and expects SHALL go on working: a field or a message that one side does not know SHALL be ignored by it, with no error.

#### Scenario: A client from before

- **GIVEN** a client written for the first version of the dialog
- **WHEN** it opens the dialog of a newer hub, which sends messages it does not know
- **THEN** the owner adds a task as before

#### Scenario: A client from after

- **GIVEN** a client that gives a field this hub does not know
- **WHEN** it opens the dialog
- **THEN** the dialog opens with the rest
