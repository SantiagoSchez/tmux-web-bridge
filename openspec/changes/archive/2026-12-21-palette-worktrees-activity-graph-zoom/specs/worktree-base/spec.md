# Spec Delta

## MODIFIED Requirements

### Requirement: The changes modal compares with the branch the user picks

In «Toda la rama», the «Ficheros cambiados» modal SHALL offer a choice of the branch to compare with: the branch the current one started from, selected when the modal opens unless it was opened from the search with another branch, and the branches of `origin` the machine knows. Picking another one SHALL list the files changed since the current branch left that branch of `origin`, and each file's diff SHALL compare with the same point.

#### Scenario: The choice lists origin's branches

- **GIVEN** a worktree created from `release/2.0`, in a repository whose `origin` has `master`, `release/2.0` and `feature/login`
- **WHEN** the user opens «Ficheros cambiados» on «Toda la rama»
- **THEN** the choice lists `master`, `release/2.0` and `feature/login`, with `release/2.0` selected

#### Scenario: Comparing with another branch

- **GIVEN** the modal of a worktree created from `release/2.0`, on «Toda la rama»
- **WHEN** the user picks `master`
- **THEN** the files listed are the ones changed since the branch left `origin/master`, the subtitle says «desde origin/master», and a file's diff shows its changes since that point

#### Scenario: Branch that started from a local branch

- **GIVEN** a branch created from a local branch `prueba` that `origin` does not have
- **WHEN** the user opens the choice on «Toda la rama»
- **THEN** `prueba` is selected and the branches of `origin` follow it

#### Scenario: The picked branch is gone

- **GIVEN** the modal listing `origin/feature/login`, and the machine's copy of it deleted afterwards (for example, by a fetch with prune)
- **WHEN** the user picks `feature/login`
- **THEN** the modal says that branch is no longer on `origin` and the user can pick another one

#### Scenario: The picked branch has no history in common

- **GIVEN** a repository whose `origin` has an orphan branch `pages` that shares no commit with the current branch
- **WHEN** the user picks `pages`
- **THEN** the modal says that branch has no history in common with the current one, not that it is gone, and the user can pick another one

#### Scenario: A request with an invalid branch name

- **GIVEN** a request for the changes of a window whose `base` is not a valid branch name, such as `-x` or `a..b`
- **WHEN** the hub receives it
- **THEN** it answers that the branch is not valid and runs nothing on the machine

#### Scenario: Opened from the search with a branch

- **GIVEN** a worktree created from `release/2.0`, with «Ficheros cambiados» closed
- **WHEN** the user chooses `master` in the tab «Ramas» of the search
- **THEN** «Ficheros cambiados» opens on «Toda la rama» with `master` selected and the subtitle «desde origin/master»

### Requirement: The picked branch lasts while the modal is open

The branch picked in «Ficheros cambiados» SHALL last while its tab stays open, also after opening a file's diff and going back to it, until the user picks another one there or in the search, and SHALL NOT be remembered when «Ficheros cambiados» is opened again after its tab was closed.

#### Scenario: The choice lasts while the modal is open

- **GIVEN** «Ficheros cambiados» comparing with `master`, picked by the user
- **WHEN** the user opens a file's diff and goes back to the tab «Ficheros cambiados»
- **THEN** the list still compares with `master`

#### Scenario: The choice is not remembered

- **GIVEN** the user compared with `master` and closed the tab «Ficheros cambiados»
- **WHEN** the user opens «Ficheros cambiados» again in the same window
- **THEN** it compares with the branch the current one started from

#### Scenario: Another branch from the search with the tab open

- **GIVEN** the tab «Ficheros cambiados» of a window open on «Sin commit»
- **WHEN** the user chooses `master` in the tab «Ramas» of the search
- **THEN** that same tab shows, on «Toda la rama» with `master` selected, and the window has no second «Ficheros cambiados»
