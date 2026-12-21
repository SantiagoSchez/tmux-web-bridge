## ADDED Requirements

### Requirement: Each account of the strip shows its agent

Every account row of the usage strip SHALL start with its agent's mascot, Claude Code's or Antigravity's, whatever agents the hub keeps accounts of. The strip SHALL show no heading per agent, and SHALL list Claude Code's accounts first and the Gemini accounts after.

#### Scenario: Both agents have accounts

- **GIVEN** the hub keeps the Claude Code accounts «work» and «home» and the Gemini account «personal»
- **WHEN** the owner looks at the usage strip
- **THEN** it shows «home» and «work», each after Claude Code's mascot, then «personal» after Antigravity's, and no «Claude Code» or «Antigravity» heading

#### Scenario: Only Claude Code accounts

- **GIVEN** the hub keeps only Claude Code accounts
- **WHEN** the owner looks at the usage strip
- **THEN** each account still starts with Claude Code's mascot

### Requirement: A Gemini account's row shows its four buckets

A Gemini account's row SHALL show, after its alias and its plan when known, the use of its four quota buckets, «Gemini 5 h», «Gemini semana», «Claude y GPT 5 h» and «Claude y GPT semana», each as the whole percentage used and coloured as Claude Code's are, its tooltip giving its whole name and reset time. Where they do not fit, it SHALL say «G 5h», «G 7d», «C 5h» and «C 7d». A bucket with no reading SHALL show «—»; one past its reset, 0 %.

#### Scenario: A reading of every bucket

- **GIVEN** the hub's reading of «personal» left 9 % of its Gemini 5-hour bucket and 60 % of its weekly one, and all of its Claude and GPT buckets
- **WHEN** the owner looks at «personal»'s row
- **THEN** it shows «Gemini 5 h» 91 % in red, «Gemini semana» 40 % in green, and «Claude y GPT» 0 % for both

#### Scenario: An account never read

- **GIVEN** the hub has not read «trabajo» yet
- **WHEN** the owner looks at its row
- **THEN** each of its four buckets shows «—»

#### Scenario: A screen too narrow for the whole names

- **GIVEN** the strip on a 1280-pixel-wide screen and a reading of «personal»
- **WHEN** the owner looks at «personal»'s row
- **THEN** its buckets are named «G 5h», «G 7d», «C 5h» and «C 7d», none of them over another, and hovering one shows its whole name and when it starts over

### Requirement: A Gemini bucket shows when it runs out

Each bucket of a Gemini account's row SHALL warn, as Claude Code's 5-hour and weekly limits do, when at its recent pace it runs out before it starts over, with the time it would run out. The pace SHALL come from the account's readings of the last 30 minutes for a 5-hour bucket and of the last 6 hours for a weekly one.

#### Scenario: A bucket that runs out before it starts over

- **GIVEN** «personal»'s Gemini 5-hour use went from 60 % to 75 % in the last 30 minutes, and the bucket starts over in 2 hours
- **WHEN** the owner looks at «personal»'s row
- **THEN** «Gemini 5 h» shows the warning, saying it runs out in about an hour

#### Scenario: A bucket with time to spare

- **GIVEN** «personal»'s Gemini weekly use rose 2 points in the last 6 hours and the bucket starts over in a day
- **WHEN** the owner looks at «personal»'s row
- **THEN** «Gemini semana» shows no warning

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
