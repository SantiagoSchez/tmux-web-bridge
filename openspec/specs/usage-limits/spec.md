# usage-limits Specification

## Purpose

Defines the per-account limits the usage strip shows (5 hours, 7 days and per model), where each number comes from (the hub's reading of the account and the readings the machines' statuslines publish), and how the panel guards against a reading published under the wrong account.

## Requirements

### Requirement: A statusline reading that contradicts the hub's is not shown

The hub SHALL compare each statusline reading (`RateLimits`) with its own reading (`AccountUsage`) of the one account that has the reading's email. When, for the 5-hour or the 7-day window, both resets are still ahead and they differ by more than 5 minutes, the reading is foreign: the panel never receives it and its row keeps the hub's numbers.

#### Scenario: A reading with another account's weekly reset

- **GIVEN** the hub read account s2 with a 7-day reset on 19/11 12:00, still ahead
- **AND** a machine's statusline published, under s2's email, a reading with a 7-day reset on 23/11 09:00
- **WHEN** the panel shows the usage strip
- **THEN** s2's row shows the 5-hour and 7-day values of the hub's reading, not the statusline's

#### Scenario: A reading with another account's 5-hour reset

- **GIVEN** the hub read account s2 with a 5-hour reset at 13:30, still ahead
- **AND** a statusline published, under s2's email, a reading with the same 7-day reset and a 5-hour reset at 15:40
- **WHEN** the panel shows the usage strip
- **THEN** s2's row shows the hub's reading

#### Scenario: A fresher reading of the same account still wins

- **GIVEN** the hub read account s2 five minutes ago
- **AND** a statusline published, under s2's email, a newer reading whose 5-hour and 7-day resets match the hub's
- **WHEN** the panel shows the usage strip
- **THEN** s2's row shows the statusline's values

#### Scenario: A reading whose own window has ended

- **GIVEN** a statusline reading under s2's email whose 7-day and 5-hour resets have already passed
- **WHEN** the hub compares it with its reading of s2
- **THEN** the reading is not treated as foreign

#### Scenario: An email two accounts share

- **GIVEN** two accounts the hub keeps share one email
- **WHEN** a statusline publishes a reading under that email
- **THEN** the hub does not compare it, and the panel keeps ignoring statusline readings for both rows

#### Scenario: An account the hub has never read

- **GIVEN** the hub has no reading at all of the account with the reading's email
- **WHEN** a statusline publishes a reading under that email
- **THEN** the reading is not treated as foreign

### Requirement: A window that started before the hub saw it closed is not shown

When the hub's reading of the account (`AccountUsage`), taken at time t, has no current window of a kind (none, or one that has already ended), the hub SHALL treat as foreign a statusline reading whose window of that kind started before t, or before the hub's ended window reset, whichever is later. A window starts at its reset minus its length (5 hours or 7 days), give or take one reset step: 10 minutes for 5 hours, 1 hour for 7 days.

#### Scenario: An account not used since its weekly reset

- **GIVEN** the hub read account s2 at 16/11 12:00 and it had no 7-day window
- **AND** a statusline published, under s2's email, a reading whose 7-day window resets on 23/11 09:00, so it started on 16/11 09:00
- **WHEN** the panel shows the usage strip
- **THEN** the reading is treated as foreign and s2's row shows the hub's reading

#### Scenario: A window opened after the hub's reading

- **GIVEN** the hub read account s2 at 09:40 and it had no 5-hour window
- **AND** a statusline published, under s2's email, a reading whose 5-hour window resets at 15:00, so it started at 10:00
- **WHEN** the panel shows the usage strip
- **THEN** the reading is not treated as foreign

#### Scenario: A window that overlaps the hub's ended one

- **GIVEN** the hub read account s2 with a 7-day reset on 19/11 12:00, which has already passed
- **AND** a statusline published, under s2's email, a reading whose 7-day window started on 16/11 09:00
- **WHEN** the panel shows the usage strip
- **THEN** the reading is treated as foreign

#### Scenario: A window that opened between the hub's ended one and its reading

- **GIVEN** the hub read account s2 at 12:00 and its 5-hour window had ended at 10:00
- **AND** a statusline published, under s2's email, a reading whose 5-hour window started at 11:00
- **WHEN** the panel shows the usage strip
- **THEN** the reading is treated as foreign

#### Scenario: A reading of the week after the hub's ended one

- **GIVEN** the hub read account s2 on 19/11 at 11:00, with a 7-day reset on 19/11 12:00, which has already passed
- **AND** a statusline published, under s2's email, a reading whose 7-day window started on 19/11 14:00
- **WHEN** the panel shows the usage strip
- **THEN** the reading is not treated as foreign

### Requirement: A foreign reading does not feed the forecast

The hub SHALL keep foreign statusline readings out of the usage history it uses to forecast when a limit runs out.

#### Scenario: Forecast of an account with a foreign reading

- **GIVEN** a statusline publishes, under s2's email, a reading the hub treats as foreign
- **WHEN** the hub records usage samples
- **THEN** no sample of that reading is stored for s2, and s2's forecast is computed from its own readings only

### Requirement: The account's row warns about a foreign reading

While a machine holds a foreign reading under an account's email, the panel SHALL mark that account's row with ⚠ and name the machine, both in the row's tooltip and in the account's menu, saying that a Claude there published another account's limits under this one and is probably still on the previous account.

#### Scenario: Warning in the row and in the menu

- **GIVEN** the statusline of `bot-box` published a foreign reading under s2's email
- **WHEN** the user looks at s2's row
- **THEN** the row shows ⚠, its tooltip names `bot-box` and explains the problem
- **AND** s2's menu shows the same explanation

#### Scenario: The warning goes away when the reading is corrected

- **GIVEN** s2's row warns about a foreign reading from `bot-box`
- **WHEN** a Claude on `bot-box` publishes, under s2's email, a reading that matches the hub's reading of s2
- **THEN** the warning disappears from s2's row and menu

#### Scenario: The warning lasts as long as the reading

- **GIVEN** s2's row warns about a foreign reading from `bot-box`
- **AND** no Claude on that machine publishes again under s2's email
- **WHEN** hours pass while the reading's windows are still current
- **THEN** the warning stays

### Requirement: A removed account's statusline readings are not shown

When the owner removes an account from the hub, the hub SHALL drop every statusline reading (`RateLimits`) published under that account's email, whenever it was published: the panel never receives it, and neither the usage history nor the automatic switch reads it. Nothing is dropped while an account the hub keeps has that email, and the hub SHALL stop dropping once the account comes back, added from the panel or adopted from a machine.

#### Scenario: The removed account leaves the strip

- **GIVEN** a machine's statusline published a reading under account s1's email an hour ago
- **WHEN** the owner removes s1 from the hub
- **THEN** the usage strip shows no row for s1, neither with its alias nor with its email

#### Scenario: A machine still leaving the account

- **GIVEN** s1 was removed, and a machine still on it has not been moved off it yet
- **WHEN** its statusline publishes a reading under s1's email
- **THEN** the usage strip shows no row for s1, neither then nor after the machine is moved off it

#### Scenario: A Claude Code the hub does not look at

- **GIVEN** s1 was removed, and a Claude Code in a config folder of a machine that the hub does not look at is still logged in with it
- **WHEN** its statusline publishes a reading under s1's email
- **THEN** the usage strip shows no row for s1 until s1 is added to the hub again

#### Scenario: Another account with the same email

- **GIVEN** the hub keeps account s2, whose email is the same as removed account s1's
- **WHEN** a statusline reading published under that email is checked
- **THEN** it is not dropped for being s1's

#### Scenario: The account comes back

- **GIVEN** s1 was removed, and a machine still keeps a reading under s1's email
- **WHEN** s1 is added to the hub again
- **THEN** that reading counts again for s1's row

#### Scenario: The hub restarts

- **GIVEN** s1 was removed
- **WHEN** the hub restarts
- **THEN** the readings under s1's email are still dropped

#### Scenario: Long after the removal

- **GIVEN** s1 was removed more than a week ago, and a machine that has not run Claude Code since still keeps a reading under s1's email
- **WHEN** the hub checks the statusline readings
- **THEN** it still drops that reading

### Requirement: A disconnected machine's statusline readings stop counting

When the hub cannot reach a machine for longer than the grace after which it stops showing that machine's sessions (one minute), it SHALL stop using the statusline readings (`RateLimits`) that machine last published: the panel no longer receives them, and neither the usage history nor the automatic switch reads them. Within the grace they SHALL still count. They SHALL count again from the first poll that reaches the machine.

#### Scenario: A short outage

- **GIVEN** machine `bot-box` published a reading under account s1's email
- **WHEN** the hub cannot reach `bot-box` for 30 seconds
- **THEN** the usage strip still shows that reading in s1's row

#### Scenario: The machine is switched off

- **GIVEN** machine `bot-box` published a reading under account s1's email, and no other machine publishes one for s1
- **WHEN** the hub has not reached `bot-box` for more than a minute
- **THEN** the usage strip shows no row built from that reading, and neither the usage history nor the automatic switch reads it

#### Scenario: Another machine keeps publishing

- **GIVEN** machines `bot-box` and `desk-box` both published readings under account s1's email
- **WHEN** the hub has not reached `bot-box` for more than a minute, and still reaches `desk-box`
- **THEN** s1's row shows the reading of `desk-box`

#### Scenario: The machine comes back

- **GIVEN** the hub stopped using the readings of `bot-box` after it was unreachable for more than a minute
- **WHEN** a poll reaches `bot-box` again, and its tmux still keeps a reading under s1's email
- **THEN** that reading counts again for s1's row

#### Scenario: A machine with no tmux server running

- **GIVEN** the hub reaches machine `bot-box`, which has no tmux server running
- **WHEN** the hub polls it
- **THEN** the hub treats it as a reachable machine with no statusline reading, as before this change
