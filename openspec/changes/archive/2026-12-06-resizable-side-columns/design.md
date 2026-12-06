# Design

## Context

The wide-screen layout is a CSS grid in `web/src/components/App.tsx` and `web/src/styles.css`: `.layout.desktop` sets `grid-template-columns: var(--list-w) minmax(0, 1fr) var(--pads-w)`, with `--list-w: 340px` and `--pads-w: 320px`, and the `.folded` / `.pads-folded` classes set them to 56 px. Folding is per device (`prefs.sidebarCollapsed`, `prefs.scratchpadsCollapsed`) and toggled by `toggleSidebar()` / `toggleScratchpads()` of `web/src/prefs.ts`. The folded list swaps its children (`Header` + `Tree`) for `Rail`, and the scratchpads swap `Scratchpads` for `ScratchpadsRail`.

`TerminalView` refits the terminal from a `ResizeObserver` with a 60 ms debounce; each fit that changes the size sends a resize to the hub, which resizes the tmux window over SSH.

Scrollbars: the dark theme draws the browser's default ones; the light theme sets `scrollbar-color` on `:root` and `scrollbar-width: thin` on `.scroll` and `textarea`. `.scroll-x` and the phone's `.limits` hide theirs. xterm 6 hides the native scrollbar of its viewport and draws its own (`.xterm-scrollable-element > .scrollbar`).

The `web` layer has no test runner: pure logic that deserves a test lives in `shared/` and is tested from `server/src/<module>.test.ts`.

## Goals / Non-Goals

**Goals:**

- One component draws the edge of both columns, so the list and the scratchpads behave alike.
- The width rules (limits, folding threshold, keyboard step, the stored value's sanitising) are pure functions with tests.
- No layout jump when the column folds or unfolds mid-drag, and no pointer lost when its content swaps.

**Non-Goals:**

- Animating the width or the fold.
- Changing the folded strips' content or the shortcuts.

## Decisions

### D1. The width rules live in `shared/column-width.ts`

The limits (240 to 600 px, default 340 and 320, the middle's 240 px, folding under 120 px, a 16 px keyboard step) and four functions live in a new `shared/column-width.ts`:

- `columnLimit(layout, other)`: the most a side column may take, the layout's width minus the other column's and the middle's 240 px.

- `dragWidth(raw, limit)`: from the width the pointer asks for and the most the middle allows, `{ folded: true }` under 120 px, else `{ folded: false, width }` clamped to 240 and to the smaller of 600 and the limit (never under 240: the grid caps it further, see D3).
- `keyWidth(width, key, column, limit)`: the width after an arrow key (the right arrow widens the list and narrows the scratchpads), clamped the same way and never folded; null for any other key.
- `storedWidth(value, column)`: a stored preference back to a valid width, or the default when it is missing, not a number or out of range.

**Why**: the web layer cannot test them, and they are where the spec's numbers live. **Alternative**: inline in the component, untested; refused by the web standards for logic that deserves a test.

### D2. Two per-device preferences, separate from the folded flags

`Prefs` gets `listWidth` and `padsWidth` (defaults 340 and 320). Folding keeps its own flags, so a fold by drag sets `sidebarCollapsed` / `scratchpadsCollapsed` and leaves the width as it was before the drag started, and unfolding by button or shortcut brings it back. `load()` already merges defaults; the component reads the width through `storedWidth`, so a corrupt or old value cannot break the grid.

**Why**: per-device like the folding (owner's decision); one value per column instead of an object keeps `setPref` calls simple. **Alternative**: a hub setting; refused, a width depends on the screen.

### D3. The grid takes the widths from custom properties and caps them in CSS

`App.tsx` sets `--list-pref` and `--pads-pref` inline on `.layout.desktop` (a computed value, which the web standards allow inline). The stylesheet derives `--list-w: var(--list-pref, 340px)` and `--pads-w: var(--pads-pref, 320px)`, and the existing `.folded` / `.pads-folded` rules still override them with 56 px, because they set `--list-w` / `--pads-w`, not the inline properties. The grid columns become `minmax(0, var(--list-w)) minmax(240px, 1fr) minmax(0, var(--pads-w))`: the middle never goes under 240 px, and when the browser window is too narrow for both stored widths, the grid shares what is left evenly between the side columns, up to their widths. A first version capped each column with `min(var(--list-w), calc(100% - var(--pads-w) - 240px))`; tried in the browser with both columns at 600 px on a 1000 px window, it left them at 145 px each and the middle at 695 px, since each cap used the other column's stored width.

**Why**: a resize of the browser needs no JavaScript, and the stored width is never rewritten by a smaller window, so it comes back when the window grows again. **Alternative**: a `resize` listener that recomputes widths; more code, and it would have to decide which column to shrink.

### D4. One `ColumnEdge` component, kept mounted across the fold

A new `web/src/components/ColumnEdge.tsx` renders a `role="separator"` element with `aria-orientation="vertical"`, `aria-label` («Ancho de la lista» / «Ancho de los scratchpads»), `aria-valuenow/min/max` (the stored width while folded too, which ARIA requires of a focusable separator, with `aria-valuetext` saying it is folded) and `tabIndex=0`, positioned absolutely over the column's inner border (8 px wide, `cursor: col-resize`, `touch-action: none`). `App.tsx` renders each column as one `<aside>` whose class and children change with the fold, with the edge as its first child, so the edge element stays the same while the content swaps and keeps its pointer capture.

Dragging: `pointerdown` (main button) captures the pointer and records the other column's rendered width; each `pointermove` computes the raw width from `clientX` (the list: `clientX` minus the layout's left; the scratchpads: the layout's right minus `clientX`), the limit as the layout's width minus the other column minus 240, and calls `dragWidth`. The result goes to a module signal `columnDrag` (`{ column, folded, width } | null`, in `web/src/columns.ts`), which `App.tsx` prefers over the preferences while it is set, so the column follows the pointer without a `localStorage` write per move. `pointerup` and `pointercancel` write the preferences once (`listWidth` / `padsWidth` only when unfolded, and the folded flag) and clear the signal. A drag with no movement changes nothing, so a click on the edge does nothing. `dblclick` sets the column's default width and unfolds it. Arrow keys call `keyWidth` from the column's rendered width (a narrow browser window may show it narrower than the stored one) and write the preference at once; on a folded column they do nothing, since the strip's own button and the shortcut unfold it (the spec says so since the adversarial review, finding R1-01).

While `columnDrag` is set, `.layout.desktop` carries `column-dragging`, which sets `cursor: col-resize` and `user-select: none` on the whole layout, so the cursor does not flicker and text is not selected while dragging over the window.

**Why**: one component for both columns, and the fold mid-drag stays smooth. **Alternative**: the edge inside `Tree` / `Scratchpads`; it would unmount on fold and lose the drag.

### D5. The terminal waits for the drag to end

`TerminalView`'s `ResizeObserver` callback does nothing while `columnDrag.peek()` is set, and a `subscribe` on `columnDrag` schedules one fit when it goes back to null. The keyboard and the double click change the width without a drag, so the observer fits as before.

**Why**: the spec asks for one tmux resize per drag; the 60 ms debounce alone would resize on every pause. **Alternative**: a longer debounce for everyone; it would slow down the fit after a browser resize too.

### D6. Themed scrollbars with the WebKit pseudo-elements and the standard properties for Firefox only

Inside `@media (hover: hover) and (pointer: fine)`, so touch screens keep their system scrollbar:

- Chrome and Safari: `::-webkit-scrollbar` 10 px, transparent track, a thumb with a 2 px transparent border and `background-clip: padding-box` (so it looks 6 px and rounded), `var(--surface1)` at rest, `var(--surface2)` while the pointer is over the scrollable element, `var(--overlay0)` while it is over the thumb, and a transparent corner.
- Firefox: under `@supports not selector(::-webkit-scrollbar)`, `scrollbar-width: thin` and `scrollbar-color: var(--surface1) transparent`, with `var(--surface2)` on `:hover`.

The light theme's current `scrollbar-color` on `:root` and its `scrollbar-width: thin` on `.scroll` and `textarea` are removed: since Chrome 121, setting either standard property on an element makes Chrome ignore the WebKit pseudo-elements on it, and `scrollbar-color` is inherited. Both themes then share the rules and take their colours from the custom properties, so a theme switch repaints them at once. `.scroll-x` and `.limits` keep `scrollbar-width: none` plus their `::-webkit-scrollbar { display: none }`. xterm's own scrollbar is drawn with DOM elements, not a native scrollbar, so the rules do not reach it.

**Why**: CSS only, as the owner decided. **Alternative**: only the standard properties everywhere; Chrome would then give no rounded thumb and no hover on the thumb.

## Risks / Trade-offs

- [On a browser window too narrow for both stored widths the side columns can go under 240 px] → the grid shares the room left evenly, and the middle keeps its 240 px, which is the requirement; the drag still never sets a stored width under 240 px.
- [A thumb hover rule for Firefox is impossible] → the spec says so; Firefox gets the area hover only.
- [The edge overlaps the middle by 4 px] → it sits over the column's border, above the window header's first pixels; the header's buttons start further in, and `cursor: col-resize` shows where it is.
- [Old stored preferences] → none exist for the new keys; `storedWidth` turns anything unexpected into the default.

## Migration Plan

None: new keys default to today's widths, and nothing else is stored. Rolling back leaves two unused keys in `localStorage`.
