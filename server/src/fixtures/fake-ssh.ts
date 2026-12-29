// The ssh a machine's script finds on its PATH in a test: the real one, reading only the configuration
// the test writes (ssh takes ~/.ssh/config from the passwd entry, never from HOME, so -F is what keeps
// the user's own out), and noting each call. Only `ssh -G` is ever run: it opens no connection, but it
// does run the `Match exec` commands of the configuration it reads, so a test writes only its own.

import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { shQuote } from '../exec.js';

export interface FakeSsh {
  /** The folder to put first on the PATH. */
  bin: string;
  /** The arguments of each call so far, one line per call. */
  calls(): string[];
}

/** Writes it under `dir`, with `config` as its ssh_config. */
export function fakeSsh(dir: string, config: string): FakeSsh {
  const bin = join(dir, 'bin');
  const conf = join(dir, 'ssh_config');
  const log = join(dir, 'ssh.log');
  const real = execFileSync('/bin/sh', ['-c', 'command -v ssh'], { encoding: 'utf8' }).trim();
  mkdirSync(bin, { recursive: true });
  writeFileSync(conf, config);
  writeFileSync(join(bin, 'ssh'), `#!/bin/sh\necho "$*" >> ${shQuote(log)}\nexec ${shQuote(real)} -F ${shQuote(conf)} "$@"\n`);
  chmodSync(join(bin, 'ssh'), 0o755);
  return { bin, calls: () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : []) };
}

/**
 * The block of an ssh_config whose command for `host` never ends by itself in the time of a test, as a
 * `Match exec` that waits for something. `stop` ends the commands that started, so none stays behind.
 */
export function stuckSsh(dir: string, host: string): { config: string; stop(): void } {
  const pids = join(dir, `${host}.pids`);
  return {
    config: `Match host ${host} exec "echo $$ >> ${pids}; exec sleep 30"\n  HostName github.com\n`,
    stop: () => {
      for (const pid of existsSync(pids) ? readFileSync(pids, 'utf8').split('\n').filter(Boolean) : []) {
        try {
          process.kill(Number(pid));
        } catch {
          // It has ended already.
        }
      }
    },
  };
}
