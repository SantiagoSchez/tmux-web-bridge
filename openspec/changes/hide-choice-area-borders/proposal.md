# Proposal: hide the choice areas at rest

GitHub issue: [#165](https://github.com/SantiagoSchez/tmux-web-bridge/issues/165)

## Why

The tap areas that the panel lays over a choice menu (its options, its «Submit» or «Next» row, a question's tabs and arrows) draw a 1 px lavender border at all times. With a few options and tabs, Claude Code's menu ends up covered in boxes the owner never asked to see. The areas must take a tap without changing how the menu looks.

## What Changes

- At rest, a choice area shows nothing: no border and no background. The menu looks as Claude Code draws it.
- On a device whose pointer hovers, a hovered area shows a faint tint, with no border.
- A pressed area shows a stronger tint, with no border.
- On a touch screen, where `:hover` sticks to the last element tapped, a tap leaves no mark once the finger lifts.
- Keyboard focus keeps its outline, so a focused area can still be found.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `claude-composer`: a new requirement, «The areas over a choice menu show only on hover or press», says what the areas look like at rest, on hover, on press and with the keyboard focus. «The options of a choice menu can be tapped» keeps its text.

## Impact

- Layers: `web` only (`web/src/styles.css`, the `.choice-area` rules). No other layer and no external service.
- Contracts: no API, payload, message, data or environment variable changes.
- Documentation: the catalogue section on tapping a choice menu's options (`docs/FEATURES.md`) says the areas are marked «con un borde suave»; it changes with the requirement.

## Non-goals

- Which rows take a tap, and what a tap sends: unchanged.
- The composer over a question's free-text option: unchanged.
- The look of any other button of the panel.
