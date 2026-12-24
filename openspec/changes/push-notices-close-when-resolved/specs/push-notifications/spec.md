## ADDED Requirements

### Requirement: A window's notice closes once its pane no longer waits

The push notification of a pane's question, permission or finished turn SHALL close on every device that shows it once the pane leaves the state it had when the notice was sent, or once the pane closes, the restart of its tmux server included. A permission request SHALL still wait while its menu is on the pane's screen. A question that becomes a permission request, or a permission request that becomes a question, SHALL still wait.

#### Scenario: A question answered at the computer

- **GIVEN** an Android phone with the panel closed shows the notice of a question
- **WHEN** the owner answers it in the computer's terminal and the agent goes on working
- **THEN** the notice leaves the phone

#### Scenario: The window's next notice goes only to the computer

- **GIVEN** an Android phone with the panel closed shows the notice of a question
- **WHEN** the owner answers it at the computer and the turn ends at once, so its notice goes only to the computer
- **THEN** the question's notice leaves the phone
- **AND** the finished turn's notice stays on the computer

#### Scenario: A finished turn seen on another device

- **GIVEN** a phone shows the notice of a finished turn, whose window shows ✅
- **WHEN** the owner opens that window in the panel of a computer and it turns 🤖
- **THEN** the notice leaves the phone

#### Scenario: A pane that closes

- **GIVEN** a phone shows the notice of a question
- **WHEN** the question's pane closes
- **THEN** the notice leaves the phone

#### Scenario: tmux restarts and another pane takes the id

- **GIVEN** a phone shows the notice of a question of pane `%3`
- **WHEN** the machine's tmux server restarts and its new pane `%3` asks a question too
- **THEN** the notice of the first question leaves the phone

#### Scenario: Another agent of the pane works while a permission waits

- **GIVEN** a phone shows the notice of a permission request
- **WHEN** a subagent of the same pane uses a tool and the machine's kit marks the pane 🔨, with the permission's menu still on screen
- **THEN** the notice stays
- **AND** it closes once the owner answers the menu

#### Scenario: A question still waiting

- **GIVEN** a phone shows the notice of a question
- **WHEN** the owner opens the panel on another device without answering it
- **THEN** the notice stays on the phone

#### Scenario: A finished pane that never showed its mark

- **GIVEN** a terminal idle for 150 seconds shows a pane whose turn ends, so the pane shows 🤖 and the hub sends its notice
- **WHEN** the pane stays as it is
- **THEN** the notice stays
- **AND** it closes once the agent of that pane works again

#### Scenario: Answered while the hub prepares the notice

- **GIVEN** the hub is reading the options of a question to send its notice
- **WHEN** the owner answers the question before the notice goes out
- **THEN** the notice closes on the devices that got it

#### Scenario: A machine that disconnects

- **GIVEN** a phone shows the notice of a question
- **WHEN** the hub loses the connection with the question's machine
- **THEN** the notice stays until the machine is back and its pane no longer waits

### Requirement: A pane waits for the owner while its permission menu is on screen

A pane whose agent asked for a permission SHALL show the attention state (💬) in the panel and stay in «Pendientes» for as long as the permission's menu is on its screen, also when another agent of the pane works meanwhile. Once the menu is gone and the agent works, it SHALL show the working state (🔨) and leave «Pendientes». A restart of the hub SHALL NOT take it out while the menu is on screen. A screen that cannot be read SHALL leave in «Pendientes» a pane it already lists.

#### Scenario: A subagent works while a permission waits

- **GIVEN** «Pendientes» lists a pane that asks for a permission
- **WHEN** a subagent of the pane uses a tool, with the permission's menu still on screen
- **THEN** «Pendientes» still lists the pane and its window shows 💬

#### Scenario: The permission is answered

- **GIVEN** a pane that asks for a permission while a subagent of the pane works
- **WHEN** the owner answers the menu and the agent goes on working
- **THEN** the pane leaves «Pendientes» and its window shows 🔨

#### Scenario: The hub restarts while the permission waits

- **GIVEN** a pane that asks for a permission while a subagent of the pane works
- **WHEN** the hub restarts
- **THEN** «Pendientes» lists the pane again, with no new notice

#### Scenario: The hub restarts and cannot read the screen at first

- **GIVEN** a pane that asks for a permission while a subagent of the pane works, with its notice open
- **WHEN** the hub restarts and its first look at the pane's screen fails or catches it half drawn
- **THEN** «Pendientes» lists the pane and its notice stays

#### Scenario: The screen cannot be read

- **GIVEN** a pane that asks for a permission while a subagent of the pane works
- **WHEN** the hub cannot read the pane's screen
- **THEN** «Pendientes» still lists the pane

#### Scenario: A subagent works right after the request

- **GIVEN** a pane has just asked for a permission and the hub has not read its machine since
- **WHEN** a subagent of the pane uses a tool before the hub reads it
- **THEN** «Pendientes» lists the pane and its notice stays until the owner answers the menu

### Requirement: A notice kept in «Actividad» closes when the owner opens «Actividad»

The push notification of an event that «Actividad» keeps (an automation or a scheduled message that could not launch, an account's limit or switch, a worktree that could not be deleted) SHALL close on every device that shows it once the owner opens «Actividad» on any device. A notice that arrives with «Actividad» already open SHALL close once the owner uses that page or comes back to it, not as it arrives.

#### Scenario: Opening «Actividad» on the computer

- **GIVEN** a phone shows the notice of an automation that could not launch
- **WHEN** the owner opens «Actividad» on a computer
- **THEN** the notice leaves the phone

#### Scenario: «Actividad» left open with nobody in front

- **GIVEN** a computer shows «Actividad» on screen and the owner has left
- **WHEN** an automation cannot launch and its notice reaches the phone
- **THEN** the notice stays on the phone
- **AND** it closes once the owner moves the mouse, presses a key or taps on that page

#### Scenario: Opening the panel without «Actividad»

- **GIVEN** a phone shows the notice of an automation that could not launch
- **WHEN** the owner opens the panel on that phone and not «Actividad»
- **THEN** the notice stays

### Requirement: The panel closes its device's resolved notices

While it is connected, the panel SHALL close on its device each notice the hub says is resolved, whether it shows on screen or not. When it opens or reconnects, it SHALL close those resolved meanwhile. A notice resolved before its notification shows SHALL close as it shows. This SHALL work in every browser that takes push notifications. It SHALL leave alone a notice still open, one sent after the hub's last word and the test notification.

#### Scenario: Resolved while the panel was closed

- **GIVEN** an iPhone with the panel closed shows the notices of a question and of a permission request
- **AND** the owner answers the question at the computer
- **WHEN** the owner opens the panel on the iPhone
- **THEN** the question's notice closes and the permission request's stays

#### Scenario: Resolved before the notification shows

- **GIVEN** a computer with the panel open in Firefox
- **WHEN** the owner answers a question while the hub prepares its notice, and the notification shows after the hub's list has left it out
- **THEN** the panel closes the notification

#### Scenario: A notice newer than what the panel knows

- **GIVEN** a phone's panel holds the hub's list of open notices from a moment ago
- **WHEN** a push shows a new notice before the panel gets the next list
- **THEN** the panel does not close the new notice

#### Scenario: The hub restarts

- **GIVEN** a phone shows the notice of a question that still waits
- **WHEN** the hub restarts and the phone's panel reconnects
- **THEN** the notice stays
- **AND** it closes once the question is answered

### Requirement: A resolved notice closes on a phone with the panel closed

When a notice is resolved, the hub SHALL send a push that shows nothing and closes it to each browser subscribed through Google's push service that was sent the notice and has not told the hub that it no longer shows it. When the push service fails for a reason that may pass, the hub SHALL try again. The hub SHALL send no such push to any other browser. The mute and the quiet schedule SHALL NOT hold it back.

#### Scenario: An iPhone

- **GIVEN** an iPhone subscribed through Apple's push service was sent the notice of a question
- **WHEN** the question is answered at the computer
- **THEN** the hub sends no push to the iPhone

#### Scenario: Chrome's Beta channel

- **GIVEN** a browser subscribed through `jmt17.google.com`, the push host of Chrome's Beta, Dev and Canary channels, was sent the notice of a question
- **WHEN** the question is answered at the computer
- **THEN** the hub sends it the closing push

#### Scenario: The push service fails for a moment

- **GIVEN** an Android phone with the panel closed shows the notice of a question
- **WHEN** the question is answered and Google's push service answers 503 to the closing push
- **THEN** the hub sends it again 1 minute later and the notice leaves the phone

#### Scenario: A device that was not sent the notice

- **GIVEN** the notice of a finished turn went only to the computer where the owner was
- **WHEN** the finished turn is seen
- **THEN** the hub sends no push to the phone

#### Scenario: A notice answered or dismissed on the phone

- **GIVEN** two Android phones show the notice of a message
- **WHEN** the owner taps «Aceptar» on it on one of them
- **THEN** the hub sends the closing push only to the other one

#### Scenario: Resolved during the quiet schedule

- **GIVEN** an Android phone shows the notice of a question sent just before the quiet schedule started
- **WHEN** the question is answered inside the quiet schedule
- **THEN** the hub sends the closing push and the notice leaves the phone

### Requirement: Closing a notice never takes a newer one with it

A closing push SHALL close only the notice it is about and older ones of the same tag. It SHALL carry the topic of its notice, so that it takes the place of a notice still pending in the push service, and a phone without connection never shows it. A closing push SHALL NOT replace a newer notice pending there.

#### Scenario: The same window asks again

- **GIVEN** a phone shows the notice of a question
- **WHEN** the owner answers it at the computer and the agent asks another question in that window at once
- **THEN** the phone ends up showing the second question's notice

#### Scenario: Resolved before the phone connects

- **GIVEN** a phone without connection, with the notice of a question pending in Google's push service
- **WHEN** the question is answered at the computer and the phone connects
- **THEN** the phone shows no notice of that question
