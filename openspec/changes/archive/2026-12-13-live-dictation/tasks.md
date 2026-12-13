# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/184-dictado-en-vivo-escribir-cada-frase` from `master` in its own worktree with `/ka:git-worktree create` (slug shortened to fit 64 characters); verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/dictation.test.ts`, `server/src/paste.test.ts`, `server/src/shortcut.test.ts`, `server/src/settings.test.ts` and `server/src/panes.test.ts` against the spec deltas, and write one line per module: «tests up to date» or «tests updated/added in this change». The `typeDictation` tests of `paste.test.ts` describe the trailing-space rule that D5 changes: they are rewritten in group 4, with the code that makes them pass.
  - `server/src/dictation.test.ts`: tests up to date (key steps and `dictationSubmits`); tests added in this change for `downsample`, `takesCleanText` and `clearKeys` (group 3).
  - `server/src/paste.test.ts`: tests updated in this change (the `typeDictation` tests become `finishDictation` and end-of-dictation Enter tests, group 4).
  - `server/src/shortcut.test.ts`: tests up to date (the dictation shortcut does not change).
  - `server/src/settings.test.ts`: tests up to date (no dictation setting changes).
  - `server/src/panes.test.ts`: tests up to date (the `dictating` phases keep their names).
  - `server/src/live-dictation.test.ts`: tests added in this change (group 4).

## 3. Shared logic and contract
<!-- Tests first: each test is seen failing before the code it guards. -->

- [x] 3.1 Write failing tests in `server/src/dictation.test.ts` for `Downsampler` (48 kHz and 44.1 kHz blocks to 16 kHz: output length, a constant signal kept, the remainder carried between blocks so two halves equal the whole, values clamped to 16 bits), for `takesCleanText()` (Claude Code 🔨, 🤖 and ✅ take it; 🙋, 💬, no state, copy mode, a shell and a null pane do not) and for `clearKeys()` (pairs grow with the text and shrink with the width, the 50-pair margin, the 400-pair cap, only `C-u` and `BSpace`); verify with `pnpm --filter server test` that they fail.
- [x] 3.2 Implement `Downsampler`, `takesCleanText()` and `clearKeys()` in `shared/dictation.ts` (D3, D5, D6), and declare `DictateClientMessage`, `DictateServerMessage` and `DictateFallback` in `shared/types.ts` (D2); verify the tests of 3.1 pass.
- [x] 3.3 Commit the group with `/ka:commit` (it also carries the change's OpenSpec artifacts) once `pnpm --filter server test` passes.

## 4. Hub: live session, replacement and route

- [x] 4.1 Rewrite the `typeDictation` tests of `server/src/paste.test.ts` (real isolated tmux, `cat` panes) for `finishDictation()` and the end-of-dictation Enter: on a fake Claude Code pane 🤖, typed phrases followed by the replacement leave only the clean text, submitted when «Enviar al terminar» is on (the tty's kill and erase characters empty the line as Claude Code's box does); on 🔨 the line is replaced and no Enter is sent; on 💬, copy mode, a shell and a failed poll nothing is replaced. Verify they fail.
- [x] 4.2 Implement `finishDictation()` and the end-of-dictation Enter in `server/src/paste.ts`, and remove `typeDictation()`; verify 4.1 passes.
- [x] 4.3 Write failing tests in a new `server/src/live-dictation.test.ts` for `LiveDictation` with the VAD and the recognizer injected as fakes (true boundaries: native models of 2 MB and 650 MB) and the cleanup's `fetch` faked as llama-server answers, typing into a real isolated tmux pane: phrases are typed in order with a trailing space even when an earlier one transcribes slower; an empty transcription types nothing; `cancel` keeps what was typed and types nothing more; `stop` types the flushed last phrase, then cleans and replaces on a pane that takes it; a timeout, an unusable answer, no cleanup model and a pane that does not take it end with the matching `fallback`; fewer than four words and «Sin limpieza» skip the cleanup; the socket messages sent are `phrase`, then `done`.
- [x] 4.4 Implement `server/src/live-dictation.ts` (D2, D4, D5): the session, the socket handler with its checks and its `{ t: 'error' }` answers, `cancel` on close; and in `server/src/dictation.ts` the Silero VAD model download at the pinned revision (D1) into `dataDir/models/silero-vad/` inside `load()`, a `createVad()` per session, and `transcribe()` taking Float32 samples; verify 4.3 passes.
- [x] 4.5 Register `/ws/dictate` in `server/src/index.ts` (`bindSession`, `heartbeat.watch`) and remove `POST /api/dictate`, `DICTATE_MAX` and `DictateResult`; verify with `pnpm --filter server typecheck` and a search that nothing references them.
- [x] 4.6 Audit every producer and consumer of the removed `POST /api/dictate`/`DictateResult` and of the new `DictateClientMessage`/`DictateServerMessage` (`server/`, `web/`, `browser-extension/`, docs) and list them in this task; verify each was updated.
  - Removed `POST /api/dictate` and `DictateResult`: producer `server/src/index.ts` (route removed), consumer `web/src/dictation.ts` (rewritten in 5.1); no use in `browser-extension/`.
  - New `DictateClientMessage`: producer `web/src/dictation.ts` (5.1), consumer `openDictation()` of `server/src/live-dictation.ts`.
  - New `DictateServerMessage` and `DictateFallback`: producers `LiveDictation` and the refusals of `/ws/dictate` in `server/src/index.ts`, consumer `web/src/dictation.ts` (5.1).
  - `typeDictation()` removed: its only caller was the old route; `paste.test.ts` comment updated.
  - Docs naming the old flow: `docs/dev-standards/server-standards.md` (`typeDictation`), handled in 7.1. The Vite dev proxy (`/ws`) already covers `/ws/dictate`.
- [x] 4.7 Boot smoke test: start an isolated hub (own `TMUX_TMPDIR`, no `TMUX`, `-f /dev/null`, temporary `dataDir`) with dictation on, wait for its ready line and for `[dictado] … cargado`, check the VAD model was downloaded into `dataDir/models/silero-vad/`, stop it; record the outcome here.
  - Outcome: the isolated hub (own tmux server with `-f /dev/null`, temporary `dataDir`, dictation on) printed «escuchando en http://127.0.0.1:7697», downloaded `parakeet-tdt-0.6b-v3-int8` (670 MB) and `silero-vad` (`dataDir/models/silero-vad/silero_vad.onnx`, 1,807,522 bytes) and printed «parakeet-tdt-0.6b-v3-int8 cargado en 2217 ms». A script fed the real segmenter and Parakeet a Spanish WAV with two 1.5 s pauses: two phrases, each cut about 0.5 s after it ended, both transcribed right. The hub stays up for the check of 5.3.
- [x] 4.8 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Panel: capture and button

- [x] 5.1 Add `web/public/dictation-worklet.js` (posts each Float32 block to the page) and rewrite `web/src/dictation.ts` (D3, D7): socket and microphone opened together, audio queued until the socket opens, `Downsampler` and a binary frame every 100 ms, `stop`/`cancel` messages, phases `recording` and `sending`, the toasts for `done` with no text, each `fallback` (with `'pane'`), `error` and a lost connection; remove `MediaRecorder`, `toPcm()` and `MIN_SECONDS`. Verify with `pnpm --filter web typecheck`.
- [x] 5.2 Update `web/src/components/Mic.tsx` and the texts of Ajustes › Dictado in `web/src/components/Settings.tsx` that describe when the text is typed, so the ring lasts until `done` and the descriptions match the spec deltas; verify with `pnpm --filter web typecheck`.
- [x] 5.3 Manual end-to-end check against an isolated hub and a headless Chrome fed a Spanish WAV with pauses (`--use-fake-device-for-media-stream --use-file-for-fake-audio-capture`): phrases appear in a `cat` pane while the audio plays; on a real Claude Code pane in the isolated tmux, the replacement leaves only the cleaned text, also while Claude Code works, and Escape keeps the typed phrases; check hold and tap modes and a phone-sized viewport. Record what was checked here.
  - Setup: the isolated hub of 4.7 with a stand-in llama-server that answers every cleanup with a fixed cleaned sentence after a second, the panel on Vite, and headless Chrome whose fake microphone plays a 14.7 s Spanish WAV (one sentence, a 1.5 s pause, the sentence again).
  - Fake Claude Code (🤖), tap mode, desktop width: the first phrase showed in the pane at about 7 s and the second at about 14 s, both while recording; on the second tap the 🎤 showed the ring, the hub typed the cut last phrase, cleaned once (`3 frases, 21.1 s de audio, limpio`) and the line held only the cleaned text; the 🎤 came back.
  - A `cat` pane (a terminal): the phrases stayed as heard, the panel said «El panel no es Claude Code listo para recibirlo: va tal y como se oyó» (`sin limpiar (pane)`).
  - «✕» halfway through the second phrase: the first phrase stayed, the second was not typed, no cleanup was asked, no toast.
  - Real Claude Code 2.1.346 waiting (🤖, marked by the kit) with «texto previo mío» already in its box: the box ended with only the cleaned text, wrapped over two lines.
  - Real Claude Code running `! sleep 40` (marked 🔨 by hand: the kit does not mark bash mode): the box was replaced and the command went on running, not interrupted. Afterwards that command's output started a Claude turn of its own, which only asked a question; nothing was submitted by the dictation («Enviar al terminar» was off), and the pane was closed.
  - Hold mode on a 390×844 viewport: held 9.5 s, the clock read ● 0:03 and ● 0:09 and the first phrase was typed before the release; on release «Terminando el dictado» (the ring), then 🎤 and the cleaned text. Ajustes › Dictado's new texts read well at that width.
- [x] 5.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.

## 6. Fixes from the review before the pull request

- [x] 6.1 Write failing tests in `server/src/live-dictation.test.ts`: a pane killed after the first phrase makes the next one end the dictation with `{ t: 'error' }`, with no unhandled rejection, and nothing more is typed, cleaned or sent on `stop`; a transcription that throws does the same. Add tests of `openDictation()` with a fake socket (an `EventEmitter` with `readyState`, `OPEN`, `send` and `close`, the true boundary): a socket closed before `stop` drops the phrase being transcribed and sends no cleanup or Enter; a binary frame at an odd byte offset reaches the segmenter as the right samples; `stop` sends `done` and then closes; `cancel` and an `error` close it. Verify they fail.
- [x] 6.2 In `server/src/live-dictation.ts`, catch each step of the phrase chain: on a failure, stop the session as a discard, send `{ t: 'error', error: 'No se pudo escribir en <máquina>: <motivo>' }` once, and have `openDictation()` close the socket after an `error` (D4); verify 6.1 passes.
- [x] 6.3 Write failing tests for `boxHoldsAttachment()` in `server/src/dictation.test.ts` (a marker between the last two `─` lines counts; one above them, in the conversation, does not; with fewer than two such lines the whole screen counts; `[Image #n]` and `[Pasted text #n +m lines]`; plain text with `#` does not), and in `server/src/paste.test.ts` for `finishDictation()`: a fake Claude Code pane 🤖 showing `[Pasted text #1 +30 lines]` is not emptied and the result says `attachment`. Verify they fail.
- [x] 6.4 Implement `boxHoldsAttachment()` in `shared/dictation.ts`, the screen read and the refusal in `finishDictation()`, `'attachment'` in `DictateFallback` and its toast in `web/src/dictation.ts` (D2, D5, D7); verify 6.3 passes and `pnpm --filter web typecheck`.
- [x] 6.5 In `web/src/dictation.ts`, after each wait of `startDictation()`, stop and close the microphone and the audio graph when the dictation's socket is no longer the current one, and call `resume()` on the `AudioContext` right after creating it (D3, D7). Verify with `pnpm --filter web typecheck` and by hand in a headless Chrome against an isolated hub, with `getUserMedia` delayed by a second and a pane that no longer exists: the error shows and the 🎤 comes back, with no clock or ring.
  - `pnpm --filter web typecheck`: clean. Headless Chrome against the isolated hub, hold mode, `getUserMedia` delayed by 1.5 s: with the dictation's socket rewritten to pane `%999`, the hub answered «El panel ya no existe»; before the fix the clock started (● 0:02) and on release the 🎤 stayed on the ring with no way out; with it, the 🎤 never showed the clock, the microphone track was `ended` once it opened, and the 🎤 came back. With the hub stopped 0.3 s after the press, «Se ha cortado el dictado» and the same outcome. `resume()` on a real phone is still to check (Safari on iOS, Chrome on Android).
- [x] 6.6 Update the attachment rule in `docs/dev-standards/server-standards.md`, the texts of Ajustes › Dictado in `web/src/components/Settings.tsx` and of `README.md` that say the whole box is emptied, and the changelog entry, so they say a box with an attachment is not emptied.
- [x] 6.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 7. Fixes from the first review of the pull request

- [x] 7.1 Write a failing test in `server/src/live-dictation.test.ts`: a dictation to a fake Claude Code pane 🤖 with «Limpieza» and «Enviar al terminar» on, stopped, and discarded while the cleanup model answers, leaves the phrases as typed, with no replacement and no Enter, and tells the panel nothing more. Verify it fails.
- [x] 7.2 In `LiveDictation`, check the discard flag again once the cleanup returns and before `finishDictation()`, and send nothing when it is set (D4); verify 7.1 passes.
- [x] 7.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
  - `pnpm --filter server test`: 988 pass, 0 fail; `pnpm --filter server typecheck` and `pnpm --filter web typecheck`: clean. Rerun after groups 6 and 7: 999 pass, 0 fail; both typechecks clean.
- [x] 8.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries` (the branch changes `server/**`, `web/**` and `shared/**`); verify they pass, and report any `ka scope` says does not apply.
  - `ka scope`: all three apply. `ka features-check`: passes, with 3 sections pending for step 7. `ka docs-check`: no dead reference. `pnpm boundaries`: no dependency violations (exit 0), with dependency-cruiser's warning that it does not support the installed TypeScript 7.0 and may miss TypeScript-only imports (not from this change).

## 9. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: `server-standards.md` (the dictation socket in the list of modules that handle sockets, the text typed for the owner through `finishDictation()` and the end-of-dictation Enter instead of `typeDictation()`), `web-standards.md` (`shared/dictation.ts` now also holds `Downsampler`, `takesCleanText()`, `clearKeys()`), and the dictation section of `README.md` (text appears while talking, cleanup replaces it at the end on Claude Code, the VAD model download).
  - `docs/dev-standards/server-standards.md`: «Structure» (every websocket endpoint, `/ws/dictate` included), «Conventions» (`finishDictation()` in place of `typeDictation()`; text deleted from a pane only on `takesCleanText()` panes with `clearKeys()`, never Ctrl+C or Escape; `live-dictation.ts` among the modules that handle sockets).
  - `docs/dev-standards/web-standards.md`: «Structure» (`dictation-worklet.js` in `web/public/`), «Testing» (`shared/dictation.ts` holds the `Downsampler`).
  - `README.md`: the dictation bullet and «Extra: dictado» (phrases while talking, the cleanup replaces on Claude Code, Silero VAD).
- [x] 9.2 Add the changelog entry with `/ka:changelog` (user-visible flow and a removed endpoint).
  - `changelogs/unreleased/20261213T221358882-feature-184-dictado-en-vivo-escribir-cada-frase.json`: `changed`, scope `web`, Issue #184.
- [x] 9.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Outcome: every ADDED and MODIFIED requirement maps to code and tests (`server/src/live-dictation.ts`, `server/src/paste.ts` `finishDictation()`, `shared/dictation.ts`, `web/src/dictation.ts`; tests in `live-dictation.test.ts`, `paste.test.ts`, `dictation.test.ts`; the panel's side checked by hand in 5.3). Fixed through the artifacts: design D4 now states the hub's five-minute audio limit. Left as is: the 20-second cut of a phrase without a pause («Long phrase without a pause») rests on the VAD's `maxSpeechDuration`, which only the native model runs; no automated test covers it, and the manual check used pauses of 1.5 s.
- [x] 10.2 Run `/ka:adversarial-review live-dictation`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Round recorded (`--source pre-pr`): 1 CRITICAL, 3 REQUIRED, 2 QUESTION, 1 SUGGESTION. The owner's answers escalated both questions (no emptying a box with an attachment; add `resume()`, a real phone still to check). All six blockers fixed through the artifacts in group 6 (commit `a31e118`); R1-07 waits for the evaluator.
- [x] 10.3 Open the pull request with `/ka:commit --pr`: PR #185.
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, `a4eacad`): no blocker; its question (a cut during the cleanup) became R2-01 on the owner's answer and was fixed in group 7. Round 2 (incremental, `73ac5da`): no blocker. `ka review-rounds gate` passed on `73ac5da`. Suggestions R1-07 (3) and R3-01 (4) scored below 5 by `ka-evaluator`: dropped.

## 11. Feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features live-dictation` for the «Dictado» and «Botón de dictado» sections of `docs/FEATURES.md`.
  - Rewritten: «Un anillo mientras se transcribe», «Tocar y volver a tocar», «Enviar al terminar». Added under «Dictado»: «Las frases aparecen mientras hablas», «La limpieza sustituye lo dictado al terminar», «Una caja con un adjunto no se vacía», «Si una frase no se puede escribir», «Descartar deja lo que ya se escribió».
- [x] 11.2 Run `ka features-check --strict`; verify the exit code is 0.
  - Exit code 0: 328 sections verified.
- [x] 11.3 Commit it with `/ka:commit`.
  - Commit `6958b2e`.

## 12. E2E pipeline
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply.
  - Does not apply: `ka scope` reports «the project has no E2E suite».

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at b09b823: deployed on the owner's yes, `deploy` run 49174850294 succeeded; before the trial the hub ran `v1.42.1`.
- [x] 13.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner tried it on the hub and approved it in the chat: «funciona bien».

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.
  - Exit code 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #184 and the worktree removal.
