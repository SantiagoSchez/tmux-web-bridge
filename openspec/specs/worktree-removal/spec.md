# worktree-removal Specification

## Purpose
Defines the offer to delete a git worktree when the window that works in it closes: when it is offered, what the owner is warned of, how the hub deletes it and how the owner learns the result.

## Requirements

### Requirement: Closing a window offers to delete its worktree

The dialog that closes a window, or a space with one window, SHALL offer one unticked checkbox «Borrar también el worktree» for each linked worktree a pane of that window works in, naming the worktree and its branch. It SHALL offer none for a repository's main folder or a folder outside a repository. While the worktrees are read, and when they cannot be read, the dialog SHALL close the window as before.

#### Scenario: A window in a worktree

- **GIVEN** a window with two panes, both in the worktree `feature-14-login`
- **WHEN** the owner asks to close it
- **THEN** the dialog shows one unticked checkbox, for `feature-14-login` and its branch

#### Scenario: The main folder

- **GIVEN** a window in the main folder of a repository
- **WHEN** the owner asks to close it
- **THEN** the dialog shows no checkbox

#### Scenario: Left unticked

- **GIVEN** the dialog of a window in a worktree
- **WHEN** the owner confirms without ticking the checkbox
- **THEN** the window closes and the worktree stays

#### Scenario: The worktrees cannot be read

- **GIVEN** a machine that takes too long to read the worktree
- **WHEN** the owner confirms the closing before the answer, or after it failed
- **THEN** the window closes, and the dialog never showed a checkbox

#### Scenario: A space with several windows

- **GIVEN** a space with two windows, one of them in a worktree
- **WHEN** the owner asks to close the space
- **THEN** the dialog shows no checkbox

### Requirement: The dialog says what would be lost

For each worktree it offers to delete, the dialog SHALL say how many files have uncommitted changes, how many are untracked, and how many commits are in no branch of `origin` the machine knows, with no fetch. It SHALL say that git deletes those files, keeps the branch of those commits, and loses them when the worktree has no branch; on a machine with a hook, it SHALL say that the hook decides what happens to them.

#### Scenario: Uncommitted work

- **GIVEN** a worktree with two changed files and one untracked file, on a machine without a hook
- **WHEN** the dialog shows
- **THEN** it says that two files with changes and one untracked file would be lost

#### Scenario: Uncommitted work with a hook

- **GIVEN** the same worktree on a machine whose hook the hub can run
- **WHEN** the dialog shows
- **THEN** it says how many files there are of each kind and that the hook decides what happens to them

#### Scenario: Commits not in origin

- **GIVEN** a worktree whose branch has three commits that `origin` does not have, on a machine without a hook
- **WHEN** the dialog shows
- **THEN** it says that three commits are not in `origin` and that the branch is kept

#### Scenario: No branch

- **GIVEN** a worktree on a detached commit that no branch holds, on a machine without a hook
- **WHEN** the dialog shows
- **THEN** it says that the commit would be lost

#### Scenario: Nothing to lose

- **GIVEN** a clean worktree whose branch is whole in `origin`
- **WHEN** the dialog shows
- **THEN** the checkbox shows with no warning

### Requirement: A worktree that cannot be deleted says why

The dialog SHALL show the reason in place of the checkbox when another window works in the same worktree, naming it as «space › window», when the worktree is locked by something other than a Claude Code session, and when its machine has `WorktreeRemove` hooks the hub cannot read or run.

#### Scenario: Another window uses it

- **GIVEN** the window «login» and the window «tests» of the space «web», both in the same worktree
- **WHEN** the owner asks to close «login»
- **THEN** the dialog shows no checkbox and says that «web › tests» uses the worktree

#### Scenario: A locked worktree

- **GIVEN** a worktree locked by hand with `git worktree lock`
- **WHEN** the owner asks to close its window
- **THEN** the dialog shows no checkbox and says that the worktree is locked

#### Scenario: The lock Claude Code leaves

- **GIVEN** a worktree made by `claude --worktree`, which Claude Code locks and leaves locked
- **WHEN** the owner asks to close its window
- **THEN** the dialog shows the checkbox

### Requirement: The window closes at once and the hub deletes afterwards

With a checkbox ticked, the hub SHALL check the worktree again, close the window, answer the panel, and then delete the worktree in the background, also with no panel open. It SHALL delete only a worktree the closing window works in and no other window uses. Deletions in one repository SHALL run one after another, those of windows closed one after the other included. The window SHALL close whatever becomes of the worktree.

#### Scenario: A clean worktree

- **GIVEN** a clean worktree whose branch is whole in `origin`, on a machine without a hook
- **WHEN** the owner closes its window with the checkbox ticked
- **THEN** the window closes at once, and the folder and the local branch are gone soon after

#### Scenario: A folder that is not the window's

- **GIVEN** a request to close a window that asks to delete a folder no pane of it works in
- **WHEN** the hub receives it
- **THEN** the window closes, the folder is untouched, and the failure is reported

#### Scenario: The panel closes

- **GIVEN** the owner confirmed with the checkbox ticked, on a machine whose hook takes a minute
- **WHEN** the owner closes the panel at once
- **THEN** the hub finishes the deletion and «Actividad» records it

#### Scenario: Two windows of one repository closed in a row

- **GIVEN** a machine whose hook takes a minute, and two windows in two worktrees of one repository
- **WHEN** the owner closes both with their checkboxes ticked, the second while the first hook runs
- **THEN** both windows close at once, and the hook of the second worktree starts when the first one ends

#### Scenario: A window opened while the deletion waits

- **GIVEN** a deletion that waits for the hook of another worktree of its repository
- **WHEN** the owner opens the window «tests» of the space «web» in the worktree that waits
- **THEN** that worktree stays, no hook runs for it, and the failure says that «web › tests» uses it

### Requirement: Only what the dialog showed is lost

When the worktree has more files with uncommitted changes, more untracked files or more commits no branch holds than the dialog showed when the checkbox was ticked, the hub SHALL keep it and report a failure that says how many it has, also on a machine with a hook, which SHALL NOT run.

#### Scenario: Changes the dialog did not show

- **GIVEN** the dialog said nothing would be lost, and the window's Claude then wrote a file in the worktree
- **WHEN** the owner confirms with the checkbox ticked
- **THEN** the window closes, the worktree stays with that file, and the failure says that it has changes

#### Scenario: More changes than the dialog showed

- **GIVEN** the dialog warned of one untracked file, and the window's Claude then changed a tracked file and wrote another new one
- **WHEN** the owner confirms with the checkbox ticked
- **THEN** the window closes, the worktree stays with the three files, and the failure says how many files of each kind it has

#### Scenario: A commit the dialog did not show

- **GIVEN** a worktree with no branch and nothing to lose, whose Claude commits after the dialog showed
- **WHEN** the owner confirms with the checkbox ticked
- **THEN** the window closes, the worktree stays with that commit, and the failure says that it has commits no branch holds

#### Scenario: More commits than the dialog showed

- **GIVEN** the dialog warned of one commit no branch holds, and the window's Claude then made two more
- **WHEN** the owner confirms with the checkbox ticked
- **THEN** the window closes, the worktree stays with the three commits, and the failure says that it has three

### Requirement: Without a hook, git deletes the worktree

On a machine without a `WorktreeRemove` hook, the hub SHALL delete the worktree with git, forcing it only to lose changes the dialog showed, and SHALL delete the local branch only when every commit of it is in `origin`. When Claude Code left the worktree locked, the hub SHALL wait a few seconds for the session of that lock to end and then unlock it; while the session is alive, it SHALL keep the worktree and report a failure.

#### Scenario: Changes the owner accepted to lose

- **GIVEN** the dialog warned of two files with changes
- **WHEN** the owner confirms with the checkbox ticked
- **THEN** the folder is deleted

#### Scenario: Commits not in origin

- **GIVEN** a worktree whose branch has commits that `origin` does not have
- **WHEN** the hub deletes the worktree
- **THEN** the folder is gone, the local branch stays, and «Actividad» says the branch was kept

#### Scenario: Another session holds the lock

- **GIVEN** a worktree locked by a Claude Code session that runs outside the closed window
- **WHEN** the hub tries to delete it
- **THEN** the worktree stays, and the failure says that a Claude Code session still uses it

### Requirement: With a hook, the machine's hook deletes the worktree

On a machine whose Claude Code has `WorktreeRemove` hooks of type `command` for the repository, the hub SHALL run them as Claude Code does, from the repository's main folder, each up to its own time limit (600 seconds by default), and SHALL run neither git's deletion nor any change of the branch. The worktree SHALL count as deleted when its folder is gone, whatever the hook's exit code, and as failed otherwise.

#### Scenario: The hook deletes it

- **GIVEN** a machine with a hook that saves the changes and deletes the worktree
- **WHEN** the hub deletes the worktree of a closed window
- **THEN** the hook receives the worktree's path, the folder is gone, and the branch is as the hook left it

#### Scenario: The hook leaves the folder

- **GIVEN** a hook that writes «cannot save the changes» as an error and ends with code 2, leaving the folder
- **WHEN** the hub deletes the worktree
- **THEN** the folder stays, and the failure says code 2 and «cannot save the changes»

#### Scenario: The hook takes too long

- **GIVEN** a hook with a time limit of 5 seconds that never ends
- **WHEN** the hub deletes the worktree
- **THEN** the hook is stopped after 5 seconds, and the failure says «tiempo agotado»

#### Scenario: The first of two hooks takes too long

- **GIVEN** a hook with a time limit of 5 seconds that never ends, followed by one with a limit of 600 seconds that ends at once, neither of which deletes the folder
- **WHEN** the hub deletes the worktree
- **THEN** both run, and the failure says «tiempo agotado (5 s)»

### Requirement: The owner learns the result

Each deletion SHALL leave an entry in «Actividad» with the worktree, its branch and whether it was deleted, or why not. A failure SHALL also send a push notification; a success SHALL send none. The push SHALL follow the rules of `push-notifications`.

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

The hub SHALL note each deletion before it starts it. After a restart, it SHALL report each one that did not finish as a failure, with an entry in «Actividad» and a notification that say that the hub restarted while deleting the worktree, and SHALL NOT start it again. The push SHALL follow the rules of `push-notifications`.

#### Scenario: The hub restarts

- **GIVEN** a hook that takes a minute, running for a closed window's worktree
- **AND** nothing holds push notifications back
- **WHEN** the hub restarts
- **THEN** «Actividad» and a notification say «El hub se reinició mientras borraba el worktree», and the hook is not run again
