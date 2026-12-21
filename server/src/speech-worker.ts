// The voice process, forked by speech-process.ts: the only module that loads sherpa-onnx, so the
// model's memory is never in the hub's process. It holds Parakeet (speech to text) and, for each
// dictation, a Silero detector that cuts the audio into phrases. It ends as soon as it loses the hub;
// run without a channel, it just exits.

import { DICTATION_RATE } from '../../shared/dictation.js';
import type { FromSpeech, SpeechLoad, ToSpeech } from './speech-process.js';
import { SpeechSessions, windowedSegmenter, type Vad } from './speech-sessions.js';

/**
 * How the VAD cuts: half a second of silence ends a phrase, a sound shorter than a quarter of a
 * second is not one, and a phrase with no pause is cut after 20 seconds. It reads 512 samples at a time.
 */
const VAD_CONFIG = { threshold: 0.5, minSilenceDuration: 0.5, minSpeechDuration: 0.25, maxSpeechDuration: 20, windowSize: 512 };

/** The bits of sherpa-onnx-node used here (it ships no types). */
interface Recognizer {
  createStream(): { acceptWaveform(w: { sampleRate: number; samples: Float32Array }): void };
  decodeAsync(stream: ReturnType<Recognizer['createStream']>): Promise<{ text: string }>;
}
interface Sherpa {
  OfflineRecognizer: { createAsync(config: object): Promise<Recognizer> };
  Vad: new (config: object, bufferSizeInSeconds: number) => Vad;
}

let sessions: SpeechSessions | null = null;

function send(msg: FromSpeech): void {
  if (process.connected) process.send?.(msg, undefined, undefined, () => {});
}

async function load({ encoder, decoder, joiner, tokens, vad, threads }: SpeechLoad): Promise<void> {
  try {
    // Imported here, so a native library that is missing is a `failed` with its reason.
    const sherpa = (await import('sherpa-onnx-node')).default as Sherpa;
    const recognizer = await sherpa.OfflineRecognizer.createAsync({
      featConfig: { sampleRate: DICTATION_RATE, featureDim: 80 },
      modelConfig: {
        transducer: { encoder, decoder, joiner },
        tokens,
        modelType: 'nemo_transducer',
        numThreads: threads,
        provider: 'cpu',
        debug: 0,
      },
    });
    sessions = new SpeechSessions(
      {
        createSegmenter: () =>
          windowedSegmenter(
            new sherpa.Vad(
              { sileroVad: { model: vad, ...VAD_CONFIG }, sampleRate: DICTATION_RATE, numThreads: 1, provider: 'cpu', debug: 0 },
              VAD_CONFIG.maxSpeechDuration + 10,
            ),
            VAD_CONFIG.windowSize,
          ),
        async transcribe(samples) {
          const stream = recognizer.createStream();
          stream.acceptWaveform({ sampleRate: DICTATION_RATE, samples });
          return (await recognizer.decodeAsync(stream)).text;
        },
      },
      send,
    );
    send({ t: 'ready' });
  } catch (err) {
    send({ t: 'failed', error: (err as Error).message });
  }
}

// SIGKILL: it holds nothing to save, and in the middle of a load or of a transcription an exit takes over a second.
process.on('disconnect', () => process.kill(process.pid, 'SIGKILL'));
process.on('message', (msg: ToSpeech) => {
  switch (msg?.t) {
    case 'load':
      void load(msg);
      break;
    case 'open':
      sessions?.open(msg.id);
      break;
    case 'audio':
      sessions?.audio(msg.id, msg.pcm);
      break;
    case 'stop':
      sessions?.stop(msg.id);
      break;
    case 'close':
      sessions?.close(msg.id);
      break;
  }
});
