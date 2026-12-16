# Design

## Context

See proposal.md (Why). Two components render a one-window space (`isSolo(session)` of `web/src/state.ts`): `SoloSession` in `web/src/components/Tree.tsx`, whose first line is `session-name` (bold) followed by `win-meta` (12 px, dim) built from `[window.name if it differs, command, panes, zoom]`; and the header of `web/src/components/WindowView.tsx`, whose `wv-name` shows `session.name` when `solo` and whose `wv-sub` shows `window.name` when it differs, then the machine. The `web` layer has no test runner: its checks are the typecheck and a manual check in a browser (web-standards, Testing).

## Goals / Non-Goals

Goals: swap which name leads in those two places only, keeping every other part of the row and the header.

Non-goals: the row's tooltip, the grid's tiles, the space header of a space of several windows (see proposal.md, Non-goals).

## Decisions

### D1. The solo row keeps the space row's bold style for the window's name

Context: the solo row's first line uses `session-name` (weight 600), which is what makes it read as a space among the headers of the other spaces. A plain window row uses `win-name` (normal weight).

Decision: the window's name takes the place and the class of the current space's name (`session-name`), plus `pinned` when `window.pinned`. Where the space's name goes is D4.

Alternative: switch to `win-name`. Rejected: the row would lose its weight and stop reading as a space among the space headers.

Consequences: no CSS change. The accessible names of the row's buttons (`Nueva ventana en <space>`, `Cerrar el espacio <space>`) keep the space's name, since those buttons act on the space.

### D2. A pinned window name keeps its mark in the solo row and the header

Context: the `window-title` capability shows a name set by hand with the mark of a pinned name in the list and the header; the solo row showed the space's name, so it never carried the mark.

Decision: the window's name in the solo row and in the solo header carries `pinned` when the window has a pinned name, as a window of a space of several windows does.

Consequences: a generated title still shows unmarked, as `window-title` requires, because `window.pinned` is false for it.

### D3. The header's sub line is built from a list of the names that differ

Decision: for a solo window, `wv-sub` joins with « · » the space's name (when it differs from the window's) and the machine's name (when several machines show). This replaces the current string arithmetic that decides when to print the separator.

Consequences: the non-solo branch keeps `<space> · <index>/<count>` and its machine suffix as today.

### D4. The space's name starts the second line of the detailed list

Context: the first line's rule (`.win-line`) wraps the small text to a hidden second line when less than 4em of it fits after the name. A Claude Code title fills the first line in the sidebar and on a phone, so a space's name placed there would almost never show (seen in the manual check of 3.3).

Decision: `WhereLine` takes an optional `space` and, when given, renders it first (`win-space`, ellipsised, never wider than half the line), then « · », then the branch, worktree or folder as today; with no folder known it renders the space's name alone. `SoloSession` passes the space's name when it differs from the window's. The condensed list has no second line (`WhereLine` renders nothing there), so `SoloSession` puts the space's name first in the `win-meta` list only in that view, where it hides with a long name as the command does.

Alternatives: leave it in the first line and accept that it hides (the tooltip and the header still show it); cut the window's name to leave room for part of the space's. The owner chose the second line: the name stays whole and the space stays visible.

Consequences: the window rows of a space of several windows call `WhereLine` without `space` and do not change. One CSS rule for `win-space` and its separator.

## Risks / Trade-offs

- [Two equal names hide the space's name] → only when they are equal, so nothing is lost.
- [No automated test can cover a component of `web`] → the manual check in a browser covers each scenario of the spec on a wide and a phone-sized viewport, against an isolated hub.
