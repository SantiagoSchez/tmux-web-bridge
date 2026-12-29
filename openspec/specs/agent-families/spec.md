# agent-families Specification

## Purpose
Shows the agents that one agent opens through twb, on any machine, as one family on the board and in the side list. It also defines the permission the owner can give that family and who hears when one of its agents finishes.

## Requirements

### Requirement: A card keeps which agent opened it

When the hub opens a window for an agent's message or launch, the card of that window SHALL keep which agent opened it, its orchestrator, until the card leaves the board. The hub SHALL keep it across its restarts, whichever of the two happens first: the card appears or the window's opening is recorded. A message to a window that was already open SHALL NOT change who opened it.

#### Scenario: A window opened for a message

- **GIVEN** the agent in the window «plan» of `dev-box` sends a message to the window «tests» of `mac`, which is not open
- **WHEN** the message is accepted and the hub opens the window
- **THEN** the card of «tests» keeps «plan» as its orchestrator

#### Scenario: The hub restarts

- **GIVEN** the card of «tests» keeps «plan» as its orchestrator
- **WHEN** the hub restarts
- **THEN** the card still keeps it

#### Scenario: A message to an open agent

- **GIVEN** the owner opened the agent in the window «docs»
- **WHEN** the agent in «plan» sends it a message and the owner accepts it
- **THEN** the card of «docs» has no orchestrator

### Requirement: The family survives a restart of its agents

A card SHALL keep its place in the family when the agent of its window restarts. When a machine's tmux server restarts, the new card of a window SHALL take the family ties of the card that window had, matched by machine, space and window name. When two cards match, neither SHALL take them.

#### Scenario: The agent restarts in its window

- **GIVEN** «tests», which «plan» opened
- **WHEN** its agent exits and starts again in the same window
- **THEN** its card still names «plan»

#### Scenario: The tmux server restarts

- **GIVEN** «plan» on `dev-box` opened «tests» on `mac`
- **WHEN** the tmux server of `dev-box` restarts and the window «plan» of the same space comes back with an agent
- **THEN** the new card of «plan» lists «tests» among its agents

#### Scenario: Two windows with the same name

- **GIVEN** a space with two windows «tests», one of them opened by «plan»
- **WHEN** the tmux server restarts and both come back
- **THEN** neither of the new cards has an orchestrator

### Requirement: The orchestrator's card shows its agents

The card and the detail of an agent that opened others SHALL show the section «Sus agentes»: how many there are and how many are in each state, and one line per agent with its window, its machine and its state. An agent opened by one of its agents SHALL count too. The lines SHALL be text on the card, and in the detail each one SHALL open that agent's detail.

#### Scenario: Agents on two machines

- **GIVEN** «plan» opened five agents on `linux-box` and `mac`: three work, one asks for permission and one finished
- **WHEN** the owner looks at the card of «plan»
- **THEN** it shows «5 agentes: 3 trabajando, 1 te espera, 1 ha terminado» and one line for each

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan» opened «api», and «api» opened «api-tests»
- **WHEN** the owner looks at the card of «plan»
- **THEN** it counts two agents, «api» and «api-tests»

#### Scenario: Opening an agent from the detail

- **GIVEN** the detail of «plan» is open
- **WHEN** the owner presses the line of «tests»
- **THEN** the detail of «tests» opens

### Requirement: A card names the agent that opened it

The card and the detail of an agent that another one opened SHALL show the window of its orchestrator. The card SHALL stay in the column its own state gives it. A screen reader SHALL hear «Abierto por» and that name.

#### Scenario: A child that works

- **GIVEN** «plan», in «En reposo», opened «tests», which works
- **WHEN** the owner looks at the board
- **THEN** the card of «tests» is in «Trabajando» and names «plan»

#### Scenario: A grandchild

- **GIVEN** «plan» opened «api», and «api» opened «api-tests»
- **WHEN** the owner looks at the card of «api-tests»
- **THEN** it names «api»

### Requirement: The board shows one family at a time when asked

Pressing «Sus agentes» on a card, or the name of its orchestrator, SHALL leave on the board only the cards of that whole family, from the agent at its top down. The counts of the columns and the jump to who waits SHALL then cover only that family. A visible button SHALL name the family by its top agent's window and remove the filter. The filter SHALL belong to that device, follow the family when its agents move to new cards, and end when it has no card left.

#### Scenario: Filtering from a child

- **GIVEN** «plan» opened «api» and «tests», and four more agents are on the board
- **WHEN** the owner presses the name «plan» on the card of «tests»
- **THEN** the board shows «plan», «api» and «tests» only, and a button to see all again

#### Scenario: On a phone

- **GIVEN** the board of a phone filtered to a family with one agent waiting, and another agent outside it waiting too
- **WHEN** the owner looks at the tabs and at the button of the header that jumps to who waits
- **THEN** both count one, and the jump goes to the agent of the family

#### Scenario: Removing the filter

- **GIVEN** the board filtered to a family
- **WHEN** the owner presses the button that names it, or goes back on the phone
- **THEN** the board shows every card again

#### Scenario: Its agents restart

- **GIVEN** the board filtered to the family of «plan»
- **WHEN** the tmux of its machine restarts and «plan» and its agents come back in new cards
- **THEN** the board shows the new cards of the family

### Requirement: The owner separates a card from its family

The «⋯» menu of an agent that another one opened, on the board and in its row of the side list while it hangs, SHALL offer «Separar», which removes its orchestrator. The agents it opened SHALL stay with it as a family of its own. From then on the notices and permissions of its former family SHALL NOT apply to it.

#### Scenario: Separating a card

- **GIVEN** «plan» opened «api», and «api» opened «api-tests»
- **WHEN** the owner presses «Separar» on the card of «api»
- **THEN** «plan» no longer lists «api» nor «api-tests», «api» names no orchestrator, and «api» still lists «api-tests»

#### Scenario: Its next finished turn

- **GIVEN** the owner separated «api» from «plan»
- **WHEN** «api» finishes a turn
- **THEN** the owner gets the notice and «plan» gets none

### Requirement: A family outlives its orchestrator

When the window of an orchestrator closes, its card in «Hechas» SHALL still list its agents, and theirs SHALL still name it. When that card leaves the board, the cards of its agents SHALL keep its name as text and no longer filter by it.

#### Scenario: The orchestrator closes first

- **GIVEN** «plan» opened «tests», which still works
- **WHEN** the window of «plan» closes
- **THEN** the card of «plan» in «Hechas» shows «1 agente: 1 trabajando», and the card of «tests» names «plan»

#### Scenario: The orchestrator's card is gone

- **GIVEN** the card of «plan» left «Hechas»
- **WHEN** the owner looks at the card of «tests»
- **THEN** it says «plan» opened it, and pressing the name does nothing

### Requirement: Agents on a disconnected machine stay in the family

While the machine of an agent does not answer, its line in «Sus agentes» SHALL be dimmed and say «sin conexión» instead of its state, and the summary SHALL count it so. `twb-agent.sh list` SHALL print, for each agent the caller opened that is still on the board, that the caller opened it, and SHALL include as `unreachable` the ones whose machine does not answer and whose card is not in «Hechas».

#### Scenario: A machine that sleeps

- **GIVEN** «plan» opened «tests» on `mac` and «api» on `linux-box`, both working
- **WHEN** `mac` stops answering
- **THEN** the card of «plan» shows «2 agentes: 1 trabajando, 1 sin conexión», with the line of «tests» dimmed and ending in «sin conexión»

#### Scenario: The orchestrator asks

- **GIVEN** the same family with `mac` not answering
- **WHEN** the agent in «plan» runs `twb-agent.sh list`
- **THEN** «api» is marked as opened by it, and «tests» shows as opened by it and `unreachable`

### Requirement: The owner lets an orchestrator open its team

The card of a launch, or of a message that opens a window, that waits for the owner SHALL offer «Permitir a su equipo». It SHALL accept that opening and give its sender the team permission, and accept the sender's other waiting openings that the permission covers. The push notification SHALL NOT offer it. The panel SHALL say on that card what it allows.

#### Scenario: The first launch

- **GIVEN** the agent in «plan» launched three agents, which wait for the owner
- **WHEN** the owner presses «Permitir a su equipo» on one of them
- **THEN** the three are accepted, and the fourth launch of «plan» is accepted without asking and without a push notification

#### Scenario: From the notification

- **GIVEN** a launch waits for the owner
- **WHEN** its push notification reaches the phone
- **THEN** it offers «Aceptar» and «Rechazar» only

### Requirement: The team permission covers an orchestrator and the agents it opens

The team permission SHALL accept, on any machine, a launch or a message from the orchestrator that opens a window in a folder the owner added, and the messages between the orchestrator and the agents it opened, in both directions. It SHALL NOT cover messages between two agents it opened, messages to an agent it did not open, or what those agents open.

#### Scenario: A report to the orchestrator

- **GIVEN** «plan» has the team permission and opened «tests»
- **WHEN** «tests» sends «plan» a message
- **THEN** it is delivered without asking the owner

#### Scenario: Two agents of the same orchestrator

- **GIVEN** «plan» has the team permission and opened «api» and «tests»
- **WHEN** «api» sends «tests» a message, and no space rule allows it
- **THEN** the message waits for the owner

#### Scenario: An agent it did not open

- **GIVEN** «plan» has the team permission, and the owner opened «docs»
- **WHEN** «plan» sends «docs» a message, and no space rule allows it
- **THEN** the message waits for the owner

#### Scenario: One of its agents opens another

- **GIVEN** «plan» has the team permission and opened «api»
- **WHEN** «api» launches an agent
- **THEN** the launch waits for the owner

### Requirement: Openings under the team permission respect the machine's limit

A message that the team permission accepted and that has to open a window SHALL wait while the queue could start no task on that machine, whose tasks already waiting go first, and open it when there is room. `twb-agent.sh status` SHALL say that it waits and why. A message the owner or a space rule accepted SHALL open its window as before.

#### Scenario: A full machine

- **GIVEN** «plan» has the team permission and `mac` is at its limit
- **WHEN** «plan» sends a message to a window of `mac` that is not open
- **THEN** no window opens, and `twb-agent.sh status` says it waits because the machine is at its limit
- **AND** the window opens when a task of `mac` ends

### Requirement: The team permission ends with its orchestrator

The team permission SHALL end when the orchestrator's card goes to «Hechas», whoever sends it there, and when its machine's tmux server restarts. Reopening the card SHALL NOT bring it back. What was already accepted SHALL stay accepted.

#### Scenario: The orchestrator's window closes

- **GIVEN** «plan» has the team permission
- **WHEN** its window closes, and later the window «plan» opens again and its agent launches another one
- **THEN** the launch waits for the owner

#### Scenario: The hub restarts

- **GIVEN** «plan» has the team permission
- **WHEN** the hub restarts while the window of «plan» stays open
- **THEN** «plan» still has it

### Requirement: The owner revokes a team permission

«Ajustes › Mensajes entre agentes» SHALL list each orchestrator with the team permission, with its window, space and machine, how many agents it opened and since when, and «Revocar», which asks first. Once revoked, on every device, its next openings and messages SHALL wait for the owner again. Its agents SHALL keep running and stay in its family.

#### Scenario: Revoking

- **GIVEN** «plan» has the team permission and opened two agents
- **WHEN** the owner revokes it and «plan» launches another agent
- **THEN** the launch waits for the owner, and «plan» still lists its two agents

### Requirement: The orchestrator hears when one of its agents finishes

When an agent that another one opened finishes a turn, the hub SHALL write a notice to its orchestrator, once its input box is empty and without changing what is typed there. The notice SHALL be written by twb alone, name the agent, its machine and its address, and hold nothing the agent wrote. Agents that finish while it waits SHALL share one. Once written, the turn SHALL count as seen and the owner SHALL get no push notification for it.
#### Scenario: An agent finishes

- **GIVEN** «plan» opened «tests» on `mac`, and the input box of «plan» is empty
- **WHEN** «tests» finishes its turn
- **THEN** the agent in «plan» gets one line marked `[twb]` saying that «tests» finished, with its address
- **AND** the owner gets no push notification, and the card of «tests» goes to «En reposo»

#### Scenario: Several finish while the owner writes

- **GIVEN** the owner has a half-written text in the box of «plan»
- **WHEN** «api» and «tests» finish, and then the owner sends that text
- **THEN** «plan» gets one notice that names both, and the owner's text was never changed

#### Scenario: A question

- **GIVEN** «plan» opened «tests»
- **WHEN** «tests» asks for permission or asks its owner something
- **THEN** the owner gets the push notification as for any other agent, and «plan» gets none

#### Scenario: An agent with agents of its own

- **GIVEN** «plan» opened «api», and «api» opened «tests», which works
- **WHEN** «api» finishes its turn, then «tests» finishes and «api» starts no turn in one minute
- **THEN** «plan» gets the notice of «api» then, and not before

### Requirement: The owner hears when the orchestrator cannot

When the notice of a finished turn cannot be written to the orchestrator, because its window closed, its machine does not answer or 10 minutes pass without an empty input box, the owner SHALL get the push notification of that finished turn, unless the turn was seen or the agent works again.

#### Scenario: The orchestrator closed

- **GIVEN** «plan» opened «tests», and the window of «plan» closed
- **WHEN** «tests» finishes its turn
- **THEN** the owner gets the push notification at once

#### Scenario: The box stays occupied

- **GIVEN** «tests» finished and the box of «plan» holds a half-written text
- **WHEN** 10 minutes pass
- **THEN** the owner gets the push notification of «tests», and «plan» gets no notice of that turn

### Requirement: An orchestrator's finished turn waits for its agents

The hub SHALL hold back an orchestrator's finished turn, for the owner and for the agent that opened it, while an agent of its family below it works or is being opened, a notice for it is not written yet, or an opening one of them asked for waits for the owner. Once nothing holds it and the orchestrator starts no turn within one minute, the hub SHALL send it, unless the turn was seen. Its card SHALL show the finished turn meanwhile.

#### Scenario: Waiting for its agents

- **GIVEN** «plan» opened «api» and «tests», which work
- **WHEN** «plan» finishes its turn, then both finish, and «plan» works on their results and finishes
- **THEN** the owner gets one push notification, for the last turn of «plan»

#### Scenario: A report arrives while it works

- **GIVEN** «plan» works, no agent of its family does any more, and twb writes the report of «tests» into «plan»
- **WHEN** «plan» finishes that turn, reads the report in another one right after, and finishes it
- **THEN** the owner gets one push notification, for the last turn of «plan»

#### Scenario: A launch waits for the owner

- **GIVEN** «plan» asked to launch «tests», and the owner has not decided yet
- **WHEN** «plan» finishes its turn
- **THEN** the owner gets the push notification of the launch, and none of the finished turn

#### Scenario: Nothing wakes it

- **GIVEN** «plan» finished its turn while «tests» worked
- **WHEN** the owner closes the window of «tests» and «plan» starts no turn in one minute
- **THEN** the owner gets the push notification of «plan»

#### Scenario: The hub restarts meanwhile

- **GIVEN** the finished turn of «plan» waits for its agents
- **WHEN** the hub restarts
- **THEN** that turn sends no notice, and the card of «plan» still shows it as finished and not seen
