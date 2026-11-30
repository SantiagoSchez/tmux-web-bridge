# Proposal

## Why

The side list leaves too much vertical space between one machine and the next, so fewer spaces fit on screen and the list looks loose. GitHub Issue #89.

## What Changes

- The gap above each machine in the side list is halved: from 16 px to 8 px in the detailed view, and from 8 px to 4 px in the compact view.
- The machine's header row, its spaces and its windows keep their heights.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change is visual only and no requirement describes this spacing, so the change sets `skip_specs: true`.

## Impact

- Layers: `web` (`web/src/styles.css`). No server, shared, extension or host-kit code.
- Contracts: none (no API, payload, data or environment variable).
- External services: none.

## Non-goals

- Changing the height of the machine header, the space rows or the window rows.
- Changing the spacing between spaces of one machine.
- The folded strip (`Rail`) on wide screens.
