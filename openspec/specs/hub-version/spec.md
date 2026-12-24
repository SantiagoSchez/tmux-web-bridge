# hub-version Specification

## Purpose

What the hub says about the code it runs. The footer at the bottom of the side list gives its version, the date of that version's release, and the branch it was deployed from when it does not run a release, so that the owner knows what they are trying. `/api/health` gives the commit, so that whoever deploys it knows which version answers.

## Requirements

### Requirement: The sidebar names the branch the hub runs

When the hub was deployed from a branch, the footer at the bottom of the side list SHALL show, under the hub's version and the date of its release, a line «rama <branch>» with the branch's name. A hub deployed from a release tag, or installed or updated without the deploy workflow, SHALL show no such line. A name longer than the room left SHALL be cut with «…», and the whole name SHALL show on hover.

#### Scenario: A hub deployed from a pull request's branch

- **GIVEN** the hub deployed by hand from the branch `feature/42-dark-mode`, at version 1.39.3, released on 2 Dec 2026
- **WHEN** the owner looks at the bottom of the side list
- **THEN** the footer shows «twb v1.39.3 · 2 dic 2026» and, under it, «rama feature/42-dark-mode»

#### Scenario: A hub deployed from a release tag

- **GIVEN** the hub deployed by the push of the tag `v1.40.0`
- **WHEN** the owner looks at the bottom of the side list
- **THEN** the footer shows the version and its date, and no branch line

#### Scenario: A hub installed without the deploy workflow

- **GIVEN** a hub installed or updated by hand, as the README says
- **WHEN** its owner looks at the bottom of the side list
- **THEN** the footer shows the version, and no branch line

#### Scenario: A long branch name

- **GIVEN** the hub deployed from the branch `feature/276-add-catalan-as-a-generation-language`, in a sidebar narrower than the name
- **WHEN** the owner looks at the footer
- **THEN** the branch line is cut with «…», and hovering it shows the whole name
