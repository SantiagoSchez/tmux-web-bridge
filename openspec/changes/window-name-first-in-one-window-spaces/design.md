# Design

## Context

See proposal.md (Why). Two components render a one-window space as a row and a header (`isSolo(session)` of `web/src/state.ts`): `SoloSession` in `web/src/components/Tree.tsx`, whose first line is `session-name` (bold) followed by `win-meta` (12 px, dim) built from `[window.name if it differs, command, panes, zoom]`; and the header of `web/src/components/WindowView.tsx`, whose `wv-name` shows `session.name` when `solo` and whose `wv-sub` shows `window.name` when it differs, then the machine. The `web` layer has no test runner: its checks are the typecheck and a manual check in a browser (web-standards, Testing).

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

Decision: `WhereLine` takes an optional `space` and, when given, renders it first (`win-space`, ellipsised), then « · », then the branch, worktree or folder as today; with no folder known it renders the space's name alone. While the space's name and the branch or folder both fit, both show whole; when they do not, each keeps at least half of the line, and the one that needs less leaves the rest to the other. In CSS, a `.win-where` that holds the space's name (`with-space`) is a grid of three columns, `minmax(0, max-content) auto minmax(0, max-content)`, packed to the start (`justify-content: start`: the grid's default stretches its `auto` column, the separator's, with the room the names leave, which would push a short branch to the line's right edge): the grid gives each column its share of the free room equally, freezing a column once its content fits, which is that rule. A floor on the branch (`min-width: 5em`, tried first) was rejected: the sidebar's second line is about 120 px, so a short branch kept room it did not use and cut short space names that fit before.

Alternatives: leave it in the first line and accept that it hides (the tooltip and the header still show it); cut the window's name to leave room for part of the space's. The owner chose the second line: the name stays whole and the space stays visible.

Consequences: the window rows of a space of several windows call `WhereLine` without `space` and do not change. The first cut kept the space's name within half the line (`max-width: 50%`), even beside a short branch; the owner asked, on the review's suggestion R1-04, to let it take the room the branch leaves.

### D5. A name tmux gave does not lead, and the hub says which names tmux gives

Context: a window the kit does not name (no Claude Code, no ssh, no name set by hand) keeps tmux's `automatic-rename` on (`host-kit/tmux-window-title.sh`, `cmd_refresh`). Its default format is `#{?pane_in_mode,[tmux],#{pane_current_command}}#{?pane_dead,[dead],}`: the command, but `[tmux]` while the pane is scrolled back (the panel's own page-up button does it) and `zsh[dead]` for a dead pane. Leading with such a name would turn a list of shells into a column of «zsh», and flash «[tmux]» in the header while scrolling.

Decision: the hub reads tmux's window option in its poll (`#{automatic-rename}`, a format that reads options: `1` while tmux names the window, `0` once `-n` or `rename-window` named it) and sends it as `WindowInfo.autoName`. A one-window space leads with the space's name when `autoName` is true. A tmux whose formats cannot read the option gives an empty value, read as false: the window's name then leads, as for any other name.

Alternatives: compare the name with the active pane's command in the panel (the first fix of the adversarial review), rejected after the first pull request review: it misses `[tmux]`, `[dead]` and any user `automatic-rename-format`. Special-casing `[tmux]` and `[dead]` in the panel, rejected for the same reason with a custom format.

Consequences: `WindowInfo` gains a field (a payload change of the websocket's hosts state, additive; its producer is `server/src/host.ts`, its consumers `web` and the server's own tests); a name set by hand, a name the panel or the kit gave, and a generated title all have `autoName` false, so they lead.

### D6. One rule, `oneWindowNames`, in `shared/`, for every place that names a one-window space

Context: four places decided which name heads a one-window space, each with its own copy (`SoloSession`, the header of `WindowView`, `windowMenu` of `web/src/menus.ts`, `entries` of `web/src/components/Palette.tsx`), and they had diverged; the «tmux» tab passed the space's name as the window's (`WindowTabsRow`'s `name`), against `window-tabs`.

Decision: `oneWindowNames(session, window)` in `shared/space-names.ts` returns `{ lead, other, pinned, auto }`: the leading name, the other one (empty when equal), whether the leading name carries the pinned mark, and whether tmux names the window (`window.autoName`, D5). The four places call it; the row and the palette drop `other` when `auto`, since their small line already shows the command. It is pure logic, tested from `server/src/space-names.test.ts` as the web standards ask. `WindowTabsRow` always gets `window.name`.

Consequences: a fifth place that names a one-window space calls the same function.

## Risks / Trade-offs

- [Two equal names hide the space's name] → only when they are equal, so nothing is lost.
- [No automated test can cover a component of `web`] → the manual check in a browser covers each scenario of the spec on a wide and a phone-sized viewport, against an isolated hub.
