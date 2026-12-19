// Text typed into a shell of a pane (zsh or bash), as one word: what the hub types to launch
// an agent and what the panel copies to resume one. Plain functions: imported by web and server.

/** A path as typed in a shell: quoted only when it needs it. */
export function shellPath(path: string): string {
  return /^[\w@%+=:,./~-]+$/.test(path) ? path : `'${path.replace(/'/g, `'\\''`)}'`;
}

/**
 * One word for the shell (zsh or bash) with the text as is: single quotes, or $'…' when
 * it has new lines or other control characters, which single quotes would send as keys.
 */
export function shellWord(text: string): string {
  if (!/[\x00-\x1f\x7f]/.test(text)) return `'${text.replace(/'/g, `'\\''`)}'`;
  const esc = text.replace(/[\\'\x00-\x1f\x7f]/g, (c) => {
    if (c === '\\' || c === "'") return `\\${c}`;
    if (c === '\n') return '\\n';
    if (c === '\t') return '\\t';
    if (c === '\r') return '\\r';
    return `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`;
  });
  return `$'${esc}'`;
}
