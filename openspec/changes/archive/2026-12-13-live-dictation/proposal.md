# Proposal

GitHub issue: [Issue #184](https://github.com/SantiagoSchez/tmux-web-bridge/issues/184).

## Why

A dictation shows nothing until the owner stops talking: the browser records the whole of it, sends it to the hub, and the hub transcribes and cleans it in one go. In a long dictation the owner cannot see whether what they say is being understood until the end, and then waits for the whole transcription and the cleanup at once.

## What Changes

- **Live phrases.** While the owner talks, the browser streams the microphone to the hub as 16 kHz PCM over a websocket of its own. The hub cuts the audio at each pause with a voice activity detector (Silero VAD, part of `sherpa-onnx-node`), transcribes each phrase with the same Parakeet model, and types it into the pane followed by a space as soon as it is ready. Phrase by phrase, not word by word: word-by-word recognition needs a streaming model, and the streaming models sherpa-onnx offers for Spanish recognise it worse than Parakeet.
- **Cleanup at the end.** With «Limpieza» on, when the dictation ends the hub cleans the whole transcript with the local model (same time limit and fallbacks as today), empties Claude Code's input box and types the cleaned text in its place. The box is emptied with Ctrl+U and Backspace from the cursor, which does not interrupt Claude Code while it works. The whole box goes, including what the owner typed before dictating (the owner's choice).
- **Only where it is safe.** The replacement happens only on a pane that, read right before, runs Claude Code, is not in copy mode and does not ask a permission (💬) or a question (🙋); working (🔨), waiting (🤖) and finished (✅) all qualify. Elsewhere (a shell, an editor, a pane without the kit) the text stays as heard and the panel says so.
- **Discarding only stops.** Escape, «✕» or sliding off the 🎤 stop the recording and drop the phrase in progress; the phrases already typed stay.
- **«Enviar al terminar»** presses Enter after the dictation's last text, with today's conditions.
- **BREAKING (internal)**: `POST /api/dictate` and its `DictateResult` are removed, replaced by the websocket `/ws/dictate`. The panel and the hub ship together, and no other client calls it.
- The 🎤's ring now covers the last phrase and the cleanup, after the recording stops.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dictation`: phrases typed while the owner talks; the cleanup replaces the typed text at the end on Claude Code only; discarding keeps what was typed; Enter after the last text.
- `dictation-button`: the ring lasts from the end of the recording until the hub ends the dictation (last phrase typed and cleanup done).

## Impact

- Layers: `server` (`server/src/dictation.ts`, a new socket module for the dictation, `server/src/index.ts`, `server/src/paste.ts`, `shared/dictation.ts`, `shared/types.ts`) and `web` (`web/src/dictation.ts`, `web/src/components/Mic.tsx`, a new audio worklet under `web/public/`). No `host-kit` or `browser-extension` change.
- Contracts: a new websocket endpoint `/ws/dictate` with its messages in `shared/types.ts`; `POST /api/dictate` and `DictateResult` removed. No new environment variable, no `config.yaml` option, no stored data change.
- External services: the Silero VAD model (about 2 MB) is downloaded once into `dataDir/models`, like Parakeet. The local cleanup model (llama-server) is called as today, once per dictation.
- Dependencies: none new; `sherpa-onnx-node` already ships the VAD.

## Non-goals

- Word-by-word text while talking, or a different speech model.
- Cleaning each phrase as it is typed.
- Replacing the text in a shell, an editor or any program other than Claude Code.
- Erasing the typed phrases when a dictation is discarded.
- Keeping the old whole-recording flow as an option.
