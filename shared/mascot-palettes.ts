// The 20 colour palettes of the mascots, and the pure functions around them: which palette a space has, and the
// gradient that paints Antigravity's arch. Copilot CLI's head takes Clawd's colours, so a palette holds none of
// its own for it. A space chooses one from its menu and the hub keeps the choice by machine and space name;
// shared/mascots.ts recolours the poses with these colours, and the panel, the hub and the Stream Deck plugin all
// read them from here, so the three draw the same colours.
// Plain data and functions: imported by web, server and the stream-deck plugin.

/** Clawd's colours in a palette: the body, which is the orange of the original, and the eyes. Copilot CLI's head and eyes take them too (not in palette 1). */
export interface ClawdColours {
  body: string;
  eye: string;
}

/** Antigravity's colours in a palette: five stops of the arch's gradient, from the left foot over the top to the right foot, and the eyes. */
export interface ArchColours {
  stops: readonly [string, string, string, string, string];
  eye: string;
}

export interface MascotPalette {
  /** The name the panel shows, in Spanish. */
  name: string;
  claude: ClawdColours;
  agy: ArchColours;
}

/**
 * The palettes, the one numbered `n` at index `n - 1`. Palette 1 is the colours the mascots always had: poses are never
 * recoloured with it, so its arch stops only say roughly what the original arch looks like, for whoever lists the palettes.
 */
export const MASCOT_PALETTES: readonly MascotPalette[] = [
  { name: 'Original', claude: { body: '#d97757', eye: '#232634' }, agy: { stops: ['#5fafff', '#87d75f', '#ff8700', '#d75f5f', '#5f87ff'], eye: '#232634' } },
  { name: 'Fuego', claude: { body: '#e8452c', eye: '#232634' }, agy: { stops: ['#ffd23f', '#ff9f1c', '#ff5e2b', '#d62828', '#9d0208'], eye: '#232634' } },
  { name: 'Océano', claude: { body: '#2a9df4', eye: '#232634' }, agy: { stops: ['#90e0ef', '#48cae4', '#00b4d8', '#0077b6', '#023e8a'], eye: '#232634' } },
  { name: 'Bosque', claude: { body: '#4caf50', eye: '#232634' }, agy: { stops: ['#d8f3dc', '#95d5b2', '#52b788', '#2d6a4f', '#1b4332'], eye: '#232634' } },
  { name: 'Lavanda', claude: { body: '#a78bfa', eye: '#232634' }, agy: { stops: ['#f3e8ff', '#d8b4fe', '#c084fc', '#9333ea', '#6b21a8'], eye: '#232634' } },
  { name: 'Chicle', claude: { body: '#f472b6', eye: '#232634' }, agy: { stops: ['#ffe4f1', '#fbcfe8', '#f472b6', '#db2777', '#9d174d'], eye: '#232634' } },
  { name: 'Limón', claude: { body: '#e5d13a', eye: '#232634' }, agy: { stops: ['#fff9c4', '#fff176', '#ffeb3b', '#fbc02d', '#f57f17'], eye: '#232634' } },
  { name: 'Menta', claude: { body: '#5eead4', eye: '#232634' }, agy: { stops: ['#ccfbf1', '#99f6e4', '#2dd4bf', '#0d9488', '#115e59'], eye: '#232634' } },
  { name: 'Medianoche', claude: { body: '#3b4a8c', eye: '#e6e9ff' }, agy: { stops: ['#a5b4fc', '#6366f1', '#4338ca', '#312e81', '#1e1b4b'], eye: '#e6e9ff' } },
  { name: 'Carbón', claude: { body: '#4a4a4a', eye: '#f5f5f5' }, agy: { stops: ['#d4d4d4', '#a3a3a3', '#737373', '#525252', '#262626'], eye: '#f5f5f5' } },
  { name: 'Nieve', claude: { body: '#f1f5f9', eye: '#232634' }, agy: { stops: ['#ffffff', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8'], eye: '#232634' } },
  { name: 'Atardecer', claude: { body: '#ff7e5f', eye: '#232634' }, agy: { stops: ['#feb47b', '#ff7e5f', '#eb5e83', '#a4508b', '#5f0a87'], eye: '#232634' } },
  { name: 'Aurora', claude: { body: '#34d399', eye: '#232634' }, agy: { stops: ['#a7f3d0', '#34d399', '#22d3ee', '#818cf8', '#c084fc'], eye: '#232634' } },
  { name: 'Cobre', claude: { body: '#b87333', eye: '#232634' }, agy: { stops: ['#f6d5b0', '#e0a96d', '#b87333', '#8c4a1f', '#5a2e12'], eye: '#232634' } },
  { name: 'Oro', claude: { body: '#d4af37', eye: '#232634' }, agy: { stops: ['#fff1a8', '#f5d76e', '#d4af37', '#a67c00', '#6b4f00'], eye: '#232634' } },
  { name: 'Cereza', claude: { body: '#c2185b', eye: '#fff0f5' }, agy: { stops: ['#ff8fab', '#fb6f92', '#e11d48', '#9f1239', '#5c0a24'], eye: '#fff0f5' } },
  { name: 'Neón', claude: { body: '#39ff14', eye: '#232634' }, agy: { stops: ['#00f5d4', '#00bbf9', '#9b5de5', '#f15bb5', '#fee440'], eye: '#232634' } },
  { name: 'Pastel', claude: { body: '#ffb5a7', eye: '#232634' }, agy: { stops: ['#cdb4db', '#ffc8dd', '#ffafcc', '#bde0fe', '#a2d2ff'], eye: '#232634' } },
  { name: 'Desierto', claude: { body: '#c19a6b', eye: '#232634' }, agy: { stops: ['#e9d8a6', '#ee9b00', '#ca6702', '#bb3e03', '#9b2226'], eye: '#232634' } },
  { name: 'Hielo', claude: { body: '#9fd8ef', eye: '#232634' }, agy: { stops: ['#e0fbfc', '#c2dfe3', '#9db4c0', '#5c6b73', '#253237'], eye: '#232634' } },
];

/** How many palettes there are: they are numbered from 1 to this. */
export const PALETTE_COUNT = MASCOT_PALETTES.length;

/** Whether a value is the number of a palette: an integer from 1 to {@link PALETTE_COUNT}. */
export function isPalette(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= PALETTE_COUNT;
}

/** The Spanish name of palette `n`; a number that is no palette gets palette 1's, as it is drawn. */
export function paletteName(n: number): string {
  return MASCOT_PALETTES[isPalette(n) ? n - 1 : 0]!.name;
}

/** The palettes the hub keeps: machine id, then space name, then the number of the palette (2 to 20; a space with palette 1 has no entry). */
export type SpacePalettes = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** The palette of a space, by its machine and its name: 1 when the hub keeps none, or what it keeps is no palette. */
export function spacePalette(palettes: SpacePalettes | null | undefined, hostId: string, sessionName: string): number {
  if (!palettes || !Object.hasOwn(palettes, hostId)) return 1;
  const ofHost = palettes[hostId]!;
  if (!Object.hasOwn(ofHost, sessionName)) return 1;
  const n = ofHost[sessionName];
  return isPalette(n) ? n : 1;
}

// OKLab, Björn Ottosson's perceptual colour space: a blend of two colours there passes through colours that look like
// they sit between them, where a blend of sRGB values goes muddy (blue to yellow through grey).

type Vec3 = readonly [number, number, number];

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function hexToOklab(hex: string): Vec3 {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function oklabToHex([L, a, b]: Vec3): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${lin.map((c) => Math.round(Math.min(1, Math.max(0, fromLinear(c))) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The colour at position `u` (0 to 1, clamped) of a gradient of evenly spaced stops, blended in OKLab: the first stop
 * at 0, the last at 1, and a stop each quarter of the way when there are five.
 */
export function gradientAt(stops: readonly string[], u: number): string {
  const x = Math.min(1, Math.max(0, u)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const t = x - i;
  if (t === 0) return stops[i]!;
  if (t === 1) return stops[i + 1]!;
  const a = hexToOklab(stops[i]!);
  const b = hexToOklab(stops[i + 1]!);
  return oklabToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}
