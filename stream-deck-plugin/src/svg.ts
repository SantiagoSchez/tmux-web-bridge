import { bubbleOffsetAt, MASCOT_FRAMES, MASCOT_GRID, mascotPose, particleAt, type MascotState, type Shape } from '../../shared/mascots.js';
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

/** The type a line is drawn at: its size's, or, for one that is never cut, the largest one up to it at which all of it fits. */
const fontSize = (l: KeyLine): number => (l.whole ? Math.min(FONT[l.size], Math.floor((SIZE - 2 * PAD) / ([...l.text].length * GLYPH))) : FONT[l.size]);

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
 * the right: a mascot's bubble sits there, and the badge would cover it.
 */
function badge(count: string, background: string): string {
  const cx = PAD + BADGE;
  const cy = PAD + BADGE;
  const size = count.length > 2 ? 15 : 22;
  return `<g data-badge="${escape(count)}"><circle cx="${cx}" cy="${cy}" r="${BADGE}" fill="${COLORS.ink}" stroke="${background}" stroke-width="2"/><text x="${cx}" y="${cy + Math.round(size * 0.36)}" font-size="${size}" font-weight="700" fill="${background}" text-anchor="middle" font-family="${FONT_FAMILY}">${escape(count)}</text></g>`;
}

// A mascot as pixel art, drawn from the poses of shared/mascots.ts, the ones the panel draws too: a grid of
// 20 × 20 squares of PX pixels across the key's middle, in the frame the clock is at (four stepped images, with
// no transform: the panel's smooth motion is left out), with the particles and the bubble where they are at that
// frame's moment of the cycle.

const PX = 5;
const GRID = MASCOT_GRID * PX;
/** The moment of the pose's cycle a frame stands for: the middle of its quarter. */
const frameTime = (frame: number): number => (frame + 0.5) / MASCOT_FRAMES;

/**
 * The colours of the tokens the poses carry (see shared/mascots.ts), over a key that waits, whose background is
 * the state's colour, where the state's own colour would vanish and the key's ink shows, and over the resting
 * background, where the state's colour shows and the limbs are the text's.
 */
function tokens(state: MascotState, waiting: boolean): Record<string, string> {
  const own = COLORS[state];
  return waiting
    ? { '@state': COLORS.ink, '@ink': own, '@spark': COLORS.ink, '@drop': COLORS.ink, '@limb': COLORS.ink }
    : { '@state': own, '@ink': COLORS.ink, '@spark': COLORS.spark, '@drop': COLORS.drop, '@limb': COLORS.text };
}

/** The mascot's SVG, and where the text under it may start. */
function mascot(m: KeyMascot, withText: boolean, waiting: boolean): { svg: string; bottom: number } {
  const x0 = (SIZE - GRID) / 2;
  // With text the grid starts at 5, not 4: a bubble that jumps a pixel up (a question's bob) stays inside the key.
  const y0 = withText ? 5 : (SIZE - GRID) / 2;
  const colors = tokens(m.state, waiting);
  const paint = (r: Shape, dx = 0, dy = 0): string => {
    const at = `x="${x0 + (r.x + dx) * PX}" y="${y0 + (r.y + dy) * PX}" width="${r.w * PX}" height="${r.h * PX}"`;
    // The shadow is a translucent black, the same over every background.
    return r.fill === '@shadow' ? `<rect ${at} fill="#000000" fill-opacity="0.28"/>` : `<rect ${at} fill="${colors[r.fill] ?? r.fill}"/>`;
  };
  const pose = mascotPose(m.agent, m.state, m.palette);
  const frame = pose.frames[m.frame % MASCOT_FRAMES]!;
  const t = frameTime(m.frame % MASCOT_FRAMES);
  const particles = pose.particles.flatMap((p) => {
    const at = particleAt(p, t);
    return at.o > 0.3 ? p.shapes.map((r) => paint(r, Math.round(at.x), Math.round(at.y))) : [];
  });
  const offset = pose.bubble ? bubbleOffsetAt(pose.bubble, t) : null;
  const bubble = pose.bubble && offset ? `<g data-part="bubble" data-mark="${escape(pose.bubble.glyph)}">${pose.bubble.shapes.map((r) => paint(r, Math.round(offset.tx), Math.round(offset.ty))).join('')}</g>` : '';
  const svg =
    `<g data-mascot="${escape(m.agent)}" data-state="${m.state}" data-mark="${escape(pose.mark)}" shape-rendering="crispEdges">${frame.body.map((r) => paint(r)).join('')}` +
    `<g data-part="eyes" data-eyes="${pose.eyes}">${frame.eyes.map((r) => paint(r)).join('')}</g>` +
    `<g data-part="particles">${particles.join('')}</g>${bubble}</g>`;
  return { svg, bottom: y0 + GRID + 4 };
}

export function keySvg(v: KeyView): string {
  const art = v.mascot ? mascot(v.mascot, v.lines.length > 0, v.background !== COLORS.rest) : null;
  const top = art ? art.bottom : PAD;
  const gap = 6;
  const height = v.lines.reduce((h, l) => h + FONT[l.size], 0) + gap * Math.max(0, v.lines.length - 1);
  let y = top + Math.max(0, (SIZE - PAD - top - height) / 2);
  const texts = v.lines.map((l) => {
    y += FONT[l.size];
    const t = `<text x="${SIZE / 2}" y="${Math.round(y - FONT[l.size] * 0.18)}" font-size="${fontSize(l)}" font-weight="${l.size === 'small' ? 500 : 700}" fill="${l.color}" text-anchor="middle" font-family="${FONT_FAMILY}">${escape(l.whole ? l.text : fit(l.text, l.size))}</text>`;
    y += gap;
    return t;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${v.background}"/>${art?.svg ?? ''}${texts.join('')}${v.badge ? badge(v.badge, v.background) : ''}</svg>`;
}

/** The view as the image `setImage()` takes. */
export function keyImage(v: KeyView): string {
  return `data:image/svg+xml,${encodeURIComponent(keySvg(v))}`;
}
