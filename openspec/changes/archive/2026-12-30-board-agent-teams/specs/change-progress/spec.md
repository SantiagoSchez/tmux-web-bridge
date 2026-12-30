# Spec Delta

## ADDED Requirements

### Requirement: The progress of a change is a bar in the list and on the cards

In the detailed list, in «Pendientes», on the task cards, in the rows of a team and in the detail of a task, the progress of a change SHALL be a bar filled up to its percentage, with «<ticked>/<all>» written over it and legible over both parts. The bar SHALL be full only when every checkbox is ticked. A screen reader SHALL hear the progress with its percentage.

#### Scenario: A change halfway

- **GIVEN** a window whose active pane is in a folder with the change «show-progress» at 7 of 23 tasks
- **WHEN** the detailed list shows it
- **THEN** its row has a bar filled to 30 % with «7/23» over it
- **AND** a screen reader hears «7/23 (30 %)»

#### Scenario: Nothing done yet

- **GIVEN** a change at 0 of 5 tasks
- **WHEN** the list shows its window
- **THEN** its bar is empty and «0/5» is legible over it

#### Scenario: One task left

- **GIVEN** a change at 119 of 120 tasks
- **WHEN** the list shows its window
- **THEN** its bar is not full

#### Scenario: Two windows one above the other

- **GIVEN** two windows of the list, one with a change at 3 of 10 tasks and the other with one at 60 of 80
- **WHEN** the owner looks at the list
- **THEN** the two bars have the same width, and the second one is filled further

## MODIFIED Requirements

### Requirement: A change's task progress comes from its tasks file

A change's progress SHALL be the number of ticked checkboxes (`- [x]`, also with `X`) over all its checkboxes (ticked plus `- [ ]`) in its `tasks.md`, whatever their indentation. A change without `tasks.md`, or whose `tasks.md` has no checkbox, SHALL have no progress. Where the panel draws no bar, it SHALL write it as «<ticked>/<all> (<percentage> %)», the percentage being the share of ticked checkboxes rounded down, so that it reads «100 %» only when every checkbox is ticked.

#### Scenario: A change halfway

- **GIVEN** the change «show-progress» whose `tasks.md` has 7 lines `- [x]` and 16 lines `- [ ]`
- **WHEN** the panel reads it
- **THEN** its progress is 7 of 23, written in the header of its window «7/23 (30 %)»

#### Scenario: One task left

- **GIVEN** the change «show-progress» whose `tasks.md` has 119 lines `- [x]` and 1 line `- [ ]`
- **WHEN** the panel shows its progress
- **THEN** it writes «119/120 (99 %)»

#### Scenario: Every task ticked

- **GIVEN** the change «show-progress» whose `tasks.md` has 23 lines `- [x]` and none `- [ ]`
- **WHEN** the panel shows its progress
- **THEN** it writes «23/23 (100 %)»

#### Scenario: A change with only a proposal

- **GIVEN** the change «add-export» with `proposal.md` and no `tasks.md`
- **WHEN** the panel reads it
- **THEN** it has no progress

### Requirement: The list row shows one line per active change

In the detailed list, a window's row SHALL show, under its worktree or branch line, one line per active change of its active pane's folder: the bar of its progress when it has one and, beside it, «PR #74», «ronda 2/3» when a round was counted, and «1 bloqueante» or «N bloqueantes» when there are any, joined with « · ». A change with no progress SHALL start with «☑», and show its name when it has no review state either. The compact list SHALL NOT show these lines.

#### Scenario: A window with one change under review

- **GIVEN** window 3 «feat/74-estado» of «Local · shop», whose active pane is in the worktree «feature-74-estado» with the change «show-progress» at 7 of 23 tasks, pull request 74, round 2 of 3 and 1 open blocker
- **WHEN** the detailed list shows it
- **THEN** its row shows the bar «7/23» and «PR #74 · ronda 2/3 · 1 bloqueante» under the line of the worktree «feature-74-estado»

#### Scenario: Two changes and no review

- **GIVEN** a window whose active pane's folder has the change «add-export» with only a proposal and the change «fix-login» at 3 of 10 tasks, neither with a `review.json`
- **WHEN** the detailed list shows it
- **THEN** its row shows two lines, «☑ add-export» and then the bar «3/10»

#### Scenario: The compact list

- **GIVEN** the same window of «Local · shop» with the change «show-progress»
- **WHEN** the compact list shows it
- **THEN** its row shows no change line

### Requirement: A pending card shows the same lines

A card of «Pendientes» SHALL show, under its state line, the same lines as the list row for the active changes of the folder of the pane the card is about.

#### Scenario: A finished pane halfway through its change

- **GIVEN** pane 1 of window «feat/74-estado» of «Local · shop», finished 2 minutes ago, in a folder with the change «show-progress» at 7 of 23 tasks, pull request 74 and round 2 of 3
- **WHEN** «Pendientes» shows its card
- **THEN** the card shows «Terminado hace 2 min» and, under it, the bar «7/23» with «PR #74 · ronda 2/3»

### Requirement: The changes are known only while OpenSpec is on

While the hub's OpenSpec setting («Ajustes › OpenSpec») is off, the hub SHALL NOT read any repository's `openspec/changes/` and the panel SHALL know no active change of any pane: no list or «Pendientes» line, no header button, no change in a window's details and no «Propuesta de <change>» entry. Turning it on SHALL read the panes' folders again at once.

#### Scenario: Turning OpenSpec off

- **GIVEN** window «feat/74-estado» of «Local · shop» in the detailed list, its line with the bar «7/23» and «PR #74», its header button «☑ 7/23 (30 %)» and its menu entry «Propuesta de show-progress»
- **WHEN** the owner turns «Mostrar OpenSpec» off
- **THEN** on every device the line, the button and the menu entry go, and the window's row still shows its worktree

#### Scenario: Nothing is read while it is off

- **GIVEN** «Mostrar OpenSpec» off and a pane in a repository with `.claude/ka.json` and the folder `openspec/changes/show-progress/`
- **WHEN** the hub reads the worktree and branch of that pane's folder
- **THEN** the script it runs on the machine reads nothing under `openspec/` and the pane carries no change

#### Scenario: Turning OpenSpec off while a machine does not answer

- **GIVEN** window «feat/74-estado» of «Local · shop» showing the bar «7/23», and its machine not answering for 10 seconds, so the list still shows its windows
- **WHEN** the owner turns «Mostrar OpenSpec» off
- **THEN** the window's line and header button go at once, and the window stays in the list

#### Scenario: Turning OpenSpec on again

- **GIVEN** «Mostrar OpenSpec» off and a pane whose folder has the change «show-progress» at 7 of 23 tasks
- **WHEN** the owner turns it on
- **THEN** the window shows the bar «7/23» again without waiting for the next 15-second reading

### Requirement: A task's card shows the same lines

The card of a task in Doing on the «Agentes» board, and its detail, SHALL show the same lines as the list row for the active changes of the folder of the task's pane. On the card, a line SHALL leave out the pull request when the card has a link to that number, and SHALL read the change's name when it has no progress and nothing else is left of it. A task with no window, or whose window the hub cannot find, SHALL show none.

#### Scenario: A task with a change under way

- **GIVEN** a task in Doing whose pane is in a worktree with one active change, with 7 of 23 tasks ticked and pull request 74, which the hub has not found on GitHub
- **WHEN** the owner looks at the board
- **THEN** its card shows the bar «7/23» and «PR #74»

#### Scenario: Its pull request has a link

- **GIVEN** the same task, now with the link «PR #74»
- **WHEN** the owner looks at the board
- **THEN** its card shows the bar «7/23» and the link, and its detail shows the bar «7/23» and «PR #74»

#### Scenario: A task in the Inbox

- **GIVEN** a task in the Inbox for a folder with an active change
- **WHEN** the owner looks at the board
- **THEN** its card shows no line of that change

### Requirement: The changes are read apart from the poll and after each state change

While the hub's OpenSpec setting is on, the panel SHALL read the changes of the panes' folders together with their worktree and branch, apart from the poll of the windows, again at most every 15 seconds, and again as soon as a pane of the machine changes state. Reading them SHALL NOT run git commands beyond the ones that find each folder's repository.

#### Scenario: Claude finishes after ticking tasks

- **GIVEN** a window whose row has a bar with «6/23» for the change «show-progress», whose Claude ticks the seventh task and finishes
- **WHEN** the panel sees that pane change from 🔨 to ✅
- **THEN** it reads that folder again and the bar says «7/23» without waiting for the next 15-second reading
