# Proposal

## Why

The repository is public and had no security policy and no private channel for reports, so a contributor who found security issues had to ask in a public issue how to send them ([Issue #105](https://github.com/SantiagoSchez/tmux-web-bridge/issues/105)). The panel gives terminal access to the machines it reaches, so even findings that need an authenticated session should arrive privately. GitHub Private Vulnerability Reporting is now enabled on the repository; this change writes down that it is the channel.

## What Changes

- New `SECURITY.md` at the repository root, in es-ES like the README. It says:
  - how to report a vulnerability: only through GitHub Private Vulnerability Reporting (Security tab, «Report a vulnerability»), with no email or other personal contact;
  - which versions get fixes: only the latest release; a fix ships in a new version and older versions are not patched;
  - that there is no fixed response time: a personal project with one maintainer answers as soon as it can;
  - that reporters should not disclose a vulnerability publicly until a fix is released, and that the repository's security advisory then explains it and credits the reporter if they want;
  - that reliability findings with no security impact may go as ordinary issues.
- One line at the end of the README section «Seguridad» that says how to report a vulnerability and links to `SECURITY.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change is documentation only and declares `skip_specs: true`.

## Non-goals

- Fixing the findings that the reporter of Issue #105 will send; each one gets its own change.
- Enabling Dependabot security updates or any other repository setting.
- A bug bounty, a CVE process or a fixed response time.

## Impact

- Layers: none of the code layers (`server`, `web`, `trello-extension`, `host-kit`). Files: `SECURITY.md` (new), `README.md`, the documents table of `docs/dev-standards/documentation-standards.md` and a changelog entry.
- External services: GitHub, whose Security tab shows `SECURITY.md` and whose Private Vulnerability Reporting the file points to.
- Contracts: no API, payload, data model or environment variable changes.
