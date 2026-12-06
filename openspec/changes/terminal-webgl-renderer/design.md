# Design

## Context

`createTerminal()` in `web/src/components/TerminalView.tsx` builds one xterm.js `Terminal` per space, loads its addons (fit, web links, clipboard, unicode11), opens it in `box.current` and returns a cleanup that disposes it. The component is keyed by session, so changing space unmounts it and mounts a new one: only one terminal lives at a time.

Facts of `@xterm/addon-webgl` 0.19.0 (the `latest` tag, published with `@xterm/xterm` 6.0.0) that shape the approach:

- `activate()` throws when `getContext('webgl2')` returns nothing; the constructor throws on Safari before 16. `term.loadAddon(new WebglAddon())` inside `try`/`catch` is the documented way to fall back.
- On `webglcontextlost` it waits 3 s for `webglcontextrestored` and, when none comes, fires `onContextLoss`. It does nothing else: the caller has to dispose it, which brings back the DOM renderer.
- `dispose()` removes its canvas but does not call `WEBGL_lose_context.loseContext()`: the context stays alive until garbage collection. Chrome keeps 16 live contexts and, past that, logs «Too many active WebGL contexts. Oldest context will be lost.»
- The touch selection, the handles and the loupe measure the box of `.xterm-screen` and read the buffer (`readRow`, `getCell`); neither depends on the DOM rows, and `.xterm-screen` exists under WebGL too.

## Goals / Non-Goals

**Goals:**
- One place that decides when to try WebGL, tested without a browser.
- No WebGL context outlives its terminal.

**Non-Goals:**
- Telling the owner which renderer is active.
- Waiting for the browser's own context restoration beyond the addon's 3 s.

## Decisions

### D1. The addon is loaded after `term.open()`, inside `try`/`catch`

xterm's WebGL renderer needs the terminal's element, so the addon is loaded right after `term.open(box.current!)` and before `fit.fit()`. A throw leaves the DOM renderer in place and is not reported: a browser without WebGL is a supported case, not an error. Alternative considered: feature-detect WebGL2 first with a throwaway canvas. Rejected: it creates a second context and still does not cover a failure inside `activate()`.

### D2. When to try WebGL is a pure state machine in `shared/renderer.ts`

`nextRenderer(state, event)` takes `{ mode: 'try' | 'webgl' | 'lost' | 'dom', losses }` and one of `loaded`, `failed`, `lost`, `front`, `steady`, and returns the next state:

- `try` + `loaded` → `webgl`; `try` + `failed` → `dom` (for good).
- `webgl` + `lost` → `lost` with one more loss, or `dom` once the losses reach `MAX_WEBGL_LOSSES` (3).
- `lost` + `front` → `try`.
- `webgl` + `steady` → `webgl` with no losses: the terminal has painted with WebGL for `WEBGL_STEADY_MS` (a minute) without a loss, so the cap counts only losses in a row.
- Any other pair leaves the state as it is.

`TerminalView` starts at `{ mode: 'try', losses: 0 }` and, each time the state changes to `try`, loads the addon and feeds back `loaded` or `failed`. It feeds `lost` from `onContextLoss` (after disposing the addon), `front` from `visibilitychange` to visible, and `steady` from a timer of `WEBGL_STEADY_MS` started on `loaded` and cleared on a loss or when the terminal goes. It is the rule the web standards ask for: logic the panel needs that deserves a test lives in `shared/` and is tested from `server`. Alternative considered: inline flags in the component. Rejected: the retry cap and the «failed once means never» rule would have no test, since `web` has none.

### D3. A loss while the page is in front retries at once

On a phone, the context is usually dropped in the background, but the addon's 3 s timer may be frozen there and fire only after the page is back in front, after the `visibilitychange` that would have triggered the retry. So after feeding `lost`, `TerminalView` also feeds `front` when `document.visibilityState` is `visible`. A GPU that keeps dropping contexts is bounded by `MAX_WEBGL_LOSSES`. Alternative considered: retry only on the next `visibilitychange`. Rejected: the terminal would stay on the DOM for the rest of the visit in that case.

### D4. The context is released explicitly before the terminal is disposed

The cleanup of `createTerminal()` calls `getExtension('WEBGL_lose_context')?.loseContext()` on the WebGL context of the canvas the addon added to the terminal's element, then disposes the addon and the terminal. `getContext('webgl2')` on that canvas returns the context the addon already created. The addon's own listener may start its 3 s timer on that loss; the addon is disposed by then, and its `onContextLoss` emitter with it, so nothing fires into a disposed terminal; a `disposed` flag in the component guards the handler anyway. Alternative considered: rely on garbage collection. Rejected: switching spaces 16 times in Chrome would log the warning and, past it, take the context of a live terminal if one were still referenced.

### D5. Font size and theme need no extra code

The addon listens to the terminal's option changes and to the theme service, clearing its texture atlas and redrawing, so the existing effects (`term.options.fontSize` then `fit()`, `term.options.theme`) keep working. The manual check covers it; a leftover would be fixed with `clearTextureAtlas()` in those effects.

### D6. A font that finishes loading clears the glyph atlas

The addon rasterises each glyph once into its texture atlas and never redraws it when a font arrives; the DOM renderer gets that for free from the browser. The panel's fonts can arrive after the first paint: the four faces of «TWB Symbols» (⏺, ⎿, ✻…) load only when a character of their `unicode-range` is first drawn, and `fontsReady` gives up on «TWB Mono» after 3 s. So, while the addon is loaded, `paintWithWebgl` listens to `loadingdone` of `document.fonts` and calls `clearTextureAtlas()`, which rasterises the glyphs again with the font now loaded and redraws. Alternatives considered: preloading the symbol faces in `fontsReady`. Rejected on its own: it delays every terminal for faces most panes never use, and does not cover «TWB Mono» after the 3 s.

## Risks / Trade-offs

- [tmux's box-drawing borders are drawn by the renderer's own glyphs, not the font's] → Check by hand that `│` and `─` join with no gaps at the sizes the panel offers.
- [A phone GPU with a small texture limit could render blurry glyphs at large font sizes] → The addon sizes its atlas from `MAX_TEXTURE_SIZE`; check the largest font size on a phone.
- [A change of the device pixel ratio while the terminal is open (the browser's zoom, the window moved to another screen) resizes the WebGL canvas only through the addon's `ResizeObserver` of its device pixels. Chrome's DPR emulation over CDP does not fire it, and the canvas stays at the old ratio, empty or tiny; xterm.js issue 4922 describes the same observer wobbling at fractional ratios] → A real zoom also changes the terminal's CSS size, which fires the observer; the owner checks the zoom (Ctrl/Cmd +/−) in a real browser before the merge.
- [The DOM fallback path is rarely exercised] → The manual check forces it with Chrome's `--disable-webgl` and with `WEBGL_lose_context.loseContext()` from the console.
- [A new dependency in the bundle (about 100 kB minified)] → Accepted: the terminal is the panel's main screen; a dynamic `import()` would delay its first paint.

## Migration Plan

None: a web-only change deployed with the panel. Rolling back is reverting the commit.
