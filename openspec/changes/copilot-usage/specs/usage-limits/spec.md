# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

- **GIVEN** the last reading of `octo-dev` failed on every machine that uses it
- **WHEN** the owner looks at its row
- **THEN** it keeps the last percentages with a ⚠, and its tooltip says why it failed

#### Scenario: A failed reading on a phone

- **GIVEN** the last reading of `octo-work-account` failed, and the phone's strip cuts its name
- **WHEN** the owner looks at its row on the phone
- **THEN** the ⚠ is in view after the cut name
