// When the panel's terminal tries the WebGL renderer, and when it stays with the DOM one.

/**
 * `try`: load WebGL now. `webgl`: painting with it. `lost`: its context was lost, on the DOM
 * until the page is in front. `dom`: on the DOM for good (no WebGL here, or too many losses).
 */
export type RendererMode = 'try' | 'webgl' | 'lost' | 'dom';

export interface RendererState {
  mode: RendererMode;
  /** WebGL contexts this terminal has lost. */
  losses: number;
}

/**
 * `loaded` and `failed`: what loading WebGL did. `lost`: the browser took the context away
 * and did not give it back. `front`: the page is in front (it came back, or already was).
 */
export type RendererEvent = 'loaded' | 'failed' | 'lost' | 'front';

/** Losses after which the terminal stays with the DOM: a GPU that keeps dropping contexts. */
export const MAX_WEBGL_LOSSES = 3;

export const INITIAL_RENDERER: RendererState = { mode: 'try', losses: 0 };

export function nextRenderer(s: RendererState, e: RendererEvent): RendererState {
  if (s.mode === 'try' && e === 'loaded') return { ...s, mode: 'webgl' };
  if (s.mode === 'try' && e === 'failed') return { ...s, mode: 'dom' };
  if (s.mode === 'webgl' && e === 'lost') {
    const losses = s.losses + 1;
    return { mode: losses >= MAX_WEBGL_LOSSES ? 'dom' : 'lost', losses };
  }
  if (s.mode === 'lost' && e === 'front') return { ...s, mode: 'try' };
  return s;
}
