# Design

## Context

See `proposal.md` for the motivation. What shapes the approach:

- `Dictation` (`server/src/dictation.ts`) downloads the models, loads sherpa-onnx with a dynamic `import`, holds the `OfflineRecognizer` and creates one Silero `Vad` per dictation. `LiveDictation` (`server/src/live-dictation.ts`) feeds the VAD synchronously, transcribes each phrase and types it. Nothing else uses sherpa-onnx.
- A `fork` copies the page tables of the whole process, so its cost follows the resident memory of the process that calls it, whatever started it. Threads share that memory: a `worker_thread` changes nothing.
- The server runs from TypeScript with tsx in development and in the tests, and from an esbuild bundle (`server/dist/index.js`) in production, on Node 22 or later.
- Measured on a development machine with the real model: loaded in a child process, the parent stays at 46 to 55 MB resident and the child takes 860 to 1000 MB; the model loads in 2.1 s.

## Goals / Non-Goals

**Goals:**

- The hub's process never maps the voice library nor its models.
- A dictation behaves as it does today, seen from the panel.
- The child process never outlives the hub nor brings it down.

**Non-Goals:**

- A general job queue or a pool of processes: there is one voice process.
- Surviving a child that hangs without ending: today a transcription that never returns has the same effect.

## Decisions

### D1. The voice model runs in a child process started with fork

**Context.** The memory of the model has to leave the process that starts the poll's commands.

**Decision.** `child_process.fork()` of `server/src/speech-worker.ts`, the only module that imports `sherpa-onnx-node`, with `serialization: 'advanced'` so typed arrays travel as they are. The script's path is a sibling of the module that forks it, with that module's own extension: `speech-worker.ts` under tsx (which passes its loader on through `execArgv`), `speech-worker.js` in `dist/`. The `build` script bundles both entry points with `--outdir=dist`.

**Alternatives.** A `worker_thread` shares the address space, so each `fork` would still copy it. A separate service, as llama-server is, would add a container, a port and a configuration key for something the hub can start by itself. Lowering `pollIntervalMs` hides the cost and slows the panel.

**Consequences.** `server/dist/` holds two files. Whatever deploys the hub copies the folder already. `tsx watch` learns what to watch from the messages of the process it starts, and those of the child reach the hub instead, so the `dev` script names the two modules only the child imports with `--include`.

### D2. The pause detector goes with the model, and the hub gets texts

**Context.** The VAD comes from the same native library, so it has to leave too. The hub could get back each phrase's samples and ask for their text, or just the text.

**Decision.** The child holds one session per dictation, with its VAD and its queue: audio goes in, texts come out in the order said. `SpeechSessions` (`speech-sessions.ts`) holds that logic over an injected engine (`{ createSegmenter(), transcribe() }`), so it is tested without the native library. The messages:

- Hub to child: `load` (model paths and threads), `open` (session id), `audio` (id, 16-bit samples), `stop` (id: end the phrase in progress and finish), `close` (id: discard).
- Child to hub: `ready`, `failed` (the model could not be loaded, with the reason), `phrase` (id, text), `ended` (id: every phrase of a stopped session was sent), `error` (id, reason).

Each message is discriminated by `t`, as the panel's are; a message of any other shape is ignored (under `tsx watch`, tsx's loader sends its own through the same channel). A phrase heard as nothing sends no `phrase`. After an `error` or a `close`, the session is gone and nothing more is sent for it.

**Consequences.** `LiveDictation` loses the segmenter and the transcription and keeps typing, the cleanup and the end of the dictation. Its session comes from `openSpeech({ phrase, error })`, which gives `{ audio, stop, close }`; `stop()` resolves once the last phrase has been handed over, or the session failed. The 5-minute limit of audio stays in the hub. An error of the voice process waits its turn in the typing queue, so the phrases already handed over are typed before the panel hears «El dictado se ha interrumpido: …». A discard closes the session, so the child drops the phrases it had queued.

### D3. A supervisor in the hub owns the process and its retries

**Context.** The child can end at any moment (the kernel kills the largest process when memory runs out), and neither that nor a write to a closed channel may end the hub.

**Decision.** `SpeechProcess` (`speech-process.ts`) forks the child, sends `load` and reports `loading`, `ready` or `error` to `Dictation`, which turns them into `DictationInfo`. When the child ends without being asked (its `exit`; its `error`, or a `fork` that throws, when it could not be started):

1. every open session gets an error, and its `stop()` resolves;
2. the state becomes `error` with a text that says why and when it starts again («su proceso se ha cerrado (SIGKILL); se vuelve a cargar en 1 s»), which the panel already shows after «El modelo de voz falló: »;
3. it forks again after 1 s, doubling with each consecutive failure up to 60 s. A child that stayed ready for 60 s sets the wait back to 1 s.

Stopping the process on purpose, as turning dictation off does, also gives each open session an error: a text cut short is never cleaned nor sent.

A `failed` message is different: the child answered that the model cannot be loaded, as a damaged file makes it do. It keeps today's behaviour: state `error`, no retry until the settings change or dictation is turned off and on; the child is killed.

The child always has an `error` listener, and nothing is sent once its channel is closed: without them, a write after its death ends the hub.

The systemd unit sets `OOMPolicy=continue`. By default systemd stops the whole service when the kernel kills any of its processes for lack of memory, so the hub would go down with the voice process, the one most likely to be chosen. A container has no such policy: the kernel kills one process.

**Alternatives.** Showing `loading` while waiting would hide a process that never comes back. Forking again when someone dictates would make the first dictation after a crash fail for sure.

### D4. The child kills itself when it loses the hub, and the hub kills it when it stops

**Context.** The hub can end without running any code of its own (killed), and a process that waits for a native thread takes over a second to exit in the middle of a load or of a transcription.

**Decision.** The child listens for `disconnect`, which comes when the hub's end of the channel closes for any reason, and sends itself `SIGKILL`: it holds nothing to save. The hub also kills it with `SIGKILL` when dictation is turned off and in its shutdown, through `Dictation.close()`, which cancels the pending retry without telling the panels anything.

**Consequences.** Measured with the real model: with `process.exit()` the child took 1.0 to 1.4 s to end during a load or a transcription; with `SIGKILL`, under 50 ms. In a container the kernel also ends every process when the hub, its first process, ends; under systemd the unit's control group does it.

### D5. The boundary is checked, not only written

**Decision.** `.dependency-cruiser.cjs` gets a rule that refuses an import of `sherpa-onnx-node` from any module other than `server/src/speech-worker.ts`, and one that refuses an import of `speech-worker.ts` from any module. The first needs `node_modules` out of the configuration's `exclude`, where a dependency on a package is invisible; `doNotFollow` already keeps the tool from reading inside.

**Consequences.** Loading the library in the hub again fails `pnpm boundaries`, which `ka pr-check` runs.

### D6. The full flow

1. The owner turns dictation on. `Dictation` downloads what is missing (in the hub: it is only a stream to disk), and starts `SpeechProcess`.
2. The hub forks the child and sends `load`. The child loads the recognizer and answers `ready`; the panels get `DictationInfo` with `ready`.
3. A panel opens `/ws/dictate`. The hub checks what it checks today, and sends `open`. The child creates the session's VAD.
4. Each binary frame goes to the child as `audio`. When the VAD cuts a phrase, the child transcribes it and answers `phrase`; the hub types it and tells the panel.
5. On `stop`, the hub sends `stop`, waits for `ended` and for the last phrase to be typed, and goes on with the cleanup and Enter as today. On `cancel` or a closed socket, it sends `close`.

This changes wiring and bootstrap: the tasks include a boot smoke test of the development server and of the bundle.

### D7. Turned on again during the download, dictation shows the download

**Context.** Turning dictation off does not stop a download in course, and turning it on again waits for the same one. The state stayed `off` until the download ended, with the switch on.

**Decision.** `Dictation` keeps the progress of the download in course, and turning dictation on during it sets the state back to `downloading` with that progress.

## Risks / Trade-offs

- [The total memory grows by the base of a second Node.js process, about 45 MB] → Accepted: it saves most of the hub's idle CPU.
- [The bundle finds no child script, or tsx's loader does not reach it] → The smoke test starts both, with the real model, and dictates.
- [A damaged Silero file does not fail: sherpa-onnx gives a detector that hears nothing, and dictation types nothing] → As today: a download cut short never reaches the models folder, so it takes a file damaged on disk.
- [Audio piles up in the channel while the child is busy] → Its event loop is free during a load and a transcription, which run on native threads; a dictation is at most 5 minutes, 10 MB.
- [A model whose load always kills the process makes a loop] → The wait grows to a minute, and the panel shows the reason.

## Migration Plan

Nothing to migrate: the models stay in `dataDir/models`. Going back to an earlier version needs nothing either. After deploying, compare the main process's `VmRSS` and its CPU time over 10 idle seconds with those of before.
