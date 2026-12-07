import { useMemo } from 'preact/hooks';

/** The theme's colours the stars take, in turn. */
const COLORS = ['--lavender', '--blue', '--mauve', '--teal', '--text', '--pink', '--peach'];
/** Stars on a computer, and on a board narrower than 600 px, to spare a phone's GPU. */
const STAR_COUNT = 400;
const NARROW_STAR_COUNT = 160;

/**
 * The board's background: stars that come from a point low on the board toward the viewer, each
 * turning around that point while it comes forward (a gentle curve in perspective), over a faint
 * nebula. Each star's values are drawn once and passed as CSS variables; the stylesheet animates
 * `transform` and `opacity` only, and keeps the stars still, spread over the board, when the
 * system asks for reduced motion (`--p` is each one's still point of its flight).
 */
export function Starfield() {
  const stars = useMemo(() => {
    const count = innerWidth < 600 ? NARROW_STAR_COUNT : STAR_COUNT;
    return Array.from({ length: count }, (_, i) => {
      const duration = 14 + Math.random() * 14;
      return [
        `--a:${Math.round(Math.random() * 360)}deg`,
        `--r:${Math.round(100 + Math.random() * 950)}px`,
        `--sw:${Math.round(30 + Math.random() * 45)}deg`,
        `--d:${duration.toFixed(1)}s`,
        `--delay:-${(Math.random() * duration).toFixed(1)}s`,
        `--c:var(${COLORS[i % COLORS.length]})`,
        `--z:${(2 + Math.random() * 3.5).toFixed(1)}px`,
        `--p:${(0.2 + Math.random() * 0.7).toFixed(2)}`,
      ].join(';');
    });
  }, []);
  return (
    <div class="starfield" aria-hidden="true">
      <div class="starfield-nebula" />
      <div class="starfield-warp">
        {stars.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
    </div>
  );
}
