# Design

## Context

Today (see proposal.md, «Why»):

- `web/src/dictation.ts` records with `MediaRecorder`, and on stop decodes the whole recording to 16 kHz mono PCM with an `OfflineAudioContext` (`toPcm`) and posts it to `POST /api/dictate`.
- The route in `server/src/index.ts` transcribes it with `Dictation.transcribe()` (Parakeet through sherpa-onnx's `OfflineRecognizer`), cleans it with `Dictation.clean()` when «Limpieza» is on and it holds at least `CLEANUP_MIN_WORDS` (4) words, and types it with `typeDictation()` of `paste.ts`, which adds a trailing space or an Enter (`dictationSubmits()` of `shared/dictation.ts`).
- The 🎤 (`web/src/components/Mic.tsx`) reads the `dictating` signal: `recording` (red clock) and `sending` (ring).

Constraints:

- The hub runs on a CPU. Parakeet transcribes a few seconds of speech in well under a second; the cleanup model takes 4 to 6 s per sentence.
- `sherpa-onnx-node` 2.0.1, already pinned, ships a voice activity detector (`Vad`, Silero or Ten models) next to the recognizer.
- The panel draws nothing over Claude Code's input box (web standards): text goes to the pane as keys and pastes.
- Claude Code's input box, checked on Claude Code 2.1.346 in an isolated tmux: Ctrl+U deletes one visual line backwards from the cursor and Backspace at the start of a line joins it to the previous one; both work while Claude Code works and do not interrupt it. Ctrl+C and Esc Esc empty the box only while Claude Code waits: while it works they interrupt it, and Ctrl+C on an empty box arms Claude Code's exit.
- On the same version, the input box is drawn between the last two lines of the screen made only of `─`, and an attachment shows in it as a marker: a long paste as `[Pasted text #1 +30 lines]`, an image as `[Image #1]`. Ctrl+U deletes a marker like any other text.

## Goals / Non-Goals

**Goals:**

- Phrases in the pane while the owner talks, with the same speech model and the same CPU budget per second of audio.
- One cleanup per dictation, on the whole transcript, so self-corrections across a pause still work.
- No key that can interrupt Claude Code or accept one of its dialogs.

**Non-Goals:**

- Recognising partial words before a pause.
- Reading Claude Code's input box from the screen to decide what to delete. It is read only to refuse the replacement when it holds an attachment (D5).

## Decisions

### D1. Phrases are cut at pauses by Silero VAD and transcribed by the same Parakeet

**Context.** Word-by-word text needs a streaming recognizer (`OnlineRecognizer`); the ones sherpa-onnx publishes for Spanish are smaller models that recognise it worse than Parakeet, and the owner chose Parakeet for its quality.

**Decision.** Each dictation gets its own `Vad` on the Silero model, with `threshold` 0.5, `minSilenceDuration` 0.5 s, `minSpeechDuration` 0.25 s, `maxSpeechDuration` 20 s and `windowSize` 512. Every segment the VAD pops is transcribed by the shared `OfflineRecognizer` and typed. On stop, `flush()` pops the phrase in progress.

The model is `silero_vad.onnx` from the Hugging Face repository `csukuangfj/vad` at revision `fba88cd2e921609e7675c3aaf51e0b9b295da4bc` (1,807,522 bytes), downloaded into `dataDir/models/silero-vad/` by the same `load()` that downloads Parakeet, with the same scratch-folder rename. A hub that already has Parakeet downloads only the VAD model the first time it loads after the upgrade.

**Consequences.** A pause shorter than half a second does not cut; a longer one inside a sentence cuts it, and Parakeet may punctuate each half as its own sentence. The cleanup at the end fixes that when it is on. The silence and speech thresholds are constants of `dictation.ts`, not settings.

### D2. The audio travels over a websocket of its own, `/ws/dictate`

**Context.** The audio has to reach the hub while the owner talks, and the hub has to tell the panel when a phrase was typed and how the dictation ended.

**Decision.** A new endpoint `/ws/dictate?host=<id>&pane=<%n>`, one socket per dictation, authenticated and origin-checked like `/ws/term` (the `onRequest` hook, `bindSession`, `heartbeat.watch`). Binary frames carry 16-bit 16 kHz mono PCM; text frames carry the messages below, declared in `shared/types.ts`:

- `DictateClientMessage`: `{ t: 'stop' }` (end and finish: last phrase, cleanup, Enter), `{ t: 'cancel' }` (discard).
- `DictateServerMessage`: `{ t: 'phrase'; text }` (a phrase was typed), `{ t: 'done'; text; fallback? }` (the dictation ended; `text` is what the pane got last, `''` when nothing was understood), `{ t: 'error'; error }` (Spanish message, then the hub closes).
- `DictateFallback`: `'timeout' | 'error' | 'unavailable' | 'pane' | 'attachment'`, why the text stayed as heard (`'pane'`: the pane did not take the replacement; `'attachment'`: its input box holds an attachment, D5).

The hub refuses with `{ t: 'error' }` and closes when the machine is unknown, the pane id does not match `^%\d+$` or no longer exists, or the dictation is not ready. A socket that closes before `stop` counts as `cancel`. The socket code lives in a new module `server/src/live-dictation.ts`, which joins `terminal.ts` and `heartbeat.ts` as the only modules that handle sockets directly.

**Alternatives.** The app websocket (`hub` in `ws.ts`) carries JSON for every view and would mix binary audio into it. Short `POST`s every few hundred milliseconds cost a request and an authentication each and lose ordering. `MediaRecorder` with a timeslice sends WebM pieces that cannot be decoded on their own, and the hub has no `ffmpeg`.

### D3. The browser captures PCM with an AudioWorklet and downsamples it with shared code

**Context.** `MediaRecorder` gives compressed chunks; the VAD and Parakeet take 16 kHz samples.

**Decision.** An `AudioContext` at the device's own rate, the microphone stream (same constraints as today: mono, echo cancellation, noise suppression) into an `AudioWorkletNode` whose processor, `web/public/dictation-worklet.js` (plain JavaScript, served as is like `sw.js`), posts each block of Float32 samples to the page. The page downsamples them with `Downsampler` of `shared/dictation.ts` (averaging over each output sample's span, so it also filters what 16 kHz cannot hold, and carrying the remainder between blocks) and sends a binary frame every 100 ms. Audio captured before the socket opens is queued and sent when it opens. The page calls `resume()` on the `AudioContext` right after creating it, without waiting for it: a browser that creates it suspended outside a tap (Safari on iOS, Chrome on Android without a recent tap) would otherwise run no worklet and send no audio.

**Alternatives.** `new AudioContext({ sampleRate: 16000 })` would resample in the browser, but Firefox refuses to connect a microphone stream to a context at another rate. A `ScriptProcessorNode` is deprecated and runs on the main thread.

**Consequences.** `Downsampler` is pure and tested from `server/src/dictation.test.ts`; the worklet holds no logic to test.

### D4. One session per socket types its phrases in order

`LiveDictation` (in `live-dictation.ts`) holds the socket's `Vad`, the transcript so far and one promise chain: each popped segment is transcribed and typed with `pasteIntoPane(exec, pane, text + ' ', { submit: false })` after the previous one, so phrases never overtake each other even when one takes longer to transcribe. After each phrase it sends `{ t: 'phrase' }`. An empty transcription types nothing.

The session takes at most five minutes of audio and ignores what comes after, so a panel that never stops cannot grow the transcript past what the cleanup's token limit holds; the panel stops by itself at 4.5 minutes (D7).

A step that fails (the paste, because the pane closed or the machine stopped answering; the transcription, because the dictation was turned off meanwhile) does not leave the chain rejected: the session stops as a discard would, sends `{ t: 'error' }` with the reason, and the socket closes. A rejected promise that nothing awaits ends the hub's process in Node 22.

`cancel` (or the socket closing) sets a flag that every step of the chain checks before typing: what is already typed stays, nothing more is typed, and neither cleanup nor Enter follows. `stop` flushes the VAD, waits for the chain and then ends the dictation as D5 says. The flag is checked again once the cleanup returns, right before the box is touched: a socket that closed while the hub cleaned (the panel has already said the dictation was cut) leaves the phrases as typed, with no replacement and no Enter.

### D5. At the end, the hub cleans once and replaces the box only on a pane that takes it

After the last phrase, with «Limpieza» on, the transcript at least `CLEANUP_MIN_WORDS` long and a cleanup model configured, the hub runs `Dictation.clean()` on the whole transcript, with the screen words and the time limit of today. Then it refreshes the machine (`host.refresh()`) and reads the pane once, for both decisions below:

- `takesCleanText(pane)` of `shared/dictation.ts`: the pane runs Claude Code (`runsClaudeCode`), is not in copy mode, and its kit state is `busy` (🔨), `claude` (🤖) or `done` (✅). `question` (🙋), `attention` (💬), no state, or a failed poll (no pane) do not take it.
- `dictationSubmits()` as today, on the final text.

When the cleanup succeeded and the pane takes it, the hub reads the screen (`capture-pane`) and `boxHoldsAttachment(screen)` of `shared/dictation.ts` looks for `[Image #n]` or `[Pasted text #n` between the last two lines made only of `─`. A screen with fewer than two such lines counts whole, so a box the hub cannot find is never emptied over a marker it can see. With an attachment, nothing is sent and the result carries `fallback: 'attachment'`.

When the cleanup succeeded, the pane takes it and its box holds no attachment, `finishDictation()` of `paste.ts` sends the keys of D6 in one `send-keys` call and pastes the cleaned text with `pasteIntoPane(..., { submit })`. When the cleanup succeeded and the pane does not take it, nothing is sent and the result carries `fallback: 'pane'`. When the cleanup failed or timed out, `fallback` says why, as today. In every case where the raw phrases stay, an Enter is sent on its own, after the same pause `pasteIntoPane` uses, when `dictationSubmits()` allows it.

**Consequences.** With «Enviar al terminar» on and the raw phrases kept, the submitted prompt ends with the last phrase's space; Claude Code receives it as typed. The spec drops «without the trailing space» for that reason.

### D6. The box is emptied with Ctrl+U and Backspace pairs, as many as the box may hold

**Context.** The owner wants the whole box emptied, including text typed before the dictation, without interrupting Claude Code (see Context for what each key does).

**Decision.** `clearKeys(typed, width)` of `shared/dictation.ts` returns the `send-keys` arguments: pairs of `C-u` and `BSpace`, one pair per visual line the dictated text can take at the pane's width (`ceil(chars / max(width - 4, 10))` plus its new lines), plus 50 pairs for what was in the box before, capped at 400 pairs. Extra pairs on an empty box do nothing: Ctrl+U deletes nothing and Backspace has nothing to join.

**Alternatives.** Ctrl+C or Esc Esc interrupt a working Claude Code. One Backspace per character typed keeps the text from before the dictation, which the owner chose to lose, and breaks when the cursor moved. Reading the box from `capture-pane` to count lines depends on how Claude Code draws it.

**Consequences.** More than 50 visual lines in the box before the dictation leave its start in place, ahead of the cleaned text. Text after the cursor stays. Claude Code in its vim mode, in normal mode, takes the keys as motions; the owner who uses it gets the cleaned text after a partly emptied box.

### D7. The panel keeps its phases and maps the new messages to today's toasts

`dictating` keeps `recording` and `sending`. Starting opens the socket and the microphone in parallel; a failure of either ends the dictation with an error toast. When the hub refuses or the socket closes while the microphone is still opening, the dictation has already ended: once the microphone opens, the page sees that its socket is gone, closes the microphone and the audio graph, and does not start recording. `stop` sends `{ t: 'stop' }` and goes to `sending` (the ring) until `done`, `error` or the socket closing. Discarding sends `{ t: 'cancel' }` and closes, without the ring. `done` with `text: ''` shows «No se ha entendido nada»; a `fallback` shows the toast of today, plus `'pane'`: «El panel no es Claude Code listo para recibirlo: va tal y como se oyó», and `'attachment'`: «La caja de Claude Code tiene un adjunto: va tal y como se oyó». A socket closed by the network while recording shows «Se ha cortado el dictado». The recording still stops by itself after 4.5 minutes, so the cleanup's prompt stays within its token limit.

Removed: `POST /api/dictate`, `DICTATE_MAX`, `DictateResult`, `typeDictation()` (its Enter rule moves to D5), `toPcm()`, `MediaRecorder` and the `MIN_SECONDS` check (the VAD's `minSpeechDuration` replaces it).

### D8. The full flow

1. The panel opens `/ws/dictate?host=<id>&pane=<%n>` and the microphone at once. The hub checks the machine, the pane and that the dictation is ready, or answers `{ t: 'error' }` and closes.
2. The worklet posts Float32 blocks; the page downsamples them and sends a binary frame of 16 kHz PCM every 100 ms.
3. The hub feeds each frame to the session's `Vad`. Each segment it pops is transcribed by Parakeet and pasted into the pane on the machine (`load-buffer`, `paste-buffer -p`) followed by a space; the hub answers `{ t: 'phrase' }`.
4. The panel sends `{ t: 'stop' }`. The hub flushes the VAD, types the last phrase, and with «Limpieza» on cleans the transcript with llama-server.
5. The hub polls the machine (`list-panes`) and reads the pane. When it takes the clean text, it sends `send-keys` with the Ctrl+U and Backspace pairs, pastes the clean text and, when `dictationSubmits()` allows it, Enter. Otherwise it only sends that Enter when allowed.
6. The hub answers `{ t: 'done', text, fallback? }` and closes; the panel shows the 🎤 again and its toast, if any.

### D9. Wiring and bootstrap change

The new route is registered in `index.ts`. A boot smoke test (start the hub, wait for its ready line, stop it) is part of the tasks, together with a manual end-to-end check against an isolated hub.

## Risks / Trade-offs

- [Claude Code changes what Ctrl+U or Backspace do] → The cleaned text lands after a partly emptied box, visible to the owner. The manual check on a real Claude Code is part of the tasks; the version checked is written in Context.
- [A permission shows before the kit marks it, while Claude Code works] → The keys and the paste go to the dialog. Ctrl+U and Backspace select nothing in it, and the paste reaches it today already; Enter is never sent while working.
- [The hub transcribes slower than the owner talks] → Phrases queue and arrive late, in order; the ring waits for the queue after stop.
- [A short pause cuts a sentence in two] → Without cleanup the two halves stay as Parakeet wrote them. `minSilenceDuration` is a constant to tune.
- [The owner types in the box while dictating] → The replacement deletes it too, by the owner's choice.
- [Claude Code draws its box or its markers differently] → `boxHoldsAttachment()` reads the whole screen when it finds no box, so it refuses more often rather than deleting a marker it can see. A marker it does not recognise is deleted with the box; Ctrl+Y in Claude Code brings it back.

## Migration Plan

Deploy as usual (a release). On its first load the hub downloads the VAD model (about 2 MB) and shows the download in Ajustes › Dictado. A panel still on the old build reloads itself through `panelBuild.ts` before it can call the removed route. Rollback: deploy the previous release; the downloaded VAD model is left unused.
