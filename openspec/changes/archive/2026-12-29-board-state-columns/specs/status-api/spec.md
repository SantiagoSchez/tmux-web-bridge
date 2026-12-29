# status-api Specification Delta

## MODIFIED Requirements

### Requirement: The status route counts the board's open tasks

The answer of `GET /api/status` SHALL hold how many tasks of the «Agentes» board are in the Inbox, waiting to launch, and how many in Doing, with a window of their own, whatever column of the board shows them.

#### Scenario: A board with queued and running tasks

- **GIVEN** the «Agentes» board with three tasks in Inbox, one of them with an error, two in Doing and five in Done
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer counts 3 tasks in Inbox and 2 in Doing
