# Spec Delta

## MODIFIED Requirements

### Requirement: «Actividad» says when a machine's agy can be restarted

Once no agy pane of a machine with a pending switch is working or waiting for an answer, «Actividad» SHALL say once for that switch that the machine's agy can be restarted on the new account, with «Reiniciar agy». When the switch had to wait for a working agy pane, a push SHALL say it too, and SHALL open the panel on «Actividad». The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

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

### Requirement: The hub warns when a machine's Gemini account passes a threshold

When a machine's Gemini account reaches the Gemini 5-hour or weekly threshold of Ajustes › Antigravity (90 % and 95 % by default, whole numbers from 1 to 100), the hub SHALL warn once per machine and window, in «Actividad» and by push, naming the machine, its account, the bucket and its use, and the Gemini account with most margin, if any. The Claude and GPT buckets SHALL NOT warn. The push SHALL follow the rules of every push notification (`push-notifications`): the mute, the quiet schedule and where the owner is.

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
