// Stands for the hub in the test of speech-worker.ts: it forks the real voice process, has it load a
// model that is not there, prints its pid and what it answered, and waits to be killed. The voice
// process gets a timer that never ends, as the native threads of a model at work would keep it alive
// once the channel closes: only its own `disconnect` handler can end it then.

import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const worker = fileURLToPath(new URL('../speech-worker.ts', import.meta.url));
const busy = 'data:text/javascript,setInterval(() => {}, 1000)';
const child = fork(worker, [], { serialization: 'advanced', execArgv: [...process.execArgv, '--import', busy] });
const missing = '/nonexistent/model';
child.send({ t: 'load', encoder: missing, decoder: missing, joiner: missing, tokens: missing, vad: missing, threads: 1 });
child.once('message', (answer) => console.log(JSON.stringify({ pid: child.pid, answer })));
