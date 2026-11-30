# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/92-reordenar-espacios-y-ventanas-arrastrando` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/actions.test.ts` and `server/src/host.test.ts` (the session sort by `@space_num`) and confirm they still describe the intended behaviour; record one line per module («tests up to date» or «tests updated/added in this change»).
  - `server/src/actions.test.ts`: tests up to date; tests added in this change (group 3).
  - `server/src/host.test.ts`: tests up to date (it pins no space order).
- [x] 2.2 Record that `host-kit/tmux-spaces.sh` has no tests (group 4 adds `scripts/test-spaces.sh`) and that `web` has no test runner (its pure logic goes to `shared/` and is tested from `server/`).

## 3. Hub: reorder actions (server)

- [x] 3.1 Write `server/src/list-order.test.ts` for `moveItem(ids, id, index)` of `shared/list-order.ts` («before the one now at index»; the list's length means last; an unknown id or the item's own place or the next one gives `null`, so nothing is sent) and see it fail; then add `shared/list-order.ts` and see it pass.
- [x] 3.2 Write tests in `server/src/actions.test.ts` for `windowSwaps(current, order)`: applying the swaps it returns to `current` gives `order` with the same set of indices, for moving up, down, to the first and last place, with gaps in the indices (1, 3, 7), and an order equal to `current` gives no swaps; see them fail, then implement `windowSwaps` in `server/src/actions.ts` (design D4) and see them pass.
- [x] 3.3 Add `{ op: 'orderSpaces'; sessions: string[] }` and `{ op: 'orderWindows'; session: string; windows: string[] }` to `ActionOp` in `shared/types.ts`, each with a JSDoc line.
- [x] 3.4 Write tests in `server/src/actions.test.ts`, with a fake host whose `runFormat` answers the current sessions or windows and whose `run` records the tmux argument arrays (a deliberate pin of the command line): `orderSpaces` sends one call of `set-option -t <session> @space_num <n>` separated by `';'` in the order received, leaving out the `_tw-` sessions; `orderWindows` sends one call of `swap-window -d -s … -t …` separated by `';'`; an order equal to the current one sends nothing; an order whose ids differ from the machine's (one missing, one extra, a repeated one) throws «La lista de espacios ha cambiado…» or «La lista de ventanas ha cambiado…» and sends nothing; an id that fails its regex throws before any tmux call. See them fail, then implement both cases in `runAction` (design D3) and see them pass.
- [x] 3.5 Audit every producer and consumer of `ActionOp`: `runAction` (`server/src/actions.ts`), `READ_ONLY_OPS` (both new ops stay out of it, so `index.ts` refreshes the machine after them), the `action` case of the `/ws` handler in `server/src/index.ts`, `hub.action` in `web/src/ws.ts`, and the callers group 5 adds; confirm `trello-extension/` does not use `ActionOp` (`grep -rn ActionOp trello-extension/src`). Record the list in this task.
  - Consumers: `runAction` (`server/src/actions.ts`, the two new cases), `READ_ONLY_OPS` (left out, so the machine is refreshed after them), the `action` case of the `/ws` handler (`server/src/index.ts`, unchanged: it passes every op to `runAction`).
  - Producers: `hub.action` (`web/src/ws.ts`, typed by `ActionOp`, unchanged) and the callers of group 5 (`moveSpace`, `moveWindow` in `web/src/menus.ts`).
  - `trello-extension/src` does not use `ActionOp`.
- [x] 3.6 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; this first commit carries the change's OpenSpec artifacts.

## 4. Host kit: keep the chosen space order

- [x] 4.1 Write `scripts/test-spaces.sh` (design D7), isolated as the host-kit standards say (own `TMUX_TMPDIR` under `/tmp`, `-L twbsp`, `-f /dev/null`, no `TMUX`/`TMUX_PANE`, fake `HOME`, cleanup that kills only its own server), running `host-kit/tmux-spaces.sh` with `TMUX` pointing at that server, as `test-window-title.sh` does. Its `expect` cases: after setting `@space_num` by hand to a new order and running `renumber`, the order stays; a new session goes last; closing the first one renumbers the rest 1…n in the same order; `goto <client> 1` targets the first in the chosen order (checked through `sessions_in_order`'s output if no client can attach); `resurrect-save` on a fake save file (with `@resurrect-dir` pointing at the test's folder) writes the sessions' lines in the chosen order. Make it executable and see it fail against the current script.
- [x] 4.2 Change `sessions_in_order` in `host-kit/tmux-spaces.sh` to sort by `@space_num` (spaces without one after the rest) and then by session id (design D2), update the script's header comment and the comment of the spaces block in `host-kit/tmux.conf` («numerado por orden de creación» no longer holds); verify `scripts/test-spaces.sh` passes.
- [x] 4.3 Add `scripts/test-spaces.sh` to the host-kit layer in `.claude/ka.json` (its `paths` and its `test` command, after the two existing scripts), run `ka sync`, and verify the regenerated `.claude/rules/ka-mandatory-steps.md` lists the new test command.
- [x] 4.4 Commit the group with `/ka:commit` once `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh` passes.

## 5. Panel: drag and menus (web)

- [x] 5.1 Create `web/src/listDrag.ts` (design D5): `startListDrag(down, item)` and the `listDrag` signal, with the mouse path (6 px threshold, swallowed click), the touch and pen path (400 ms long press, cancelled by an 8 px move or by lifting; `navigator.vibrate?.(10)`; swallowed click after the drop or a lift released without moving), the drop place computed only among the item's siblings, edge auto-scroll of the `.tree` scroller, and `pointercancel` dropping nothing. Register once, on the `.tree`, a non-passive `touchmove` listener and a `contextmenu` listener that call `preventDefault()` only while a row is lifted.
- [x] 5.2 In `web/src/components/Tree.tsx`, replace `dragHost` and `hostDrag` with `startListDrag` for the machine header (more than one machine), the space header, the single-row space and the window row; fade the dragged row and draw the drop line from `listDrag` (generalising `dragClass`); hide the hover tip while dragging.
- [x] 5.3 In `web/src/menus.ts`, rewrite `moveHost` on `moveItem` of `shared/list-order.ts`, and add `moveSpace(host, session, index)` and `moveWindow(host, session, window, index)`: each computes the new order with `moveItem`, checks `wsStatus`, replaces the host in `hosts` with a reordered copy (window indices swapped as `orderWindows` does), sends `hub.action(host.id, { op: 'orderSpaces' | 'orderWindows', … })`, and on failure puts back the previous host if `hosts` still holds the copy (design D6). The drag helper's drop calls them.
- [x] 5.4 Add «Subir», «Bajar» and «Poner arriba del todo» to `sessionMenu` and to `windowMenu` (moving the space when the window is a single-row space), disabled where they would not move anything.
- [x] 5.5 In `web/src/styles.css`, add the lifted-row and drop-line styles for spaces and windows (reusing the machines' `dragged`, `drop-before` and `drop-after` look, colours from `:root`), the dragging cursor, and `-webkit-touch-callout: none` and `user-select: none` on the list's rows under `(pointer: coarse)`.
- [x] 5.6 Check by hand against an isolated hub (two `local` machines on their own tmux sockets, as the testing standards and the touch-testing notes say), with `vite`, on a wide viewport with the mouse and on a phone-sized one with touch emulation through CDP: drag a machine, a space (header and single-row), and a window up and down, and see the numbers and indices change in tmux (`tmux -L … list-sessions -F '#{@space_num} #{session_name}'`, `list-windows`); a tap opens, a swipe scrolls, a long press released without moving opens nothing; a space does not land in another machine, a window not in another space; the window open in the panel stays open after moving it; the menu entries move and are disabled at the ends; a stale order (kill a window from tmux and drop before the panel hears of it, or send the action by hand) shows the error toast and the real order.
  - Checked 2026-11-30 against an isolated hub (machine A with this branch's kit, machine B without one): with the mouse at 1280 px, a window, a space by its header, a single-row space and a machine moved, with the line where they land, and tmux matched; a space dropped over the other machine moved nothing; the edge scrolled the list; the open window stayed open (header «0/2»); a new space went last with the kit; the menus moved and disabled at the ends; a stale order showed «La lista de ventanas ha cambiado…» and the real list. With CDP touch emulation at 390 px: a tap opened the window, a swipe scrolled without dragging, a long press released without moving opened nothing, a long press and drag moved a window without scrolling the list, and a machine moved by its header.
- [x] 5.7 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.

## 6. Run tests, typecheck and lint

- [x] 6.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and the host-kit test command (`scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh`), and verify they pass.
- [x] 6.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.

## 7. Documentation and changelog

- [x] 7.1 Run `/ka:update-docs`: the web standards (the list's drag helper `web/src/listDrag.ts` as the way to make a list row draggable, a common workflow), the server standards (the two new tree actions if a list names them), the host-kit standards (`tmux-spaces.sh` now has `scripts/test-spaces.sh`; the spaces are numbered in their chosen order), and the README if it says spaces are numbered by creation order.
- [x] 7.2 Add a changelog entry with `/ka:changelog` for the user-visible flow (reordering spaces and windows by dragging, machines with a finger, the menu entries) and the kit change (the kit must be updated for the order to stick).
- [x] 7.3 Commit the group with `/ka:commit`.

## 8. Review loop

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 8.2 Run `/ka:adversarial-review reorder-spaces-and-windows-by-dragging`: it applies because the change adds two variants to `ActionOp`, a message payload of the app websocket.
  - Run 2026-11-30: one HIGH (`orderWindows` changes the window each session shows: tmux keeps it by index) and one MEDIUM (unqualified window ids swap in another session where a window is also linked), both reproduced against an isolated tmux 3.8, fixed by 8.3 and 8.4; the LOWs are fixed by 8.5–8.7. The fix does not change the `ActionOp` payload, so the review does not run again.
- [x] 8.3 Fix the adversarial review's HIGH and MEDIUM findings (design D4, the requirement «Moving a window changes nothing else in tmux»): write `server/src/reorder.test.ts` against a real tmux of its own, as `server/src/paste.test.ts` does (own `TMUX_TMPDIR` under `/tmp`, `-S` socket, `-f /dev/null`, no `TMUX`/`TMUX_PANE`, a local `HostMonitor` that does not poll, skipped when the machine has no tmux), with these cases run through `runAction`: a space with «claude», «server», «logs» that shows «server» and a session grouped with it (`new-session -t`, named `_tw-…`) that shows «claude»: after moving «claude» last, `list-windows` gives server, logs, claude on the same indices, the space still shows «server» and the grouped session «claude»; a space with «one», «two» where «two» is also linked (`link-window`) into another session that was used last: after moving «two» first, the space lists two, one and the other session's windows and indices are unchanged; `orderSpaces` writes `@space_num` 1…n in the order received. See the first two fail against the current `orderWindows`. Then change `orderWindows` in `server/src/actions.ts`: read every session's current window (`list-sessions -F '#{session_id}\t#{window_id}'`) before the swaps, send `swap-window -d -s <session>:<a> -t <session>:<b>`, and append in the same call a `select-window -t <s>:<w>` for each session whose current window is one of the space's; see them pass. Remove the fake-host test that pinned the old `swap-window` command line (the real test replaces it), and keep the fake-host tests of the stale order and the bad id.
- [x] 8.4 In `web/src/components/TerminalView.tsx`, re-send `sel` when the open window's index changes, not only its id or its pane (design D4, its consequences), so a session the hub did not see still ends on the right window.
- [x] 8.5 Move the order logic the hub and the panel share into `shared/list-order.ts` (adversarial LOW 5; the web standards forbid re-implementing hub logic): a `bySpaceOrder` comparator (space number, then session id) used by `server/src/host.ts` and `orderSpaces`, and `reindexed(windows, order)` (the k-th window of `order` on the k-th smallest index) used by `windowSwaps` as its target and by `moveWindow`. Write their tests in `server/src/list-order.test.ts` first and see them fail. Drop the non-null assertions this leaves behind: `windowSwaps` and `moveWindow` look windows up through a `Map` and skip an unknown id (adversarial LOW 6), and `Tree` checks `ref.current` before `guardTouch`.
- [x] 8.6 In `web/src/listDrag.ts` (adversarial LOWs 3 and 4): clear `lifted` on the release, swallow only the one click that follows a drop (dropped at the first click, at the next `pointerdown`, on the next tick with a mouse and after `SWALLOW_MS` on touch), and prevent `contextmenu` from the `pointerdown` on a row until the release, so Android's long-press menu cannot open while the 400 ms timer is pending.
- [x] 8.7 In the `action` case of the `/ws` handler (`server/src/index.ts`), refresh the machine also when an action that is not read-only fails (ignoring an error of the refresh itself) and then answer with the action's error, so the panel shows the real order at once after a stale one (adversarial LOW 7; «A stale order is refused»).
- [x] 8.8 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; check by hand against the isolated hub of task 5.6 that moving the window open in the panel keeps its terminal on that window (the content, not only the header), and with touch emulation that a tap right after a drop opens the row and a long press shows no browser menu.
  - Checked 2026-11-30: 558 server tests and both typechecks pass. Against the isolated hub, with the space on «server» and the panel's terminal on «claude», dragging «claude» last left tmux with server, logs, claude; the space still on `@1`, the panel's `_tw-` session on `@0` and its terminal still showing claude's text. With CDP touch emulation, a tap 150 ms after a drop opened the row (it did not before the `pointerdown` stop: Chrome sends no click after a touch drag), a long press released without moving opened nothing, and a `contextmenu` during a pending long press was prevented and one with no finger down was not. With the mouse, the click after a drop was swallowed and the next click opened the row.
- [x] 8.9 Commit the group with `/ka:commit`.
- [x] 8.10 Open the pull request with `/ka:commit --pr`.
- [x] 8.11 Fix R1-01 of the first review round (design D3, the scenario «Two moves in a row»): in `server/src/reorder.test.ts`, add a case that sends two `orderWindows` of one space at once (`Promise.all`), the second computed on the order the first leaves (a, b, c → b, a, c → b, c, a), and checks tmux ends on b, c, a; see it fail. Then run `orderSpaces` and `orderWindows` of one machine one after another through a queue per `HostMonitor` in `server/src/actions.ts`, so a failed action does not block the next; see it pass. Make the `orderSpaces` case of that file build its own spaces instead of relying on the earlier cases (R1 SUGGESTION), say «Lista de sesiones inválida» / «Lista de ventanas inválida» in the plural (R1 NITPICK), and drop the `!` of the `swapped` test helper (R1 NITPICK). Run `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 8.12 Commit the group with `/ka:commit`.
- [x] 8.13 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 9. Feature catalogue

- [x] 9.1 Run `/ka:update-features reorder-spaces-and-windows-by-dragging` for the new `list-order` capability.
- [x] 9.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 9.3 Commit the catalogue with `/ka:commit`.

## 10. E2E pipeline

- [x] 10.1 The project has no E2E suite: this step does not apply.

## 11. Human review

- [x] 11.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. The drag on a real Android phone and an iPhone (long press, scroll, no browser menu) is checked here, since emulation does not reproduce their long-press quirks.
  - 2026-11-30: the owner took PR #94 as good without a manual review. The long press on a real Android phone and iPhone was not checked; it stays as a check on the owner's devices.

## 12. features-check before the archive

- [x] 12.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #92 and to remove the worktree. The kit change reaches the machines at the next release: say so when proposing it.
