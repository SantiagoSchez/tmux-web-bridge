# usage-limits Specification

## Purpose

Defines the per-account limits the usage strip shows (5 hours, 7 days and per model, and the month of a GitHub Copilot account), where each number comes from (the hub's reading of the account and the readings the machines' statuslines publish), and how the panel guards against a reading published under the wrong account.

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

### Requirement: Each account of the strip shows its agent

Every account row of the usage strip SHALL start with its agent's mascot, Claude Code's, Antigravity's or GitHub Copilot CLI's, whatever agents the hub knows accounts of. The strip SHALL show no heading per agent, and SHALL list Claude Code's accounts first, the Gemini accounts after and the GitHub Copilot accounts last.

#### Scenario: Both agents have accounts

- **GIVEN** the hub keeps the Claude Code accounts «work» and «home» and the Gemini account «personal»
- **WHEN** the owner looks at the usage strip
- **THEN** it shows «home» and «work», each after Claude Code's mascot, then «personal» after Antigravity's, and no «Claude Code» or «Antigravity» heading

#### Scenario: Only Claude Code accounts

- **GIVEN** the hub keeps only Claude Code accounts
- **WHEN** the owner looks at the usage strip
- **THEN** each account still starts with Claude Code's mascot

#### Scenario: A Copilot account too

- **GIVEN** the hub also read the GitHub Copilot account `octo-dev`
- **WHEN** the owner looks at the usage strip
- **THEN** `octo-dev` comes after «personal», after Copilot CLI's mascot

### Requirement: A Gemini account's row shows its four buckets

A Gemini account's row SHALL show, after its alias and its plan when known, the use of its four quota buckets, «5h», «7d», «Claude y GPT 5h» and «Claude y GPT 7d», each as the whole percentage used and coloured as Claude Code's are, its tooltip giving its whole name («Gemini 5h», «Gemini 7d», …) and reset time. Where they do not fit, it SHALL say «5h», «7d», «C 5h» and «C 7d». A bucket with no reading SHALL show «—»; one past its reset, 0 %.

#### Scenario: A reading of every bucket

- **GIVEN** the hub's reading of «personal» left 9 % of its Gemini 5-hour bucket and 60 % of its weekly one, and all of its Claude and GPT buckets
- **WHEN** the owner looks at «personal»'s row
- **THEN** it shows «5h» 91 % in red, «7d» 40 % in green, and «Claude y GPT 5h» and «Claude y GPT 7d» at 0 %

#### Scenario: An account never read

- **GIVEN** the hub has not read «trabajo» yet
- **WHEN** the owner looks at its row
- **THEN** each of its four buckets shows «—»

#### Scenario: A screen too narrow for the whole names

- **GIVEN** the strip on a 1280-pixel-wide screen and a reading of «personal»
- **WHEN** the owner looks at «personal»'s row
- **THEN** its buckets are named «5h», «7d», «C 5h» and «C 7d», none of them over another, and hovering one shows its whole name and when it starts over

### Requirement: A Gemini bucket shows when it runs out

Each bucket of a Gemini account's row SHALL warn, as Claude Code's 5-hour and weekly limits do, when at its recent pace it runs out before it starts over, with the time it would run out. The pace SHALL come from the account's readings of the last 30 minutes for a 5-hour bucket and of the last 6 hours for a weekly one.

#### Scenario: A bucket that runs out before it starts over

- **GIVEN** «personal»'s Gemini 5-hour use went from 60 % to 75 % in the last 30 minutes, and the bucket starts over in 2 hours
- **WHEN** the owner looks at «personal»'s row
- **THEN** «5h» shows the warning, saying it runs out in about an hour

#### Scenario: A bucket with time to spare

- **GIVEN** «personal»'s Gemini weekly use rose 2 points in the last 6 hours and the bucket starts over in a day
- **WHEN** the owner looks at «personal»'s row
- **THEN** «7d» shows no warning

### Requirement: agy's statusline readings count like Claude Code's

A Gemini account's row and its forecast SHALL use the freshest of the hub's reading of the account and the readings agy's statuslines publish under the account's email. A statusline reading under the email of a removed account, or of a machine the hub has not reached for more than a minute, SHALL NOT count, as with Claude Code's statusline readings.

#### Scenario: A fresher statusline reading

- **GIVEN** the hub read «personal»'s Gemini 5-hour use at 40 % eight minutes ago
- **WHEN** an agy on `dev-box` publishes 47 % under «personal»'s email
- **THEN** «personal»'s row shows 47 %

#### Scenario: A machine switched off

- **GIVEN** only `dev-box` published a reading under «personal»'s email, fresher than the hub's
- **WHEN** the hub has not reached `dev-box` for more than a minute
- **THEN** «personal»'s row shows the hub's reading

### Requirement: A pane of another agent marks no Claude account

The usage strip SHALL mark the account in use and offer «Usar aquí» on a Claude Code account only while the open window's pane runs Claude Code or no agent. With a pane of Antigravity or Copilot CLI open, no Claude Code account SHALL stand out, none SHALL fade, and neither the strip nor «Cuentas de Claude» SHALL offer «Usar aquí» for that window's machine.

#### Scenario: A Copilot CLI pane open

- **GIVEN** the Claude Code accounts «work», in use on `dev-box`, and «home», and a window of `dev-box` open whose pane runs Copilot CLI
- **WHEN** the owner looks at the usage strip
- **THEN** both rows look the same and neither offers «Usar aquí»

#### Scenario: A Claude Code pane open

- **GIVEN** the same accounts and a window of `dev-box` open whose pane runs Claude Code
- **WHEN** the owner looks at the usage strip
- **THEN** «work» stands out and «home» offers «Usar aquí», as before

#### Scenario: A shell open

- **GIVEN** the same accounts and a window of `dev-box` open whose pane runs a shell
- **WHEN** the owner looks at the usage strip
- **THEN** «home» offers «Usar aquí», as before

### Requirement: A Copilot account's row shows the month's usage

A GitHub Copilot account's row SHALL show its login, its plan and the machines that use it, the whole percentage used of the month's included credits («Mes»), which goes past 100 %, and, when the owner has a budget for additional usage, the percentage used of it («Extra»). Each tooltip SHALL give the amounts, in credits and in dollars. Once the month's reset passes, both SHALL show 0 %. An unlimited plan SHALL show no percentage.

#### Scenario: A month past its included credits

- **GIVEN** `octo-dev` used 31365 of its 20000 credits and has a budget of 199 dollars
- **WHEN** the owner looks at its row
- **THEN** it shows «Mes» 157 % and «Extra» 57 %, with «31.365 / 20.000 créditos» and «$113.65 / $199.00» in their tooltips

#### Scenario: No budget for additional usage

- **GIVEN** `octo-dev` allows no additional usage
- **WHEN** the owner looks at its row
- **THEN** it shows «Mes» and no «Extra»

#### Scenario: The last reading failed

- **GIVEN** the last reading of `octo-dev` failed on every connected machine that uses it
- **WHEN** the owner looks at its row
- **THEN** it keeps the last percentages with a ⚠, and its tooltip says why it failed

#### Scenario: A failed reading on a phone

- **GIVEN** the last reading of `octo-work-account` failed, and the phone's strip cuts its name
- **WHEN** the owner looks at its row on the phone
- **THEN** the ⚠ is in view after the cut name

### Requirement: A Copilot account opens its details

Pressing a GitHub Copilot account in the strip, or the ⚠ beside it, SHALL open a menu with its plan, the amounts used, the machines that use it, when it was read and, when the last reading failed, why.

#### Scenario: Why a reading failed, on a phone

- **GIVEN** `octo-dev` used 31365 of its 20000 credits, with a budget of 199 dollars, and GitHub refused its last reading
- **WHEN** the owner taps `octo-dev` in the strip
- **THEN** a menu opens with its plan, «31.365 / 20.000 créditos», «$113.65 / $199.00», `dev-box`, when it was read and that GitHub refused the last reading

#### Scenario: The month ended since the last reading

- **GIVEN** `octo-dev` used 1700 of its 1500 credits, and the month ended after its last reading
- **WHEN** the owner opens its details
- **THEN** the menu gives 0 %, as the row does, and says that «1700 / 1500 créditos» is from before the reset
