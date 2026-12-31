# Spec Delta

## MODIFIED Requirements

### Requirement: The owner learns the result

Each deletion SHALL leave an entry in «Actividad» with the worktree, its branch and whether it was deleted, or why not. A failure SHALL also send a push notification; a success SHALL send none. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

#### Scenario: Deleted

- **GIVEN** the owner closed a window with the checkbox ticked
- **WHEN** the worktree is deleted
- **THEN** «Actividad» says so under «Todo» and «Tareas», and no notification arrives

#### Scenario: Failed

- **GIVEN** a deletion that git refuses
- **AND** nothing holds push notifications back
- **WHEN** it ends
- **THEN** a notification arrives, and «Actividad» shows the beginning of git's message

### Requirement: A deletion cut by a restart is reported

The hub SHALL note each deletion before it starts it. After a restart, it SHALL report each one that did not finish as a failure, with an entry in «Actividad» and a notification that say that the hub restarted while deleting the worktree, and SHALL NOT start it again. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

#### Scenario: The hub restarts

- **GIVEN** a hook that takes a minute, running for a closed window's worktree
- **AND** nothing holds push notifications back
- **WHEN** the hub restarts
- **THEN** «Actividad» and a notification say «El hub se reinició mientras borraba el worktree», and the hook is not run again
