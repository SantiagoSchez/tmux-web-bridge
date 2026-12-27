# Spec Delta

## MODIFIED Requirements

### Requirement: The form suggests times from the machine's account limits

The form SHALL offer, from the latest reading of the limits of the Claude account the machine uses, the times 1 day, 12 hours and 3 hours before the weekly limit resets and the time the 5-hour limit resets, only those still in the future. Picking one SHALL only fill the date and time. With no machine chosen yet, or no known account or reset, the form offers no suggestion and the date and time are typed.

#### Scenario: Suggestions on a Tuesday

- **GIVEN** the machine uses account s2, whose weekly limit resets on Thursday at 12:00 and whose 5-hour limit resets today at 15:40
- **WHEN** the owner chooses that machine in the form on Tuesday at 11:00
- **THEN** it suggests Wednesday 12:00, Thursday 00:00, Thursday 09:00 and today 15:40

#### Scenario: A suggestion that has passed

- **GIVEN** a machine whose weekly limit resets in 2 hours
- **WHEN** the owner chooses it in the form
- **THEN** it does not suggest 1 day, 12 hours or 3 hours before the weekly reset

#### Scenario: A machine with no known account

- **GIVEN** a machine the hub knows no Claude account for
- **WHEN** the owner chooses it in the form
- **THEN** it suggests no time, and the date and time can be typed

#### Scenario: The reset changes after saving

- **GIVEN** a message saved from the suggestion 1 day before the weekly reset, for Wednesday 12:00
- **WHEN** the machine switches to an account whose weekly limit resets on Friday
- **THEN** the message still launches on Wednesday at 12:00

## REMOVED Requirements

### Requirement: The list's head opens the scheduling form

**Reason**: the form no longer starts on a machine: the folder is chosen first and the machine is proposed by its load.

**Migration**: «A new message starts with no place chosen» keeps the button and says how the form opens.

## ADDED Requirements

### Requirement: A new message starts with no place chosen

The side list SHALL have one button, beside the one that opens a new space, that opens the scheduling form. The form SHALL open with no folder and no machine chosen, whatever window is open, and SHALL open also while no machine is connected, saying then that there is none to choose a folder from.

#### Scenario: The sidebar button

- **GIVEN** the machines «linux-box» and «mac», with a window of «mac» open
- **WHEN** the owner presses the scheduling button in the side list
- **THEN** the form opens with no folder chosen and no machine to choose until the owner chooses one

#### Scenario: Choosing the folder

- **GIVEN** the form just opened, and the folder «shop» on «linux-box», with 3 of 10 tasks in course, and on «mac», with 1 of 10
- **WHEN** the owner chooses «shop»
- **THEN** the form proposes «mac», and suggests the times of the account of «mac»

#### Scenario: No machine connected

- **GIVEN** «linux-box» and «mac» without connection
- **WHEN** the owner presses the scheduling button in the side list
- **THEN** the form opens and says that no machine is connected, and nothing can be scheduled
