# Spec Delta

## ADDED Requirements

### Requirement: The owner clears «Hechas» at once

«Hechas» SHALL offer a button, «Limpiar», that removes from the board in one go the tasks the column shows that can be removed, on a computer and on a phone. It SHALL NOT be there when none can. Clearing SHALL change nothing in the cards, issues or mails the tasks came from, SHALL close no window and SHALL delete no worktree.

#### Scenario: Three finished tasks

- **GIVEN** three tasks in «Hechas» whose windows are closed, one of them on the issue 42
- **WHEN** the owner presses «Limpiar» and confirms
- **THEN** the three leave the board, on every device, and the issue 42 is not touched

#### Scenario: On a phone

- **GIVEN** the board on a phone, in the tab «Hechas», with a task that can be removed
- **WHEN** the owner looks at the column
- **THEN** «Limpiar» is at its top, in view however far the cards are scrolled

#### Scenario: Nothing to remove

- **GIVEN** «Hechas» with no card, or only with tasks whose agent is still open
- **WHEN** the owner looks at the column
- **THEN** it shows no «Limpiar»

#### Scenario: The column once cleared

- **GIVEN** a task that finished an hour ago, alone in «Hechas»
- **WHEN** the owner clears the column
- **THEN** the column says that it has no card, and does not say that nothing has finished

### Requirement: Clearing «Hechas» leaves what the 7 days would leave

Clearing SHALL go by the rule that removes a task after 7 days, without waiting for them: a task whose window is open with an agent, or whose machine does not answer, SHALL stay. The hub SHALL decide it when it is asked, by what it knows then. The owner SHALL be told how many tasks stay and why.

#### Scenario: An agent still open

- **GIVEN** two tasks in «Hechas», one with its window closed and the other with its agent open in its window
- **WHEN** the owner presses «Limpiar» and confirms
- **THEN** before confirming, the dialog says that one stays because its agent is still open
- **AND** only the first one leaves the board

#### Scenario: A machine turned off

- **GIVEN** a task in «Hechas» on «mac», which does not answer, and another on «linux-box» with its window closed
- **WHEN** the owner presses «Limpiar» and confirms
- **THEN** before confirming, the dialog says that one stays because its machine does not answer
- **AND** the task on «mac» stays in «Hechas»

#### Scenario: A machine taken out of the panel

- **GIVEN** a task in «Hechas» of a machine that is no longer in the panel
- **WHEN** the owner clears the column
- **THEN** the task leaves the board

#### Scenario: Something changes while the dialog is open

- **GIVEN** the dialog open over two tasks that can be removed
- **WHEN** the owner reopens one of them from another device, its agent opens again in the window of the other, and then the owner confirms
- **THEN** both stay on the board, and a notice says that one stays because its agent is still open

### Requirement: Clearing «Hechas» removes only what the owner has in view

Clearing SHALL remove only tasks that «Hechas» showed when the owner pressed the button: its cards, and the done agents in the teams of those cards. What a filter leaves out, a done agent in the team of a card of another column, and a task that got to «Hechas» afterwards SHALL stay.

#### Scenario: With a project chosen

- **GIVEN** two tasks of «acme/shop» and one of «acme/api» in «Hechas», and the board showing only «acme/shop»
- **WHEN** the owner clears the column
- **THEN** the two of «acme/shop» leave the board, and the one of «acme/api» is there once the filter is removed

#### Scenario: A done agent in a team at work

- **GIVEN** «plan» in «Trabajando», with «docs», done, in its team, and another done task with a card in «Hechas»
- **WHEN** the owner clears the column
- **THEN** «docs» stays in the team of «plan», and only the other one leaves

#### Scenario: A done team

- **GIVEN** «plan» in «Hechas» with «docs» and «lint», done, in its team, folded or not
- **WHEN** the owner clears the column
- **THEN** the dialog says that three tasks go, two of them in teams, and the three leave the board

#### Scenario: A done orchestrator with an agent at work

- **GIVEN** «plan» in «Hechas» and «tests», which it opened, in «Trabajando»
- **WHEN** the owner clears the column
- **THEN** «plan» leaves the board, and the card of «tests» stays where it was and says «Abierto por plan»

#### Scenario: A task that finishes while the dialog is open

- **GIVEN** the dialog open over two tasks
- **WHEN** a third one gets to «Hechas» and then the owner confirms
- **THEN** the two leave the board and the third stays

### Requirement: Clearing «Hechas» asks first

Pressing «Limpiar» SHALL open a confirmation before anything is removed. It SHALL say how many tasks go, that it cannot be undone and that what they came from stays as it is and, with a filter on the board, that only what the filter shows goes. Closing it in any other way than confirming SHALL remove nothing. Opened with the keyboard, it SHALL take the focus on «Cancelar», and once closed the focus SHALL be in the column.

#### Scenario: Pressed by mistake

- **GIVEN** the confirmation open
- **WHEN** the owner cancels it, presses Escape or taps outside it
- **THEN** every task stays in «Hechas», and «Limpiar» has the focus

#### Scenario: Confirmed with the keyboard

- **GIVEN** the confirmation opened with the keyboard, its focus on «Cancelar»
- **WHEN** the owner goes on to «Limpiar», confirms, the tasks leave and «Limpiar» goes with them
- **THEN** the focus is on the column «Hechas», not at the start of the page

#### Scenario: A click between the cards

- **GIVEN** «Hechas» with more cards than fit
- **WHEN** the owner clicks between two of them and presses Page Down
- **THEN** the cards scroll, as in the other columns

#### Scenario: Page Down after clearing

- **GIVEN** «Hechas» cleared with the keyboard, and more cards that stay than fit
- **WHEN** the owner presses Page Down
- **THEN** the cards that stay scroll

#### Scenario: The hub cannot be asked

- **GIVEN** the confirmation open and the hub out of reach
- **WHEN** the owner confirms
- **THEN** a notice says what failed, and the tasks stay

### Requirement: Only the panel clears «Hechas»

The hub SHALL take the request to clear «Hechas» only from the panel, and SHALL refuse one made with an access token or with the token of an agent. It SHALL refuse a request that does not say which tasks, and SHALL ignore the ones it does not know.

#### Scenario: An agent asks for it

- **GIVEN** an agent with the token of its machine
- **WHEN** it asks the hub to clear «Hechas»
- **THEN** the hub answers 401 and removes nothing

#### Scenario: A request without its tasks

- **GIVEN** a request from the panel with no list of tasks
- **WHEN** the hub gets it
- **THEN** it answers 400 and removes nothing
