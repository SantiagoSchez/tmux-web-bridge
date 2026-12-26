# Proposal

## Why

The repository is public but has no license, so nobody may legally use, change or share twb, although the README explains how to install it. The owner has chosen Apache 2.0, with a notice that names the author and links the original repository.

## What Changes

- New `LICENSE` at the repository root: the official text of the Apache License 2.0, unchanged.
- New `NOTICE` at the repository root, in es-ES: the product, the copyright line with the author's full name, and the address of the original repository.
- `"license": "Apache-2.0"` in the root `package.json` and in those of `server`, `web`, `browser-extension` and `stream-deck-plugin`.
- What is handed out apart from the repository carries both files: the browser extension's zip, the Stream Deck plugin's package and the hub's Docker image. The host kit is a clone of the repository, so it has them already.
- New last section of the README, «Licencia», with its link in the index at the top. It also names what keeps its own license: the fonts and `sdpi-components`.
- An exception in `AGENTS.md` and in principle 8 of the base standards: the author's name may appear in `NOTICE` and in the README's «Licencia», and nowhere else.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No behaviour of the product changes: the packages gain two text files that nothing reads. The change declares `skip_specs: true`.

## Non-goals

- Changing the license of what already has its own: the fonts of `web/public/fonts/`, `sdpi-components` and the OpenSpec skills.
- License headers in the source files.
- Showing the license in the panel, the extension or the keys.
- Collecting the notices of the npm dependencies the builds bundle.

## Impact

- Layers: `server` and `web` (only their `package.json`), `browser-extension` and `stream-deck-plugin` (`package.json` and `scripts/build.mjs`). `host-kit` is not touched.
- Other files: `LICENSE`, `NOTICE`, `README.md`, `package.json`, `Dockerfile`, `AGENTS.md`, the base, documentation and release standards, and a changelog entry.
- External services: GitHub, which detects the license from `LICENSE` and shows it on the repository's page.
- Contracts: no API, payload, data model or environment variable changes.
- There is no GitHub issue: the owner asked for the change directly.
