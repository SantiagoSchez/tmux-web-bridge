# Spec Delta

## MODIFIED Requirements

### Requirement: An empty column says when its agents are in a team

A column with no card SHALL say so, and SHALL say instead how many agents in its state are in the teams of the board when there are any.

#### Scenario: A team at rest

- **GIVEN** «plan» in «Trabajando», whose three agents are at rest, and no other agent at rest
- **WHEN** the owner looks at «En reposo»
- **THEN** it has no card, its count is 0 and it says that three agents are at rest in their teams

#### Scenario: A team at work

- **GIVEN** «plan» in «En reposo», whose three agents work, and no other agent at work
- **WHEN** the owner looks at «Trabajando»
- **THEN** it has three cards and its count is 3
- **AND** the header says that three work

#### Scenario: Nobody at work

- **GIVEN** a board where no agent works
- **WHEN** the owner looks at «Trabajando»
- **THEN** it says that nobody is working now

### Requirement: The last card that moved goes on top

Every column SHALL show on top the last card that got to it, new on the board or from another column, and at the bottom the one that has been there longest. An agent that leaves its team goes by when it got to its state, not by when it left. A change of state that does not change its column, a state that passes, and a machine that stops answering SHALL move no card inside its column. The queue SHALL launch in its own order, and a card in «En cola» SHALL say its place in it.

#### Scenario: A card that changes column

- **GIVEN** two tasks in «Trabajando», and a third one in «Te esperan»
- **WHEN** the owner answers the third one and its agent goes on
- **THEN** its card goes to the top of «Trabajando», and the other two stay below it in the order they had

#### Scenario: Several changes while the device was asleep

- **GIVEN** a phone asleep with one task in «Trabajando» and another one in «En reposo», and the second one went to «Trabajando» at 10:00
- **AND** the first one asked at 10:05 and went back to «Trabajando» at 10:10
- **WHEN** the phone wakes up
- **THEN** the first one is above the second one, as on a device that opens the board then

#### Scenario: A card in use while another one gets to its column

- **GIVEN** a task that changed to «Trabajando» with its menu open, so its card has not moved, and another one that got to «Trabajando» after that change
- **WHEN** the owner closes the menu
- **THEN** its card goes to «Trabajando», below the other one

#### Scenario: A turn that was seen

- **GIVEN** a task in «En reposo», and another one in «Te esperan» with its turn finished
- **WHEN** the owner opens the detail of the second one
- **THEN** its card goes to «En reposo», above the first one

#### Scenario: Another state in the same column

- **GIVEN** two tasks in «Te esperan», the lower one with a finished turn
- **WHEN** the window of the lower one is lost, which waits for the owner too
- **THEN** its card says so and stays below the other one

#### Scenario: A task added to the queue

- **GIVEN** two tasks of «linux-box» in «En cola»
- **WHEN** the owner adds a third one for that machine
- **THEN** its card is on top with the third place of the queue, and the queue still launches first the one at the bottom, which has the first place

#### Scenario: A machine that stops answering

- **GIVEN** three tasks in «Trabajando», the one in the middle on «linux-box»
- **WHEN** «linux-box» stops answering
- **THEN** its card is dimmed and stays in the middle

#### Scenario: An agent that leaves its team at work

- **GIVEN** «plan» in «Trabajando», «api» at work in its team since 10:00, and the card of «web», which got to «Trabajando» at 10:05
- **WHEN** «plan» finishes its turn at 10:10
- **THEN** «api» has its card in «Trabajando» below the one of «web», on every device
