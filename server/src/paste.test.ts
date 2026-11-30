import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Config } from './config.js';
import { TmuxExec } from './exec.js';
import { pasteIntoPane } from './paste.js';

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-paste-') : '';
let exec: TmuxExec;

before(() => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  exec = new TmuxExec({ id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] }, {} as Config);
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

/** A new pane running `cat`: what is typed shows once (the terminal's echo), and a submitted line shows again (cat's copy). */
async function catPane(name: string): Promise<string> {
  return (await exec.run(['new-session', '-d', '-P', '-F', '#{pane_id}', '-s', name, '-x', '80', '-y', '10', 'cat'])).trim();
}

/** The pane's screen once it shows `text` `times` times, or as it is after two seconds. */
async function screenWith(pane: string, text: string, times: number): Promise<string> {
  let screen = '';
  for (let i = 0; i < 40; i++) {
    screen = await exec.run(['capture-pane', '-p', '-t', pane]);
    if (screen.split(text).length - 1 >= times) return screen;
    await new Promise((r) => setTimeout(r, 50));
  }
  return screen;
}

const count = (screen: string, text: string) => screen.split(text).length - 1;

test('a pasted text with submit is sent with Enter: the app gets the line', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('enviar');
  await pasteIntoPane(exec, pane, 'revisa los tests', { submit: true });
  assert.equal(count(await screenWith(pane, 'revisa los tests', 2), 'revisa los tests'), 2);
});

test('a pasted text without submit is only typed: the app gets no line', { skip: !realTmux && 'no tmux here' }, async () => {
  const pane = await catPane('escribir');
  await pasteIntoPane(exec, pane, 'revisa los tests ', { submit: false });
  const screen = await screenWith(pane, 'revisa los tests', 2);
  assert.equal(count(screen, 'revisa los tests'), 1, screen);
});
