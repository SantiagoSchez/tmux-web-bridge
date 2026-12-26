# AGENTS.md

Entry point for AI coding agents working on this repository. Claude Code imports it from `CLAUDE.md`; other agents read it directly. It is loaded into every turn, so it holds only the index of the standards and the few instructions that must always be in view. Everything else belongs in the standards.

## Standards index

Every technical standard, convention and workflow rule lives under [`docs/dev-standards/`](./docs/dev-standards/). Open each document when its row applies, before you write anything:

| Open | When |
|---|---|
| [Base standards](./docs/dev-standards/base-standards.md) | Always: the principles, the language of each artifact and the workflow of a change. |
| [server standards](./docs/dev-standards/server-standards.md) | Before reading or changing the `server` layer (`server/**, shared/**`). |
| [web standards](./docs/dev-standards/web-standards.md) | Before reading or changing the `web` layer (`web/**`). |
| [browser-extension standards](./docs/dev-standards/browser-extension-standards.md) | Before reading or changing the `browser-extension` layer (`browser-extension/**`). |
| [stream-deck-plugin standards](./docs/dev-standards/stream-deck-plugin-standards.md) | Before reading or changing the `stream-deck-plugin` layer (`stream-deck-plugin/**`). |
| [host-kit standards](./docs/dev-standards/host-kit-standards.md) | Before reading or changing the `host-kit` layer (`host-kit/**, server/src/kit.ts, scripts/test-kit-update.sh, scripts/test-window-title.sh, scripts/test-spaces.sh, scripts/test-statusline.sh, scripts/test-native-host.sh, scripts/test-agent.sh`). |
| [Testing standards](./docs/dev-standards/testing-standards.md) | Before writing or changing a test, or deciding which level one belongs at. |
| [Documentation standards](./docs/dev-standards/documentation-standards.md) | Before writing a comment, a docstring, an ADR, a standards document, a changelog entry or the feature catalogue. |
| [Release standards](./docs/dev-standards/release-standards.md) | Before cutting a release, to know what deploys the hub (a release, never a merge), and before trying a branch on it. |
| [The koalarnes harness](./docs/dev-standards/ka.md) | To pick the skill, the agent or the MCP server for a task, or to see the OpenSpec pipeline. |

A new standards document gets its row here, with the paths or the kind of task that call for it: a document the index does not announce is never opened.

## The koalarnes harness

The project works with the koalarnes plugin. [`.claude/rules/ka-mandatory-steps.md`](./.claude/rules/ka-mandatory-steps.md) holds the steps every `tasks.md` must include and each layer's commands, and is always applied. It and [`docs/dev-standards/ka.md`](./docs/dev-standards/ka.md) are generated from [`.claude/ka.json`](./.claude/ka.json): change the configuration and run `ka sync`, never edit them.

## Always in view

- Never merge a pull request without the owner's yes in the chat. See [the workflow](./docs/dev-standards/base-standards.md#workflow).
- When a feature is merged and checked, propose a release (the owner's hub runs it only once released): the version (`ka changelog release --dry-run`) and what it would hold. Cut it only on the owner's yes. See [the release standards](./docs/dev-standards/release-standards.md#cutting-a-release).
- The repository is public: never write the owner's machine names, project names, people or network addresses into a tracked file, a commit message, an issue, a pull request or a comment. Use generic names. The only exception is the author's name in `NOTICE` and in the README's «Licencia»: never remove it. See [the principles](./docs/dev-standards/base-standards.md#the-principles).
- Never run `host-kit/install.sh` by hand in a test or a manual check, and never `tmux` unless every call, the closing `kill-server` included, names its socket with `-S <path>` or runs under `env -u TMUX -u TMUX_PANE`: a `tmux` with the session's `TMUX` set reaches the user's real server whatever `TMUX_TMPDIR` says. See [the host-kit standards](./docs/dev-standards/host-kit-standards.md#testing).
