# Spec Delta

## Purpose

Defines how the hub reads the month's usage of the GitHub accounts that the machines' Copilot CLI is logged in with, which account each reading belongs to, and when the hub warns that the month's credits or the additional budget are running out.

## ADDED Requirements

### Requirement: The hub reads the month's usage of each Copilot account

The hub SHALL ask each connected machine, every 10 minutes, for the month's usage of the GitHub account its Copilot CLI uses, and SHALL keep one account per GitHub login with the machines that use it. The account's token SHALL NOT leave the machine nor appear in a command line. A machine with no Copilot CLI, no login the hub can use or no tools to ask with SHALL add no account and no error.

#### Scenario: Two machines with one account

- **GIVEN** Copilot CLI on `dev-box` and on `laptop` is logged in as `octo-dev`
- **WHEN** the hub reads both
- **THEN** it keeps one account, `octo-dev`, in use on `dev-box` and `laptop`

#### Scenario: A machine without Copilot CLI

- **GIVEN** `media-box` has no Copilot CLI
- **WHEN** the hub asks it
- **THEN** no account and no error appear

#### Scenario: Copilot CLI with its settings in another folder

- **GIVEN** the tmux server of `dev-box` has `COPILOT_HOME` set to `/srv/copilot`, and Copilot CLI's settings there are logged in as `octo-dev`
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-dev`

#### Scenario: A Mac with the tools from Homebrew

- **GIVEN** a Mac whose `jq` and `gh` are only in Homebrew's folder
- **WHEN** the hub asks it over SSH
- **THEN** it reads the account's usage

### Requirement: A reading belongs to the account Copilot CLI uses

When Copilot CLI names the account it is logged in with, the hub SHALL ask only with a token of that account: the one in Copilot CLI's settings or, without it, the one `gh` keeps for that same account. When Copilot CLI names none, the hub SHALL ask with `gh`'s active account, the one Copilot CLI falls back to.

#### Scenario: gh is logged in with another account

- **GIVEN** Copilot CLI on `dev-box` is logged in as `octo-dev` with its token outside its settings file, and `gh` is logged in only as `octo-work`
- **WHEN** the hub asks `dev-box`
- **THEN** it shows no account of `dev-box`, and not `octo-work`

#### Scenario: gh keeps both accounts

- **GIVEN** the same `dev-box`, with `gh` logged in as `octo-work`, its active account, and as `octo-dev`
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-dev`

#### Scenario: Copilot CLI uses gh's login

- **GIVEN** Copilot CLI on `dev-box` names no account and `gh` is logged in as `octo-work`
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-work`

#### Scenario: Copilot CLI's settings cannot be read

- **GIVEN** the `config.json` of Copilot CLI on `dev-box` is not valid JSON, and `gh` is logged in as `octo-work`
- **WHEN** the hub asks `dev-box`
- **THEN** it shows no account of `dev-box`

#### Scenario: An account of another GitHub host

- **GIVEN** Copilot CLI on `dev-box` is logged in to a GitHub host of a company, not to github.com
- **WHEN** the hub asks `dev-box`
- **THEN** it shows no account of `dev-box`

### Requirement: A failed reading keeps the last one

When a machine fails to read the account it was on, the hub SHALL keep the account's last reading. It SHALL say why it failed only while every machine that uses the account failed its last reading.

#### Scenario: The only machine fails

- **GIVEN** the hub read `octo-dev` on `dev-box`, the only machine that uses it
- **WHEN** GitHub refuses the next reading
- **THEN** the account keeps its last usage and says that GitHub refused it

#### Scenario: Another machine reads the account

- **GIVEN** `dev-box` and `laptop` use `octo-dev`
- **WHEN** `dev-box` reads it and `laptop` cannot
- **THEN** the account shows the reading of `dev-box` and no error

### Requirement: An account no machine uses is not kept

The hub SHALL drop a Copilot account once no machine of the hub uses it: at once when its last machine is removed, and at the next reading when that machine's Copilot CLI logs out or changes account.

#### Scenario: Its machine is removed

- **GIVEN** `dev-box` is the only machine that uses `octo-dev`
- **WHEN** the owner removes `dev-box` from the hub
- **THEN** the panels open stop showing `octo-dev` at once

#### Scenario: Copilot CLI changes account

- **GIVEN** `dev-box`, the only machine that uses `octo-dev`, logs in to Copilot CLI as `octo-work`
- **WHEN** the hub reads `dev-box` again
- **THEN** it keeps `octo-work` and no longer `octo-dev`

#### Scenario: The first reading of the new account fails

- **GIVEN** `dev-box`, the only machine that uses `octo-dev`, logs in to Copilot CLI as `octo-work`
- **WHEN** GitHub refuses the next reading, or `dev-box` cannot reach GitHub
- **THEN** the hub shows `octo-dev` no longer, and `octo-work` only once it reads it

#### Scenario: Its machine is removed while it is being read

- **GIVEN** the hub is asking `dev-box`
- **WHEN** the owner removes `dev-box` before it answers
- **THEN** its answer brings no account back

### Requirement: The hub warns when a Copilot month runs out

The hub SHALL send a push when an account in use reaches 90 % of the month's included credits, all of them, or 90 % of its additional budget. Each threshold SHALL warn once per month, also across a restart of the hub, and a reading that finds several reached SHALL send only the furthest. An unlimited plan SHALL NOT warn.

#### Scenario: Each threshold as it is reached

- **GIVEN** `octo-dev` has 20000 included credits and used 17000
- **WHEN** successive readings give 18500, 19000 and 20500
- **THEN** the hub warns at 18500 that 90 % is used, says nothing at 19000 and warns at 20500 that the credits are spent

#### Scenario: A first reading past several thresholds

- **GIVEN** a hub that never read `octo-dev`
- **WHEN** its first reading gives 31365 of 20000 credits, with a budget of 19900 more
- **THEN** one push says that the month's credits are spent, and none says that 90 % is used

#### Scenario: The hub restarts

- **GIVEN** the hub warned that `octo-dev` used 90 % of the month
- **WHEN** it restarts and reads 95 %
- **THEN** it sends nothing

#### Scenario: A month whose reset GitHub does not give

- **GIVEN** the hub warned about `octo-dev` at 90 %, in readings with no reset date
- **WHEN** a reading gives 2 % and a later one 91 %
- **THEN** the hub warns again at 91 %

### Requirement: A Copilot warning nobody received is sent later

A warning SHALL count as sent once a browser accepted it. While notifications are muted, in the quiet schedule or accepted by no browser, the hub SHALL try again at each later reading, with the furthest threshold reached then.

#### Scenario: Reached during the quiet schedule

- **GIVEN** the quiet schedule is on and `octo-dev` reaches 90 %
- **WHEN** the schedule ends and the hub reads `octo-dev` again, at 93 %
- **THEN** a push says that `octo-dev` used 90 % of the month, and none was sent before

#### Scenario: The month ends first

- **GIVEN** a warning of `octo-dev` was held back and the month's reset passes before any new reading
- **WHEN** the hub reads other machines
- **THEN** it sends no warning about the month that ended
