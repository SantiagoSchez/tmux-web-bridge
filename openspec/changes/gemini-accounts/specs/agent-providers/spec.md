## ADDED Requirements

### Requirement: The kit publishes agy's account and quota

From agy's statusline, the host kit SHALL publish the pane's account as `@agent_account` (agy's email) and, in the global option `@agent_quota`, the four quota buckets of that email and its plan with the time it read them, keeping other emails' entries for a week. The hub SHALL read `@agent_quota` only from machines whose kit is of this change's version or later.

#### Scenario: agy reports its quota

- **GIVEN** a machine with this kit, and agy in pane `%4` reports the email of «personal», 98 % of its Gemini 5-hour bucket left and its reset time
- **WHEN** its statusline runs
- **THEN** pane `%4` holds `@agent_account` with that email, and `@agent_quota` holds an entry for that email with the four buckets, their reset times, the plan agy reports and the time of the reading

#### Scenario: Two accounts on one machine

- **GIVEN** `@agent_quota` holds an entry for «personal» from an hour ago
- **WHEN** an agy on «trabajo» reports its quota on the same machine
- **THEN** `@agent_quota` holds the entries of both emails

#### Scenario: A machine with an older kit

- **GIVEN** a machine whose kit is older than this change's
- **WHEN** the hub polls it
- **THEN** the hub reads no agy quota from it, and the Gemini rows keep the hub's own readings
