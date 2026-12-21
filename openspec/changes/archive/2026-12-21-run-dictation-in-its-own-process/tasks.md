# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/227-dictado-activado-carga-la-cpu-en-reposo` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/dictation.test.ts` and `server/src/live-dictation.test.ts` and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `dictation.test.ts`: tests updated/added in this change (nothing covers the state of the voice model, which gets its first tests).
  - `live-dictation.test.ts`: tests updated/added in this change (they inject a segmenter and a transcription, which leave the hub).
- [x] 2.2 Run `ka review-rounds escape --path server/src/dictation.ts --line 272 --reason "the voice model is loaded in the hub's own process, so every command the poll starts forks 1 GB of page tables and the idle hub uses a quarter of a core"` and verify it records the pull request that let the bug through
  - E01 in `review.json`.
- [x] 2.3 Write into the server standards, with `/ka:update-docs`, the question a reviewer needed to catch the bug (does the change load into the hub's own process something that makes it large, when every command it starts copies its page tables?), or name the section that already asks it

## 3. The voice process and its supervisor

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.5, `design.md` (D1 to D5) and the spec delta
- [x] 3.2 Test first in `server/src/speech-sessions.test.ts`, with a fake engine (a fake VAD and a fake transcription, the native library being the boundary): phrases come out in the order said even when an earlier one transcribes slower; a phrase heard as nothing sends none; `stop` ends the phrase in progress and sends `ended` after its text; `close` drops what is queued; a transcription that fails sends one `error` and nothing more; two sessions do not mix; 16-bit samples reach the VAD as -1 to 1. Then write `SpeechSessions` in `server/src/speech-sessions.ts`, and verify the tests pass
- [x] 3.3 Test first in `server/src/speech-process.test.ts`, forking a real process (a fixture script under `server/src/fixtures/` that speaks the protocol and dies on demand): `ready` after `load`; texts reach their session and `stop()` resolves after the last one; a killed child gives each open session an error, resolves its `stop()`, reports `error` with the reason and the wait, and is replaced by a new one that gets ready; the wait doubles with each consecutive failure up to its limit and goes back to the first one after a child stayed ready long enough; stopping it while it waits starts nothing; `failed` is not retried; audio sent after the child died throws nothing and leaves no unhandled error. Then write `SpeechProcess` in `server/src/speech-process.ts`, and verify the tests pass
- [x] 3.4 Test first in `server/src/speech-process.test.ts`: a process that forks the real `speech-worker.ts` and is killed with `SIGKILL` leaves no voice process running. Then write `server/src/speech-worker.ts`, which imports `sherpa-onnx-node` dynamically, builds the engine with the recognizer and VAD settings of today's `dictation.ts` and kills itself on `disconnect`, and verify the test passes
- [x] 3.5 Add the two rules of D5 to `.dependency-cruiser.cjs`; verify `pnpm boundaries` fails while `dictation.ts` still imports the library, naming it (it passes at the end of group 4)
- [x] 3.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. Dictation through the voice process

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, tasks 4.2 to 4.5, `design.md` (D1 to D6) and the spec delta
- [x] 4.2 Test first in `server/src/live-dictation.test.ts`: its dictations run over `SpeechSessions` with the fake engine instead of a segmenter and a transcription, every behaviour they check kept, and a new one: a voice process that ends during a dictation ends it with one error, keeps the typed phrase, and neither cleans nor sends. Then move `LiveDictation` to `openSpeech` (D2), and verify the tests pass
- [x] 4.3 Test first in `server/src/dictation.test.ts`, with the fixture process: turning dictation on with its models on disk goes `loading` to `ready`; turning it off while it loads or waits ends the process and stays `off`; `close()` ends the process without a `change`. Then make `Dictation` own a `SpeechProcess` in place of the recognizer, and remove from it everything of sherpa-onnx
- [x] 4.4 Wire it in `server/src/index.ts` (`/ws/dictate` and `shutdown`), and bundle both entry points in the `build` script of `server/package.json`; verify `pnpm --filter server build` leaves `dist/index.js` and `dist/speech-worker.js`, that `sherpa-onnx-node` appears only in the second, and that `pnpm boundaries` passes
- [x] 4.5 Audit the messages between the hub and the voice process: list every producer and consumer of each and confirm both ends handle it
  - Hub to voice process: `load` (`SpeechProcess.spawn` → `speech-worker.ts` `load`); `open`, `audio`, `stop` and `close` (`SpeechProcess.open` and its session → `SpeechSessions`).
  - Voice process to hub: `ready` and `failed` (`load` → `SpeechProcess.receive`, `Dictation.voiceState`); `phrase`, `ended` and `error` (`SpeechSessions` → `receive` → `LiveDictation`). No other producer nor consumer.
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 5. Check it with the real model

- [x] 5.1 Boot smoke test, on an isolated hub (own port, `dataDir` and tmux) with the real models, once with the bundle and once with tsx: wait for its ready log line and for dictation to be ready, stop it, and verify no voice process is left; repeat killing the hub with `SIGKILL` during the load and once ready
  - Bundle and tsx: loaded in 2.2 to 2.3 s; no voice process left after SIGTERM (exit code 0), nor after SIGKILL during the load and once ready.
- [x] 5.2 Dictate a recording of speech through `/ws/dictate` into a pane of the isolated tmux and verify its phrases are typed; kill the voice process during another and verify the error, and that dictation is ready again on its own
  - Bundle and tsx: two phrases typed from a recording; the killed process gives «El dictado se ha interrumpido: El proceso de voz se ha cerrado (SIGKILL)» with the first phrase kept, «El dictado no está listo» while it comes back, and the next dictation types.
- [x] 5.3 Measure the hub's process with dictation ready, idle, before (`master`) and after: resident memory and CPU time over 10 seconds, and write both down here
  - Before: 950 MB resident, 0.73 s of CPU in 10 s (0.31 of the hub, 0.42 of the commands it starts).
  - After: 81 MB, 0.12 s (0.03 and 0.09). With dictation off on `master`: 80 MB, 0.12 s.

## 6. Fix of the review before the pull request

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, findings R1-01, R1-02 and R1-04, `design.md` (D3, D7) and the spec delta
- [x] 6.2 R1-01: add `OOMPolicy=continue` to `deploy/tmux-web-bridge.service` with a comment saying why, and verify in a throwaway user unit with a memory limit that a parent outlives a child killed for lack of memory
- [x] 6.3 R1-02: `pids()` of `server/src/fixtures/speech-test.ts` ignores empty lines; verify an empty log gives no pid
- [x] 6.4 R1-04: test first in `server/src/dictation.test.ts` that dictation turned off and on during the download is `downloading` again at once with its progress, then fix `Dictation` (D7) and verify the test passes
- [x] 6.5 Add to the server standards, with `/ka:update-docs`, what a supervised child process needs from the systemd unit
- [x] 6.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. Fix of round 1

- [x] 7.1 Delegate this group to `ka-developer`: layer `server`, finding R1-03, `design.md` (D1)
- [x] 7.2 R1-03: the `dev` script of `server/package.json` watches `src/speech-worker.ts` and `src/speech-sessions.ts` too; verify on an isolated hub that editing each one restarts it, and that it did not before
- [x] 7.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass
- [x] 8.2 Run `ka pr-check --before-review` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: the voice process in the server standards (its modules, the build's second entry point), and the lines of `README.md` and `config.example.yaml` that say the model runs inside the hub itself; list the sections changed
  - Server standards (dependencies, and the convention on the size of the hub's process), `README.md` (Extra: dictado), `config.example.yaml` (dictation).
- [x] 9.2 Add the changelog entry with `/ka:changelog` (fixed, server, es-ES, issue 227)
- [x] 9.3 Commit with `/ka:commit` once `pnpm --filter server test` passes

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review run-dictation-in-its-own-process`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features run-dictation-in-its-own-process` and verify `ka features-check --strict` exits 0
- [x] 11.2 Run `pnpm --filter server test` and commit with `/ka:commit` once it passes

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 8329abe: the owner declined it
- [x] 13.2 Ask the owner who reviews the pull request and record the answer
  - at 8329abe: the owner takes it as good, without a manual review

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive run-dictation-in-its-own-process -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
