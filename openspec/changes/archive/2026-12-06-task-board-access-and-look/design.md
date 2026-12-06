# Design

## Context

See proposal.md for the motivation. The current state that shapes the approach:

- The top bar (`web/src/components/Header.tsx`) holds the «Más vistas» chevron, the bell, the connections counter and the gear; `viewsMenu()` lists «Vista de ventanas», «Tareas» and «Actividad». `openTasks()`/`closeTasks()` of `web/src/router.ts` open the board over everything and go back to where it was opened. The bar is a size container with tighter buttons under 440 px and 380 px; on a computer it lives in the list's column, which can be as narrow as `COLUMN_MIN` (240 px).
- Configurable shortcuts are declared in `PANEL_SHORTCUT_IDS` and `PANEL_SHORTCUTS` of `shared/shortcuts.ts`, acted on in `bindShortcuts` of `web/src/shortcuts.ts`, listed by `ShortcutSettings.tsx` on their own, and kept per device in `prefs.shortcuts`, a partial map by id: a new id needs no migration.
- The board (`.tb` in `web/src/styles.css`) is a flat `var(--base)` page; tasks sit on `var(--mantle)` cards. A global `@media (prefers-reduced-motion: reduce) { * { animation: none !important } }` exists, but `*` does not match pseudo-elements.
- The panel has nine native `<select>`s: `LaunchFields.tsx` (machine, folder with `<optgroup>`), `BaseBranch.tsx` (two: loading, and the branches), `Folders.tsx`, `Machines.tsx` (`HubUrlPicker`), `KeybarSettings.tsx` (`.kb-field select`), `Automations.tsx` (hours) and `Files.tsx` (changes base). Each sits inside a `<label>` or carries an `aria-label`. Dialogs are `Sheet`s that close on Escape from a window `keydown` listener in the bubble phase, and on a click on their backdrop.
- `web/` has no test runner: pure logic it needs lives in `shared/` and is tested from `server/src/<module>.test.ts`. `fold` (accent- and case-insensitive matching) lives in `web/src/text.ts`, out of reach of `shared/`.

## Goals / Non-Goals

**Goals:**

- One drop-down component with one API for every call site, so no call site keeps a bare `<select>`.
- The drop-down's decisions (where the list goes, which option the keys reach, what a search leaves) as pure functions in `shared/`, tested.
- A background that costs no layout or paint per frame.

**Non-Goals:**

- A general popover or listbox framework beyond what the drop-down needs.
- Changing what any drop-down offers or does once a value is chosen.

## Decisions

### D1. The board shortcut: id `tasks`, ⌃⌥T on a Mac, Ctrl+Shift+L elsewhere, and it toggles

A new id `tasks` goes last in `PANEL_SHORTCUT_IDS` (so «Atajos» lists it after the quick note), labelled «Abrir el tablero de tareas». In `bindShortcuts` it closes the search if open, then calls `closeTasks()` when the route is `tasks` and `openTasks()` otherwise. It acts on any width, like the search and the quick note. Like the quick note, it claims the key and does nothing while a layer is open over the page (`dialog`, `sheet`, `fileViewer` or `taskLayer`): closing the board would unmount a task form and lose what was typed in it, and opening it would put it under the open sheet.

Defaults chosen against the browsers, the systems and the terminal: on a Mac, ⌘ letters are mostly the browser's (⌘T new tab), while ⌃⌥ letters are used by neither Safari, Chrome, Firefox nor macOS, and the quick note already lives there (⌃⌥N). Elsewhere, Ctrl+Alt+T opens a terminal on Ubuntu's GNOME and never reaches the page, Ctrl+Alt letters are AltGr characters on several keyboard layouts on Windows, Ctrl+Shift+T/N/W/Q/J/I/O/A/M/Y/G are taken by Chrome or Firefox, and Ctrl+Shift+L is free in both; it also passes `shortcutProblem` (Ctrl with Shift, not Ctrl with only a letter).

### D2. The board button sits right before the bell, and the bar's buttons share one width

A `IconBoard` button (`aria-label="Tareas"`, `title` «Tareas (<shortcut>)» through `shortcutLabel('tasks')`) goes between the chevron and `MuteButton`.

The owner asked for the five buttons of `.topbar-actions` to take one width. A custom property `--topbar-btn` (44 px, `--tap`, by default; 38 px under the bar's 440 px step; 32 px under its 380 px step; 28 px under a new 300 px step) sets the width of every one of them: the chevron loses its narrow 22/18 px width, and `.conn-btn` takes the same fixed width, with its icon and its count side by side at a smaller size (a count of two digits still fits in 28 px with a 14 px icon and an 11 px number). The new 300 px step keeps every button whole at the list's minimum of 240 px on a computer. There the brand has 63 px, too few for the fold button, the status dot, «twb» and a pending count together (before this change the count already covered the chevron there): at that step the brand's gaps tighten, «twb» takes 16 px, and while something is pending (`.brand:has(.pill)`) «twb» hides, so the count stays whole beside the dot. Checked by hand at 240, 340 and 360 px, with 1 and 12 connections.

Alternatives: the count as a badge over the icon's corner would change how the connections read and needs room above the button. Refused.

### D3. The background is the starfield the owner chose: CSS 3D stars on curved paths, generated once

The owner saw six proposals in a self-contained HTML page (a mock of the board, both themes, a reduced-motion switch) and chose «Viaje entre estrellas», with three changes: its origin low on the board so the middle column does not hide it, more stars, and curved paths instead of straight lines.

`web/src/components/Starfield.tsx` renders the layer, mounted first inside `.tb` and behind its content (`position: absolute; inset: 0; z-index: -1` in a `.tb` that is `position: relative; isolation: isolate; overflow: hidden`), `aria-hidden`. It holds a faint nebula (two radial gradients of `--mauve` and `--blue` mixed into transparency, centred on the origin, pulsing with `opacity`/`scale`) and a container with `perspective: 520px` and `perspective-origin` at the origin, `--ox: 50%; --oy: 84%`. In it, `STAR_COUNT` (400; 160 when the board is narrower than 600 px, to spare a phone's GPU) `<i>` stars, each a 2–5.5 px dot of one of the theme's accent colours with a `box-shadow` glow, placed at the origin. Each star's values are drawn once, when the component mounts (`useMemo`), and passed as CSS variables in its inline `style`, which the web standards allow for computed values: its angle `--a`, its distance from the axis `--r` (100–1050 px), its swirl `--sw` (30–75°), its duration `--d` (14–28 s), a negative `--delay` so the field starts full, its size and colour.

The flight is one keyframe pair on `transform` alone: from `rotate(var(--a)) translate3d(var(--r), 0, -1800px)` to `rotate(calc(var(--a) + var(--sw))) translate3d(var(--r), 0, 420px)`, with `opacity` fading in over the first 12 %. The browser interpolates the rotation and the depth together, so each star turns around the origin while it comes forward: a gentle curve in perspective. Nothing is laid out or repainted per frame, and no script runs after the mount (no `<canvas>`, no `requestAnimationFrame`).

Under `@media (prefers-reduced-motion: reduce)` the stars' and the nebula's animation is `none` (an explicit rule: the global `* { animation: none !important }` already matches the `<i>` elements, but the rule documents the fallback), and each star's base `transform` is a point of its own flight, `--p` (0.2–0.9, drawn with the rest), so the still field is spread over the board instead of gathered at the origin.

Readability: task cards stay opaque on `var(--mantle)`; the columns, which had no surface of their own, get a faint panel (`color-mix(in srgb, var(--base) 38%, transparent)`, a thin border, rounded) so the field shows through it, as in the chosen proposal; the header keeps its opaque `var(--mantle)`, and the limits bar and the phone's tabs get a translucent `var(--mantle)` surface, so their text never sits on bare stars. Whether the starfield reaches the rest of the panel is decided after the owner sees it on the board, in another change; a component of its own keeps that move cheap.

Alternatives: the other five proposals (a perspective grid with a sun or a tunnel, parallax dot layers, a rotating dotted sphere) were shown and not chosen. A `<canvas>` starfield would need a script loop on every frame. Refused.

### D4. `Select` of `web/src/components/Select.tsx` is the panel's only drop-down

```ts
interface SelectOption { value: string; label: string; disabled?: boolean; group?: string }
function Select(props: { value: string; options: SelectOption[]; onChange: (value: string) => void;
  class?: string; 'aria-label'?: string; disabled?: boolean }): JSX.Element
```

Options are data rather than `<option>` children, so the same list feeds the native picker and the panel's own. Options of one group are contiguous; the native branch renders them inside an `<optgroup label={group}>`. Every call site passes its current `class` (`text-input`, `mono`, `changes-base`, `auto-small`…), so the closed control looks as now; the keybar's `.kb-field select` rule is extended to its trigger. A value that matches no option (the machine of an automation removed since it was saved) shows an empty trigger and marks no option, as the native `<select>` shows nothing then: `chosenOption` of `shared/dropdown.ts` gives the option of a value or none, never a stand-in such as the first option, which would show a choice the form does not hold.

Alternatives: keeping `<select>` and styling its list is impossible (the opened list is the system's); a hidden `<select>` behind a custom button would leave two sources of truth. Refused.

### D5. The panel's list on a fine pointer, the native `<select>` on touch, decided by the same query as the styles

A signal `finePointer` in `web/src/prefs.ts`, from `matchMedia('(hover: hover) and (pointer: fine)')` with a `change` listener, the query the stylesheet already uses for mouse-sized fields. `Select` renders the native `<select>` while it is false. A touch laptop with a trackpad reports a fine primary pointer and gets the panel's list; a phone or a tablet, even with a keyboard, gets the system picker, as the owner decided.

Alternatives: `isDesktop` (width) would give an iPad in landscape the panel's list; `isTouch` (any touch point) would take it from touch laptops. Refused.

### D6. The list is rendered in a portal on `document.body`, positioned `fixed` from the trigger's box

`createPortal` of `preact/compat` (part of the installed `preact`) mounts the list on `document.body`, above every sheet (a z-index over the sheets' 50 and the file viewer's 60), so no `overflow` of a sheet, no size container (`.wv-head` holds the changes base drop-down) and no transformed ancestor cuts or moves it. Its place comes from `dropdownPlacement(anchor, listHeight, viewport)` of `shared/dropdown.ts`: below the trigger when the list fits there or there is more room below than above, else above; at least as wide as the trigger, kept inside the viewport with an 8 px margin, and a `maxHeight` of the room on its side. It is computed when the list opens and when the search changes its height; after the opening it keeps its side (`dropdownPlacement`'s `side`), so a list the search shrinks does not jump from above the trigger to below it. Only the keys scroll the list to the highlighted option: the mouse highlights the option under it without scrolling, which would move another option under the pointer.

It closes on a `pointerdown` outside the trigger and the list (a document listener in the capture phase), and that press neither moves the focus nor clicks anything, as with the system's list: the focus goes back to the trigger, and a press on a dialog's backdrop closes the list and not the dialog; on `resize`, and on a `scroll` whose target is not inside the list (a window listener in the capture phase). Because the list is outside the `Sheet`'s backdrop, a click inside it never reaches the backdrop's close handler.

### D7. Keyboard model: the focus stays on the trigger, or on the search field when there is one

The trigger is a `<button type="button" role="combobox" aria-haspopup="listbox" aria-expanded aria-controls>`; the list is `role="listbox"` with `role="option"` items (`aria-selected`, `aria-disabled`) and group headers `role="presentation"`. Ids come from `useId()` of `preact/hooks`. Without a search field the trigger keeps the focus and points at the highlighted option with `aria-activedescendant`; with one (more than 10 options), the field takes the focus and carries `aria-activedescendant` and the same key handling. Being a `<button>` inside the call sites' `<label>`, the trigger keeps the label as its accessible name and opens on a click of the label text.

Keys: the trigger opens on Enter, Space, ↓ and Alt+↓; in the list ↑/↓ move with `stepOption(options, from, ±1)`, Home/End with `edgeOption`, a printable letter (trigger only, not in the search field) with `typeAhead(options, from, letter)`, Enter chooses, Escape closes and returns the focus, Tab closes without choosing and lets the browser move the focus. Every key the list handles calls `preventDefault()` and `stopPropagation()`, so the `Sheet`'s Escape listener (bubble phase, on `window`) never sees an Escape the list consumed. A listener that catches Escape on its way down, before the list (the explorer's preview, in the capture phase on `window`), leaves it alone while a list is open, through `dropdownOpen()` of `Select.tsx`, and the panel's shortcuts, which only claim modified keys and F-keys, are not involved.

The search filters with `filterOptions(options, query)` of `shared/dropdown.ts`, which matches the folded label (accents and case ignored) and keeps each group's options contiguous so the headers follow; `fold` moves from `web/src/text.ts` to `shared/text.ts` for it, and its four importers in `web/` import it from there (the old module is deleted, no re-export).

### D8. What the pure module holds, and its tests

`shared/dropdown.ts` exports the `SelectOption` type, `chosenOption`, `dropdownPlacement`, `stepOption`, `edgeOption`, `typeAhead`, `filterOptions` and `showsSearch` (whether a list of that many options shows the search field, from 11; the threshold itself stays private, so the test checks 10 and 11 instead of restating it). `server/src/dropdown.test.ts` covers: below/above/flip and the clamp to the viewport; arrows skipping disabled options and stopping at the ends; type-ahead cycling among options that start with the letter, accents ignored; filtering by folded text, group headers kept only for groups with a match, and an empty result; the option of a value, and none for a value that matches no option. `fold` gets `shared/text.ts` and is exercised through `filterOptions`.

## Risks / Trade-offs

- [A browser or extension of the owner already uses Ctrl+Shift+L or ⌃⌥T] → The shortcut is configurable in «Atajos», and the shortcut listener runs in the capture phase, before the terminal.
- [The custom list misses a behaviour of the native one (screen readers, IME, scrolling with the wheel)] → The ARIA combobox pattern of D7, and touch devices keep the native picker. Checked by hand with the keyboard and the mouse on a computer, and with the system picker on a phone-sized touch emulation.
- [Hundreds of animated stars cost GPU and battery on a phone] → Only `transform` and `opacity` animate (composited), 160 stars under 600 px, everything stops with reduced motion, and the board is a screen the owner visits, not a resident one. Checked by hand at a phone's width with a CDP trace.
- [The bar overflows at the list's minimum width with the extra button and the wider chevron] → D2's 300 px step, checked by hand at 240 px with 12 connections.

## Migration Plan

No data or payload migration. A device that never changed its shortcuts gets the new default. A device that already set another panel shortcut to the board's default keeps it: `bindShortcuts` checks the board shortcut last, so the older one keeps acting, and the board's row in «Atajos» says, as the dictation's row already does for its own clash, «En este dispositivo coincide con «…», que es el que actúa», until the owner changes one of them. Rollback is a revert.
