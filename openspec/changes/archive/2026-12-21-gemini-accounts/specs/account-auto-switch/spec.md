## ADDED Requirements

### Requirement: The automatic switch moves only among Claude Code accounts

The automatic switch SHALL take a machine off a Claude Code account only to another Claude Code account, and SHALL never pick, count or switch a Gemini account. Ajustes › Claude Code SHALL keep its thresholds and per-machine switches for Claude Code alone.

#### Scenario: Only a Gemini account has margin

- **GIVEN** `dev-box` has the automatic switch on and its Claude Code account «work» passed the 5-hour threshold, and the only account with margin is the Gemini account «personal»
- **WHEN** the hub evaluates the machines' accounts
- **THEN** `dev-box`'s Claude Code stays on «work», and the hub warns once that it has no account to go to

#### Scenario: A Gemini account past its limit

- **GIVEN** `dev-box` has the automatic switch on and its agy is on the Gemini account «personal», past its Gemini 5-hour threshold
- **WHEN** the hub evaluates the machines' accounts
- **THEN** the automatic switch does nothing to `dev-box`'s agy
