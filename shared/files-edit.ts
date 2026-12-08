// The checks of the panel's changes to a machine's files (file-editing), kept pure so the
// panel and the hub apply the same rules and server/src/files-edit.test.ts runs them.

/**
 * The name «Nuevo fichero» creates, from what the owner typed: a path inside the folder
 * (the project's, or the one the explorer shows), `./` and repeated `/` tidied. An empty
 * name, an absolute or `~` path, a name ending in `/` and any `.` or `..` part are refused,
 * with the reason to show.
 */
export function newFileName(typed: string): { name: string } | { error: string } {
  const raw = typed.trim();
  if (!raw) return { error: 'Escribe el nombre del fichero' };
  if (raw.startsWith('/') || raw.startsWith('~')) return { error: 'Escribe una ruta dentro de la carpeta, no una ruta completa' };
  if (raw.endsWith('/')) return { error: 'Falta el nombre del fichero después de la última /' };
  const parts = raw.split('/').filter((p, i) => p !== '' && !(p === '.' && i === 0));
  if (!parts.length || parts.some((p) => p === '.' || p === '..')) return { error: 'La ruta no puede tener partes «.» ni «..»' };
  return { name: parts.join('/') };
}

/**
 * The `Path=` of a freedesktop `.trashinfo`: the file's absolute path with each part
 * percent-encoded as a URL path, its slashes kept.
 */
export function trashInfoPath(abs: string): string {
  return abs
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
}

/** How a text file's lines end, and whether it starts with a UTF-8 byte order mark. */
export interface TextForm {
  eol: '\n' | '\r\n' | '\r';
  bom: boolean;
}

/**
 * The one line ending of a text (`\n` when it has none) and its byte order mark, with its body
 * (the text without the mark), or `eol: null` when its lines end in more than one way: an editor
 * splits on any ending and joins with one, so only a text with a single ending is saved as read.
 */
export function textForm(text: string): (TextForm & { body: string }) | { eol: null; bom: boolean; body: string } {
  const bom = text.startsWith('\uFEFF');
  const body = bom ? text.slice(1) : text;
  const crlf = (body.match(/\r\n/g) ?? []).length;
  const lf = (body.match(/\n/g) ?? []).length - crlf;
  const cr = (body.match(/\r/g) ?? []).length - crlf;
  const kinds: TextForm['eol'][] = [];
  if (crlf) kinds.push('\r\n');
  if (lf) kinds.push('\n');
  if (cr) kinds.push('\r');
  if (kinds.length > 1) return { eol: null, bom, body };
  return { eol: kinds[0] ?? '\n', bom, body };
}

/**
 * The text to save: an editor's body with every line ending, typed or pasted, turned into
 * `form.eol`, and its mark back.
 */
export function withForm(body: string, form: TextForm): string {
  const text = body.replace(/\r\n|\r|\n/g, form.eol);
  return form.bom ? `\uFEFF${text}` : text;
}
