# Spec Delta

## ADDED Requirements

### Requirement: An account in use can be removed

An account's menu SHALL offer «Quitar del hub» whether or not a machine is on the account, and SHALL disable it only while a switch of one of those machines is under way. The hub SHALL refuse the removal while a machine is being switched to the account. Removing the account SHALL forget it and its logins at once, and SHALL then move each connected machine that was on it to another account, one machine after the other.

#### Scenario: Removing an account a machine uses

- **GIVEN** account s1 is in use on machine `linux-box`, and the hub keeps a spare login of account s2
- **WHEN** the owner confirms «Quitar del hub» in s1's menu
- **THEN** s1 disappears from the panel, and `linux-box` ends on s2

#### Scenario: A switch under way

- **GIVEN** account s1 is in use on `linux-box`, whose account is being switched
- **WHEN** the owner opens s1's menu
- **THEN** «Quitar del hub» is disabled

#### Scenario: A switch to the account under way

- **GIVEN** `linux-box` is being switched to account s2
- **WHEN** the owner confirms «Quitar del hub» in s2's menu
- **THEN** the hub refuses it, saying to wait for `linux-box`'s switch to end, and s2 stays in the panel

#### Scenario: Removing an account no machine uses

- **GIVEN** account s1 is in use on no machine
- **WHEN** the owner confirms «Quitar del hub»
- **THEN** s1 disappears from the panel and no machine changes account

### Requirement: The machine goes to the account the automatic switch would prefer

A machine leaving a removed account SHALL go to another account the hub holds a spare login of and that does not need a new login: first one no other machine uses, then the least used by the higher of its 5-hour and weekly percentages, an account whose usage is unknown last. The automatic switch's thresholds SHALL play no part. When the chosen account's spare login turns out not to work, the hub SHALL try the next one.

#### Scenario: A free account comes first

- **GIVEN** s1 is removed while in use on `linux-box`; s2 has a spare login, is at 10 % and is in use on `mac`; s3 has a spare login, is at 60 % and is in use on no machine
- **WHEN** the hub moves `linux-box` off s1
- **THEN** `linux-box` goes to s3

#### Scenario: The least used among the free ones

- **GIVEN** s1 is removed while in use on `linux-box`; s2 and s3 both have a spare login and are in use on no machine, s2 at 70 % and s3 at 20 %
- **WHEN** the hub moves `linux-box` off s1
- **THEN** `linux-box` goes to s3

#### Scenario: Two machines on the removed account

- **GIVEN** s1 is removed while in use on `linux-box` and `mac`; s2 and s3 each have one spare login and are in use on no machine, s2 the least used
- **WHEN** the hub moves both machines off s1
- **THEN** one machine goes to s2 and the other to s3

#### Scenario: A spare login that no longer works

- **GIVEN** s1 is removed while in use on `linux-box`; s2 is preferred but its only spare login is refused by Anthropic; s3 has a working spare login
- **WHEN** the hub moves `linux-box` off s1
- **THEN** `linux-box` goes to s3

### Requirement: With no account to go to, the machine is logged out

When no other account can take a machine leaving a removed account, the hub SHALL log that machine's Claude Code out: it SHALL clear the login and the account entry Claude Code keeps, in the same store a switch writes, and SHALL keep the rest of the credentials document. The panel SHALL then show the machine with no account.

#### Scenario: The only account is removed

- **GIVEN** s1 is the only account in the hub, in use on `linux-box`
- **WHEN** the owner removes s1
- **THEN** `linux-box`'s Claude Code no longer has a login, and the panel shows `linux-box` with no account

#### Scenario: Other services' tokens survive

- **GIVEN** `linux-box`'s credentials document holds, besides the login, the tokens of an MCP server
- **WHEN** the hub logs `linux-box` out
- **THEN** the MCP server's tokens are still in the document

#### Scenario: A Mac whose login lives in the Keychain

- **GIVEN** a Mac whose Claude Code keeps its login in the Keychain
- **WHEN** the hub logs it out
- **THEN** the Keychain item no longer holds a login, and no credentials file is created

### Requirement: A disconnected machine leaves the removed account when it connects

When a machine on a removed account is not connected, the removal SHALL go ahead and the machine's move SHALL stay pending, kept with the hub's data across restarts. When the machine connects, the hub SHALL switch it or log it out with the accounts it holds then. A move that fails SHALL stay pending and be tried again at the hub's first look at the machine 5 minutes or more after the failure.

#### Scenario: A machine that comes back

- **GIVEN** s1 was removed while `mac`, on s1, was not connected, and s2 has a spare login
- **WHEN** `mac` connects again
- **THEN** the hub switches `mac` to s2, and s1 does not come back to the panel

#### Scenario: The hub restarts meanwhile

- **GIVEN** s1 was removed while `mac`, on s1, was not connected
- **WHEN** the hub restarts and `mac` connects afterwards
- **THEN** the hub still moves `mac` off s1

#### Scenario: A machine edited after the hub started

- **GIVEN** s1 was removed while `mac`, on s1, was not connected, and `mac` was edited in Ajustes › Máquinas after the hub started
- **WHEN** `mac` connects
- **THEN** the hub switches `mac` off s1

#### Scenario: A switch that fails

- **GIVEN** `linux-box`'s move off a removed account fails because the machine does not answer in time
- **WHEN** the hub looks at `linux-box` again, 5 minutes or more after the failure
- **THEN** it tries the move again

#### Scenario: The owner fixes the machine by hand first

- **GIVEN** `mac`'s move off removed account s1 is pending
- **WHEN** the owner runs `/login` on `mac` with account s2 and the hub looks at it
- **THEN** the panel shows `mac` on s2, and nothing is pending for `mac` any more

### Requirement: The removed account's login is not adopted again

While a machine's move off a removed account is pending, the hub SHALL NOT adopt its login of that account, told by the account its files name, and SHALL show the machine with no account. Once nothing is pending for the machine, a new login there with that account SHALL be adopted as any other. The account coming back, from the panel or through a new login on any machine, SHALL cancel every pending move off it.

#### Scenario: The old login seen again

- **GIVEN** s1 was removed while in use on `mac`, which is not connected
- **WHEN** `mac` connects and the hub reads its s1 login before moving it
- **THEN** s1 does not reappear in the panel

#### Scenario: A machine whose files name another account

- **GIVEN** `mac`'s `~/.claude.json` names account s3 while its login is s1's, which the hub keeps under s1, and s1 was removed while `mac` was not connected
- **WHEN** `mac` connects and the hub reads its login before moving it
- **THEN** s1 does not reappear in the panel, neither then nor once the hub has asked Anthropic whose the login is

#### Scenario: A new /login with the removed account

- **GIVEN** s1 was removed and `linux-box` was moved to s2
- **WHEN** the owner later runs `/login` on `linux-box` with s1 and the hub looks at it
- **THEN** s1 appears in the panel again, in use on `linux-box`

#### Scenario: The account added again from the panel

- **GIVEN** `mac`'s move off removed account s1 is pending
- **WHEN** the owner adds s1 again from Ajustes › Máquinas
- **THEN** nothing is pending for `mac`, and when it connects the hub shows it on s1

#### Scenario: The account comes back through another machine

- **GIVEN** s1 was removed; `linux-box` was moved to s2, and `mac`'s move off s1 is pending
- **WHEN** the owner runs `/login` on `linux-box` with s1, the hub looks at it, and `mac` connects afterwards
- **THEN** s1 is in the panel again, nothing is pending for `mac`, and the hub shows `mac` on s1

### Requirement: A pending machine's login of another account is kept

Before it moves a machine whose move off a removed account is pending, after looking at it, the hub SHALL ask Anthropic whose the machine's login is when its token still works. A login Anthropic says is of another account SHALL be adopted under that account, the machine SHALL NOT be moved, and nothing SHALL stay pending for it. When the answer is the removed account, or there is no answer, the move SHALL go ahead.

#### Scenario: A /login by hand with the account the machine's files named

- **GIVEN** `mac`'s `~/.claude.json` named account s3 while its login was s1's, and `mac`'s move off removed account s1 is pending
- **WHEN** the owner runs `/login` on `mac` with s3 and the hub looks at it
- **THEN** the panel shows `mac` on s3, its new login is kept, and nothing is pending for `mac` any more

#### Scenario: A login of another account under files that name the removed one

- **GIVEN** `mac`'s `~/.claude.json` names removed account s1 while its login, still valid, is of account s2, and `mac`'s move off s1 is pending
- **WHEN** the hub looks at `mac`, and again after `mac` has renewed its login
- **THEN** the panel shows `mac` on s2, s1 does not reappear, and `mac` is not switched

### Requirement: The confirm dialog says what happens to each machine

The dialog that confirms «Quitar del hub» SHALL list each machine on the account with what the removal will do to it: «pasará a <account>» for a connected machine with an account to go to, «se le cerrará la sesión de Claude Code» for a connected one without, and, for a machine not connected, that it will happen when it connects. The plan SHALL come from the hub, with the same choice the removal makes.

#### Scenario: One machine switches, one is logged out

- **GIVEN** s1 is in use on `linux-box` and `mac`, both connected, and only s2 has a spare login, one
- **WHEN** the owner chooses «Quitar del hub» in s1's menu
- **THEN** the dialog lists one machine with «pasará a s2» and the other with «se le cerrará la sesión de Claude Code»

#### Scenario: A disconnected machine

- **GIVEN** s1 is in use on `mac`, which is not connected
- **WHEN** the owner chooses «Quitar del hub» in s1's menu
- **THEN** the dialog says that `mac` will leave s1 when it connects

#### Scenario: No machine on the account

- **GIVEN** s1 is in use on no machine
- **WHEN** the owner chooses «Quitar del hub»
- **THEN** the dialog lists no machine

### Requirement: The panel reports what the removal did

After a removal, the panel SHALL say what happened on each machine that was on the account: the account it went to, that it was logged out, that its move is pending until it connects, or the failure, adding that it will be tried again. A machine that left the account some other way before the removal reached it (a switch from its menu) SHALL be reported with the account it is on now.

#### Scenario: A switch and a failure

- **GIVEN** s1 is removed while in use on `linux-box` and `mac`; `linux-box` switches to s2 and `mac`'s switch fails
- **WHEN** the removal ends
- **THEN** the panel says that `linux-box` is now on s2, and that `mac` could not be moved, with the reason, and will be tried again

#### Scenario: A machine switched by hand meanwhile

- **GIVEN** s1 is removed while in use on `linux-box` and `mac`; while `linux-box` is being moved, the owner switches `mac` to s3 from its menu
- **WHEN** the removal ends
- **THEN** the panel says that `mac` is now on s3, and reports no failure for it
