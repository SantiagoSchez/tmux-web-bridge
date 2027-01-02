# gemini-accounts Specification Delta

## MODIFIED Requirements

### Requirement: A switch writes the login and leaves the restart to the owner

Switching a machine to a Gemini account SHALL write that account's login on the machine at once and keep the switch pending, and the hub SHALL never restart an agy on its own. The panel SHALL show the pending switch with «Reiniciar agy», naming the agy windows that are working. While it is pending, the hub SHALL write the login again whenever it reads the machine on another account. With no agy pane, the switch SHALL be complete once the machine is on that account.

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

#### Scenario: The last agy closes while the machine is on the old account

- **GIVEN** a pending switch of `dev-box` to «trabajo», whose last agy has just written the login of «personal» on `dev-box` again, less than a minute after the hub last wrote «trabajo»'s again
- **WHEN** the owner closes that agy
- **THEN** the switch stays pending until the hub has written «trabajo»'s login again, and then it is no longer pending

#### Scenario: The login cannot be read after writing it

- **GIVEN** `dev-box` runs no agy pane, and its login cannot be read
- **WHEN** the owner switches `dev-box` to «trabajo» and the hub writes the login
- **THEN** no switch stays pending

## ADDED Requirements

### Requirement: A login read before a switch wrote its own does not count

A reading of a machine's login that began before the hub finished writing a login there SHALL be discarded: it SHALL neither move the machine to another account nor make the hub write the login again. While a switch is writing its login and reading it back, no other look at the machine SHALL act on that switch.

#### Scenario: A switch right after the machine connects

- **GIVEN** `dev-box` has just connected on «personal», and the hub is still reading its login
- **WHEN** the owner switches `dev-box` to «trabajo», and that reading ends after the login is written
- **THEN** the panel shows `dev-box` on «trabajo», and the hub has written the login once

#### Scenario: A pane changes while the switch is being written

- **GIVEN** the owner switches `dev-box` to «trabajo» with an agy pane open
- **WHEN** that pane ends its turn before the hub has read the login back
- **THEN** the hub does not write the login a second time, and the switch is pending on «trabajo»

#### Scenario: The old agy writes its login right after the switch

- **GIVEN** a switch of `dev-box` to «trabajo» that was made while the hub was reading its login
- **WHEN** the agy still running on «personal» writes its renewed login within the first minute
- **THEN** the hub writes «trabajo»'s login again at its next look
