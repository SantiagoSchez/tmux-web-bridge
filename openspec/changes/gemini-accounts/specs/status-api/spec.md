## MODIFIED Requirements

### Requirement: The status route gives each account's limits

The answer of `GET /api/status` SHALL list every account the hub keeps, Claude Code's and Gemini's, in the order of the panel's usage strip, each with its id, its agent, its alias and plan and, when known, its 5-hour and weekly use as whole percentages with the time each one starts over. A Gemini account's uses SHALL be those of its Gemini buckets. Each use SHALL be the one the strip shows, from the freshest of the hub's reading and the statuslines' readings it accepts. The answer SHALL NOT carry an email.

#### Scenario: A statusline reading fresher than the hub's

- **GIVEN** the account «work», whose 5-hour use the hub read at 40 % ten minutes ago, and a statusline of that account that published 52 % a minute ago
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» has a 5-hour use of 52 % with that reading's reset time, and no email

#### Scenario: A window that started over since it was read

- **GIVEN** the account «work», whose 5-hour use was read at 85 % with a reset time that has already passed
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» has a 5-hour use of 0 %

#### Scenario: A reading published under the wrong account

- **GIVEN** a statusline that published, under the email of the account «personal», limits the hub knows to be another account's
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «personal» has the use of the hub's own reading, as the panel's usage strip shows it

#### Scenario: A Gemini account

- **GIVEN** the Claude Code account «work» and the Gemini account «personal», whose Gemini 5-hour bucket is at 91 %, Gemini weekly at 40 % and Claude and GPT 5-hour at 70 %
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» comes first with agent `claude`, and «personal» after it with agent `agy`, a 5-hour use of 91 % and a weekly use of 40 %
