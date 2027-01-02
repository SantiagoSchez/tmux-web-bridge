# copilot-usage Specification

## Purpose
Defines how the hub reads the month's usage of the GitHub accounts that the machines' Copilot CLI is logged in with, which account each reading belongs to, and when the hub warns that the month's credits or the additional budget are running out.

## Requirements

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

#### Scenario: A machine that is not connected

- **GIVEN** `laptop` is not connected
- **WHEN** the hub reads its machines
- **THEN** it does not ask `laptop`

#### Scenario: Less than 10 minutes since the last reading

- **GIVEN** the hub read `dev-box` 9 minutes ago
- **WHEN** it looks at which machines to ask
- **THEN** it does not ask `dev-box`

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

### Requirement: A token in the machine's environment comes first

A token in `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` or `GITHUB_TOKEN`, in that order, in the environment of the machine's tmux SHALL come before any login, as it does for Copilot CLI. A classic token (`ghp_`) SHALL be ignored wherever it comes from, as Copilot CLI does.

#### Scenario: An environment token of another account

- **GIVEN** Copilot CLI on `dev-box` is logged in as `octo-dev`, and the machine's tmux has a `GH_TOKEN` of `octo-work`
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-work`, and not of `octo-dev`

#### Scenario: Several environment tokens

- **GIVEN** the machine's tmux has a `COPILOT_GITHUB_TOKEN` of `octo-dev` and a `GH_TOKEN` of `octo-work`
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-dev`

#### Scenario: A classic token in the environment

- **GIVEN** Copilot CLI on `dev-box` is logged in as `octo-dev`, and the machine's tmux has a classic token in `GH_TOKEN`
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-dev`

#### Scenario: Nobody has logged in to Copilot CLI

- **GIVEN** `dev-box` has Copilot CLI, with no login, and a `GH_TOKEN` of `octo-work` in its tmux
- **WHEN** the hub asks `dev-box`
- **THEN** it reads the usage of `octo-work`

### Requirement: gh's token is read where the machine keeps it

When `gh` keeps its token where only the machine's own session reads it, as a Mac's login Keychain, the hub SHALL get it through the machine's tmux. The token SHALL appear in no command line and in no file once the machine has answered.

#### Scenario: gh keeps its token in the Mac's Keychain

- **GIVEN** a Mac whose `gh` is logged in as `octo-dev` and whose Keychain answers only in its graphical session
- **WHEN** the hub asks it over SSH
- **THEN** it reads the usage of `octo-dev`

### Requirement: A failed reading keeps the last one

When a machine fails to read the account it was on, the hub SHALL keep the account's last reading. It SHALL say why it failed, in words and never with the command it ran, only while every connected machine that uses the account failed its last reading, or every machine when none is connected. An answer of GitHub that does not give the credits included and used, on a plan with a limit, SHALL count as a failed reading.

#### Scenario: The only machine fails

- **GIVEN** the hub read `octo-dev` on `dev-box`, the only machine that uses it
- **WHEN** GitHub refuses the next reading
- **THEN** the account keeps its last usage and says that GitHub refused it

#### Scenario: Another machine reads the account

- **GIVEN** `dev-box` and `laptop` use `octo-dev`
- **WHEN** `dev-box` reads it and `laptop` cannot
- **THEN** the account shows the reading of `dev-box` and no error

#### Scenario: The other machine is off

- **GIVEN** `dev-box` and `laptop` use `octo-dev`, and `laptop` read it and is no longer connected
- **WHEN** GitHub refuses the next reading of `dev-box`
- **THEN** the account keeps its last usage and says that GitHub refused it

#### Scenario: A machine that does not answer in time

- **GIVEN** the hub read `octo-dev` on `laptop`, the only machine that uses it
- **WHEN** `laptop` goes to sleep during the next reading and does not answer in time
- **THEN** the account keeps its last usage and says that `laptop` did not answer in time

#### Scenario: The answer no longer carries the credits

- **GIVEN** the hub read `octo-dev` at 92 % and warned that 90 % is used
- **WHEN** GitHub's next answer has no credits used, and the one after gives 93 %
- **THEN** the account keeps 92 % and says that GitHub gave no usage, then shows 93 %, and no second warning is sent

### Requirement: Open panels hear at once what a connection changes

When a machine connects or goes off, and that changes whether a Copilot account says why its reading failed, the hub SHALL tell the open panels at once, without waiting for another reading. A machine's change that leaves the accounts as they were SHALL send them nothing.

#### Scenario: The machine that failed goes off

- **GIVEN** `dev-box` and `laptop` use `octo-dev`, `laptop` read it and is no longer connected, and an open panel says that `dev-box` failed
- **WHEN** `dev-box` goes off too
- **THEN** the open panel stops saying that the reading failed, without waiting for another reading

#### Scenario: The machine that read the account goes off

- **GIVEN** `dev-box` and `laptop` use `octo-dev`, `dev-box` failed its last reading and `laptop` read it
- **WHEN** `laptop` goes off
- **THEN** the open panel says at once why `dev-box` failed

#### Scenario: Only a pane changes

- **GIVEN** `dev-box` is connected and uses `octo-dev`
- **WHEN** a pane of `dev-box` changes state
- **THEN** the hub sends the panels nothing about the Copilot accounts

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

#### Scenario: A push service that never answers

- **GIVEN** `octo-dev` reaches 90 % and the push service takes the connection and never answers
- **WHEN** the time limit of the push passes
- **THEN** the hub gives the push up as not accepted, and goes on reading the accounts every 10 minutes

#### Scenario: The month ends first

- **GIVEN** a warning of `octo-dev` was held back and the month's reset passes before any new reading
- **WHEN** the hub reads other machines
- **THEN** it sends no warning about the month that ended

#### Scenario: Reached with the app in view

- **GIVEN** the owner works at a computer with the app in view and notifications on, and has them on in a phone too
- **WHEN** `octo-dev` reaches 90 %
- **THEN** one push goes to the computer and none to the phone
- **AND** later readings below the next threshold send nothing

### Requirement: The machine's curl settings never send the token to the hub

What a machine answers the hub SHALL NOT hold the Copilot account's token, whatever the machine's `~/.curlrc` asks `curl` to print. The rest of those settings, a proxy among them, SHALL keep working.

#### Scenario: A failed request with verbose on

- **GIVEN** `~/.curlrc` of `dev-box` holds `verbose` and GitHub cannot be reached
- **WHEN** the hub asks `dev-box` for its usage
- **THEN** the answer does not hold the token
- **AND** the reason shown is `curl`'s own error line

#### Scenario: A good request with a trace on

- **GIVEN** `~/.curlrc` of `dev-box` holds `trace-ascii = "-"` or `libcurl = "-"`
- **WHEN** the hub asks `dev-box` for its usage and GitHub answers
- **THEN** the answer does not hold the token
- **AND** the usage is read

### Requirement: A value that is not a token is never used

The hub's reading SHALL use as a token only a value made of letters, digits, `.`, `_` and `-`. Any other SHALL be passed over as a classic token is, and SHALL NOT change what `curl` does.

#### Scenario: A variable with a quote and a new line

- **GIVEN** `GH_TOKEN` of `dev-box`'s tmux holds a quote, a new line and `output = "marca"`, and no other login is there
- **WHEN** the hub asks `dev-box` for its usage
- **THEN** no request is made and no file `marca` is written
- **AND** `dev-box` counts as a machine with no login the hub can use

### Requirement: What GitHub answers is shown as bounded text

The hub SHALL take an account only when its login is made of up to 100 letters, digits, `-` and `_`. The plan and any message or reason SHALL be shown without control characters and cut to a bounded length.

#### Scenario: A login with other characters

- **WHEN** a machine answers a login with a new line or with 5000 characters
- **THEN** no account is added, and the reading counts as an answer that gives no usage

#### Scenario: A long message

- **WHEN** GitHub refuses the request with a message of 5000 characters and control characters
- **THEN** the error shown is that message without control characters, cut short

#### Scenario: A script that did not run

- **WHEN** the reading fails on `dev-box` with 5000 characters and an escape sequence in its error output
- **THEN** the reason shown has no control character and is cut short

#### Scenario: A plan named like a property of every object

- **WHEN** GitHub answers the plan `__proto__` or `constructor`
- **THEN** the panel shows that text as the plan, and the limits bar and the notices keep working
