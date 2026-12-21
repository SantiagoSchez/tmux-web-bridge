# Proposal

## Why

With dictation on, the hub uses 20 to 25 % of a CPU core all the time, with nobody using the panel. The voice model lives in the hub's own process, which grows to 1 GB, and every command the hub starts to poll the machines (about 7 per second) forks that process and copies the page tables of the whole gigabyte: about 35 ms of CPU per command instead of 0.5 ms. On a small server this is most of its constant load. See [Issue #227](https://github.com/SantiagoSchez/tmux-web-bridge/issues/227).

## What Changes

- The voice model (Parakeet) and the pause detector (Silero VAD) run in a child process of the hub, which talks to it over IPC. The hub's own process no longer loads sherpa-onnx.
- When that process ends unexpectedly, the hub goes on. The dictations in progress end with an error, dictation says it is not ready and why, and the hub starts the process again, waiting longer after each consecutive failure.
- The process ends with the hub, however the hub ends, and when dictation is turned off, which gives its memory back at once.
- The production build has a second entry point, the child process's script.
- A check of the repository's boundaries refuses the voice library anywhere but in that script.

No HTTP, websocket, settings, environment variable or stored-data contract changes. `DictationInfo` keeps its states and fields.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dictation`: adds where the voice model runs and what it costs the rest of the hub, and what happens to dictation when its process ends.

## Non-goals

- Changing how often the machines are polled (`pollIntervalMs`), or how the poll starts its commands.
- Changing how phrases are cut, transcribed, typed, cleaned up or sent.
- Moving the cleanup model, which already runs behind llama-server.
- Running dictation on another machine.

## Impact

- Layer `server`: `dictation.ts`, `live-dictation.ts`, `index.ts` (wiring and shutdown), three new modules (`speech-process.ts`, `speech-sessions.ts`, `speech-worker.ts`), the `build` script of `server/package.json`.
- `.dependency-cruiser.cjs`: the new boundary.
- Documentation: `README.md`, `config.example.yaml`, the server standards.
- No external service is touched. `deploy/docker/`, the `Dockerfile` and the systemd unit keep starting `server/dist/index.js`. The unit gets `OOMPolicy=continue`, which an installed hub takes the next time it runs `deploy/install-hub.sh`.
