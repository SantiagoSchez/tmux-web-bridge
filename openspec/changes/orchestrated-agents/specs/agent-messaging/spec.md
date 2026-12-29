# Spec Delta

## MODIFIED Requirements

### Requirement: A message waits for the owner's decision

A message that no space rule or team permission allows SHALL wait for the owner's decision: it SHALL be in «Pendientes» on every device, on a card with both ends' machine, space and window and its text, whole or behind «Ver todo», and the hub SHALL send a push notification with both ends, the text and the buttons «Aceptar» and «Rechazar». A text too long for the notification SHALL be cut and followed by how many characters are missing. The command SHALL answer the message's id and that it waits.

#### Scenario: A new message

- **GIVEN** no rule allows the spaces of `dev-box` pane `%3` and `mac` pane `%2`
- **WHEN** the agent in `dev-box` pane `%3` sends a short message to `mac:%2`
- **THEN** the command prints the message's id and that it waits for the owner
- **AND** «Pendientes» shows the message on every device that has it unfolded, with both panes' machine, space and window and the whole text
- **AND** the owner's subscribed devices get a push notification with «Aceptar» and «Rechazar»

#### Scenario: A text the notification cannot show whole

- **GIVEN** a device with «Pendientes» unfolded
- **WHEN** an agent sends a message of 1200 plain characters
- **THEN** the push notification shows its first 1000 characters and says that 200 are missing
- **AND** it offers «Aceptar» and «Rechazar»
- **AND** a tap on it opens the panel, where the message's card in «Pendientes» shows the text cut, and whole with «Ver todo»

#### Scenario: A text of characters that take several bytes

- **WHEN** an agent sends a message of 2000 emojis
- **THEN** the push notification shows as many of its first characters as fit in what a push service takes, no character split, and says how many are missing

#### Scenario: Accepting a text the notification cut

- **GIVEN** the notification of a message shows its text cut
- **WHEN** the owner taps «Aceptar» on it
- **THEN** the message is accepted and its receiver gets the whole text

### Requirement: The owner accepts or rejects a message

The owner SHALL accept or reject a waiting message from its card in «Pendientes» or from the buttons of its push notification. Once decided, the message SHALL leave «Pendientes» on every device. A decision on a message that is no longer waiting SHALL change nothing. The card's decisions SHALL show in one row, each with its icon and its own colour: green to accept, red to reject and blue for the third, «Permitir siempre» or, on a message that opens a window, «Permitir a su equipo».

#### Scenario: Accepting from the notification

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner taps «Aceptar» on its push notification
- **THEN** the message is accepted and leaves «Pendientes» on every device

#### Scenario: Rejecting from the panel

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner presses «Rechazar» on its card
- **THEN** the message is never delivered and leaves «Pendientes» on every device

#### Scenario: A second decision

- **GIVEN** the owner rejected a message on one device
- **WHEN** the owner taps «Aceptar» on the same message's notification on another device
- **THEN** the message stays rejected

#### Scenario: The decisions on a narrow phone

- **GIVEN** a message waits for the owner's decision
- **WHEN** the owner opens its card on a phone 320 px wide
- **THEN** «Aceptar», «Rechazar» and «Permitir siempre» show in one row, each label on one line under its icon and in its colour

#### Scenario: A message that opens a window

- **GIVEN** a message to a window that is not open waits for the owner's decision
- **WHEN** the owner opens its card on a phone 320 px wide
- **THEN** «Aceptar», «Rechazar» and «Permitir a su equipo» show in one row, each under its icon and in its colour, and the last may take two lines

### Requirement: «Permitir siempre» lets two spaces message each other

The card of a waiting message to an open window SHALL offer «Permitir siempre», which accepts it and saves a rule between the sender's space and the receiver's space, each named by machine and space name. While the rule exists, a message between any pane of one space and any pane of the other, in either direction, SHALL be accepted without asking and without a push notification, also when twb has to open its window.

#### Scenario: Allowing the pair

- **GIVEN** a message from space `shop` of `dev-box` to space `api` of `mac` waits for the owner's decision
- **WHEN** the owner presses «Permitir siempre»
- **THEN** the message is accepted
- **AND** a later message from any pane of `api` on `mac` to any pane of `shop` on `dev-box` is accepted without asking

#### Scenario: Another space

- **GIVEN** a rule allows space `shop` of `dev-box` and space `api` of `mac`
- **WHEN** an agent in space `web` of `dev-box` sends a message to a pane of `api` on `mac`
- **THEN** the message waits for the owner's decision

#### Scenario: A window that is not open

- **GIVEN** a rule saved before this version allows space `shop` of `dev-box` and space `api` of `mac`, and `api` has no window `tests`
- **WHEN** an agent of `shop` sends a message to session `api`, window `tests`, of `mac`
- **THEN** the message is accepted without asking, and twb opens the window and delivers it there

#### Scenario: A space whose name tmux escapes

- **GIVEN** a rule made while space `price $x` of `mac` was not open allows it and space `shop` of `dev-box`, and tmux 3.4 on `mac` stores that name with a backslash before the `$`
- **WHEN** an agent of `shop` sends a message to a window of that space once it is open
- **THEN** the message is accepted without asking

### Requirement: The command runs without a permission prompt only in safe forms

The kit's `PreToolUse` hook SHALL let Claude Code run `twb-agent.sh` unprompted only as `list`, `machines`, alone or with a quoted folder, `help`, `status <id>`, or `launch` with its options in order and its names in single quotes, `send <address>`, `send <number>`, `send <machine> '<session>' '<window>'` and `reply <id>` with the text in a quoted here-document whose delimiter line appears only at its end. Any other line the kit does not refuse SHALL be left to Claude Code's own permissions.

#### Scenario: A send with a here-document

- **WHEN** Claude Code runs `twb-agent.sh send mac:%2` with its text in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A command chained after the command

- **WHEN** Claude Code runs `twb-agent.sh list; rm -rf ~/x`
- **THEN** the hook does not allow it and Claude Code's own permissions decide

#### Scenario: The delimiter in the middle of the text

- **WHEN** Claude Code runs a `send` whose here-document holds its delimiter line before the end, followed by more lines
- **THEN** the hook does not allow it

#### Scenario: A send to a window by name

- **WHEN** Claude Code runs `twb-agent.sh send mac 'api' 'tests de «pago»'` with its text in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A send and a launch by number

- **WHEN** Claude Code runs `twb-agent.sh send 4.3`, or `twb-agent.sh launch --space 3 'Pagos'`, with its text in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A name the shell would expand

- **WHEN** Claude Code runs `twb-agent.sh send mac "$(touch ~/x)" 'tests'`, or a name outside single quotes, with its text in a quoted here-document
- **THEN** the hook does not allow it and Claude Code's own permissions decide

#### Scenario: A launch with its options

- **WHEN** Claude Code runs `twb-agent.sh launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --base 'develop' --agent claude` with its prompt in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A launch with a name outside single quotes

- **WHEN** Claude Code runs `twb-agent.sh launch mac "$(cat ~/x)" 'Pagos'` with its prompt in a quoted here-document
- **THEN** the hook does not allow it and Claude Code's own permissions decide

### Requirement: An agent lists the agents it can message

The kit command `twb-agent.sh list`, run in a pane of a machine that holds an agent token, SHALL print every pane that runs an agent (Claude Code, Antigravity or Copilot CLI) on the hub's connected machines but its own: for each, its number, address (machine id and pane id), machine name, space, window name, agent and state. It SHALL print the caller's number too. A machine that is not connected SHALL be left out, but for the agents there that the caller opened, as `agent-families` says.

#### Scenario: Two machines with Claude Code panes

- **GIVEN** machine `dev-box` has Claude Code in panes `%3` and `%7`, and machine `mac` in pane `%2`, both connected
- **WHEN** the agent in `dev-box` pane `%3` runs `twb-agent.sh list`
- **THEN** it prints `dev-box:%7` and `mac:%2`, each with its number, machine name, space, window name, agent and state
- **AND** it does not print `dev-box:%3`

#### Scenario: The caller's own number

- **GIVEN** the agent of the window 3 of the space number 2
- **WHEN** it runs `twb-agent.sh list`
- **THEN** it prints that it is `2.3`

#### Scenario: An Antigravity pane

- **GIVEN** machine `dev-box` has Claude Code in pane `%3` and `agy` in pane `%8`, connected
- **WHEN** the agent in `dev-box` pane `%3` runs `twb-agent.sh list`
- **THEN** it prints `dev-box:%8` with the agent Antigravity

#### Scenario: A machine that is not connected

- **GIVEN** machine `mac` is not connected to the hub, and the agent that asks opened none there
- **WHEN** it runs `twb-agent.sh list`
- **THEN** no pane of `mac` is printed

#### Scenario: A Copilot CLI pane

- **GIVEN** machine `dev-box` has Claude Code in pane `%3` and Copilot CLI in pane `%9`, connected
- **WHEN** the agent in `dev-box` pane `%3` runs `twb-agent.sh list`
- **THEN** it prints `dev-box:%9` with the agent GitHub Copilot CLI

#### Scenario: A disconnected machine with an agent the caller opened

- **GIVEN** the agent of «plan» opened «tests» on `mac`, where the owner runs another agent, and `mac` stops answering
- **WHEN** the agent of «plan» runs `twb-agent.sh list`
- **THEN** it prints «tests» as opened by it and `unreachable`, and no other pane of `mac`

### Requirement: «Actividad» records each message

«Actividad» SHALL show each message once it is delivered, rejected, expires or ends as undeliverable, with the machine, space and window of its sender and of its receiver, what became of it, whether twb opened a window for it, and whether the owner, a space rule or a team permission accepted it.

#### Scenario: A delivered message

- **GIVEN** the owner accepted a message from `dev-box:%3` to `mac:%2`
- **WHEN** the hub delivers it
- **THEN** «Actividad» shows the message as delivered, accepted by the owner, with both windows

#### Scenario: Delivered in a window twb opened

- **GIVEN** twb opened window `tests` of `api` on `mac` to deliver a message
- **WHEN** the message is delivered
- **THEN** «Actividad» says it was delivered in a new window, and a tap on it opens that window

#### Scenario: Accepted by the team permission

- **GIVEN** «plan» has the team permission
- **WHEN** the hub delivers a message of «plan» in a window it opened for it
- **THEN** «Actividad» says the message was delivered by the team permission

### Requirement: twb opens the window of an accepted message

Once a message to a window that is not open is accepted, and with a team permission once its machine has room, the hub SHALL open one window of that name, without changing the window the owner has in view, start in it the agent the machine starts by default, without skipping permissions, and deliver the message once that agent shows its input box. It SHALL open it in the open session or, with none, in a new one in the folder of that name. The window SHALL keep that name.

#### Scenario: In an open session

- **GIVEN** a message to session `api`, window `tests`, of `mac` waits, `api` is open and the machine's agent is Claude Code
- **WHEN** the owner accepts it
- **THEN** `api` gets a window `tests` with Claude Code, asking for permissions as usual, and the message is its first prompt
- **AND** the window is still named `tests` after that prompt, and whoever is attached to `api` still sees their window

#### Scenario: In a session opened from its folder

- **GIVEN** a message to session `blog`, window `posts`, of `mac` waits, `blog` is not open and is an added folder
- **WHEN** the owner accepts it
- **THEN** a session `blog` opens in that folder with one window, `posts`, whose agent gets the message

#### Scenario: Rejected

- **GIVEN** a message to a window that is not open waits for the owner
- **WHEN** the owner rejects it, or it expires
- **THEN** no window is opened

#### Scenario: Two messages to the same missing window

- **GIVEN** two messages to session `api`, window `tests`, of `mac` were accepted and that window is not open
- **WHEN** the hub delivers them
- **THEN** one window opens and its agent gets both messages, the older first

#### Scenario: The window appeared meanwhile

- **GIVEN** a message to a window that was not open waits, and the owner opens a window of that name with an agent
- **WHEN** the owner accepts the message
- **THEN** the hub delivers it to that agent and opens no window

#### Scenario: The agent does not start

- **GIVEN** the hub opened the window of a message and a minute later no agent runs in it
- **WHEN** the hub checks the message
- **THEN** it ends as undeliverable, and its sender's notice says that the window opened and its agent did not start

#### Scenario: The window cannot be opened

- **GIVEN** a message to a window of folder `blog` was accepted and that folder is no longer on the machine
- **WHEN** the hub tries to open the window
- **THEN** the message ends as undeliverable, and its sender's notice says that the window could not be opened

#### Scenario: The window opens and starting its agent fails

- **GIVEN** the hub opened the window of a message and the machine then refuses the command that starts its agent
- **WHEN** the hub ends the message as undeliverable
- **THEN** it closes that window, so that a later message to the same name opens it again

#### Scenario: The folders cannot be read with the session open

- **GIVEN** the owner accepted a message to the new window `tests` of the open session `api`, and an added folder of `mac` is on a disk that does not answer
- **WHEN** the hub opens the window
- **THEN** `tests` opens in the folder `api` is in, and its agent gets the message

#### Scenario: A name with a backslash

- **GIVEN** a message to window `fix a\b` of `api` opened that window
- **WHEN** another message to that name is accepted
- **THEN** it goes to the same window, and no other opens

#### Scenario: A name with a dollar sign on an older tmux

- **GIVEN** `mac` runs tmux 3.4, which stores the name `price $x` with a backslash before the `$`, and a message to that window of `api` opened it
- **WHEN** another message to `price $x` is accepted
- **THEN** it goes to the same window, and no other opens

#### Scenario: A hub that stops while it opens the window

- **GIVEN** the hub stopped right after opening the window of a message
- **WHEN** it starts again
- **THEN** it delivers the message to the agent of that window and opens no other

#### Scenario: Accepted by the team permission on a full machine

- **GIVEN** a message to a window of `mac` that is not open, accepted by the team permission, and `mac` at its limit of tasks
- **WHEN** a task of `mac` ends
- **THEN** the window opens then, and not before

#### Scenario: Accepted by the team permission and its folder is gone

- **GIVEN** a message to the new window `tests` of session `api`, accepted by the team permission, and `api` is no longer an added folder
- **WHEN** the hub tries to open the window
- **THEN** it opens none, and the message ends as undeliverable

### Requirement: The owner revokes a space rule

«Ajustes › Mensajes entre agentes» SHALL list every space rule, naming both spaces with their machines, and SHALL let the owner revoke each one. After a rule is revoked, messages between its spaces SHALL wait for the owner's decision again, unless a team permission covers them. With no rule, the section SHALL say that there is none.

#### Scenario: Revoking a rule

- **GIVEN** a rule allows space `shop` of `dev-box` and space `api` of `mac`
- **WHEN** the owner revokes it in «Ajustes › Mensajes entre agentes»
- **THEN** the rule leaves the list on every device
- **AND** the next message between those spaces waits for the owner's decision

### Requirement: The receiver replies to a message

`twb-agent.sh reply <id>`, run in the pane a message was delivered to or a launch opened, SHALL send its text to the pane that sent the message or asked for the launch, as a message that waits for the owner's decision or passes by a rule or a team permission like any other. A reply from any other pane, or to what was not delivered, SHALL be refused with 409. A reply to a window that closed SHALL be taken, to open it again; one to an open window that runs no agent SHALL be refused with 409.

#### Scenario: Replying

- **GIVEN** message 42 from `dev-box:%3` was delivered to `mac:%2`
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42` with a text
- **THEN** a new message from `mac:%2` to `dev-box:%3` waits for the owner's decision, marked as a reply to message 42

#### Scenario: Replying from another pane

- **GIVEN** message 42 was delivered to `mac:%2`
- **WHEN** the agent in `mac:%6` runs `twb-agent.sh reply 42`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: The sender's window closed

- **GIVEN** message 42 from window `checkout` of `shop` on `dev-box` was delivered to `mac:%2`, and that window closed
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42` with a text
- **THEN** a new message to that window waits for the owner's decision, and the command says that twb opens the window again, with an agent that does not know the earlier conversation

#### Scenario: The sender's agent exited

- **GIVEN** message 42 from `dev-box:%3` was delivered to `mac:%2`, and `%3` now runs a shell
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: The sender's pane closed and only the receiver is left in its window

- **GIVEN** panes `%2` and `%6` of one window run an agent each, message 42 from `%2` was delivered to `%6`, and `%2` closed
- **WHEN** the agent in `%6` runs `twb-agent.sh reply 42`
- **THEN** the hub answers 409 and keeps no message, and never sends `%6` its own reply

#### Scenario: A report to the agent that launched it

- **GIVEN** the agent of «plan» launched «tests», which runs in its pane
- **WHEN** the agent of «tests» runs `twb-agent.sh reply` with the id of that launch
- **THEN** the hub takes a message from «tests» to the pane of «plan»

### Requirement: Antigravity runs the command without a prompt only in safe forms

The kit's `PreToolUse` hook of `agy` SHALL approve `twb-agent.sh` without a permission prompt in exactly the forms it allows Claude Code, and SHALL leave any other command line to `agy`'s own permissions, but for the ones that open an agent around twb, which `agent-launch` refuses.

#### Scenario: A send with a here-document

- **WHEN** `agy` runs `twb-agent.sh send mac:%2` with its text in a quoted here-document
- **THEN** it runs without a permission prompt

#### Scenario: A command chained after the command

- **WHEN** `agy` runs `twb-agent.sh list; rm -rf ~/x`
- **THEN** the hook does not approve it and `agy` asks the owner

### Requirement: Copilot CLI runs the command without a prompt only in safe forms

The kit's hook SHALL approve `twb-agent.sh` for Copilot CLI without a permission prompt in exactly the forms it allows Claude Code, and SHALL leave any other command line to Copilot CLI's own permissions, but for the ones that open an agent around twb, which `agent-launch` refuses.

#### Scenario: Listing the agents

- **WHEN** Copilot CLI runs `twb-agent.sh list`
- **THEN** the hook approves it and Copilot CLI asks for no confirmation

#### Scenario: Another command behind it

- **WHEN** Copilot CLI runs `twb-agent.sh list; rm -rf ~/x`
- **THEN** the hook does not approve it and Copilot CLI asks the owner

### Requirement: A waiting message shows under the terminal

On the phone, with a window open, the strip under the terminal that lists the other panes waiting for the owner SHALL also show, before the panes, each message that waits for the owner's decision, with 📨 and the windows of its sender and its receiver, and each launch, with 🤖, the window that asks and its title. A tap on one SHALL open its card over the terminal, with its whole text and the three decisions; the card SHALL close once it is decided, on this device or another.

#### Scenario: A message arrives with a window open

- **GIVEN** the owner has a window open on the phone and no pane waits for them
- **WHEN** a message from window `checkout` to window `tests` starts to wait
- **THEN** the strip appears under the terminal with «📨 checkout → tests»

#### Scenario: Deciding from the strip

- **GIVEN** the strip shows a waiting message
- **WHEN** the owner taps it and then «Aceptar»
- **THEN** the message is accepted, the card closes, the message leaves the strip and the same window is still open

#### Scenario: A message about the open window

- **GIVEN** the open window is the receiver of a waiting message
- **WHEN** the owner looks at the strip
- **THEN** the message shows in it

#### Scenario: Decided on another device

- **GIVEN** the card of a message is open over the terminal
- **WHEN** the owner rejects the message on another device
- **THEN** the card closes and the message leaves the strip

#### Scenario: A launch waits

- **GIVEN** a window open on the phone, and the agent of «plan» asks to launch «Pagos»
- **WHEN** the owner looks at the strip under the terminal and taps the launch
- **THEN** the strip shows it with 🤖, «plan» and «Pagos», and its card opens over the terminal with its whole prompt

### Requirement: The command says where a message comes from and goes

`twb-agent.sh send`, `reply` and `status` SHALL print, besides the message's id and state, the machine, session and window of its sender and of its receiver, and whether twb opens or opened the receiver's window for it.

#### Scenario: A send to a new window

- **WHEN** an agent of window `checkout` of `shop` on `dev-box` sends a message to the new window `tests` of `api` on `mac`
- **THEN** the command prints both ends' machine, session and window, and that twb opens the window when the message is accepted

#### Scenario: A send by number

- **WHEN** an agent sends a message to the number `4.3`, the window `tests` of `api` on `mac`
- **THEN** the command prints `mac`, `api` and `tests` as the receiver's

#### Scenario: A hub that answers without the ends

- **GIVEN** a machine whose kit is newer than the hub
- **WHEN** an agent sends a message to an address
- **THEN** the command prints the id and the state, with no error

### Requirement: The list names each machine's open sessions

`twb-agent.sh list` SHALL also print, for each connected machine, the id `send` takes, its name and the names of its open sessions, each with its number in the side list, those without an agent included.

#### Scenario: A session with no agent

- **GIVEN** `mac` is connected and its session `blog`, the space number 5, runs only a shell
- **WHEN** an agent runs `twb-agent.sh list`
- **THEN** it prints `mac` with `5` and `blog` among its sessions

#### Scenario: A kit older than the hub

- **GIVEN** a machine whose kit knows no numbers
- **WHEN** an agent there runs `twb-agent.sh list`
- **THEN** it prints the agents and the sessions as before

## ADDED Requirements

### Requirement: A message can name its receiver by its number

`twb-agent.sh send <space>.<window>`, with the numbers the side list shows, SHALL send its text to the agent of that window. `send <space>` SHALL do so when that space has one window. The hub SHALL turn the number into its window when the message arrives, and keep that window whatever moves later. It SHALL answer 404 when no space or window has that number, and 409 when the space has several windows and none is named, or the window runs no agent or several, saying which there are.

#### Scenario: An agent by its number

- **GIVEN** the window 3 of the space number 4 runs one agent, in the pane `%2` of `mac`
- **WHEN** the owner writes to an agent «Mándale un mensaje al agente 4.3» and it runs `twb-agent.sh send 4.3` with a text
- **THEN** the message goes to `mac:%2`, under the rules of any other message

#### Scenario: The list moves while the message waits

- **GIVEN** a message sent to `4.3` that waits for the owner's decision
- **WHEN** the owner moves that space to the first place and accepts the message
- **THEN** it reaches the window that was `4.3` when it was sent

#### Scenario: A space with one window

- **GIVEN** the space number 8 has one window, which runs an agent
- **WHEN** an agent sends a message to `8`
- **THEN** it goes to that agent

#### Scenario: A space with several windows

- **GIVEN** the space number 4 has the windows 1 and 3
- **WHEN** an agent sends a message to `4`
- **THEN** the hub answers 409 with `4.1` and `4.3` and their names, and keeps no message

#### Scenario: A space of a machine that does not answer

- **GIVEN** the space number 5 is on `mac`, which is not connected
- **WHEN** an agent sends a message to `5.1`
- **THEN** the hub answers 404 saying that no open space has the number 5
