# Design

## Context

See proposal.md for why. Every window of the «Tareas» view is a `Sheet` (`web/src/components/Sheet.tsx`). What centres a sheet on a computer are the rules under `.layout.desktop` in `web/src/styles.css`, and the «Tareas» layout (`tasks-layout` in `App.tsx`) carries neither `desktop` nor `mobile` on purpose: the web standards ask to style its sheets with media queries. Only the widths of the explorer's sheets have one (`@media (min-width: 900px)`), so they are wide but still anchored to the bottom. The phone's drag on the sheet's top has no `touch-action: none` either, which `.layout.mobile .sheet-top` gives the other views.

From the columns on, the explorer mounts each step over the one below it (`TaskExplorer` in `web/src/components/TaskExplorer.tsx`), the lower one `inert`. The card whole (`ItemDetail`) and the explorer's task form (`TaskForm` with `stacked`) are marked `stacked`, which makes their backdrop transparent, and both pass the explorer's `close` as the `Sheet`'s `onClose`. `Sheet` calls `onClose` on a tap on its backdrop, on Escape when it is the last backdrop in the document, and at the end of a drag down: so all three close the whole explorer. The phone's back button goes through `closeTaskStep` of `web/src/backButton.ts`, one step at a time, and the sheets' own back buttons («‹ <board>», «Volver») set the same step below.

## Goals / Non-Goals

**Goals:**

- The «Tareas» view's sheets centre on a screen 900 px wide or more, through media queries scoped to `.tasks-layout`.
- A stacked step of the explorer shades the one below.
- Tap outside, Escape and drag close one step of the explorer.

**Non-Goals:**

- Giving `tasks-layout` the `desktop` or `mobile` class.
- Changing the file viewer's stacked screens, which keep their transparent backdrop.

## Decisions

### D1. The «Tareas» sheets centre through media queries scoped to `.tasks-layout`

A block `@media (min-width: 900px)` right after the `.layout.desktop` sheet rules repeats them for `.tasks-layout`: the backdrop centres its sheet, the sheet takes the 16 px radius, the 16 px bottom padding and the 460 px width of a desktop sheet, and the grip hides. The explorer's own widths (`.sheet.places-sheet`, `.sheet.columns-sheet`…) come later in the file with the same specificity, so they still win. A `@media (max-width: 899px)` block gives `.tasks-layout .sheet-top` what `.layout.mobile .sheet-top` gives the other views, so a drag down on the phone is not taken by the browser as a scroll. 900 px is the breakpoint of `isDesktop` (`prefs.ts`), which `dragToClose` already follows.

Alternatives: adding `desktop` to the «Tareas» layout would bring every `.layout.desktop` rule (the columns, the header) into a view built without them, which the standards rule out. A sheet option for centring would leave every other sheet opened in the view (a dialog, the file viewer) at the bottom.

Consequences: a dialog or the file viewer opened over the board also centres on a computer, as they do in the other views.

### D2. The explorer's stacked steps drop `stacked`, which gives them their own shade

`stacked` only makes a sheet's backdrop transparent and keeps the drag from fading it. Without it, the card whole and the task form get the normal backdrop (`--backdrop-soft`) over the step below, which then shows dimmed under them, and their backdrop fades as they are dragged down. `TaskForm` loses its `stacked` prop, which nothing else passes. The file viewer keeps `stacked` for its screens.

Alternatives: a new `Sheet` prop for a stacked sheet with a shade would describe the same thing as a sheet that is not stacked; a `:has()` selector on the explorer's classes would hide the decision in the stylesheet.

### D3. The stacked steps close with their own way back

`ItemDetail` passes its `back` (to the columns) as the `Sheet`'s `onClose`, and `TaskForm` passes `back ?? close`: the explorer's form goes back to the card whole or to the columns, and the form of an Inbox task, which has no `back`, still closes. The form keeps calling `close` after «A la cola», «Ejecutar ya» or «Guardar», which shuts the whole explorer. The grid and the columns keep `close`: below them is the board. The focus goes back to what opened the closed step through the explorer's existing effect on its depth, and the history entry left behind is dropped by `backButton.ts` on the next back press, as with «Volver» today.

## Risks / Trade-offs

- [Two shades over the board darken it more with each step] → At most three sheets stack (columns, card whole, form); the backdrop colour is soft, and the step below stays readable as the context.
- [The web layer has no test runner] → The change is checked by hand in a browser against an isolated hub, on a 1440 px and a 390 px viewport.
