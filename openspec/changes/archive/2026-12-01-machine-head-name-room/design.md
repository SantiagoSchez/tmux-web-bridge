# Design

## Context

`HostBlock` in `web/src/components/Tree.tsx` renders a machine's head as a `.host-head` row: the `.host-toggle` button (chevron, dot, `.host-name`, the pending pill of a folded machine, then the state text: `${n} espacios`, `conectando…`, or `sin conexión` with its error in `title` and a touch tap that shows it as a toast) and the `.host-btns` (three 28 px buttons). Under it, `MachineLoad` renders the `.host-load` button with the load values (`LoadItems`), only for a connected machine with a reading; it opens the load detail through `useHoverTip` and, on a touch tap, `showHoverTip`. `.host-load` rises 15 px (13 px in the condensed list) into the bottom of the 40 px head so that it sits about 2 px under the name.

The state text sits between the name and the buttons, and `.host-name` is the only flexible item, so the state text takes its room (see proposal.md, Why).

## Goals / Non-Goals

**Goals:**

- One line component under the head for every machine shown by its name, whatever its state and whether a reading exists.
- The load detail and the offline error keep working as today, with a mouse and on a touch screen.

**Non-Goals:**

- A hover tip with the whole name for a name still cut: the head keeps its current behaviour.
- Any change to `shared/` or to the hub.

## Decisions

### D1. One `MachineLine` component replaces `MachineLoad`

`MachineLine` renders the line under the head in every case:

- A machine shown by its name (several machines, or one not connected): its state first, then, for a connected machine with a reading, « · » and the `LoadItems`.
- The single-machine view (`Espacios` title, connected): the `LoadItems` alone, and nothing without a reading, as `MachineLoad` did.

The state text and its offline error handling move out of `.host-toggle` into this component, so the head is left with the name and the buttons.

Alternative considered: keep `MachineLoad` and add a second line for the state. Rejected: two small lines make the head taller than needed and split one piece of information.

### D2. The whole line is the load detail's button when there is a reading

With a reading, the line is one `<button class="host-line">` holding the state and the values, so the existing hover tip and touch tap cover it, and `text-overflow: ellipsis` cuts the line as one piece of text when it does not fit. Without a reading, the line is a `<div class="host-line">` with no tip. An offline machine's line is a `<div>` holding the `.host-offline` span, which keeps its `title` and its touch tap that shows the error toast; it no longer needs to stop the click from folding the machine, since it is outside `.host-toggle`.

Alternative considered: the state as a plain span and only the values as the button. Rejected: an inline button does not take part in the line's ellipsis, so a long line would overflow or wrap instead of being cut, and the space count would not open anything anyway.

### D3. `.host-load` becomes `.host-line`

The class is renamed for what it now holds. Its rules (the rise into the head, the condensed list's smaller rise, the `solo` variant's left margin, the ellipsis) carry over unchanged.

### D4. The singular is written inline

«1 espacio» is written with `n === 1 ? '1 espacio' : `${n} espacios``, as the panel already does for «1 ventana» or «1 sesión libre». No `shared/` helper: the rule is one ternary and the web layer has no test runner; the check is the manual one in the browser.

### D5. The head's buttons stay above the line, and the line is only as wide as its text

`.host-line` rises 15 px into the 40 px head (13 px in the condensed list), so it overlaps the bottom of the name's button and of the head's buttons («+», «Programar mensaje», «⋯»), which are 36 px high. Before this change the line existed only with a reading and held only the values, so it rarely reached the buttons; now it exists for every machine shown by its name and starts with the state, so it does. Two rules keep every tap where it was:

- `.host-btns` gets `position: relative; z-index: 1`, so the buttons are painted, and hit, above the line over their whole box. A tap on the part of the line under a button reaches the button.
- `.host-line` gets `width: fit-content` (still capped by its `max-width`), so a plain `<div>` line covers the name's button only under its text, as decision D3 of the change that brought the line up under the name already accepted, not across the whole row.

Alternative considered: cap the line's width so that it stops before the buttons' column. Rejected: it would leave the line about 200 px in a 340 px sidebar and cut the load values of almost every machine.

## Risks / Trade-offs

- [A connected machine without a reading gains a second line, so its head grows by about 6 px] → Accepted: the line stays in the same place when the first reading arrives, so the list does not jump.
- [The space count opens the load detail on hover] → Accepted: the detail describes the same machine, and splitting the button breaks the line's ellipsis (D2).
- [No automated test covers the layout] → The web layer has no test runner; the task list includes a manual check in a browser at phone and desktop widths, against an isolated hub, in the detailed and the condensed list.
