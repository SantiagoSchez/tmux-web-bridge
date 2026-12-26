# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/spaces-first-list` from `master` in its own worktree with `/ka:git-worktree create`. There is no GitHub issue, so the name carries no number.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches (`server/src/actions.test.ts`, `reorder.test.ts`, `list-order.test.ts`, `status.test.ts`, the tests of `host.ts`, `order.ts`, `mascot-palette-renames.ts` and `shared/launch-agents.ts`) and write one line per module: «tests up to date» or «tests updated/added in this change».
  - `actions.test.ts`: tests updated in this change (the ones of `orderSpaces`); the rest up to date.
  - `reorder.test.ts`: tests updated in this change (the one of `orderSpaces`); those of `orderWindows` up to date.
  - `list-order.test.ts`: tests up to date (`bySpaceOrder` still orders a machine's own spaces).
  - `status.test.ts`: tests updated in this change (the order of panes and the first window); the rest up to date.
  - `host.test.ts`, `host-refresh.test.ts`: tests up to date.
  - `host-offline.test.ts`: tests added in this change (`offlineSince`); the rest up to date.
  - `order.ts`: has no test and does not change.
  - `mascot-palette-renames.test.ts`: tests up to date.
  - `launch-agents.test.ts`, `launch-choices.test.ts`: tests up to date; what several machines add gets its own file.
- [x] 2.2 List the tests that describe what changes (`orderSpaces`, the order of panes and the first window in the status route) with the group of this change that updates or deletes each.
  - Group 3 updates, in `status.test.ts`, «a connected machine carries the link of its first space's first window, in the panel's order» and «the most urgent pane comes first, then the space number, the window index and the pane index».
  - Group 4 deletes the tests of `orderSpaces` in `actions.test.ts` and «orderSpaces numbers the machine's spaces in the order received, leaving out the panel's sessions» in `reorder.test.ts`.

## 3. The order in the hub

- [x] 3.1 Delegate this group to `ka-developer`: layers server, tasks 3.2 to 3.7, `design.md` (D1 to D5, D10) and the spec deltas.
- [x] 3.2 Test first, then write `shared/space-order.ts` with `SpaceRef`, `listSpaces`, `hiddenSpaces` and the move before another space. Verify in `server/src/space-order-list.test.ts`: numbers across machines, a machine out of reach keeps its numbers, an entry a connected machine lacks is skipped, a session with no entry goes last, a move up, down, to the end and to its own place.
- [x] 3.3 Test first, then write `SpaceOrder` in `server/src/space-order.ts` (`see`, `move`, `forget`, `list`, the file through a temporary one). Verify in `server/src/space-order.test.ts` with sequences of snapshots over a temporary directory: every scenario of the ADDED requirements of `list-order`, a restore in two readings, a second restart, a rename with the hub stopped, and an unreadable file.
- [x] 3.4 Test first, then write `spaceMove(msg)`. Verify that it refuses an unknown machine, a name that is not a string of 1 to 256 characters and a malformed `before`, and that a move of or before a space not in the order gives «La lista de espacios ha cambiado: vuelve a intentarlo» and changes nothing.
- [x] 3.5 Add `moveSpace` and `spaceOrder` to `shared/types.ts` and wire the store in `server/src/index.ts`: creation, `see` on `change` before the machine's broadcast, `forget` on deletion, the first send before `tree`, and the `moveSpace` case with its `result`. Verify with 7.1.
- [x] 3.6 Test first, then add `HostInfo.offlineSince` in `server/src/host.ts`. Verify that it is there from the first failed reading, does not change with the next ones and goes once connected.
- [x] 3.7 Test first, then pass the order to `hubStatus`. Verify in `server/src/status.test.ts` that panes of the same state and the first window follow the list, and that `spaceNum` is still the machine's.
- [x] 3.8 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts.

## 4. One list in the panel

- [x] 4.1 Delegate this group to `ka-developer`: layers web and server, tasks 4.2 to 4.9, `design.md` (D3, D4, D6, D10) and the spec deltas. The approved sample's markup and styles are described in `space-list` and `machine-head`.
- [x] 4.2 Add the order's signal and the computed list to `web/src/state.ts`, and the `spaceOrder` case to `web/src/ws.ts`. Verify with the web typecheck.
- [x] 4.3 Rewrite `web/src/components/Tree.tsx`: the head «Espacios» with its buttons, one list of spaces whose rows share a parent, the badge at the end of a one-window row and of a space's header, the notice of a machine out of reach and the empty list. Style them in `web/src/styles.css` with the existing custom properties. Verify with 7.3.
- [x] 4.4 Write the «Máquinas» block: rows with dot, name, line and «⋯», the fold with its summary, the drag of a machine by its row, and the view of a single connected machine. Replace `collapsedHosts` with `machinesFolded` in `web/src/prefs.ts` and `web/src/menus.ts`. Verify with 7.3.
- [x] 4.5 Move a space over the whole list from the drag and from its menu, sending `moveSpace`, with the order applied at once and put back on failure, and nothing sent without a connection to the hub. Verify with 7.3.
- [x] 4.6 Make Ctrl+Shift+1…9 open the space with that number, and a machine's first space the first of its spaces in the list. Verify with 7.3.
- [x] 4.7 Read the computed list in `pending`, `Palette.tsx`, `Grid.tsx` and `LimitsBar.tsx`. Verify that `rg "num \?\? 99" web/src` finds nothing.
- [x] 4.8 Remove `orderSpaces` from `shared/types.ts` and `server/src/actions.ts` with its tests, keeping those of `orderWindows`. Verify that `rg orderSpaces server shared web` finds nothing and that `actions.test.ts` and `reorder.test.ts` pass.
- [x] 4.9 Delete the styles and helpers left without use (`host-head`, `host-toggle` and the machine folding). Verify with `rg` on each name.
- [x] 4.10 Commit the group with `/ka:commit`.

## 5. «Nuevo espacio» on every machine

- [x] 5.1 Delegate this group to `ka-developer`: layers web and server, tasks 5.2 to 5.6, `design.md` (D8, D9) and the spec deltas.
- [x] 5.2 Test first, then write `shared/new-space.ts`: the groups and rows of several machines' folders with their search, what Enter opens and the reference machine of the agent selector. Verify in `server/src/new-space.test.ts`: the same folder on two machines, a group found by its own name, «Sueltas» last, Enter with one match, with the name on two machines and with none, and machines whose command starts no agent.
- [x] 5.3 Make `ProjectDialog` take several machines: folders that show as each machine answers, the line of a machine that fails, badges, each later step on the folder's machine, and the empty text. Verify with 7.4.
- [x] 5.4 Add the step «¿En qué máquina?» for «Otra carpeta», «Temporal» and «Vacío», with the ways back of `FolderStep`. Verify with 7.4.
- [x] 5.5 Point the head's button, the empty list and the single «Nuevo espacio» of `web/src/actions.ts` at the dialog with every connected machine, and a machine's «⋯» at the dialog with its own. Verify with 7.4.
- [x] 5.6 Open «Programar mensaje» and «Gestionar carpetas» on the machine of the open window, or the first one. Verify with 7.4.
- [x] 5.7 Commit the group with `/ka:commit`.

## 6. Audit of the payloads

- [x] 6.1 List every producer and consumer of `spaceOrder`, `moveSpace`, `closeOfflineNotice`, `HostInfo` and `HubStatus` in `server`, `shared`, `web`, `browser-extension` and `stream-deck-plugin`, and confirm each one is updated or not affected. Write the list under this task.
  - `spaceOrder` (server to panel): produced by `broadcastSpaceOrder` and by the first messages of a connection, in `server/src/index.ts`; consumed by `web/src/ws.ts` alone, which fills `spaceOrder` of `state.ts`. Updated.
  - `moveSpace` (panel to server): produced by `hub.moveSpace` of `web/src/ws.ts`, which `moveSpace` of `menus.ts` calls for the drag and the menu; consumed by `server/src/index.ts` through `spaceMove` of `space-order.ts`. Updated.
  - `orderSpaces`: no producer or consumer left in the code.
  - `HostInfo.offlineSince`: produced by `server/src/host.ts`, read by `shared/space-list.ts` for the «Máquinas» block. It is optional, so no other reader of `HostInfo` is affected.
  - `closeOfflineNotice` (panel to server): produced by `hub.closeOfflineNotice` of `web/src/ws.ts`, which the notice's button of `Tree.tsx` calls; consumed by `server/src/index.ts`, through `ClosedNotices` of `offline-notices.ts`. Added by group 11.
  - `HostInfo.offlineNoticeClosed`: produced by `hostView` of `server/src/index.ts`, read by `showsOfflineNotice` of `shared/space-list.ts`. It is optional, so no other reader of `HostInfo` is affected.
  - `HubStatus`: produced by `hubStatus` of `server/src/status.ts`, whose panes now follow the list's order; its shape does not change. Consumed by `stream-deck-plugin`, which takes the panes in the order they come and never reads `spaceNum`: not affected. `browser-extension` reads neither `HubStatus` nor `HostInfo`.
- [x] 6.2 List every place that flattens spaces by machine or reads `SessionInfo.num`, and confirm each one follows the list's order or needs the machine's own number. Write the list under this task.
  - Follow the list's order, through `listedSpaces` in `web/src`: `Tree.tsx`, `menus.ts`, `pending` of `state.ts`, `Palette.tsx`, `Grid.tsx`, `LimitsBar.tsx` and `shortcuts.ts`. On the server, `status.ts` through `listSpaces`.
  - Need the machine's own number: `bySpaceOrder` in `host.ts`, `server/src/space-order.ts` and `shared/space-order.ts` (the order in which a machine's spaces join the list), `spaceNum` of `status.ts`, and `web/src/updates.ts` (whether the machine's kit numbers its spaces).
  - `tasks.ts` offers the spaces of one machine to the extension, in that machine's order.
  - The rest look up one space or window, or visit all of them with no visible order: not affected.

## 7. Checks on a running hub

- [x] 7.1 Boot smoke test: start the hub on a free port with a temporary data directory, wait for its ready line, check that a WebSocket client receives `spaceOrder` before `tree`, and stop it.
- [x] 7.2 Start an isolated hub with two machines (a fake `ssh` and a tmux of its own for each, with `-f /dev/null` and its socket named in every call) for 7.3 to 7.5. Never the user's tmux.
- [x] 7.3 In a browser, at 240 px, on a wide screen and at a phone's size, in the detailed and compact lists: badges and cut names, numbers, drag with the mouse and by touch across machines, the menus, Ctrl+Shift+N across machines, the block folded and unfolded, and the view with a single machine.
- [x] 7.4 In the same hub: a folder on two machines, Enter with it, «¿En qué máquina?» and its ways back, the agent selector with two different commands, «Nueva ventana» and a machine's «⋯».
- [x] 7.5 Cut one machine for more than a minute, check the notice, the numbers and the block, and bring it back; restart its tmux with the same spaces and check that they take their places.

## 8. Fix of the review before the pull request

- [x] 8.1 Delegate this group to `ka-developer`: layers server (with `shared/`) and web, findings R1-01, R1-04 and R1-05, tasks 8.2 to 8.4, `design.md` (D5, D8) and the deltas of `list-order`, `new-space-dialog` and `scheduled-messages`. R1-02 and R1-03 are fixed in the deltas of `launch-agent` and `window-details`.
- [x] 8.2 R1-01: a machine whose reading has no space stays unseen, so its first spaces enter at the machine's place. Verify in `server/src/space-order.test.ts`, failing first, also across a hub restart.
- [x] 8.3 R1-04: Enter opens nothing while a machine has not answered, and the dialog says so when it would have opened a folder. Verify what Enter does in `server/src/new-space.test.ts`, failing first.
- [x] 8.4 R1-05: «Programar mensaje» starts on the open window's machine, connected or not, else on the first connected one, else on the first. Verify in `server/src/space-list.test.ts`, failing first.
- [x] 8.5 Commit the group with `/ka:commit` once the full test commands pass.

## 9. Fix of round 2

- [x] 9.1 Delegate this group to `ka-developer`: layer server, findings R2-01 and R2-02, tasks 9.2 and 9.3, `design.md` (D1, D2) and the delta of `list-order`.
- [x] 9.2 R2-01: a write of `space-order.json` that fails is logged, the hub keeps the order in memory and the next change writes it. Verify in `server/src/space-order.test.ts`, failing first, for a reading, a move and a machine removed.
- [x] 9.3 R2-02: the delta says that a machine's only space keeps its place when it closes. Verify that `server/src/space-order.test.ts` covers the scenario, and add the test if it does not.
- [x] 9.4 The hover detail of a space's header in `README.md` names its machine too.
- [x] 9.5 Commit the group with `/ka:commit` once the full test commands pass.

## 10. Fix of round 3

- [x] 10.1 R3-01: the scenario «The order cannot be written» speaks of the file of the order alone, which is what the fix of round 2 covers. The uncaught writes of `board.ts` and `usage.ts` come from before this change and stay out of it. No layer holds the finding's path, so nothing is delegated.
- [x] 10.2 Commit the group with `/ka:commit` once the full test commands pass.

## 11. Fix of the human review

- [x] 11.1 Delegate this group to `ka-developer`: layers server (with `shared/`) and web, tasks 11.2 to 11.4, `design.md` (D11, D12) and the delta of `space-list`.
- [x] 11.2 The store of the closed notices, the message `closeOfflineNotice` and `HostInfo.offlineNoticeClosed`. Verify in `server/src/offline-notices.test.ts`, failing first: closed while in `error` only, kept through `connecting`, `error` and a restart, dropped on `ok` and with the machine, and a failed write.
- [x] 11.3 The notice with its «Cerrar aviso» button, apart from the one that shows the machine's row.
- [x] 11.4 The badge at the top right corner of the row, above the buttons on a touch screen, in the detailed and compact lists.
- [x] 11.5 On an isolated hub, at a phone's size by touch, at 240 px and on a wide screen with the mouse, detailed and compact: the badge, the buttons under it, the drag, and the notice closed on one device, after a reload, after a restart of the hub and after the machine comes back and is lost again. The hub starts with the new store (boot smoke test).
- [x] 11.6 Bring `README.md`, the standards and the changelog entries up to date with both, with `/ka:update-docs`.
- [x] 11.7 Commit the group with `/ka:commit` once the full test commands pass.

## 12. Fix of round 5

- [x] 12.1 Delegate this group to `ka-developer`: layer web, finding R5-02, task 12.3, `design.md` (D12) and the scenario «A folded space in a narrow list» of the delta of `space-list`.
- [x] 12.2 R5-01: the audit of the payloads (6.1) names `closeOfflineNotice` and `HostInfo.offlineNoticeClosed`, with every producer and consumer.
- [x] 12.3 R5-02: on a touch screen the header of a folded space keeps its count and its attached dot clear of the badge and the buttons. Verify on the isolated hub by touch, at 240, 300, 320 and 360 px, detailed and compact, with none and with three state icons and a machine name that fills the badge.
- [x] 12.4 Commit the group with `/ka:commit` once the full test commands pass.

## 13. One row for a folder of several machines

- [x] 13.1 Delegate this group to `ka-developer`: layers server (with `shared/`) and web, tasks 13.2 and 13.3, `design.md` (D13) and the delta of `new-space-dialog`.
- [x] 13.2 Test first, then `shared/new-space.ts`: rows and headings with one place per machine, the joining of D13, the search, the folders gone from a disk and what Enter picks. Verify in `server/src/new-space.test.ts`, failing first.
- [x] 13.3 The dialog: the badge, the step «¿En qué máquina?» for a row, a «＋» and a «⋯» of several machines, with each path, and the ways back. Verify on the isolated hub at a phone's size by touch and on a wide screen, with a folder on two machines, one kept in different places, one gone from a disk, a git repository, a slow machine, and one machine alone.
- [x] 13.4 Bring `README.md`, the changelog entry and the feature catalogue up to date.
- [x] 13.5 Commit the group with `/ka:commit`.

## 14. Fix of round 6

- [x] 14.1 Delegate this group to `ka-developer`: layers server (with `shared/`) and web, finding R6-01, task 14.2, `design.md` (D13) and the scenario «A shared folder gone from one disk» of `new-space-dialog`.
- [x] 14.2 R6-01: the badge of a row and of a heading, and the path beside them, come from the machines whose disk has the folder, and from all of them when none has it. Verify in `server/src/new-space.test.ts`, failing first, and on the isolated hub.
- [x] 14.3 Commit the group with `/ka:commit` once the full test commands pass.

## 15. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 15.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 15.2 Run `pnpm --filter web typecheck`.
- [x] 15.3 Run `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`, since both read `shared/types.ts`.
- [x] 15.4 Run `ka pr-check --before-review`, fix every failure and commit the fix with `/ka:commit`.

## 16. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 16.1 Run `/ka:update-docs`: the server standards (the space order's store, and `orderWindows` alone as the action that reorders tmux), the web standards (the list's order comes from one computed signal) and the host-kit standards (the hub no longer writes `@space_num`).
- [x] 16.2 Update `README.md`: the shortcuts, «Nuevo espacio», «Ordenar la lista arrastrando», «Programar mensaje» and, in «Ruta de estado», the order of the panes and what `spaceNum` is.
- [x] 16.3 Bring the Purpose of `openspec/specs/list-order`, `machine-head` and `new-space-dialog` up to date in their main files.
- [x] 16.4 Add the changelog entry with `/ka:changelog`.
- [x] 16.5 Commit the group with `/ka:commit`.

## 17. Review loop
<!-- ka-step: 6 -->

- [x] 17.1 Run `/opsx:verify` and fix what it reports through the artifacts. When a file changed after group 15, run the test commands again and commit with `/ka:commit`.
- [x] 17.2 Run `/ka:adversarial-review spaces-first-list`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions and fix what blocks.
- [x] 17.3 Open the pull request with `/ka:commit --pr`.
- [x] 17.4 Verify the new scope (group 13) with `/opsx:verify` and run the commands of group 15 again.
- [x] 17.5 Rewrite the pull request's description to the new scope with `gh pr edit`.
- [x] 17.6 Run `/ka:review-pr` in rounds, each recorded with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered.

## 18. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 18.1 Run `/ka:update-features spaces-first-list`.
- [x] 18.2 Run `ka features-check --strict`, which must exit 0.
- [x] 18.3 Run `pnpm --filter server test` and, if a spec delta changed, `ka pr-check --before-review`; commit with `/ka:commit` once they pass.

## 19. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 19.1 Record that the project has no E2E suite, so this step does not apply.

## 20. Human review
<!-- ka-step: 9 -->

- [x] 20.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 5a693c1: deployed on the hub, which answers with that commit; it ran 9e38503 before.
  - at 98ee723: deployed on the hub, which answers with that commit, after the owner's yes; it ran 5a693c1 before.
- [x] 20.2 Ask the user with `AskUserQuestion` who reviews the pull request, and wait for the approval or record that the user takes it as good.
  - The owner tried the branch on the hub, asked for three changes, and then took it as good and asked for the merge.
- [x] 20.3 Record how the review ended with `ka review-rounds human-review`.

## 21. features-check before the archive
<!-- ka-step: 10 -->

- [x] 21.1 Run `ka features-check --strict`, which must exit 0.

## Workflow follow-up

- Archive the change with `openspec archive spaces-first-list -y`, run `ka pr-check --archived` and the test commands, and push the archive to the same pull request.
- Merge with the `squash` strategy after the owner's yes, checking the head commit first.
- Run `/ka:harness-feedback` and the after-merge action `Restore the hub after a branch trial`.
- Propose removing the worktree and its branch, and a release.
