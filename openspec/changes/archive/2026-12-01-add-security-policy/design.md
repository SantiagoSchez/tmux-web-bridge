# Design

## Context

See proposal.md, Why. The README already has a «Seguridad» section that describes how the panel protects access (authentication methods, same-origin checks, file permissions); it says nothing about reporting a vulnerability. GitHub shows a root `SECURITY.md` in the repository's Security tab and links it from the issue form, and Private Vulnerability Reporting is enabled on the repository.

## Goals / Non-Goals

**Goals:**

- A reporter finds the private channel from the Security tab, the new-issue page or the README without asking.

**Non-Goals:**

- Repeating in `SECURITY.md` how the panel protects access: that stays in the README section «Seguridad».

## Decisions

### D1. Private Vulnerability Reporting is the only reporting channel

The policy points only to GitHub's private report form. An email address was rejected: it would publish the owner's personal contact in a public repository and land reports outside GitHub, where they cannot become an advisory. Public issues were rejected for vulnerabilities because the panel gives terminal access, so a finding that needs a session can still matter.

### D2. The policy is in Spanish, like the README

`SECURITY.md` is user-facing documentation, like `README.md`, not a standards document, so it follows the README's language (es-ES) and not the `en` of the standards.

### D3. Only the latest release gets security fixes

The project has one maintainer and the host kit updates from release tags, so fixes ship in the next version. Patching older versions would need release branches the project does not have.

### D4. The policy promises no response time

A personal project cannot guarantee a deadline; a promise it breaks is worse than none. The policy says reports are answered as soon as possible.

### D5. Links use the repository's full URL

The Private Vulnerability Reporting link uses the full `https://github.com/<owner>/<repo>/security/advisories/new` address, as the README already does for releases, because a relative link to the Security tab does not resolve outside GitHub's file view.

## Risks / Trade-offs

- [Private Vulnerability Reporting gets disabled in the repository settings later] → the policy would point to a dead form; the link is the first thing the policy shows, so a broken link is noticed in the first report attempt.
- [The repository is renamed or transferred] → GitHub redirects the old URL; update the link in the same change as the rename.
