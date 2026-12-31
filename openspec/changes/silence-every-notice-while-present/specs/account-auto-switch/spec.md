# Spec Delta

## MODIFIED Requirements

### Requirement: No target leaves one warning per window

When a machine is over a threshold and has no target, the hub SHALL leave it on its account and warn once, in «Actividad» and with a push notification, naming the machine, its account and the limit it passed. It SHALL NOT warn again for that machine and limit until the limit's window resets. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is. Readings of one window whose resets differ by less than the step of Anthropic's reset grid (10 minutes for 5 hours, 1 hour for 7 days) are of the same window.

#### Scenario: Several readings in the same window

- **GIVEN** `linux-box` over its 5-hour threshold with no target
- **AND** nothing holds push notifications back
- **WHEN** the hub reads the usage again every 5 minutes for an hour, within the same window
- **THEN** «Actividad» shows a single warning, and a single push notification was sent

#### Scenario: A new window

- **GIVEN** the hub warned that `linux-box` had no target for its 5-hour limit
- **WHEN** that window resets and, in the next one, `linux-box` passes the threshold again with no target
- **THEN** the hub warns again

#### Scenario: The hub's reading and a statusline's of the same window

- **GIVEN** `linux-box` over its 5-hour threshold with no target
- **AND** the hub's reading of its account and a statusline's give resets one second apart, and each is in turn the freshest
- **WHEN** the hub decides after each of them
- **THEN** «Actividad» shows a single warning

#### Scenario: Both limits passed

- **GIVEN** `linux-box` over its weekly threshold with no target
- **WHEN** its 5-hour usage crosses its threshold up and down several times within the same windows
- **THEN** «Actividad» shows at most one warning for the 5-hour limit and one for the weekly limit

#### Scenario: Another account in the same window

- **GIVEN** the hub warned that `linux-box` had no target on s1 for its 5-hour limit
- **WHEN** `linux-box` is later on s2, whose 5-hour window resets at the same time, and s2 passes the threshold with no target
- **THEN** the hub warns about s2

### Requirement: Each automatic switch is reported

Each automatic switch SHALL leave an entry in «Actividad» and send a push notification, both naming the machine, the account it left, the account it went to and the limit that was passed with its percentage. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

#### Scenario: A switch

- **GIVEN** `linux-box` on s1 at 91 % of its 5-hour limit
- **AND** nothing holds push notifications back
- **WHEN** the hub switches it to s2
- **THEN** «Actividad» shows that `linux-box` went from s1 to s2 because of the 5-hour limit at 91 %
- **AND** a push notification says the same

#### Scenario: Within the quiet hours

- **GIVEN** the quiet hours are on and it is inside them
- **WHEN** the hub switches `linux-box` automatically
- **THEN** «Actividad» shows the switch, and no push notification is sent

### Requirement: A failed automatic switch is reported once

When an automatic switch fails (the machine is not connected, the spare login no longer works, the machine refuses the write), the machine SHALL keep what it had and the hub SHALL report it, with its reason, in «Actividad» and with a push notification. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is. It SHALL NOT report again a failure with the same reason in the same window of the same limit. A change of the machine's account, by any route, forgets what was reported.

#### Scenario: A machine not connected

- **GIVEN** `linux-box` over a threshold, not connected, with a target available
- **WHEN** the hub decides several times
- **THEN** `linux-box` keeps its account, and «Actividad» shows a single failure with the reason

#### Scenario: A machine still connecting

- **GIVEN** the hub has just started and `linux-box`, over a threshold with a target available, is still connecting
- **WHEN** the hub decides
- **THEN** it reports no failure for `linux-box`, and decides it once it connects

#### Scenario: It works on a later try

- **GIVEN** the hub reported a failed automatic switch of `linux-box`
- **WHEN** `linux-box` connects again and the next decision switches it
- **THEN** «Actividad» shows the switch

#### Scenario: A failure with another reason

- **GIVEN** the hub reported that `linux-box` was not connected
- **WHEN** it connects and the switch then fails because the machine refuses the write
- **THEN** «Actividad» shows that second failure too

#### Scenario: The owner switches the machine by hand

- **GIVEN** the hub reported a failed switch of `linux-box` from s1
- **WHEN** the owner moves it by hand to s3 and back to s1, and the automatic switch fails again for the same reason in the same window
- **THEN** «Actividad» shows that failure again
