# Spec Delta

## ADDED Requirements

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
