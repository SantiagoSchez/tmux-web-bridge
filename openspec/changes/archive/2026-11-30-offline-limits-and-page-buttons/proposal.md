# Proposal

## Why

Two bugs the owner hit on 2026-11-30, fixed together in one branch at their request.

1. **A disconnected machine keeps its stale usage limits** (Issue #103). When the hub cannot reach a machine, `HostMonitor.poll()` (`server/src/host.ts`) keeps publishing its previous info, `limits` included, for as long as the machine stays disconnected. It already drops the machine's sessions after a 60 s grace (`OFFLINE_GRACE_MS`), but not its statusline readings. A switched-off machine therefore keeps rows in the usage strip that only its last reading knows of (the removed account of Issue #101 stayed for that reason), and `checkLimits` keeps feeding those readings to the usage history and to the automatic switch.
2. **The page buttons vanish before Claude Code is back at its end** (reported in chat, no issue). In a full-screen program the panel cannot ask tmux whether the pane is scrolled, so it counts how far up the owner went: one per line dragged with the finger, a whole screen of rows per «Página anterior» or «Página siguiente». The units do not match what the program scrolls (a wheel step and a Page Down move it by different amounts), so going up with the finger and down with «Página siguiente» brings the count to zero while Claude Code is still scrolled back, and the page buttons (and with them the way back to the end) disappear.

## What Changes

- After the same 60 s grace with which the hub stops showing a disconnected machine's sessions, it stops publishing its statusline readings too: the panel, the usage history and the automatic switch no longer get them. A shorter outage keeps them, and they count again from the first poll that reaches the machine.
- The panel's count of how far a full-screen program was scrolled back never falls below what the program may still be scrolled: «Página siguiente» takes back only what earlier «Página anterior» added, never the lines dragged with the finger. The page buttons stay until the count is back to zero (dragging down, or paging down as many times as it paged up), «Ir al final» is pressed, or the pane changes. They may stay a little after the program is back at its end, which a tap on «Ir al final» settles; they never vanish before it.
- The count moves into `shared/` as pure logic, tested from `server`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `usage-limits`: a new requirement, a disconnected machine's statusline readings stop counting after the grace.
- `terminal-buttons`: a new requirement, the page buttons stay while a full-screen program may still be scrolled back.

## Non-goals

- Reading from Claude Code (or any full-screen program) whether it is scrolled: neither tmux nor the program reports it.
- Changing what «Página anterior», «Página siguiente» or «Ir al final» send to the pane.
- Changing the grace itself, or what a disconnected machine shows besides its limits.

## Impact

- Layers: `server` (`server/src/host.ts`, a new `shared/` module and its test) and `web` (`web/src/components/TerminalView.tsx`). No change to `host-kit` or `trello-extension`.
- No API, message or job payload, stored data or environment variable changes: the `host` and `tree` messages carry an empty `limits` for a machine disconnected past the grace, a value they already carry for a machine with no statusline.
- Issue: https://github.com/SantiagoSchez/tmux-web-bridge/issues/103
