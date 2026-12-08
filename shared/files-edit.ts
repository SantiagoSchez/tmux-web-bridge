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
