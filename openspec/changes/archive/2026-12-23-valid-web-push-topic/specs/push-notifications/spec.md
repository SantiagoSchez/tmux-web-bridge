# Spec Delta

## ADDED Requirements

### Requirement: Every push carries a topic the push services accept

Every push notification with a tag SHALL be sent with a `Topic` header of at most 32 characters that decodes as URL-safe base64, whatever the names of the machine and the window it comes from.

#### Scenario: A machine whose name gives a tag that is not base64

- **GIVEN** a phone subscribed through Apple's push service
- **AND** a machine called `mac-mini`, whose window's tag without its symbols has nine characters, a length no base64 has
- **WHEN** Claude Code asks a question in that window
- **THEN** the hub sends the push with a topic that decodes as URL-safe base64

#### Scenario: A machine with a long name

- **GIVEN** a machine whose name alone is longer than 32 characters
- **WHEN** Claude Code asks a question in one of its windows
- **THEN** the push's topic has 32 characters at most and decodes as URL-safe base64

### Requirement: A pending push is replaced only by a newer one with its tag

Two push notifications SHALL carry the same topic when their `PushPayload` has the same `tag`, and different topics when it does not, so the push service keeps only the last pending one of each window and never drops another window's.

#### Scenario: Two notices of one window while the phone is offline

- **GIVEN** a phone without connection
- **WHEN** the hub sends two notices of the same window
- **THEN** both carry the same topic

#### Scenario: Notices of two windows of a machine with a long name

- **GIVEN** a machine whose name alone is longer than 32 characters
- **WHEN** the hub sends a notice of each of two of its windows
- **THEN** each one carries a topic of its own
