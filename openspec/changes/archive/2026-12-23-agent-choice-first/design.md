# Design

## Context

`ProjectDialog` (`web/src/components/Dialogs.tsx`) draws the first screen and its steps. Each one renders `LaunchChoices` (the `AgentPicker` and `SkipPermissions`) inside its `.sheet-actions`. The chosen agent (`picked`) and the permissions preference live above the steps, so moving the component changes no state and no launch.

`AgentPicker` is a row of toggle buttons, used by `LaunchChoices` and by `LaunchFields.tsx`. The panel's drop-down is `Select` (`Select.tsx`): with a mouse its own list (`ListSelect`), on a touch screen the system's `<select>` (`NativeSelect`), which draws only text.

See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- The choices come before every control that launches with one tap.
- One drop-down in the panel: the agent selector reuses `Select`.

**Non-Goals:**

- Drawings in the search, the groups or any other drop-down.

## Decisions

### D1. The launch choices go first where a row launches, and stay by the button where a button does

The first screen and `RepoStep` render `LaunchChoices` as the first child of their `Sheet`. `WorktreeStep`, `OtherFolderStep` and `NewFolderForm` keep it in `.sheet-actions`.

The repo step needs it as much as the first screen: with no agent picked by hand, it proposes the folder's last agent, which can differ from the one the first screen showed, and a tap on «Sin worktree» launches it.

Alternatives considered:

- Only the first screen: the selector would jump from the top to the bottom between two consecutive lists that behave the same.
- Every step: in the ones with a form, the fields would move down for no gain, since their button is already after the choices.

### D2. «Saltarse los permisos» moves with the selector

Both decide how the agent starts, and a tap on a folder uses both. Leaving the checkbox at the bottom would keep the same problem for it.

### D3. The spacing is a rule of the choices as a direct child of the sheet

`.sheet > .launch-choices` gets the bottom margin that separates it from what follows. Inside `.sheet-actions` nothing changes. The empty `.sheet-actions` of the first screen goes away.

### D4. The agent selector is `Select` with an icon per option

`Select` takes an optional `icon: (value: string) => ComponentChildren`, drawn before the label in the trigger and in each option of `ListSelect`. `AgentPicker` becomes a `Select` over `AGENTS` that passes it, a `<Mascot state="rest">` hidden from screen readers since the name is beside it, only with the `mascots` preference on. `SelectOption` of `shared/dropdown.ts` stays plain data.

Alternative considered: a menu of its own for the agent. It would be a second drop-down with its own keys, placement and focus, which the standards refuse.

### D5. A `Select` with icons draws the panel's list on a touch screen too

`Select` picks `ListSelect` when `finePointer` is true or it has an `icon`. The system's picker cannot draw a mascot, and the owner uses the panel mostly from a phone. Without a fine pointer, the options of `.dropdown` are at least `var(--tap)` high. Placement, the press outside and the choice already work with pointer events, not only the mouse.

Alternative considered: the system's picker on the phone, with names only. It would drop what the owner asked for on the device they use most.

### D6. On a touch screen the open list is a layer of the back button

The system's picker closes with the phone's back button, so the panel's list has to. `state.ts` holds the open list as a signal with its closing function, in place of the `openLists` counter of `Select.tsx`, and `dropdownOpen()` reads it. `backButton.ts` counts it in `layers()` without a fine pointer, and `closeTop()` closes it before anything else, taking it out of the count at once as the other layers do. With a mouse it is not counted: each opening would add a history entry for nothing.

### D7. The selector takes a row, with the permissions under it

The selector is as wide as its row, up to the content of a computer's dialog (428 px), and «Saltarse los permisos» goes under it, or at its right in a wider sheet (the task form on a computer). The block still takes a row of its own in a footer, with the buttons under it.

Alternative considered: both in one row on a computer. With a mouse, «GitHub Copilot CLI» with its mascot and the checkbox with its text need about 440 px, more than the dialog has.

### D8. On a touch screen the open list follows its drop-down instead of closing

Opening the list takes the focus from a text field, so the phone's keyboard hides. On Android that changes the height of the window (`interactive-widget=resizes-content`), and the sheet, sized by it, may scroll. Both closed the list just opened. Without a fine pointer, the list is placed again when the height changes or something scrolls. It still closes when the width changes (the phone was turned) or when its drop-down leaves the window. A finger that scrolls the page presses outside the list first, which closes it. With a mouse nothing changes.

The rule is a pure function of `shared/dropdown.ts`, tested from `server`.

Alternative considered: ignoring the resizes of the first moments after opening. How long a keyboard takes to hide depends on the phone.

### D9. The open list follows its drop-down whenever it moves

The dialog can move the drop-down by itself: the folders arrive and «Nuevo espacio» grows, with no scroll and no resize of the window. While the list is open, each frame compares the box of the drop-down and the place of the list with those of the last time it was placed, and places the list again when they differ. It reads two boxes per frame, only while a list is open, and it applies with a mouse too, where a scroll or a resize still closes the list.

Alternative considered: a `ResizeObserver` on the sheet. A sheet at its full height does not change size when what is above the drop-down does.

### D10. The press that closes the list ends at the next press

The press outside ignores its own click until 600 ms after the pointer lifts. A right click opens the browser's menu, which takes the `pointerup`, so the next click was ignored however late. The next `pointerdown` now ends it too: a new press is never the one that closed the list. So does the browser's menu when a mouse opens it, since a key that presses a button sends a click with no `pointerdown`. The menu of a finger's long press does not end it: the click of that press may still come.

### D11. The list is drawn inside the dialog that holds its drop-down

The portal goes to the closest `aria-modal` element, and to the body when there is none. A screen reader may leave out what is outside a modal dialog, VoiceOver among them. The list keeps its fixed position: a sheet has no transform once it has opened, and its scroll does not cut a fixed element. While the sheet's opening animation runs (0.2 s) its transform shifts a list opened that early, and D9 puts it in its place when the animation ends, which is why D9 compares the place of the list too.

Alternative considered: `aria-owns` on the dialog. VoiceOver on iOS does not support it reliably.

## Risks / Trade-offs

- [Choosing an agent takes two taps instead of one] → The selector proposes the last agent launched, so most launches touch nothing.
- [The keyboard of a phone hides when the selector opens, and that resizes the window] → The list follows its drop-down (D8). Touch emulation has no keyboard, so the check changes the height of the window; a real phone confirms it in the human review.
- [A change in `Select` reaches every drop-down of the panel] → Without `icon` nothing changes; the browser check covers one other drop-down with a mouse and one on touch.
- [`web` has no test runner] → The order, the list, the back button and the fit are checked in a browser against an isolated hub, at 360 px and 1280 px wide.
