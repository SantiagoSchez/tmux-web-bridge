# Design

## Context

The two fixes share a branch, not code. See proposal.md (Why).

- **Limits.** `HostMonitor.poll()` (`server/src/host.ts`) builds each machine's `HostInfo`. When a poll fails for any reason other than «no tmux server running», it keeps the previous info and only marks it `status: 'error'`; after `OFFLINE_GRACE_MS` (60 s) it empties `sessions`, but it carries `limits` over unchanged. Everything downstream reads `limits` from the published `HostInfo`: the panel's strip, and `checkLimits` in `server/src/index.ts`, which feeds the usage history and the automatic switch. «No tmux server running» already goes down the success path with an empty `limits`.
- **Page buttons.** `TerminalView` (`web/src/components/TerminalView.tsx`) shows «Página anterior», «Página siguiente» and «Ir al final» while `scrolledBack = pane.inMode || scrolledUp > 0`. In a full-screen program with the mouse on (Claude Code), tmux never enters copy mode, so `scrolledUp` alone decides. Today a dragged line moves it by one (`line` handler), a page button by `term.rows` in either direction (`page`), and «Ir al final» sets it to zero. Out of copy mode, the effect on `pane.inMode` resets it.
- The hub's `page` action (`server/src/actions.ts`) sends PPage or NPage to a full-screen program; a drag sends one wheel event per line. Each program decides how far a wheel step or a page key scrolls it, and the panel learns neither.

## Goals / Non-Goals

**Goals:**

- One place decides whether a machine's readings are still usable, so the strip, the history and the automatic switch agree.
- The page buttons never hide while the program may still be scrolled back.

**Non-Goals:**

- Measuring how far a full-screen program scrolled. The count stays an estimate, biased to keep the buttons.
- A per-reading age check in `checkLimits`: the statusline readings carry their own window times, and the existing checks (foreign, removed, closed windows) stay as they are.

## Decisions

### D1. A disconnected machine past the grace publishes empty limits

In the error branch of `poll()`, publish `limits: stale ? [] : this.info.limits`, next to the `sessions` it already empties. The first successful poll publishes the readings tmux holds, as it does today.

Every consumer reads `HostInfo.limits`, so emptying it there covers the strip, the usage history and the automatic switch with no change to `checkLimits` or `index.ts`. The `host` and `tree` messages keep their shape: an empty `limits` is already what a machine with no statusline sends.

Alternatives considered:

- Filter in `checkLimits` by `host.status === 'error'`: it would drop the readings at the first failed poll, with no grace, and the panel would still need its own filter for the strip.
- A separate grace for limits: the owner chose the same minute as the sessions.

### D2. The scroll count lives in `shared/scroll-back.ts`; a page down undoes only earlier page ups

A pure function takes the state and one event (a dragged line up or down, a page up or down with the terminal's rows, «Ir al final») and returns the new state. The state holds `count`, how far back the panel believes the program is (the page buttons show while it is above zero), and `paged`, the rows that page ups added and no page down has undone yet. Neither goes below zero, and `paged` drops to zero whenever `count` does:

| Event | New `count` | New `paged` |
|---|---|---|
| line dragged up | count + 1 | paged |
| line dragged down | count − 1 | paged |
| «Página anterior» | count + rows | paged + rows |
| «Página siguiente» | count − min(rows, paged) | paged − min(rows, paged) |
| «Ir al final» | 0 | 0 |

`TerminalView` keeps the state and calls the function from the `line` handler, from `page` and from `scrollToEnd`; the resets when the pane changes or leaves copy mode go back to the empty state.

A page down moves the program by the same amount a page up did, so taking back exactly what a page up added keeps the count honest; a page down never takes back what the finger added, because a wheel step and a page key move the program by different amounts. In wheel steps, a page up adds `rows` to the count and at most `rows` to how far back the program is, so the count stays at or above it, as long as a page key does not scroll the program further than `rows` wheel steps. That holds for Claude Code and for common editors, where one wheel step moves at least one line and a page key moves at most one screen. The function is tested from `server/src/scroll-back.test.ts`, as the web standards ask for the panel's pure logic.

Alternatives considered:

- Lower the count by `rows` on every page down, as before this change: that is the bug, because after a drag up the page down takes back more than the finger added.
- Never lower the count on a page down (the first version of this change): after «Página anterior» and «Página siguiente» the program is back at its end, but the page buttons stayed and hid the 📎, the 🎤 and the keyboard until «Ir al final» or a drag of a whole screen. Review round 1 (R1-01); the owner chose to undo the page ups.
- Lower it by a fraction of `rows`: any value is a guess about the program, and a guess that is too large brings the bug back.

## Risks / Trade-offs

- [The page buttons stay after the program is back at its end, when the owner dragged up and came down with more «Página siguiente» than «Página anterior»] → «Ir al final» hides them in one tap, and a drag down brings the count to zero. The spec allows it; the opposite (hiding too early) is the bug.
- [The terminal changes height between a page up and its page down] → the page down takes back the rows the terminal has now, and never more than the page ups added; a page key on a shorter terminal also scrolls the program less, so the count still does not fall below how far back the program is.
- [A machine that is slow but reachable keeps failing polls for more than a minute] → its readings drop and come back with the first good poll; the sessions already behave this way.
- [A program whose page key scrolls more than `rows` wheel steps] → the count can still reach zero early; no such program is known among those used in the panel, and a drag up shows the buttons again.

## Migration Plan

None: no stored data or payload shape changes. A rollback is a revert of the branch.
