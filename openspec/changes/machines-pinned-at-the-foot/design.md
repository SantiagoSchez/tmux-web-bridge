# Design

## Context

`Tree` (`web/src/components/Tree.tsx`) is the side list of the computer's sidebar, the phone's home and the phone's drawer. Today its root, `.tree.scroll`, is the only scrolling box and holds everything in a column: the banner, the notices of machines out of reach, «Pendientes», «Espacios», «Máquinas» and the version footer.

Three things depend on that single box:

- `startListDrag` (`web/src/listDrag.ts`) finds the box with `closest('.tree')`, scrolls it near its edges, and looks for the row's siblings in it. It accepts a drop anywhere within the siblings' parent, visible or not.
- `guardTouch` is registered once on `.tree` and stops the browser's scrolling while a row is lifted.
- `OfflineNotices` looks for the machine's row inside `.tree` and calls `scrollIntoView` on it.

The compact list's rules hang from `.tree.compact`.

## Goals / Non-Goals

**Goals:** the machines always in view at the bottom, five rows at most, «Pendientes» always in view at the top, and three independent scrolls, on the three places that show the side list.

**Non-Goals:** a setting for the number of rows or the share of each list; a different layout per device; any change to a row, its menu or the strip.

## Decisions

### D1. `.tree` stops scrolling and holds three scrolling boxes

`.tree` stays as the flex column that fills the side list, without `.scroll`. Inside it, in order: the banner of the lost connection with the hub; `.pending`, whose `.cards` is `.scroll`; `.tree-list.scroll`, with the notices of machines out of reach, «Espacios» and the text of an empty hub; `.machines`, whose `ul` is `.scroll`; and the version footer. The titles of «Pendientes» and «Máquinas» are outside their scrolling boxes, so they never scroll away.

The notices of machines out of reach go with the spaces, which are what they talk about. Fixed above «Pendientes» they would take a height with no limit, one notice per machine.

The effect of `Pending` that brings a new card into view needs no change: `scrollIntoView` scrolls `.cards`, and nothing else has to move. The card's `scroll-margin-top`, there to keep the title in view, goes away. The ring of the pulse (12 px) must not be cut by the box: the side padding holds it, and `.cards` gets some above and below.

The side padding moves from `.tree` to each box, so that each scrollbar sits at the edge of the sidebar. The bottom safe area stays on `.tree`, so it holds with and without the footer. A line under «Pendientes», like the one over «Máquinas», tells a card the box cuts from the list that follows. The scrollbars are the themed ones of every scrollable area, with no new rule.

Alternative considered: `position: sticky; bottom: 0` on `.machines` inside the one box. It needs less markup, but the spaces' scrollbar would run beside the machines, and the block would need an opaque background over the rows passing under it. The owner asked for separate scrollbars.

### D2. The heights are CSS: five rows, a third for «Pendientes», and the rest for the spaces

A row's height is a custom property, `--machine-row: 40px`, which the row takes as its height; its two lines and its button fit in it and neither wraps. The `ul` has `max-height: calc(5 * var(--machine-row))`. Nothing is measured in JavaScript.

`.pending` has `max-height: 33.33%` and does not shrink; its `.cards` takes what the title leaves. `.tree-list` is `flex: 1 1 0` with `min-height: 50%`, or `25%` after `.pending` (`.pending ~ .tree-list`). `.machines` may shrink down to its title (45 px, its line included) and, unfolded, one row, so on a short screen it is the machines that give up rows, all but one.

The headers of a phone on its side leave the side list 212 px of a window 300 px high with something pending. The minimums (a third, a quarter, the title and one row) fit in 204 px, but not with the footer's 31 px, so a window up to 400 px high does not show the version, which is also in Ajustes. In the same windows a pane's card of «Pendientes» takes the one line of the compact list (40 px) and its box less padding: a detailed card, 65 px, would not fit whole in the 43 px that a third leaves under the title. The ring of a new card may be cut there. A card with an OpenSpec change wraps, to send the change under that line, so its title leaves the state its least width: a long title would otherwise send the state to a line of its own. The compact list had that defect at any height, and the same rule fixes it there.

A shorter list, or one with the banner of the lost connection besides, makes `.tree` itself scroll (`overflow-y: auto`): nothing overlaps and everything stays within reach.

With five machines and many pending cards, a side list of 744 px (a phone upright) splits into about 248 px for «Pendientes», 211 px for the spaces and 285 px for the machines with the version. On its side, with 300 px, that is 100, 75 and 125 px, with two machine rows in view and no version.

### D3. A drag works on the scrolling box of its row

`startListDrag` takes the box from `closest('.scroll')` of the pressed row: `.tree-list` for a space or a window, the `ul` for a machine. It scrolls that box and looks for the siblings in it. `guardTouch` stays on `.tree`, which holds them all.

The place of a drop is limited to the visible part of the box: with separate boxes, the spaces hidden below the fold occupy the same coordinates as the machines, and a space released over «Máquinas» would otherwise move to a place nobody sees.

A row lifted near an edge does not scroll the list by itself. The two edges are almost half of the machines' box, and the fifth row lies whole in one of them: a long press there, without moving, would scroll the block and reorder the machines. So an edge scrolls only once the pointer has moved towards it from where the row was pressed, by more than the wobble of a finger (8 px).

### D4. The geometry of the drag is pure logic in `shared/list-order.ts`

The web layer has no test runner; its pure logic lives in `shared/` and is tested from `server/src/`. Two functions leave `listDrag.ts`:

- `dropIndex(y, box, rows)`: the index where a row would land, or `null` outside the visible part of the list.
- `edgeStep(y, box, from)`: how many pixels to scroll in this frame, negative upwards, 0 away from the edges and while the pointer has not moved towards the edge from `from`, where the row was pressed. The edge is 48 px, and at most a third of the box, so that in a block of two rows there is still a middle where nothing scrolls.

Both take plain numbers (`{ top, bottom }`), not DOM elements.

### D5. «Pendientes» and «Espacios» fold like «Máquinas», with one shared title

The three titles become one component of `Tree.tsx`: a button with `aria-expanded`, the chevron, the title and what goes at its right. «Máquinas» keeps there «N conectadas», only while folded; the other two always show their number, since the owner asked for the number without tying it to the fold. The number is part of the button's text, so a screen reader reads both. The class `.machines-toggle` gives way to a shared one.

The folds are `pendingFolded` and `spacesFolded` in `Prefs` (`web/src/prefs.ts`), false by default, beside `machinesFolded`. `load()` merges the defaults, so a device with stored preferences needs no migration.

«Pendientes» counts what it lists: panes and pending messages between agents. «Espacios» counts `listedSpaces`, the rows it draws. Its button takes the room up to the buttons of the head, which stay outside it. Folded, only the rows of the spaces go: the notices say something is wrong, and the text of an empty list holds the button that fixes it.

A new pending card does not unfold «Pendientes». Unfolding by itself would undo what the owner chose each time an agent finishes, which is the moment the card appears. The same holds for a message between agents: a tap on its notification opens the panel with «Pendientes» as it was, its number counting the message, one press away.

With a single machine its load line rises 10 px into the head of «Espacios», where it used to cover only an empty strip. The button of the title takes in exchange the 8 px of padding above it: 34 px of it stay free over the line (30 px in the compact list, whose head has half the padding), the letters of the title whole among them, and the line keeps its own height for its taps.

The heights with «Espacios» folded: `.tree-list` still takes the free room, so «Máquinas» stays at the bottom, but it needs only what it still shows. `.pending` may then take 60% of the height. When they do not fit, the machines shrink first, down to their title and one row; then `.pending`, down to its title and one card; and last `.tree-list`, which scrolls its head and notices. So on a phone on its side (212 px) one card and one machine still show whole.

In a window up to 450 px high the title of «Pendientes» keeps the height of a line (21 px): with the 40 px of the other titles, a card would not fit whole under it. The button is as wide as the list.

### D6. The palette dialog follows its own width

The grid had four columns from 600 px of window, but the dialog of a computer is 460 px wide at most, so each palette had some 100 px for three mascots of 42 px. The columns now come from the width there is (`repeat(auto-fill, minmax(…, 1fr))`), with the least width in which three mascots fit, and two columns on a phone 320 px wide. On a computer the dialog is wider than the others, for four columns. The mascots wrap as a last resort, if there is ever a fourth agent.

The entry of both menus uses `IconPalette`, the icon of Ajustes › Apariencia, as «Buscar» uses `IconSearch`.

## Risks / Trade-offs

- [With «Pendientes» folded, a question may wait unseen in the list] → its number stays in view at the top, and the notifications and the count of the header do not depend on the fold.
- [The unfolded block takes up to about 290 px from the spaces on every screen, version included] → the block folds, the device remembers it, and the list keeps at least half of the height.
- [A swipe that starts on the machines or on «Pendientes» no longer scrolls the spaces] → it is what separate lists mean; `.tree-list` keeps the middle of the screen.
- [On a phone, «Pendientes» shows two or three cards at once, and a long message between agents may need a scroll to reach its buttons] → the limit is a share of the height, so a taller screen shows more; checked with such a message in 4.4.
- [A machine's row taller than `--machine-row` would show less than five] → the row's height is the property itself, checked with the four load values, a long name and an error, at 240 px and on a touch screen.
