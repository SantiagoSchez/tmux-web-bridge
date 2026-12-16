// «Abrir carpeta» on the panel's computer: the messages between the panel, the twb extension
// and its native messaging helper, narrowed where they arrive. Posted messages and the
// helper's answer come from outside the code that reads them, so each is checked before use.
import type { ExtToPanel, LocalRevealResult, PanelToExt } from './types.js';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const optionalString = (v: unknown): boolean => v === undefined || typeof v === 'string';

function isResult(v: unknown): v is LocalRevealResult {
  if (!isRecord(v)) return false;
  if (v.ok === true) return typeof v.machine === 'string';
  if (v.ok === false) return typeof v.error === 'string';
  return false;
}

/** A message of the panel to the extension: its hello, or a reveal of a whole path (a folder to open itself with `open`). */
export function isPanelToExt(v: unknown): v is PanelToExt {
  if (!isRecord(v) || v.twb !== 'panel') return false;
  if (v.type === 'hello') return true;
  return v.type === 'reveal' && typeof v.id === 'string' && typeof v.path === 'string' && v.path.startsWith('/') && optionalString(v.home) && (v.open === undefined || typeof v.open === 'boolean');
}

/** An answer of the extension to the panel: whether it can reveal here, or a reveal's result. */
export function isExtToPanel(v: unknown): v is ExtToPanel {
  if (!isRecord(v) || v.twb !== 'ext') return false;
  if (v.type === 'ready') return typeof v.reveal === 'boolean' && optionalString(v.machine);
  return v.type === 'revealed' && typeof v.id === 'string' && isResult(v.result);
}

/** The helper's answer as it came, or an error when it is not one. */
export function localRevealResult(v: unknown): LocalRevealResult {
  return isResult(v) ? v : { ok: false, error: 'El ayudante de la extensión de twb contestó algo que no se entiende' };
}
