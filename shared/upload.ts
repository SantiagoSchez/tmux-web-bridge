// Where the panel's uploads go (POST /api/upload) and how each one is named. Plain functions: imported by web and server.

/** Where the panel uploads files for Claude (POST /api/upload). */
export const UPLOAD_DIR = '/tmp/twb-uploads';

/**
 * The name of a file uploaded at `at` with the random `tag` (4 hex digits): "20261017-190512-3fa2-captura.png".
 * Unique, and a plain name nobody has to quote in a shell or a prompt.
 */
export function uploadName(raw: string | undefined, at: Date, tag: string): string {
  const base =
    (raw ?? '')
      .split(/[\\/]/)
      .pop()!
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w.-]+/g, '_')
      .replace(/^\.+/, '')
      .slice(-80) || 'fichero';
  const stamp = at.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `${stamp}-${tag}-${base}`;
}
