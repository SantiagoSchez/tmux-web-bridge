// Made-up machines for the tests of the Gemini accounts: the real machine script (gemini-host.ts)
// runs with /bin/sh in a fake HOME, so nothing of this machine's own agy login is at stake. A fake
// Mac is a `uname` that says Darwin and a `security` that keeps one password in ~/kc.

import { execFile, spawn } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TmuxExec } from '../exec.js';

/** agy's token file for `email`, as agy writes it (the fixture of agy-token.json); `n` tells two logins of one email apart. */
export function tokenDoc(email: string, n = 'a', expiry = '2026-12-21T01:00:00.123456789+01:00'): string {
  return `${JSON.stringify(
    { token: { access_token: `ya29.fake-access-${n}`, token_type: 'Bearer', refresh_token: `1//fake-refresh-${n}`, expiry }, auth_method: 'consumer', unified: true, id_token_email: email },
    null,
    2,
  )}\n`;
}

/** Where agy keeps its login on Linux and the marker it also needs, under `home`. */
export const tokenFile = (home: string) => join(home, '.gemini', 'antigravity-cli', 'antigravity-oauth-token-unified');
export const markerFile = (home: string) => join(home, '.gemini', 'antigravity-unified-session');

/** Puts agy's login in `home`, as `agy login` leaves it. */
export function putLogin(home: string, document: string): void {
  mkdirSync(join(home, '.gemini', 'antigravity-cli'), { recursive: true });
  writeFileSync(tokenFile(home), document, { mode: 0o600 });
  writeFileSync(markerFile(home), '', { mode: 0o600 });
}

/**
 * A machine whose scripts run for real with /bin/sh and `home` as HOME. `bin` goes first on a bare PATH (so the real agy of this machine is never found);
 * `tmux` is the machine's tmux command (a stub, or `false`: no server). TMPDIR is `home`/tmp, so the
 * test can see that a script left nothing behind. The shell has the SSH variables, as a hub reaches every machine over SSH.
 */
export function fakeExec(home: string, bin?: string, tmux = 'false'): TmuxExec {
  mkdirSync(join(home, 'tmp'), { recursive: true });
  const env = { ...process.env, HOME: home, USER: 'tester', SSH_CONNECTION: '192.0.2.1 50000 192.0.2.2 22', SSH_CLIENT: '192.0.2.1 50000 22', SSH_TTY: '/dev/pts/9', DBUS_SESSION_BUS_ADDRESS: 'unix:path=/nonexistent/bus', TMPDIR: join(home, 'tmp'), PATH: `${bin ? `${bin}:` : ''}/usr/bin:/bin` };
  return {
    tmuxCommand: tmux,
    // A script that talks with the hub while it runs (agy's login), as TmuxExec.spawnShell starts it.
    spawnShell: (script: string) => {
      const child = spawn('/bin/sh', ['-c', script], { env, stdio: ['pipe', 'pipe', 'pipe'] });
      child.stdin?.on('error', () => {});
      return child;
    },
    shell: (script: string, _timeout?: number, input?: Buffer) =>
      new Promise<string>((resolve, reject) => {
        const child = execFile('/bin/sh', ['-c', script], { env, encoding: 'utf8' }, (err, out, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve(out)));
        // A script that exits before reading its input breaks the pipe: ignored, as exec.ts does.
        child.stdin?.on('error', () => {});
        child.stdin?.end(input ?? '');
      }),
  } as unknown as TmuxExec;
}

/** A program called `name` on `bin`'s PATH, a shell script with `body`. */
export function stub(bin: string, name: string, body: string): void {
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
}

/**
 * A made-up macOS in `dir/bin`: `uname` says Darwin and `security` keeps one password, the item
 * `gemini`/`antigravity`, in ~/kc (any other item is not found, exit 44). It leaves in ~/kc.how how the last
 * write came: `-i` (a line on stdin) or `args`. With `keychain: 'tmux'` it answers only inside the graphical
 * session (TWB_GUI, set by the fake tmux server's `run-shell`) and refuses anyone else as the login Keychain
 * does over SSH (exit 36); with `'none'` there is no tmux server either, and with `'ssh'` it answers anyone.
 * The fake tmux logs its arguments in ~/tmux.log and expands formats in `run-shell`'s command as tmux does
 * (`##` is `#`, `#{…}` and `#<letter>` are replaced).
 */
export function fakeMac(dir: string, keychain: 'ssh' | 'tmux' | 'none', opts: { refuseWrite?: boolean; keychainValue?: string } = {}) {
  const home = join(dir, 'home');
  const bin = join(dir, 'bin');
  mkdirSync(home, { recursive: true });
  stub(bin, 'uname', 'echo Darwin');
  if (opts.keychainValue !== undefined) writeFileSync(join(home, 'kc'), opts.keychainValue);
  const gate = keychain === 'ssh' ? '' : '[ -n "$TWB_GUI" ] || { echo "security: User interaction is not allowed." >&2; exit 36; }\n';
  const item = 'svc=""; acct=""; prev=""; for a in "$@"; do [ "$prev" = -s ] && svc=$a; [ "$prev" = -a ] && acct=$a; prev=$a; done\n';
  const store = opts.refuseWrite ? 'exit 45' : 'printf %s "$1" > "$HOME/kc"';
  const writeStdin = `read -r line; v=$(printf %s "$line" | sed -e 's/.* -w "\\(.*\\)"$/\\1/'); echo i > "$HOME/kc.how"; set -- "$v"; ${store}`;
  const writeArgs = `prev=""; v=""; for a in "$@"; do [ "$prev" = -w ] && v=$a; prev=$a; done; echo args > "$HOME/kc.how"; set -- "$v"; ${store}`;
  stub(
    bin,
    'security',
    `${gate}${item}case "$1" in
  find-generic-password) [ "$svc $acct" = "gemini antigravity" ] && [ -f "$HOME/kc" ] || { echo "security: The specified item could not be found in the keychain." >&2; exit 44; }; cat "$HOME/kc";;
  -i) ${writeStdin};;
  add-generic-password) ${writeArgs};;
  *) exit 1;;
esac`,
  );
  const expand = `sed -e 's/##/@HASH@/g' -e 's/#{[^}]*}/X/g' -e 's/#[A-Za-z]/X/g' -e 's/@HASH@/#/g'`;
  stub(
    bin,
    'tmux',
    keychain === 'none'
      ? 'echo "no server running on /private/tmp/tmux-501/default" >&2; exit 1'
      : `printf "%s\\n" "$*" >> "$HOME/tmux.log"\n[ "$1" = run-shell ] || exit 1\nTWB_GUI=1 exec /bin/sh -c "$(printf %s "$2" | ${expand})"`,
  );
  return { home, bin, exec: fakeExec(home, bin, join(bin, 'tmux')) };
}
