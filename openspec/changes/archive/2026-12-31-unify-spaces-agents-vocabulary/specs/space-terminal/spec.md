# Spec Delta

## MODIFIED Requirements

### Requirement: A terminal that is not opened says why

When the hub gives a reason for not opening a terminal, the panel SHALL show it in the terminal's place, with the command that solves it when there is one, a button that copies the command and «Reconectar», which tries again.

#### Scenario: A mixed space on the phone

- **GIVEN** a phone 390 px wide and the space «shop» mixed with «notes»
- **WHEN** the owner opens «shop»
- **THEN** the reason and the whole command can be read without leaving the screen, and a tap copies the command

#### Scenario: Trying again once separated

- **GIVEN** the notice of a mixed space on screen, and the mix gone since
- **WHEN** the owner taps «Reconectar»
- **THEN** the terminal opens and the notice goes

#### Scenario: A terminal that ends without a reason

- **GIVEN** an open terminal
- **WHEN** its tmux client ends
- **THEN** the panel says «Terminal desconectado» with «Reconectar», as before
