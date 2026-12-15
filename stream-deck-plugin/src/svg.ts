import { COLORS, type ClawdMood, type KeyLine, type KeyView, type StateIcon } from './keys.js';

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

// Clawd as pixel art: an orange block body, two dark eyes, an arm on each side and four legs, on a
// grid of PX-sized squares. Columns 0 to 16 across the key's middle; row 0 is the body's top,
// with room above it for a hop or a «z» up to row -6.

const PX = 7;
const CLAWD_BODY = '#d97757';
const CLAWD_EYES = COLORS.ink;
/** Grid rectangles: column, row, width, height. */
type Rect = readonly [number, number, number, number];

interface ClawdPose {
  body: Rect[];
  eyes: Rect[];
  closed: boolean;
  /** The sleeping «z», in the key's text colour. */
  z: Rect[];
}

const LEGS = [3, 5, 10, 12];

function pose(mood: ClawdMood, frame: number): ClawdPose {
  switch (mood) {
    case 'working': {
      // It bobs, and types: one arm up, then the other.
      const dy = frame % 2;
      const leftUp = frame === 0 || frame === 3;
      return {
        body: [[2, dy, 12, 6], [0, 2 + dy - (leftUp ? 1 : 0), 2, 2], [14, 2 + dy - (leftUp ? 0 : 1), 2, 2], ...LEGS.map((x): Rect => [x, 6 + dy, 1, 2 - dy])],
        eyes: [[4, 2 + dy, 1, 2], [11, 2 + dy, 1, 2]],
        closed: false,
        z: [],
      };
    }
    case 'calling': {
      // It hops, waving one arm high.
      const dy = [0, -2, -3, -1][frame] ?? 0;
      const wave: Rect = frame % 2 === 0 ? [14, dy - 1, 2, 3] : [15, dy - 2, 1, 3];
      return {
        body: [[2, dy, 12, 6], [0, 2 + dy, 2, 2], wave, ...LEGS.map((x): Rect => [x, 6 + dy, 1, 2])],
        eyes: [[4, 1 + dy, 1, 3], [11, 1 + dy, 1, 3]],
        closed: false,
        z: [],
      };
    }
    case 'sleeping': {
      // It breathes with its eyes shut, and a «z» rises.
      const dy = frame < 2 ? 0 : 1;
      const zy = [-4, -5, -5, -6][frame] ?? -4;
      return {
        body: [[2, dy, 12, 6 - dy], [0, 3, 2, 2], [14, 3, 2, 2], ...LEGS.map((x): Rect => [x, 6, 1, 2])],
        eyes: [[3, 3, 2, 1], [11, 3, 2, 1]],
        closed: true,
        z: [[13, zy, 4, 1], [15, zy + 1, 1, 1], [14, zy + 2, 1, 1], [13, zy + 3, 4, 1]],
      };
    }
  }
}

/** Clawd's SVG, and where the text under it may start. */
function clawd(c: NonNullable<KeyView['clawd']>, withText: boolean, zColor: string): { svg: string; bottom: number } {
  const x0 = (SIZE - 16 * PX) / 2;
  const y0 = withText ? 44 : 58;
  const rects = (rs: Rect[], fill: string) => rs.map(([x, y, w, h]) => `<rect x="${x0 + x * PX}" y="${y0 + y * PX}" width="${w * PX}" height="${h * PX}" fill="${fill}"/>`).join('');
  const p = pose(c.mood, c.frame);
  const svg = `<g data-clawd="${c.mood}" shape-rendering="crispEdges">${rects(p.body, CLAWD_BODY)}<g data-part="eyes" data-eyes="${p.closed ? 'closed' : 'open'}">${rects(p.eyes, CLAWD_EYES)}</g>${rects(p.z, zColor)}</g>`;
  return { svg, bottom: y0 + 8 * PX + 4 };
}

export function keySvg(v: KeyView): string {
  const ink = v.lines[0]?.color ?? '#000';
  const art = v.clawd ? clawd(v.clawd, v.lines.length > 0, v.background === COLORS.rest ? COLORS.dim : COLORS.ink) : null;
  const top = v.icon ? PAD + ICON + 8 : art ? art.bottom : PAD;
  const gap = 6;
  const height = v.lines.reduce((h, l) => h + FONT[l.size], 0) + gap * Math.max(0, v.lines.length - 1);
  let y = top + Math.max(0, (SIZE - PAD - top - height) / 2);
  const texts = v.lines.map((l) => {
    y += FONT[l.size];
    const t = `<text x="${SIZE / 2}" y="${Math.round(y - FONT[l.size] * 0.18)}" font-size="${FONT[l.size]}" font-weight="${l.size === 'small' ? 500 : 700}" fill="${l.color}" text-anchor="middle" font-family="-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif">${escape(fit(l.text, l.size))}</text>`;
    y += gap;
    return t;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${v.background}"/>${v.icon ? icon(v.icon, ink) : ''}${art?.svg ?? ''}${texts.join('')}</svg>`;
}

/** The view as the image `setImage()` takes. */
export function keyImage(v: KeyView): string {
  return `data:image/svg+xml,${encodeURIComponent(keySvg(v))}`;
}
