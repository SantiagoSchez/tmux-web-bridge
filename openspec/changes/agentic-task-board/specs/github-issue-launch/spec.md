# Spec Delta

## MODIFIED Requirements

### Requirement: A done task closes its issue

When an issue's task reaches Done, the hub SHALL close the issue, unless it is already closed (for example by the pull request that fixed it) or the task had come back from Done to Doing on its own. A close GitHub refuses SHALL leave a warning on the task and change nothing else. Moving a task back from Done to Doing SHALL NOT reopen its issue.

#### Scenario: The task is done

- **GIVEN** a task in Doing on the open issue 42
- **WHEN** the task reaches Done
- **THEN** the issue 42 is closed

#### Scenario: The pull request already closed it

- **GIVEN** a task in Doing on the issue 42, closed by the merge of its pull request
- **WHEN** the task reaches Done
- **THEN** the issue stays as it is, and no warning is shown

#### Scenario: A token that cannot close

- **GIVEN** a task on an open issue and a token that cannot write its issues
- **WHEN** the task reaches Done
- **THEN** the issue stays open, and the task shows a warning that GitHub did not close it

#### Scenario: More work on a finished issue

- **GIVEN** a task in Done on the issue 42, which the owner opened again, and whose agent goes back to work, so the task is in Doing
- **WHEN** the task reaches Done again
- **THEN** the issue 42 stays open, and no warning is shown
