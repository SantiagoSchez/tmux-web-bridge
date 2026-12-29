# Documentation standards

Pre-requisite reading: [`base-standards.md`](./base-standards.md).

## Comments

Write code that explains itself. Comments are the exception, not the default.

A comment is worth adding when:

- a constraint is hidden (a regulatory requirement, an external API quirk, a workaround for a known upstream bug);
- a non-obvious invariant must be preserved for correctness;
- the behaviour would surprise and mislead a future reader.

Never:

- narrate what the code does (`// increment the counter`);
- mention the current task, ticket, pull request or author. That belongs in git history and the pull request;
- write multi-paragraph essays. A long explanation goes in a docstring or in the design of the change.

Code comments are in English.

## Docstrings

Document (JSDoc, docstrings, doc comments, whatever the layer's language uses):

- exported functions, classes and types that other modules consume;
- the public methods of services other layers call;
- non-obvious algorithms: inputs, outputs, and their cost when it matters.

Skip it where the name and the signature already say everything (private helpers, self-describing component props).

## Where each kind of documentation lives

| Kind | Location |
|---|---|
| OpenSpec proposals, designs, specs, tasks | `openspec/changes/<change>/` |
| Capability specs (the current behaviour) | `openspec/specs/<capability>/spec.md` |
| Archived changes | `openspec/changes/archive/<date>-<change>/` |
| Standards documents | `docs/dev-standards/` |
| Feature catalogue | `docs/FEATURES.md` |
| Changelog | `CHANGELOG.md`, compiled from `changelogs/unreleased/`; each release's section is also its GitHub release notes |
| User guide (install, setup, what the kit touches), in Spanish | `README.md` |
| The dialog other programs show in a frame, for who writes one | `docs/launch-dialog.md` |
| Security policy (how to report a vulnerability, supported versions), in Spanish | `SECURITY.md` |
| License and notice (the author, the original repository) | `LICENSE` (the official text, never edited) and `NOTICE` (in Spanish), at the root only |
| README demo videos | `docs/videos/` |
| Instructions every agent has in view in every turn | `AGENTS.md` (`CLAUDE.md` only imports it) |
| Deployment and releases | `docs/dev-standards/release-standards.md` |

Add a row when the project grows a new kind of document (an API reference, a data model overview, deployment notes).

## Architecture decisions

A decision with long-term consequences (a library, a pattern, a deployment model) is recorded in the `design.md` of the change that makes it, and stays in the archived record once the change ships. That record keeps `proposal.md`, `design.md` and `tasks.md`; its spec deltas, which `openspec/specs/` and the git history already hold, are deleted by `ka archive-prune` once the change is on `master`. Write each one as:

- **Context**: the problem that forced a decision.
- **Decision**: the choice made, and the alternatives turned down.
- **Consequences**: what it enables and what it rules out.

Each decision is a `### ` heading under the `## Decisions` section, and the heading names the choice and its subject (`### D2. Shadows from one shadow map, fitted to the view`, not `### D2. Approach`). `ka decisions <terms>` lists the archived decisions by those headings, with file and line: it is how an agent finds the reason for something without searching the archive.

## Changelog

`CHANGELOG.md` is generated: **never edit it by hand**. Each change adds one JSON entry under `changelogs/unreleased/`, so two branches never conflict on it, and a release compiles the pending entries into a new version section. A purely internal change adds none: a refactor with no visible effect, tests, tooling, the development harness (`.claude/`, the standards documents, OpenSpec artifacts). Whatever the branch prefix, what decides is whether anything changes for whoever uses, deploys or operates the product.

- Add an entry with `/ka:changelog`, which reads the branch diff and picks the type, scope and description. Without the skill, run `ka changelog add -t <type> -s <scope> -d "<description>"` (`-n` for a dry run).
- The entry is usually written before the pull request exists. Its number is added once it is opened, with `ka changelog ref --pr <id>`: `/ka:commit` does it when it opens the pull request. It leaves alone an entry that holds only another pull request's number, as those a stacked branch carries, unless the command names it.
- Types: `added`, `changed`, `deprecated`, `removed`, `fixed`, `security`.
- Scopes: server, web, browser-extension, stream-deck-plugin, host-kit.
- Descriptions are in `es-ES`.
- **`-b` (breaking) means a MAJOR release.** A release bumps MAJOR for any breaking entry, MINOR for any `added`, PATCH otherwise. Set it only when the team decides on a MAJOR release; a format or API break inside a normal release is explained in the description instead.

`/ka:release` compiles the entries, rewrites the new section for its readers, writes the version into the project's files and commits. The changelog is the public release notes: every line reads for the person using the product, related small fixes are grouped, entries with no effect on the product (tests, tooling, pipelines) are dropped, operational notes (deploy order, maintenance commands, environment variables) go to the deployment's work item instead, and security entries read as hardening without exploitation details.

## Standards updates

These documents describe how the team works. A change that breaks an existing standard or establishes a new one updates the standard in the same change; `/ka:update-docs` reads the branch diff and drafts the patch.

An agent reads these documents in full before it works, and follows a line that went stale as readily as a current one. So a standards document holds only what the code cannot show:

- conventions a reader would not infer from the code around them, with the reason when it is not obvious;
- prohibitions, each with what to use instead;
- the recipe of a recurring change;
- the reason behind a decision.

Leave out what the repository already says: directory trees and architecture overviews, the versions the manifests pin, the rules the linter or the type checker enforces, and the commands configured in `.claude/ka.json`. A standard that stops being true is deleted in the change that made it false; removing a line is as much an update as adding one. `AGENTS.md` is loaded into every turn (`CLAUDE.md` imports it), so it holds the index of these documents, each with the paths or the kind of task that call for opening it, and the few instructions that must always be in view: what to do at a moment no task announces, and the prohibitions any task can break at a high cost, in one or two lines that link the standard with the detail. A procedure followed only when its task comes up (a release, a deployment, how a layer is tested) goes in a standard. `CLAUDE.md` adds only what is specific to Claude Code. Each thing is said once, in the most specific document it fits. What slips through is caught later: `ka docs-check` reports the dead references and how much each document grew, and `/ka:audit-docs` reads every document against the code and proposes what to remove.

## Feature catalogue

`docs/FEATURES.md` is the product-facing inventory of features, in `es-ES`. It is **derived from** the capability specs under `openspec/specs/`: the requirements and their scenarios are the source of truth, the catalogue's prose is generated from them.

- One H2 area of the catalogue per capability; one H3 section per `### Requirement` of its spec.
- Each H3 carries, right after its heading, the anchor of the requirement it describes:

  ```markdown
  ### <heading>
  <!-- capability: <cap-slug>; requirement: <req-slug> -->
  ```

  `<cap-slug>` is the capability's directory name; `<req-slug>` is the kebab-case of the requirement's name. An H2 that is only an introduction or an index is listed in `features.nonFeatureAreas` and needs no anchors.
- When a requirement is added, changed or removed, the spec changes first; then `/ka:update-features <change>` regenerates the affected sections, and `ka features-check --strict` must exit 0. It runs once more right before the archive. Plain `ka features-check`, which the review loop runs, lists as pending the requirements a change adds and the catalogue lacks, and the sections for requirements it removes or renames, and still exits 0.
- Describe capabilities, not figures that drift: no prices, rates or quotas of external services. Describe them qualitatively (tiers, speed against quality) and point at the place in the product where the live value is configured.
