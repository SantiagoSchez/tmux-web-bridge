import { MASCOT_FRAMES, mascotPose, type Rect, type Shape } from '../../shared/mascots.js';
import { COLORS, type KeyLine, type KeyMascot, type KeyView } from './keys.js';

// A key's view drawn as a 144×144 SVG, the size of a key at its highest resolution. A mascot is
// shapes, not emoji: the Stream Deck app draws the SVG with its own fonts.

const SIZE = 144;
const PAD = 8;
const FONT: Record<KeyLine['size'], number> = { small: 19, medium: 22, large: 52 };
/** Average glyph width over font size of a sans-serif face, to cut what would not fit. */
const GLYPH = 0.52;
/** The badge's radius. */
const BADGE = 16;

/** The text as it fits on the key's width at that size, cut with «…» when it does not. */
export function fit(text: string, size: KeyLine['size']): string {
  const max = Math.floor((SIZE - 2 * PAD) / (FONT[size] * GLYPH));
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`;
}

const FONT_FAMILY = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

const escape = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * A count in a circle of the key's ink at the top left corner, in the key's colour, as an app icon's badge. Not at
 * the right: a mascot's mark rises there, and the badge would cover it.
 */
function badge(count: string, background: string): string {
  const cx = PAD + BADGE;
  const cy = PAD + BADGE;
  const size = count.length > 2 ? 15 : 22;
  return `<g data-badge="${escape(count)}"><circle cx="${cx}" cy="${cy}" r="${BADGE}" fill="${COLORS.ink}" stroke="${background}" stroke-width="2"/><text x="${cx}" y="${cy + Math.round(size * 0.36)}" font-size="${size}" font-weight="700" fill="${background}" text-anchor="middle" font-family="${FONT_FAMILY}">${escape(count)}</text></g>`;
}

// A mascot as pixel art, drawn from the poses of shared/mascots.ts, the ones the panel draws too: a grid
// of PX-sized squares, columns 0 to 16 across the key's middle; row 0 is the body's top, with room
// above it for a hop or a mark up to row -6.

const PX = 7;

/**
 * The mascot's SVG, and where the text under it may start. Its mark is inked in the key's ink over
 * a state's colour, where the state's own colour would vanish, and in the state's colour over the
 * resting background.
 */
function mascot(m: KeyMascot, withText: boolean, markColor: string): { svg: string; bottom: number } {
  const x0 = (SIZE - 16 * PX) / 2;
  const y0 = withText ? 44 : 58;
  const rect = (r: Rect, fill?: string) => `<rect x="${x0 + r.x * PX}" y="${y0 + r.y * PX}" width="${r.w * PX}" height="${r.h * PX}"${fill ? ` fill="${fill}"` : ''}/>`;
  const pose = mascotPose(m.agent, m.state);
  const frame = pose.frames[m.frame % MASCOT_FRAMES]!;
  const painted = (shapes: readonly Shape[]) => shapes.map((r) => rect(r, r.fill)).join('');
  const mark = pose.mark ? `<g data-part="mark" data-mark="${escape(pose.mark)}" fill="${markColor}">${frame.mark.map((r) => rect(r)).join('')}</g>` : '';
  const svg = `<g data-mascot="${escape(m.agent)}" data-state="${m.state}" shape-rendering="crispEdges">${painted(frame.body)}<g data-part="eyes" data-eyes="${pose.eyes}">${painted(frame.eyes)}</g>${mark}</g>`;
  return { svg, bottom: y0 + 8 * PX + 4 };
}

export function keySvg(v: KeyView): string {
  const art = v.mascot ? mascot(v.mascot, v.lines.length > 0, v.background === COLORS.rest ? COLORS[v.mascot.state] : COLORS.ink) : null;
  const top = art ? art.bottom : PAD;
  const gap = 6;
  const height = v.lines.reduce((h, l) => h + FONT[l.size], 0) + gap * Math.max(0, v.lines.length - 1);
  let y = top + Math.max(0, (SIZE - PAD - top - height) / 2);
  const texts = v.lines.map((l) => {
    y += FONT[l.size];
    const t = `<text x="${SIZE / 2}" y="${Math.round(y - FONT[l.size] * 0.18)}" font-size="${FONT[l.size]}" font-weight="${l.size === 'small' ? 500 : 700}" fill="${l.color}" text-anchor="middle" font-family="${FONT_FAMILY}">${escape(fit(l.text, l.size))}</text>`;
    y += gap;
    return t;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${v.background}"/>${art?.svg ?? ''}${texts.join('')}${v.badge ? badge(v.badge, v.background) : ''}</svg>`;
}

/** The view as the image `setImage()` takes. */
export function keyImage(v: KeyView): string {
  return `data:image/svg+xml,${encodeURIComponent(keySvg(v))}`;
}
