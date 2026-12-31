# Spec Delta

## MODIFIED Requirements

### Requirement: A launch waits for the owner's decision

A launch that no team permission covers SHALL wait for the owner: in «Pendientes» on every device and in a push notification with «Aceptar» and «Rechazar», as a waiting message does. Its card SHALL show who launches, the machine, the space it named, the folder, the worktree and its base, the agent, the title and the prompt, whole or behind «Ver todo». A space rule SHALL NOT accept a launch. A launch nobody decides on SHALL expire as a message does. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

#### Scenario: A launch from an agent with no permission

- **GIVEN** the agent in «plan» has no team permission
- **WHEN** it launches an agent
- **THEN** the command prints the launch's id and that it waits for the owner, and nothing opens
- **AND** the card in «Pendientes» offers «Aceptar», «Rechazar» and «Permitir a su equipo»

#### Scenario: A launch with long names and a long prompt

- **GIVEN** a launch whose names and prompt are all emojis, too long for a push notification
- **AND** nothing holds push notifications back
- **WHEN** it starts to wait
- **THEN** the notification arrives with the prompt cut, and says how much is missing

#### Scenario: Two spaces with a rule

- **GIVEN** a rule lets the spaces «shop» of `linux-box` and «shop» of `mac` message each other
- **WHEN** an agent of the first launches one in the second
- **THEN** the launch waits for the owner

#### Scenario: Accepting it

- **GIVEN** a launch waits for the owner
- **WHEN** the owner presses «Aceptar»
- **THEN** that launch becomes a task, and the next launch of the same agent waits for the owner
