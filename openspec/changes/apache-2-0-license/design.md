# Design

## Context

See proposal.md, Why. Three things leave the repository as packages of their own:

- the browser extension: `browser-extension/scripts/build.mjs` writes `dist/`, which both the `package` script and the release workflow zip;
- the Stream Deck plugin: `stream-deck-plugin/scripts/build.mjs` writes `dist/dev.twb.status.sdPlugin/`, which `streamdeck pack` packs;
- the hub's image: the `Dockerfile` collects in `/out` what the final stage copies to `/app`.

The host kit is a git clone at a release tag. The repository's rule against publishing people's names would make a later agent remove the author's name.

## Goals / Non-Goals

**Goals:**

- Every copy of twb carries its license and its notice, whatever way it was obtained.
- The root `LICENSE` and `NOTICE` are the only ones in the repository.

**Non-Goals:**

- A check that compares the packages' files with the root ones: a copy made at build time cannot differ.

## Decisions

### D1. The packages take LICENSE and NOTICE at build time

Each `build.mjs` copies both files from the repository root to the root of the folder it builds, next to `manifest.json`, and the `Dockerfile` copies them to `/out` beside `VERSION`. Copies kept under each `static/` folder were turned down: they would drift from the root ones. Copying them in the release workflow was turned down too: a package built by hand would lack them.

The copy fails the build when a file is missing (`cpSync` throws and `cp` exits non-zero), so it needs no test of its own; building and listing each package proves it.

### D2. The notice is in Spanish and the license in its official English

`NOTICE` is read by whoever gets twb, like the README, so it is in es-ES. `LICENSE` is the text the Apache Software Foundation publishes, which GitHub also needs unchanged to detect the license.

### D3. The author's name is an exception limited to two places

The owner asks for their full name as the author. The exception is written where the prohibition is (`AGENTS.md` and principle 8 of the base standards) and names the two places, `NOTICE` and the README's «Licencia». The rest of the repository, this change's artifacts included, says «the owner» or «the author».

### D4. The README names the third-party parts that keep their own license

«Licencia» covers all of twb, so on its own it would let someone hand out the fonts (SIL OFL 1.1) or `sdpi-components` (MIT) as Apache 2.0. The section names both and links their folders, where their license files already are. `NOTICE` stays as the owner wrote it: neither license asks for a line there.

## Risks / Trade-offs

- [`streamdeck validate` refuses files it does not know at the plugin's root] → the `package` script validates before it packs, so building the package shows it; the files would then go in a `legal/` folder inside the plugin.
- [An older release tag built again by hand has no `LICENSE`] → the workflow checks out the tag, whose own `build.mjs` does not ask for it.
