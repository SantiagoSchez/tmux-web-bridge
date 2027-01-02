# space-list Specification Delta

## ADDED Requirements

### Requirement: An answer a machine leaves unfinished takes nothing away

When a loaded machine leaves its list of windows unfinished, the hub SHALL keep what that machine had in its last whole list, and SHALL neither take a window out of the panel nor end a task because that list lacks it. After a minute in which no list comes whole, the hub SHALL treat the machine as one that does not answer, and the panel SHALL give the reason where it gives that of any other failure, until a whole list comes.

#### Scenario: A list cut short with a task at work

- **GIVEN** a task in «Trabajando» whose window is open on «linux-box», which is loaded
- **WHEN** «linux-box» leaves unfinished the line of that window in one of its lists
- **THEN** the task stays in «Trabajando» and its window in the side list

#### Scenario: A window closed for real

- **GIVEN** «linux-box» has just left one list unfinished
- **WHEN** the owner closes the window of a task and the next list comes whole
- **THEN** the task goes to «Hechas»

#### Scenario: No list comes whole for a minute

- **GIVEN** «linux-box» has left every list unfinished for more than a minute
- **WHEN** the owner looks at the panel
- **THEN** «linux-box» shows as not connected, the reason given with it is that it takes too long to answer, and no task ends

#### Scenario: The lists come whole again

- **GIVEN** «linux-box» shown as not connected because it left its lists unfinished
- **WHEN** a list comes whole
- **THEN** «linux-box» shows as connected with the windows of that list
