# Proposal

GitHub issue: [#264](https://github.com/SantiagoSchez/tmux-web-bridge/issues/264)

## Why

The hub looks for a machine's kit by asking tmux where its clone is, but it asks the default tmux server even when the machine's configuration names another socket. Such a machine shows the version of the wrong clone, or none. The same call is what makes the cleanup of `server/src/terminal.test.ts` fail at random: it creates a socket folder inside the test's temporary folder while the test deletes it.

## What Changes

- The hub asks the machine's own tmux server, on the socket its configuration names, where the kit is. This holds for the kit version of a machine with no spaces open and for the check of a machine in the settings.
- The tests that give a machine a tmux server of its own no longer reach a second one, so nothing writes in their temporary folder after they close it.

No API, payload, stored data or environment variable changes. No external service is touched.

## Non-goals

- Issue #237 (tests of the Gemini accounts) and Issue #261 (`files.test.ts`): other causes.
- What the kit itself does on a machine whose tmux uses another socket (`install.sh` and the scripts it installs).
- How a machine's tmux socket is set in the panel, which stays as it is.

## Capabilities

### New Capabilities

- `machine-kit`: where the hub finds the kit of a machine, and the version it says that kit has.

### Modified Capabilities

None.

## Impact

- Layer `host-kit`: `server/src/kit.ts` (`kitDirLines`, `checkScript`, `kitVersionScript`, `checkMachine`) and `server/src/kit.test.ts`.
- Layer `server`: `server/src/host.ts` (the call that reads the version) and a comment of `server/src/terminal.test.ts`.
- The machines need nothing: only the hub changes.
