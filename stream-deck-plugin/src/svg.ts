import type { KeyLine, KeyView, StateIcon } from './keys.js';

// A key's view drawn as a 144×144 SVG, the size of a key at its highest resolution. The state
// icons are shapes, not emoji: the Stream Deck app draws the SVG with its own fonts.

const SIZE = 144;
const PAD = 8;
const FONT: Record<KeyLine['size'], number> = { small: 19, medium: 22, large: 52 };
/** Average glyph width over font size of a sans-serif face, to cut what would not fit. */
const GLYPH = 0.52;
const ICON = 34;

/** The text as it fits on the key's width at that size, cut with «…» when it does not. */
export function fit(text: string, size: KeyLine['size']): string {
  const max = Math.floor((SIZE - 2 * PAD) / (FONT[size] * GLYPH));
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`;
}

const escape = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** The icon of a waiting state, in the key's ink, centred at the top. */
function icon(kind: StateIcon, color: string): string {
  const x = (SIZE - ICON) / 2;
  const y = PAD + 2;
  const stroke = `fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  const shapes: Record<StateIcon, string> = {
    // A question mark in a circle (🙋 in the panel).
    question: `<circle cx="17" cy="17" r="15" ${stroke}/><path d="M12 13a5 5 0 1 1 7 4.6c-1.3.6-2 1.6-2 3v1" ${stroke}/><circle cx="17" cy="27" r="2.2" fill="${color}"/>`,
    // A speech bubble (💬).
    attention: `<path d="M5 6h24a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H15l-7 6v-6H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" ${stroke}/>`,
    // A check mark in a box (✅).
    done: `<rect x="2" y="2" width="30" height="30" rx="6" ${stroke}/><path d="M9 17l6 6 11-12" ${stroke}/>`,
  };
  return `<g data-icon="${kind}" transform="translate(${x} ${y})">${shapes[kind]}</g>`;
}

export function keySvg(v: KeyView): string {
  const ink = v.lines[0]?.color ?? '#000';
  const top = v.icon ? PAD + ICON + 8 : PAD;
  const gap = 6;
  const height = v.lines.reduce((h, l) => h + FONT[l.size], 0) + gap * Math.max(0, v.lines.length - 1);
  let y = top + Math.max(0, (SIZE - PAD - top - height) / 2);
  const texts = v.lines.map((l) => {
    y += FONT[l.size];
    const t = `<text x="${SIZE / 2}" y="${Math.round(y - FONT[l.size] * 0.18)}" font-size="${FONT[l.size]}" font-weight="${l.size === 'small' ? 500 : 700}" fill="${l.color}" text-anchor="middle" font-family="-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif">${escape(fit(l.text, l.size))}</text>`;
    y += gap;
    return t;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${v.background}"/>${v.icon ? icon(v.icon, ink) : ''}${texts.join('')}</svg>`;
}

/** The view as the image `setImage()` takes. */
export function keyImage(v: KeyView): string {
  return `data:image/svg+xml,${encodeURIComponent(keySvg(v))}`;
}
