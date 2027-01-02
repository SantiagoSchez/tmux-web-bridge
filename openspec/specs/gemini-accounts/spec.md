# gemini-accounts Specification

## Purpose
Defines how the hub keeps Antigravity's Google accounts: adding one through agy's own login, knowing which account each machine's agy uses, switching it and leaving the restart of the machine's agy to the owner, reading each account's quota, and warning, never switching on its own, when an account nears its limit.

## Requirements

### Requirement: The hub keeps one login per Gemini account

The hub SHALL keep each Gemini account, known by its Google email, with an alias, its plan when known and one login, in a file of its own, apart from Claude Code's accounts. The same login SHALL serve every machine switched to that account, and no Gemini account SHALL show spare logins.

#### Scenario: Two machines on one account

- **GIVEN** the hub keeps the Gemini account «personal»
- **WHEN** the owner switches `dev-box` and then `mac` to «personal»
- **THEN** both machines get «personal»'s login, and «personal»'s row shows no count of spare logins

#### Scenario: Claude Code's accounts stay where they were

- **GIVEN** a hub with Claude Code accounts in `accounts.json`
- **WHEN** the owner adds a Gemini account
- **THEN** `accounts.json` is unchanged and the Gemini account is kept in a file of its own

### Requirement: A Gemini account is added through agy's own login

«Añadir una cuenta de Gemini» SHALL open a dialog where the owner picks a connected Linux machine with agy installed. The hub SHALL run agy's login there, in a temporary home that leaves the machine's own agy login untouched, show agy's sign-in link, and pass on the code the owner pastes. On success it SHALL keep the login under its account and delete the temporary home.

#### Scenario: Adding an account

- **GIVEN** `dev-box` is connected and has agy, on account «personal»
- **WHEN** the owner adds a Gemini account from `dev-box`, signs in with «trabajo» through the link and pastes the code
- **THEN** the hub keeps «trabajo» with its email, `dev-box` stays on «personal», and nothing of the login is left in a temporary home of `dev-box`

#### Scenario: Machines that cannot sign in

- **GIVEN** `mac` is a connected Mac with agy, and `old-box` is a connected Linux machine without agy
- **WHEN** the owner opens the dialog to add a Gemini account
- **THEN** the dialog offers neither, and says that adding an account needs a connected Linux machine with agy

#### Scenario: A wrong code

- **GIVEN** the owner opened the dialog and got the sign-in link
- **WHEN** the owner pastes a code agy refuses
- **THEN** the dialog shows agy's error and a new sign-in link on the same machine, the hub keeps nothing, and the owner can sign in again with the new link and paste its code

#### Scenario: An abandoned dialog

- **GIVEN** the owner got the sign-in link and closed the dialog
- **WHEN** 15 minutes pass
- **THEN** the hub ends agy's login on that machine and deletes its temporary home

#### Scenario: An account the hub already keeps

- **GIVEN** the hub keeps «personal», marked as needing a new login
- **WHEN** the owner signs in with «personal» again through the dialog
- **THEN** «personal» keeps its alias, takes the new login and no longer needs a new login

### Requirement: The hub knows each machine's Gemini account

The hub SHALL read the login of each connected machine's agy, from the Keychain item agy uses on a Mac (falling back to agy's credentials file when the Keychain does not answer) and from agy's credentials file elsewhere, and SHALL show the machine on the Gemini account of that login's email. A login of an email the hub does not keep SHALL be adopted as a new account, unless the owner removed that account.

#### Scenario: A machine signed in on its own

- **GIVEN** the owner ran `agy login` on `dev-box` with «trabajo», which the hub does not keep
- **WHEN** the hub next looks at `dev-box`
- **THEN** the hub keeps «trabajo» with that login and shows `dev-box` on it

#### Scenario: A Mac with the login in the Keychain

- **GIVEN** `mac`'s agy keeps its login in the Keychain, on «personal»
- **WHEN** the hub looks at `mac`
- **THEN** the hub shows `mac` on «personal»

#### Scenario: A machine without agy login

- **GIVEN** `dev-box` has agy installed and is not signed in
- **WHEN** the hub looks at it
- **THEN** Ajustes › Antigravity lists `dev-box` as «Sin sesión»

### Requirement: A machine's older login of an account does not replace the hub's

A machine's login of a Gemini account the hub keeps, with another refresh token than the hub's, SHALL replace the hub's login only when it expires later than the hub's copy, whether or not the account is marked as needing a new login.

#### Scenario: Two logins of one account on two machines

- **GIVEN** the hub keeps «personal» with the login `dev-box` renewed today, and `mac`'s agy keeps an older login of «personal», with another refresh token, that it last renewed weeks ago
- **WHEN** the hub looks at `dev-box` and `mac`, in either order and again and again
- **THEN** the hub keeps `dev-box`'s login, reads «personal»'s quota with it, and shows both machines on «personal»

#### Scenario: Two logins agy can renew neither

- **GIVEN** «personal» is marked as needing a new login, the hub keeps `dev-box`'s login, and `mac`'s agy keeps an older login of «personal», with another refresh token
- **WHEN** the hub looks at `dev-box` and `mac` again and again
- **THEN** «personal» stays marked, and the hub keeps `dev-box`'s login

### Requirement: The panel lists each machine's Gemini account

Ajustes › Antigravity SHALL list every machine the hub found agy on, with the alias of the account its agy is signed in with, «Sin sesión» when it is not signed in, or the email of an account the hub does not keep.

#### Scenario: Machines on accounts and without one

- **GIVEN** `dev-box` is on «personal» and `mini` has agy installed and not signed in
- **WHEN** the owner opens Ajustes › Antigravity
- **THEN** it lists `dev-box` on «personal» and `mini` as «Sin sesión»

#### Scenario: A machine on a removed account

- **GIVEN** the owner removed «trabajo» while `dev-box` was on it
- **WHEN** the owner opens Ajustes › Antigravity
- **THEN** it lists `dev-box` with the email of «trabajo», marked as an account the hub does not keep

### Requirement: A switch writes the login and leaves the restart to the owner

Switching a machine to a Gemini account SHALL write that account's login on the machine at once and keep the switch pending, and the hub SHALL never restart an agy on its own. The panel SHALL show the pending switch with «Reiniciar agy», naming the agy windows that are working. While it is pending, the hub SHALL write the login again whenever it reads the machine on another account. A machine with no agy pane SHALL complete the switch at once.

#### Scenario: A machine with every agy idle

- **GIVEN** `dev-box` is on «personal» and its two agy panes are idle
- **WHEN** the owner chooses «Usar aquí» on «trabajo» for `dev-box`
- **THEN** the hub writes «trabajo»'s login on `dev-box` and restarts no agy pane, and Ajustes › Antigravity shows the switch of `dev-box` to «trabajo» as pending, with «Reiniciar agy»

#### Scenario: An agy in the middle of a turn

- **GIVEN** `dev-box` is on «personal» and its agy pane `%4` is working
- **WHEN** the owner switches `dev-box` to «trabajo»
- **THEN** the pending switch names the window of `%4` as working, and no agy pane of `dev-box` is restarted
- **AND** when `%4` finishes its turn, no agy pane of `dev-box` is restarted either

#### Scenario: The old agy renews its login while the switch is pending

- **GIVEN** a pending switch of `dev-box` to «trabajo», and the agy still running on «personal» writes its renewed login on `dev-box`
- **WHEN** the hub reads `dev-box` on «personal»
- **THEN** the hub writes «trabajo»'s login on `dev-box` again, and the switch stays pending

#### Scenario: A second switch while one is pending

- **GIVEN** a pending switch of `dev-box` to «trabajo»
- **WHEN** the owner switches `dev-box` to «personal»
- **THEN** the hub writes «personal»'s login, and the pending switch goes to «personal»

#### Scenario: A machine with no agy pane

- **GIVEN** `dev-box` runs no agy pane
- **WHEN** the owner switches `dev-box` to «trabajo»
- **THEN** the hub writes «trabajo»'s login and shows `dev-box` on «trabajo», with no switch pending

#### Scenario: The owner closes every agy by hand

- **GIVEN** a pending switch of `dev-box` to «trabajo»
- **WHEN** the owner closes the last agy pane of `dev-box`
- **THEN** the switch is no longer pending, and the login on `dev-box` is «trabajo»'s

#### Scenario: A machine that disconnects while the switch is pending

- **GIVEN** a pending switch of `dev-box` to «trabajo»
- **WHEN** `dev-box` disconnects and connects again
- **THEN** the switch is still pending, with «Reiniciar agy», and no agy pane of `dev-box` is restarted

### Requirement: «Actividad» says when a machine's agy can be restarted

Once no agy pane of a machine with a pending switch is working or waiting for an answer, «Actividad» SHALL say once for that switch that the machine's agy can be restarted on the new account, with «Reiniciar agy». When the switch had to wait for a working agy pane, a push SHALL say it too, and SHALL open the panel on «Actividad». The push SHALL follow the rules of `push-notifications`.

#### Scenario: The last agy finishes its turn

- **GIVEN** a pending switch of `dev-box` to «trabajo», and its agy pane `%4` is working
- **AND** nothing holds push notifications back
- **WHEN** `%4` finishes its turn
- **THEN** «Actividad» and a push say that the agy of `dev-box` can be restarted on «trabajo», with «Reiniciar agy», and no agy pane is restarted
- **AND** when `%4` works and finishes again before the owner restarts it, no second entry is added

#### Scenario: Every agy idle when the owner switches

- **GIVEN** the agy panes of `dev-box` are idle
- **WHEN** the owner switches `dev-box` to «trabajo»
- **THEN** «Actividad» says at once that the agy of `dev-box` can be restarted on «trabajo», with «Reiniciar agy», and no push is sent

### Requirement: «Reiniciar agy» resumes each agy on its conversation

When the owner taps «Reiniciar agy» on a pending switch, the hub SHALL write the switch's login again, stop the machine's shared agy server, restart each agy pane on its conversation, in its folder and in agy's auto mode, as the panel's reload of a window does, and clear the switch, leaving panes of other agents untouched. With an agy pane working, the panel SHALL ask first, naming its windows.

#### Scenario: Two conversations resumed

- **GIVEN** a pending switch of `dev-box` to «trabajo», and `dev-box` runs agy in `%4`, on conversation `c-1`, and in `%7`, on conversation `c-2`, and Claude Code in `%2`
- **WHEN** the owner taps «Reiniciar agy»
- **THEN** the hub writes «trabajo»'s login on `dev-box`, `%4` runs `agy --mode auto --conversation c-1` and `%7` runs `agy --mode auto --conversation c-2`, each in its folder, `%2` keeps running, and the switch is no longer pending

#### Scenario: Restarting while an agy works

- **GIVEN** a pending switch of `dev-box`, and its agy pane `%4` is working
- **WHEN** the owner taps «Reiniciar agy»
- **THEN** the panel asks first, naming the window of `%4`, and nothing is restarted until the owner confirms

#### Scenario: The entry of a switch already restarted

- **GIVEN** «Actividad» holds the entry of a switch of `dev-box` the owner already restarted
- **WHEN** the owner taps its «Reiniciar agy»
- **THEN** the hub restarts nothing, and the panel says that `dev-box` has no switch pending

### Requirement: The hub reads each Gemini account's quota

Every 10 minutes, and right after an account is added or signed in again, the hub SHALL read each Gemini account's four quota buckets (Gemini 5 hours, Gemini weekly, Claude and GPT 5 hours, Claude and GPT weekly) with agy's own usage command, run with that account's login in a temporary home on a connected Linux machine with agy, and SHALL delete that home afterwards.

#### Scenario: An account no machine uses

- **GIVEN** the hub keeps «trabajo» and no machine is on it
- **WHEN** 10 minutes pass and `dev-box`, a Linux machine with agy, is connected
- **THEN** «trabajo»'s row shows its four buckets as read then

#### Scenario: No machine to read with

- **GIVEN** no connected Linux machine has agy
- **WHEN** the hub's next reading is due
- **THEN** each Gemini account keeps its last reading with the time it was taken

### Requirement: Only a repeated refusal marks a Gemini account as needing a new login

agy gives the same answer when Google refuses the login and when renewing it times out. One such answer SHALL only show as the reason the quota could not be read, and the third in a row SHALL mark the account as needing a new login. A marked account SHALL still be read, and a reading, a machine's renewed copy of the same login, or a machine's login of the account that expires later than the hub's, SHALL clear the mark.

#### Scenario: A revoked login

- **GIVEN** the owner revoked Antigravity's access in the Google account of «trabajo»
- **WHEN** the hub reads «trabajo»'s quota three times in a row
- **THEN** after the first two «trabajo» shows that agy could not renew its login, and after the third it is marked as needing a new login and its menu offers «Iniciar sesión otra vez»

#### Scenario: A renewal that times out once

- **GIVEN** «personal» works, and the hub's copy of its login has an expired access token
- **WHEN** agy's renewal of it times out on one reading and the next reading works
- **THEN** «personal» is never marked as needing a new login, and its row shows the new reading

#### Scenario: A marked account that works again

- **GIVEN** «personal» is marked as needing a new login
- **WHEN** a reading of its quota works
- **THEN** «personal» is no longer marked, and its row shows that reading

#### Scenario: A machine renewed a login the hub had given up on

- **GIVEN** «personal» is marked as needing a new login, and `dev-box`'s agy is signed in with the same login
- **WHEN** `dev-box`'s agy renews it and the hub reads `dev-box`'s login
- **THEN** «personal» is no longer marked, and the hub keeps `dev-box`'s renewed copy

#### Scenario: A machine signed in again

- **GIVEN** «personal» is marked as needing a new login
- **WHEN** the owner runs `agy login` with «personal» on `dev-box`, and the hub reads `dev-box`'s new login, which expires later than the hub's copy
- **THEN** «personal» is no longer marked, and the hub keeps `dev-box`'s new login and reads «personal»'s quota with it at once

#### Scenario: A marked account after a hub restart

- **GIVEN** «trabajo» is marked as needing a new login, and the hub restarts
- **WHEN** agy refuses «trabajo»'s login again
- **THEN** «trabajo» stays marked with agy's answer, and shows no count of refusals

### Requirement: The hub never switches a Gemini account on its own

The hub SHALL switch a machine's Gemini account only when the owner asks for it, from the panel.

#### Scenario: An account past its limit

- **GIVEN** `dev-box` is on «personal», whose Gemini 5-hour use reached 100 %, and «trabajo» is at 10 %
- **WHEN** the hub evaluates the machines' accounts
- **THEN** `dev-box` stays on «personal»

### Requirement: The hub warns when a machine's Gemini account passes a threshold

When a machine's Gemini account reaches the Gemini 5-hour or weekly threshold of Ajustes › Antigravity (90 % and 95 % by default, whole numbers from 1 to 100), the hub SHALL warn once per machine and window, in «Actividad» and by push, naming the machine, its account, the bucket and its use, and the Gemini account with most margin, if any. The Claude and GPT buckets SHALL NOT warn. The push SHALL follow the rules of `push-notifications`.

#### Scenario: The 5-hour bucket passes its threshold

- **GIVEN** `dev-box` is on «personal», and «trabajo» is at 20 % and 30 %
- **AND** nothing holds push notifications back
- **WHEN** «personal»'s Gemini 5-hour use reaches 91 %
- **THEN** «Actividad» and a push say that «personal» on `dev-box` passed 91 % of its Gemini 5-hour limit and that «trabajo» has margin

#### Scenario: Once per window

- **GIVEN** the hub warned about `dev-box` and «personal»'s Gemini 5-hour bucket
- **WHEN** its use rises to 96 % in the same window
- **THEN** the hub does not warn again until that bucket starts over

#### Scenario: The Claude and GPT bucket

- **GIVEN** `dev-box` is on «personal»
- **WHEN** «personal»'s Claude and GPT 5-hour use reaches 99 %
- **THEN** the hub does not warn

#### Scenario: No account with margin

- **GIVEN** `dev-box` is on «personal» and the hub keeps no other Gemini account below both thresholds
- **WHEN** «personal»'s Gemini weekly use reaches 96 %
- **THEN** the warning names no account to go to

### Requirement: The warning switches the machine with one tap

A threshold warning in «Actividad» that names an account with margin SHALL offer «Cambiar a <alias>», which switches that machine to that account as «Usar aquí» does. A push of that warning SHALL open the panel on «Actividad».

#### Scenario: Switching from the warning

- **GIVEN** «Actividad» shows the warning that «personal» on `dev-box` passed its Gemini 5-hour threshold, naming «trabajo»
- **WHEN** the owner taps «Cambiar a trabajo»
- **THEN** the hub switches `dev-box` to «trabajo», leaving the restart of its agy to the owner as any switch does

### Requirement: A Gemini account can be removed

«Quitar del hub» SHALL forget a Gemini account and its login at once. The machines on it SHALL keep their agy signed in, shown with an account the hub does not keep, and the hub SHALL NOT adopt a machine's login of that email until the account is added again.

#### Scenario: Removing an account in use

- **GIVEN** `dev-box` is on «trabajo»
- **WHEN** the owner removes «trabajo» from the hub
- **THEN** the strip shows no row for «trabajo», `dev-box`'s agy stays signed in, Ajustes › Antigravity lists `dev-box` with the email of «trabajo» as an account the hub does not keep, and the hub does not add «trabajo» back when it looks at `dev-box`

#### Scenario: The account comes back

- **GIVEN** the owner removed «trabajo»
- **WHEN** the owner adds «trabajo» again through the dialog
- **THEN** the hub keeps «trabajo» again and shows `dev-box` on it
