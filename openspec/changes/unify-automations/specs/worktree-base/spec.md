## MODIFIED Requirements

### Requirement: An edited base branch belongs to its folder

Editing an Inbox task or an automation SHALL keep its saved base branch while its folder stays chosen, on any of the folder's machines, also when origin no longer has the branch (the form says so) or the branches cannot be read. With another folder chosen, the saved branch SHALL stay only when that folder's origin has it; else the form SHALL propose the project's base.

#### Scenario: Moved to another repository

- **GIVEN** an automation for «shop» in a new worktree from `release/2.0`, and a folder «api» whose origin has only `main`
- **WHEN** the owner edits it, chooses «api» and saves
- **THEN** the form showed «Base del proyecto (main)», without `release/2.0`, and the automation is saved with no base branch

#### Scenario: The branch is gone from its own origin

- **GIVEN** an Inbox task for «shop» in a new worktree from `release/1.9`, which was deleted from origin
- **WHEN** the owner edits its prompt and saves
- **THEN** the form showed «release/1.9 (ya no está en origin)», and the task keeps `release/1.9`

#### Scenario: The branches of another folder cannot be read

- **GIVEN** an automation for «shop» in a new worktree from `release/2.0`, and a folder «api» whose branches cannot be read
- **WHEN** the owner edits it, chooses «api» and saves
- **THEN** the automation is saved with no base branch

#### Scenario: Back to its folder

- **GIVEN** an automation for «shop» in a new worktree from `release/2.0`, which origin has
- **WHEN** the owner edits it, chooses «api» and then «shop» again
- **THEN** the form shows `release/2.0` again
