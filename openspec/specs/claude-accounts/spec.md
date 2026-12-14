# claude-accounts Specification

## Purpose

Defines where the hub reads and writes the Claude Code login of each machine, so that a switch from the panel reaches the Claude Code that runs there, and how the hub keeps every login it stores under the account it really belongs to.

## Requirements

### Requirement: The hub uses the store the machine's Claude Code reads

On a Mac, the hub SHALL read and write the Keychain item of Claude Code when the Keychain answers its SSH session, else when it answers through the machine's tmux server, and SHALL use `~/.claude/.credentials.json` only when it answers neither way. On Linux it SHALL use the file. No secret SHALL appear on a command line the tmux server runs, and a `#` in the machine's paths SHALL reach that command line literally, not as a tmux format.

#### Scenario: A Mac whose Keychain only answers through tmux

- **GIVEN** a Mac whose Keychain refuses the hub's SSH session and answers through its tmux server, with account s1's login in the Keychain and another in the file
- **WHEN** the hub reads what the Mac is logged in with
- **THEN** it reads s1's login from the Keychain

#### Scenario: Switching that Mac

- **GIVEN** the same Mac on account s1
- **WHEN** the owner switches it to s2 from the panel
- **THEN** the Keychain holds s2's login, and a Claude Code started on the Mac afterwards talks to Anthropic as s2

#### Scenario: A Mac whose Keychain answers no one

- **GIVEN** a Mac whose Keychain refuses the SSH session, with no tmux server running
- **WHEN** the owner switches it to s2
- **THEN** the hub writes s2's login into `~/.claude/.credentials.json`, as on Linux

### Requirement: A Keychain switch writes only the Keychain

When the hub switches a Mac whose store is the Keychain, it SHALL write the new login into the Keychain, keeping the item's other entries (the MCP servers' tokens), and SHALL NOT write the `.credentials.json` of the Claude Code folder (`~/.claude/.credentials.json` by default): a refresh token works once, and a second copy that another Claude Code renews would end the Keychain's session. The Keychain SHALL be written before the folder's account file (`~/.claude.json` by default): if it is refused, nothing changes. Once the Keychain holds the new login, the hub SHALL set the modification time of the folder's `.credentials.json` to the time of the switch when that file exists, leaving its content as it was, and SHALL NOT create it when it does not: the Claude Codes already running on the Mac re-read their login when that time changes.

#### Scenario: Only the Keychain after a switch

- **GIVEN** a Mac whose store is the Keychain, with an MCP server's token in the Keychain item and another login in the file
- **WHEN** the owner switches it to s2
- **THEN** the Keychain holds s2's login and keeps the MCP server's token, and the file keeps its content

#### Scenario: The Claude Codes already running pick up the switch

- **GIVEN** a Mac whose store is the Keychain, with a Claude Code running on s1 and a `~/.claude/.credentials.json` last modified before the switch
- **WHEN** the owner switches it to s2
- **THEN** the file's modification time is the time of the switch and its content is unchanged, so the running Claude Code reads s2's login from the Keychain on its next request

#### Scenario: A Mac with no credentials file

- **GIVEN** a Mac whose store is the Keychain and which has no `~/.claude/.credentials.json`
- **WHEN** the owner switches it to s2
- **THEN** the Keychain holds s2's login and `~/.claude/.credentials.json` still does not exist

#### Scenario: The Keychain refuses the write

- **GIVEN** a Mac whose Keychain answers reads but refuses the write
- **WHEN** the owner switches it to s2
- **THEN** the panel shows the error, and the file (its content and its modification time), the Keychain and `~/.claude.json` keep what they had

### Requirement: Every login is filed under the account it belongs to

Before the hub reads an account's usage with a login, or hands a login to a machine, it SHALL confirm with Anthropic's profile which account the login belongs to, unless it already confirmed that same login. A login filed under another account SHALL move to the one it belongs to, created when the hub does not know it, and a machine using it SHALL show that account.

#### Scenario: A login of s2 filed under s1

- **GIVEN** the hub keeps under account s1 a spare login whose profile says s2
- **WHEN** the hub is about to read s1's usage
- **THEN** it moves that login to s2, does not record its usage as s1's, and s1's row stops showing s2's numbers

#### Scenario: A machine whose files disagree

- **GIVEN** a machine whose `~/.claude.json` names s1 and whose login is of s2
- **WHEN** the hub reads what the machine is logged in with
- **THEN** the panel shows the machine on s2

#### Scenario: That machine renews its token

- **GIVEN** the same machine, shown on s2, whose `~/.claude.json` still names s1
- **WHEN** its Claude Code renews the login and the hub looks at the machine again
- **THEN** the panel keeps showing the machine on s2, and the hub keeps no copy of the login's previous refresh token

#### Scenario: Switching that machine to the account its file names

- **GIVEN** a machine shown on s1, whose login is s1's and whose `~/.claude.json` names s2
- **WHEN** the owner switches it to s2 from the panel
- **THEN** the hub writes an s2 login into the machine's store, and the panel shows the machine on s2

#### Scenario: A /login by hand on that machine

- **GIVEN** the same machine, shown on s2, whose `~/.claude.json` names s1
- **WHEN** the owner runs `/login` there with account s3, which rewrites `~/.claude.json`
- **THEN** the panel shows the machine on s3, and the s2 login it had comes back to the hub as spare

#### Scenario: A login of an account the hub does not know

- **GIVEN** a stored login whose profile names an account the hub has never seen
- **WHEN** the hub confirms it
- **THEN** that account appears in the panel with the login as its own

#### Scenario: A confirmed login is not asked again

- **GIVEN** a login the hub already confirmed as s2, whose token has not changed
- **WHEN** the hub reads s2's usage every 5 minutes
- **THEN** it asks Anthropic for the profile no more often than it did before this change

#### Scenario: A machine login that cannot be asked yet

- **GIVEN** a login on a machine whose access token has expired, which only that machine renews
- **WHEN** the hub would confirm it
- **THEN** it waits for the machine's renewed token instead of renewing it itself, and does not read usage with it meanwhile

### Requirement: The hub uses the Claude Code folder of the machine's tmux sessions

When the machine's tmux server sets `CLAUDE_CONFIG_DIR` in its global environment, the hub SHALL read and write the login, the account and the locks of that folder, as Claude Code does with that variable, in place of `~/.claude` and `~/.claude.json`, and SHALL leave the default folder untouched. Without the variable, or without a tmux server, it SHALL use the default folder.

#### Scenario: A machine whose panes use another folder

- **GIVEN** a Linux machine whose tmux server sets `CLAUDE_CONFIG_DIR` to `~/.claude-twb`, with s2's login and account there and s1's in `~/.claude` and `~/.claude.json`
- **WHEN** the hub reads what the machine is logged in with
- **THEN** the panel shows the machine on s2

#### Scenario: Switching that machine

- **GIVEN** the same machine, on s2
- **WHEN** the owner switches it to s3 from the panel
- **THEN** `~/.claude-twb` holds s3's login and names s3, and `~/.claude/.credentials.json` and `~/.claude.json` keep what they had

#### Scenario: A Mac whose panes use another folder

- **GIVEN** a Mac whose tmux server sets `CLAUDE_CONFIG_DIR`, whose Keychain answers through tmux, with s2's login in the Keychain item Claude Code uses for that folder and s1's in the item `Claude Code-credentials`
- **WHEN** the owner switches it to s3
- **THEN** the item of that folder holds s3's login, and the item `Claude Code-credentials` keeps s1's

#### Scenario: A machine whose tmux does not set the variable

- **GIVEN** a machine whose tmux server does not set `CLAUDE_CONFIG_DIR`, or that has no tmux server running
- **WHEN** the owner switches it to s3
- **THEN** the hub writes `~/.claude/.credentials.json` (or the Keychain item `Claude Code-credentials`) and `~/.claude.json`, as before

### Requirement: The account's row shows its spare logins

Each account's row in the limits strip SHALL show how many spare logins the hub keeps of it, the logins no machine is using, as a number after the account's name and plan, and the row's tooltip SHALL say it in words («1 sesión libre», «2 sesiones libres»). An account with no spare login SHALL show no number and no such text.

#### Scenario: An account with two spare logins

- **GIVEN** the hub keeps three logins of account s2, one in use on a machine and two spare
- **WHEN** the panel shows the limits strip
- **THEN** s2's row shows `·2` after its name and plan, and its tooltip includes «2 sesiones libres»

#### Scenario: An account with one spare login

- **GIVEN** the hub keeps one spare login of account s3
- **WHEN** the panel shows the limits strip
- **THEN** s3's row shows `·1`, and its tooltip includes «1 sesión libre»

#### Scenario: An account whose only login is in use

- **GIVEN** the hub keeps one login of account s1, in use on a machine
- **WHEN** the panel shows the limits strip
- **THEN** s1's row shows no number after its name and plan, and its tooltip says nothing about spare logins

#### Scenario: The count follows the hub

- **GIVEN** s2's row shows `·1`
- **WHEN** a machine switches to s2 and takes that spare login
- **THEN** s2's row shows no number, and the row of the account the machine left shows one more

### Requirement: An account's menu adds a login of that account

An account's menu SHALL offer «Añadir una sesión de esta cuenta», which opens the Claude login dialog for that account, naming its email. A login of that account SHALL be kept as one more spare login of it, in the same row. While the account needs a new login, the menu SHALL offer «Iniciar sesión otra vez» in its place. The menu SHALL NOT offer to add another account.

#### Scenario: Adding a second login of a known account

- **GIVEN** the hub knows account s2, with one login in use on a machine and no spare one
- **WHEN** the owner chooses «Añadir una sesión de esta cuenta» in s2's menu and completes the Claude login with s2's email
- **THEN** the panel confirms the login was kept, the strip still has a single row for s2, and that row shows `·1`

#### Scenario: Logging in with another account from that dialog

- **GIVEN** the login dialog opened from s2's menu
- **WHEN** the owner completes the Claude login with account s3
- **THEN** the login is kept under s3, no machine changes account, and the panel warns that the login was of s3 and not of s2

#### Scenario: An account that needs a new login

- **GIVEN** the hub has no working login of account s1 and marks it as needing a new one
- **WHEN** the owner opens s1's menu
- **THEN** the menu offers «Iniciar sesión otra vez» and not «Añadir una sesión de esta cuenta»

#### Scenario: No new account from an account's menu

- **GIVEN** the strip shows account s1
- **WHEN** the owner opens s1's menu
- **THEN** the menu has no item to add another account

### Requirement: A new account is added from Ajustes › Claude Code

The «Cambio automático de cuenta» section of Ajustes › Claude Code SHALL have a button «Añadir una cuenta de Claude» that opens the Claude login dialog for no particular account. A login of an account the hub does not know SHALL add that account, with a row of its own in the limits strip; a login of a known account SHALL be kept as one more spare login of it.

#### Scenario: Adding a new account

- **GIVEN** the hub knows accounts s1 and s2
- **WHEN** the owner chooses «Añadir una cuenta de Claude» in Ajustes › Claude Code and completes the Claude login with account s3
- **THEN** the panel says that account s3 was added, the strip shows a row for s3 with `·1`, and no machine changes account

#### Scenario: Logging in with a known account from Ajustes

- **GIVEN** the hub knows account s2, with no spare login
- **WHEN** the owner chooses «Añadir una cuenta de Claude» and completes the Claude login with s2
- **THEN** the panel says that a session of s2 was kept, not that an account was added, the strip still has a single row for s2, and that row shows `·1`

#### Scenario: A row for an account only a statusline knows

- **GIVEN** a machine's statusline publishes the limits of an account the hub keeps no login of
- **WHEN** the owner taps that account's name in the strip
- **THEN** the panel opens the Claude login dialog for no particular account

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
- **WHEN** the owner adds s1 again from Ajustes › Claude Code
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
