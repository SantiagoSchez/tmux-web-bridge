# hub-version Specification

## Purpose

What the hub says about the code it runs. The footer at the bottom of the side list gives its version, the date of that version's release, and the branch it was deployed from when it does not run a release, so that the owner knows what they are trying. `/api/health` gives the commit, so that whoever deploys it knows which version answers.

## Requirements

### Requirement: The sidebar names the branch the hub runs

When the hub was deployed from a branch, the footer at the bottom of the side list SHALL show, under the hub's version and the date of its release, a line «rama <branch>» with the branch's name. A hub deployed from a release, or installed or updated by hand, SHALL show no such line. A window up to 400 px high SHALL show no footer. A name longer than the room left SHALL be cut with «…», and the whole name SHALL show on hover.

#### Scenario: A hub deployed from a pull request's branch

- **GIVEN** the hub deployed from the branch `feature/42-dark-mode` to try it, at version 1.39.3, released on 2 Dec 2026
- **WHEN** the owner looks at the bottom of the side list
- **THEN** the footer shows «twb v1.39.3 · 2 dic 2026» and, under it, «rama feature/42-dark-mode»

#### Scenario: A hub deployed from a release tag

- **GIVEN** the hub deployed from the commit the release tag `v1.40.0` points at
- **WHEN** the owner looks at the bottom of the side list
- **THEN** the footer shows the version and its date, and no branch line

#### Scenario: A hub installed by hand, with no branch

- **GIVEN** a hub installed or updated by hand, as the README says
- **WHEN** its owner looks at the bottom of the side list
- **THEN** the footer shows the version, and no branch line

#### Scenario: A long branch name

- **GIVEN** the hub deployed from the branch `feature/276-add-catalan-as-a-generation-language`, in a sidebar narrower than the name
- **WHEN** the owner looks at the footer
- **THEN** the branch line is cut with «…», and hovering it shows the whole name

#### Scenario: A phone on its side

- **GIVEN** the hub deployed from the branch `feature/42-dark-mode`, and the side list in a window 360 px high
- **WHEN** the owner looks at the bottom of the side list
- **THEN** no footer shows, and Ajustes still tells the version and the branch

### Requirement: The hub tells which commit it runs

`GET /api/health` SHALL return, in `commit`, the full hash of the commit the hub was deployed from. A hub with password access SHALL return it without a session too, so that whoever deploys it can check that the new version is the one answering. On a hub whose deploy recorded no commit, or recorded something that cannot be read, `commit` SHALL be `null` and the hub SHALL work as usual.

#### Scenario: The deployer asks without a session

- **GIVEN** a hub with password access, deployed from the commit `7ed12e2c0f…`
- **WHEN** a request with no session asks for `/api/health`
- **THEN** the answer has `ok: true` and that commit's full hash in `commit`, and says nothing about the machines

#### Scenario: A request with a session

- **GIVEN** the same hub
- **WHEN** a request with a valid session asks for `/api/health`
- **THEN** the answer has the same `commit`, and the state of each machine

#### Scenario: A hub installed by hand

- **GIVEN** a hub installed or updated by hand, as the README says
- **WHEN** something asks for `/api/health`
- **THEN** the answer has `ok: true` and `commit: null`

#### Scenario: A deploy record that cannot be read

- **GIVEN** a hub whose deploy record is cut short, or holds no commit
- **WHEN** the hub starts
- **THEN** it starts, and `/api/health` answers `ok: true` with `commit: null`
