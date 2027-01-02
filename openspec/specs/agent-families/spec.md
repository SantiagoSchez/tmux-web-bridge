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

The card of an agent that opened others SHALL hold them as its team: a row per agent, under the one that opened it and in the order they were opened, with its mascot, its window, its state and for how long, the progress of its change, its branch and, unless said right above, its machine. An agent in a row SHALL have no card of its own. The detail SHALL show the same rows under «Sus agentes». Pressing a row SHALL open that agent's detail, and pressing the message it carries, its conversation.

#### Scenario: Agents on two machines

- **GIVEN** «plan», at work, opened five agents on `linux-box` and `mac`: three work, one asks for permission and one finished
- **WHEN** the owner looks at the card of «plan»
- **THEN** it shows «5 agentes: 1 te espera, 1 ha terminado, 3 trabajando», a row for each one that works and a gap for each of the other two

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan», at work, opened «api», and «api» opened «api-tests»
- **WHEN** the owner looks at the card of «plan»
- **THEN** it counts two agents, with the row of «api-tests» under the one of «api»

#### Scenario: Opening an agent from the detail

- **GIVEN** the detail of «plan» is open
- **WHEN** the owner presses the row of «tests»
- **THEN** the detail of «tests» opens

#### Scenario: An orchestrator at rest

- **GIVEN** «plan» in «En reposo» opened «tests», at rest too
- **WHEN** the owner looks at the board
- **THEN** the card of «plan» in «En reposo» has the row of «tests», at rest, and «En reposo» has no card for it

#### Scenario: A row on the card

- **GIVEN** the row of «tests» in the team of «plan», on its card
- **WHEN** the owner presses the row of «tests»
- **THEN** the detail of «tests» opens, not the one of «plan»

#### Scenario: A queued agent

- **GIVEN** «plan» launched «docs», which waits in the queue in the second place
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «docs» says that it is in the queue, and its place

#### Scenario: A message on a row

- **GIVEN** the row of «tests» shows the last message it received
- **WHEN** the owner presses the message
- **THEN** the conversation of «tests» with its sender opens, and not the detail of «tests»

### Requirement: A card names the agent that opened it

The detail of an agent that another one opened, and its card while it has one, SHALL show the window of its orchestrator: the card as «Del equipo de» while its gap is on the board and as «Abierto por» otherwise, and the detail as «Abierto por». A screen reader SHALL hear those words and the name.

#### Scenario: A child that works

- **GIVEN** «plan», in «En reposo», opened «tests», which works
- **WHEN** the owner looks at the board and opens the detail of «tests»
- **THEN** its card in «Trabajando» says «Del equipo de plan», and its detail says «Abierto por plan»

#### Scenario: A child that asks

- **GIVEN** «plan», in «En reposo», opened «tests», which asks a question
- **WHEN** the owner looks at the board
- **THEN** the card of «tests» is in «Te esperan» and says «Del equipo de plan»

#### Scenario: A grandchild

- **GIVEN** «plan» opened «api», and «api» opened «api-tests», which finished its turn
- **WHEN** the owner looks at the card of «api-tests»
- **THEN** it names «api»

### Requirement: The board shows one family at a time when asked

Pressing «Ver solo este equipo» in a team, or the name after «Abierto por», SHALL leave on the board only that whole family, from the agent at its top down. The counts of the columns and the jump to who waits SHALL then cover only that family. A visible button SHALL name the family by its top agent's window and remove the filter. The filter SHALL belong to that device, follow the family when its agents move to new cards, and end when it has no card left.

#### Scenario: Filtering from a child

- **GIVEN** «plan» opened «api» and «tests», and four more agents are on the board
- **WHEN** the owner presses the name «plan» in the detail of «tests»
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

The «⋯» menu of an agent that another one opened, on the board and in its row of the side list while it hangs, SHALL offer «Separar», which removes its orchestrator and gives it a card of its own. The agents it opened SHALL stay with it as a family of its own. From then on the notices and permissions of its former family SHALL NOT apply to it.

#### Scenario: Separating a card

- **GIVEN** «plan» opened «api», and «api» opened «api-tests»
- **WHEN** the owner chooses «Separar» in the detail of «api»
- **THEN** «plan» no longer lists «api» nor «api-tests», «api» names no orchestrator, and «api» has a card of its own with «api-tests» in its team

#### Scenario: Its next finished turn

- **GIVEN** the owner separated «api» from «plan»
- **WHEN** «api» finishes a turn
- **THEN** the owner gets the notice and «plan» gets none

### Requirement: A family outlives its orchestrator

When the window of an orchestrator closes, its card in «Hechas» SHALL still hold its team, with a gap for each agent that is not done, and the cards of those SHALL still name it. When that card leaves the board, the cards of its agents SHALL keep its name as text and no longer filter by it.

#### Scenario: The orchestrator closes first

- **GIVEN** «plan» opened «tests», which still works
- **WHEN** the window of «plan» closes
- **THEN** the card of «plan» in «Hechas» shows «1 agente: 1 trabajando» and a gap that says that «tests» is in «Trabajando»
- **AND** «tests» has a card in «Trabajando» that says «Del equipo de plan»

#### Scenario: The orchestrator's card is gone

- **GIVEN** the card of «plan» left «Hechas»
- **WHEN** the owner looks at the card of «tests»
- **THEN** it says «plan» opened it, and pressing the name does nothing

### Requirement: Agents on a disconnected machine stay in the family

While the machine of an agent does not answer, its row SHALL be dimmed and say «sin conexión» instead of its state, and the summary SHALL count it so. With the team folded, its mascot SHALL be dimmed, and no other one by that machine. `twb-agent.sh list` SHALL print, for each agent the caller opened that is still on the board, that the caller opened it, and SHALL include as `unreachable` the ones whose machine does not answer and whose card is not in «Hechas».

#### Scenario: A machine that sleeps

- **GIVEN** «plan», at work, opened «tests» on `mac` and «api» on `linux-box`, both working
- **WHEN** `mac` stops answering
- **THEN** the card of «plan» shows «2 agentes: 1 trabajando, 1 sin conexión», with the row of «tests» dimmed and saying «sin conexión»

#### Scenario: A folded team

- **GIVEN** the team of «plan», at work on `linux-box`, folded, with «review» at work on `mac`
- **WHEN** `linux-box` stops answering
- **THEN** the card of «plan» is dimmed, and the mascot of «review» is not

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

The team permission SHALL accept, on any machine, a launch or a message from the orchestrator that opens a window in a folder the owner added, or opens again an agent that closed in a worktree of that folder's repository, and the messages between the orchestrator and the agents it opened, in both directions. It SHALL NOT cover messages between two agents it opened, messages to an agent it did not open, or what those agents open.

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

#### Scenario: One of its agents closed in a worktree

- **GIVEN** «plan» has the team permission, and «api», which it opened, closed in a worktree of the repository of the added folder `shop`, outside that folder
- **WHEN** «plan» sends «api» a message
- **THEN** it is accepted without asking the owner, and «api» opens again in that worktree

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
- **AND** the owner gets no push notification, and the row of «tests» in the team of «plan» says that it rests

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

### Requirement: An agent that waits for the owner leaves its team

An agent of a team whose column is «Te esperan» SHALL have a card of its own there, as SHALL one that is not done while the card that would hold it is in «Hechas», in the column of its state. In its team its row SHALL become a gap that keeps its place and says its name, the column where it is and, in «Te esperan», why. The agents it opened SHALL stay under the gap, except in «Hechas», where they SHALL go with its card. When the reason ends, its row SHALL come back.

#### Scenario: It asks

- **GIVEN** «plan», at work, opened «api», «tests» and «docs», which work
- **WHEN** «tests» asks a question
- **THEN** «tests» has a card in «Te esperan» with the question
- **AND** the team of «plan» shows, between «api» and «docs», a gap that says that «tests» is in «Te esperan» and asks

#### Scenario: It finishes a turn

- **GIVEN** «tests» at work in the team of «plan»
- **WHEN** it finishes its turn and nobody has seen it
- **THEN** it has a card in «Te esperan», and its gap says that it has finished
- **AND** once the turn counts as seen, its row is back in the team, at rest

#### Scenario: One that opened others

- **GIVEN** «plan», at work, opened «api», and «api» opened «api-tests», which works
- **WHEN** «api» asks for a permission
- **THEN** the card of «api» is in «Te esperan» without a team
- **AND** «api-tests» stays in the team of «plan», under the gap of «api»

#### Scenario: A launch that fails

- **GIVEN** a queued agent of the team of «plan»
- **WHEN** its launch fails
- **THEN** it has a card in «Te esperan» with the reason and «Reintentar», and its gap says that it could not launch

#### Scenario: The orchestrator waits too

- **GIVEN** «plan» in «Te esperan» with its turn finished, and «tests», which it opened, with a card in «Trabajando»
- **WHEN** «tests» asks a question
- **THEN** both have a card in «Te esperan», and the gap of «tests» in the one of «plan» says that it asks

### Requirement: The gap of an agent and its card lead to each other

Pressing the gap of an agent SHALL bring its card into view and mark it for a moment, on a phone in the tab of its column. The card SHALL say «Del equipo de» and the window of the agent that opened it, and pressing that SHALL bring its gap into view in the same way. Neither SHALL open a detail nor filter the board. With reduced motion the board SHALL go there with no animation.

#### Scenario: From the gap

- **GIVEN** the gap of «tests» in the team of «plan», and its card out of view in «Te esperan»
- **WHEN** the owner presses the gap
- **THEN** «Te esperan» scrolls to the card of «tests», which is marked for a moment and has the focus

#### Scenario: From the card

- **GIVEN** the card of «tests» in «Te esperan»
- **WHEN** the owner presses «Del equipo de plan»
- **THEN** the board shows the gap of «tests» in the card of «plan», marked for a moment

#### Scenario: On a phone

- **GIVEN** the board on a phone on «En reposo», which shows the gap of «tests»
- **WHEN** the owner presses it
- **THEN** the board goes to the tab «Te esperan» and shows the card of «tests»

### Requirement: A team is folded on the board

The head of a team SHALL say how many agents it has and how many are in each state, those with a gap included, and SHALL be a button that folds the team. A folded team SHALL show that count, the mascots of the agents that are inside, and its gaps. Each device SHALL remember which teams of the board it has folded, apart from those of the side list.

#### Scenario: Folding

- **GIVEN** the team of «plan» with four agents inside and the gap of «tests»
- **WHEN** the owner presses its head
- **THEN** the card shows the count of its five agents, four mascots and the gap of «tests»
- **AND** the team is still folded after a reload, and open on another device

#### Scenario: The side list

- **GIVEN** the team of «plan» open on the board and in the side list
- **WHEN** the owner folds it on the board
- **THEN** it stays open in the side list

### Requirement: The agents already done are hidden in the team until asked

The rows of the agents of a team that are done SHALL be behind a button that says how many there are, unless their orchestrator is in «Hechas» too. One that is done with agents below it that are not SHALL stay in view.

#### Scenario: Two are done

- **GIVEN** the team of an orchestrator at work, with three agents at work and two done
- **WHEN** the owner looks at it
- **THEN** it shows three rows and «Ver 2 hechos», which shows the other two when pressed

#### Scenario: A done one with agents at work

- **GIVEN** «plan», at work, opened «api», and «api» opened «api-tests», which works
- **WHEN** the window of «api» closes
- **THEN** the team of «plan» shows «api», as done, with «api-tests» under it

### Requirement: A team holds only the cards the board shows

An agent SHALL be a row of its team only while the card of its orchestrator is on the board and the filter leaves both. Otherwise it SHALL have a card of its own in its column. Two agents that name each other as orchestrator SHALL each have a card.

#### Scenario: The orchestrator is of another project

- **GIVEN** «plan», of «acme/web», opened «api», of «acme/shop», which works
- **WHEN** the owner chooses «acme/shop»
- **THEN** «api» has a card in «Trabajando» that says «Abierto por plan»
- **AND** pressing that name leaves the team of «plan» alone on the board

### Requirement: An agent at work leaves the team of a card that is not in «Trabajando»

An agent of a team whose column is «Trabajando» SHALL have a card of its own there while the card that would hold it is in another column. In its team its row SHALL become a gap that keeps its place and says that it is in «Trabajando». The agents it opened SHALL go with its card, as its team. Its row SHALL come back once the card that holds it is in «Trabajando» too, or once the agent is at rest.

#### Scenario: The orchestrator rests

- **GIVEN** «plan» in «En reposo» opened «api», which works, and «docs», at rest
- **WHEN** the owner looks at the board
- **THEN** «api» has a card in «Trabajando» that says «Del equipo de plan»
- **AND** the card of «plan» counts «2 agentes: 1 trabajando, 1 en reposo», with a gap that says that «api» is in «Trabajando» and the row of «docs»

#### Scenario: The orchestrator waits for the owner

- **GIVEN** «plan» in «Trabajando» with «api» and «tests» at work in its team
- **WHEN** «plan» finishes its turn and nobody has seen it
- **THEN** the card of «plan» is in «Te esperan» with two gaps, and «api» and «tests» have a card each in «Trabajando»

#### Scenario: The orchestrator goes back to work

- **GIVEN** «plan» in «En reposo», and «api», which it opened, with a card in «Trabajando»
- **WHEN** «plan» starts to work
- **THEN** the card of «plan» is in «Trabajando» with the row of «api», which has no card any more

#### Scenario: One that opened others

- **GIVEN** «plan» in «En reposo» opened «api», which works, and «api» opened «api-tests», which works, and «api-docs», at rest
- **WHEN** the owner looks at the board
- **THEN** the card of «api» in «Trabajando» holds the rows of «api-tests» and «api-docs»
- **AND** the card of «plan» has the gap of «api» with nothing under it

#### Scenario: Under an agent at rest

- **GIVEN** «plan» in «En reposo» opened «api», at rest, and «api» opened «api-tests», which works
- **WHEN** the owner looks at the board
- **THEN** «api-tests» has a card in «Trabajando» that says «Del equipo de api»
- **AND** the card of «plan» shows the row of «api» with the gap of «api-tests» under it

#### Scenario: Under an agent that asks

- **GIVEN** «plan» in «En reposo» opened «api», which asks for a permission, and «api» opened «api-tests», which works
- **WHEN** the owner looks at the board
- **THEN** «api» has a card in «Te esperan» and «api-tests» one in «Trabajando», each with its gap in the card of «plan»

#### Scenario: It stops

- **GIVEN** «plan» in «En reposo», and «api», which it opened, with a card in «Trabajando»
- **WHEN** «api» finishes its turn and the owner sees it
- **THEN** its card goes to «Te esperan», and then its row is back in the team of «plan», at rest

#### Scenario: Folded

- **GIVEN** «plan» in «En reposo» with its team folded, and «api», which it opened, at work
- **WHEN** the owner looks at the board
- **THEN** «api» has its card in «Trabajando», and the folded team shows its gap

### Requirement: A row of a team leaves out the machine of the line above

A row of a team, on the card and under «Sus agentes», SHALL NOT say its machine when it is that of the agent that opened it, in whatever space, and the line of that one says it or leaves it out by this same rule. The card and the head of the detail say theirs; the gap of an agent with a card of its own does not. A row with no machine and no branch SHALL have no line for them.

#### Scenario: An agent in the space of its orchestrator

- **GIVEN** «plan» and «tests», which it opened, in the space «shop» of «linux-box»
- **WHEN** the owner looks at the card of «plan», or at «Sus agentes» in its detail
- **THEN** the row of «tests» says its branch and no machine

#### Scenario: An agent in another space

- **GIVEN** «plan» in the space «shop» of «linux-box», which opened «docs» in the space «api» of «linux-box» and «lint» on «mac»
- **WHEN** the owner looks at the card of «plan», or at «Sus agentes» in its detail
- **THEN** the row of «docs» says no machine, and the one of «lint» says «mac»

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan» on «linux-box», which opened «api» on «mac», which opened «api-tests» on «mac» and «docs» on «linux-box»
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «api» says «mac», the one of «api-tests» says no machine, and the one of «docs» says «linux-box»

#### Scenario: Under a gap

- **GIVEN** «plan» opened «api», which waits for the owner on a card of its own, and «api» opened «api-tests» on its own machine
- **WHEN** the owner looks at the team of «plan»
- **THEN** the row of «api-tests», under the gap of «api», says its machine

#### Scenario: An agent in the queue

- **GIVEN** «plan» launched «docs» on its own machine and «lint» on another one, and both are in the queue, with no window yet
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «docs» says no machine, and the one of «lint» says its own

#### Scenario: Neither machine nor branch

- **GIVEN** «tests» on the machine of «plan», in a folder with no repository
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «tests» ends at its state, with no empty line under it
