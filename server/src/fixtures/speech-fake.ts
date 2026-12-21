// A voice process without any model, for the tests of speech-process.ts: it speaks the same protocol.
// Beside the tokens file it is loaded with, it notes its pid in speech-fake.log on every `load`, and
// reads in speech-fake.mode how to answer it: `die`, `failed`, `silent` (it stays loading) or, without
// the file, `ready`. An audio block is answered with a phrase naming its first sample, or with an error
// for its session when that sample is -1; `stop` with one more phrase and `ended`.

import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ToSpeech } from '../speech-process.js';

const send = (msg: unknown) => {
  if (process.connected) process.send?.(msg, undefined, undefined, () => {});
};

process.on('disconnect', () => process.kill(process.pid, 'SIGKILL'));
process.on('message', (msg: ToSpeech) => {
  switch (msg.t) {
    case 'load': {
      const dir = dirname(msg.tokens);
      appendFileSync(join(dir, 'speech-fake.log'), `${process.pid}\n`);
      const file = join(dir, 'speech-fake.mode');
      const mode = existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
      if (mode === 'die') process.kill(process.pid, 'SIGKILL');
      else if (mode === 'failed') send({ t: 'failed', error: 'el modelo está dañado' });
      else if (mode !== 'silent') {
        // What the hub has to ignore: tsx's loader, under `tsx watch`, sends its own through this channel.
        for (const noise of [null, 'ruido', { type: 'dependency' }, { t: 'otro' }, { t: 'phrase' }, { t: 'failed' }]) send(noise);
        send({ t: 'ready' });
      }
      break;
    }
    case 'audio':
      if (msg.pcm[0] === -1) send({ t: 'error', id: msg.id, error: 'no se pudo transcribir' });
      else send({ t: 'phrase', id: msg.id, text: `oído ${msg.pcm[0]}` });
      break;
    case 'stop':
      setTimeout(() => {
        send({ t: 'phrase', id: msg.id, text: 'lo último' });
        send({ t: 'ended', id: msg.id });
      }, 30);
      break;
  }
});
