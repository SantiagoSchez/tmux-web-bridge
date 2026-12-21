# Design

## Context

See proposal.md for why. What the code does today:

- `GitScanner` (`server/src/git.ts`), one per `HostMonitor`, runs `gitScript(paths)` on the machine: the worktree and branch of each pane's folder, then `CHANGES_SCRIPT` once per top folder. `parseGit` fills `changes`, and `apply()` copies them into `PaneInfo.changes` on every poll. A pane changing state, a new folder or 15 seconds start the next reading.
- Every OpenSpec surface of the panel reads `PaneInfo.changes`: `ChangeLines` in `Tree.tsx` (list and «Pendientes»), the header buttons in `WindowView.tsx`, the details in `HoverTip.tsx` (through `shared/window-details.ts`) and the «Propuesta de <cambio>» entries of `windowMenu` in `menus.ts`. Two do not: the menu's «Cambios de OpenSpec», shown whenever the pane has `git`, and the «Cambios» tab (`ChangeGraph.tsx`), which reads `GET /api/openspec/changes`.
- Hub settings follow the pattern the server standards give for «A new hub setting»: `HubSettings` in `shared/types.ts`, `DEFAULTS` and `update()` in `server/src/settings.ts`, the reaction in `settings.on('change')` of `server/src/index.ts`, the `settings` broadcast that `ws.ts` writes into `hubSettings`. `windowTitles` already reaches each `HostMonitor` as a field set at `attachHost` and on every settings change.
- The window tabs live in memory in `windowTabs` (`web/src/windowTabs.ts`); `closeTab` shows the tab to the left of the one closed.

## Goals / Non-Goals

**Goals:**

- One field, `openspec`, decides every OpenSpec surface, with the hub as its only source of truth.
- Off means the machines run no OpenSpec reading at all, not only that the panel hides it.

**Non-Goals:**

- Filtering `changes` in the panel while the hub still reads them.
- Remembering which «Cambios» tabs were open to reopen them when the setting comes back on.

## Decisions

### D1. The hub stops reading the changes, rather than the panel hiding them

**Context.** The panel could hide every surface by checking `hubSettings.value.openspec` in each component, while the hub keeps reading.

**Decision.** `HostMonitor` gets an `openspec` field, set like `windowTitles` at `attachHost` and in `settings.on('change')`, which it hands to its `GitScanner` (`scanner.changesOn = …` through a setter). With it off, `gitScript(paths, { changes: false })` leaves out the `CHANGES_SCRIPT` loop, the scanner forgets the changes it holds and calls `onChange` so the tree goes out without them at once. A reading that was in flight when it went off drops its changes when it ends. Turning it on marks the scanner due, so the `host.refresh()` the settings handler already runs starts a reading at once.

**Consequences.** The surfaces that read `PaneInfo.changes` (lines, header buttons, window details, proposal entries) need no change: they already show nothing for a pane without changes. Only the two surfaces that do not read it get their own check (D2, D3). The machines save the `CHANGES_SCRIPT` work.

**Offline machine.** While a machine does not answer, `HostMonitor` keeps publishing the sessions it last read (for `OFFLINE_GRACE_MS`), and the scanner's callback used to do nothing unless the machine was `ok`. Turning the setting off therefore takes the changes out of those held sessions too and sends the tree again, so a machine that is not answering does not keep its lines until it answers (round 2 of the review, R2-01).

### D2. The menu entry «Cambios de OpenSpec» checks the setting

`windowMenu` adds «Cambios de OpenSpec» only when `hubSettings.value?.openspec` is true and the pane has `git`. The entry cannot rely on `changes`, since it exists to reach the archived changes of a worktree that has no active one.

### D3. Turning the setting off closes the «Cambios» tabs in each panel

**Decision.** A pure `withoutTabs(tabs, shown, drop)` in `shared/window-tabs.ts` returns a window's tabs without those `drop` selects and the tab to show, with `closeTab`'s rule: a closed tab that was shown gives way to the nearest one to its left that stays, or the terminal. `closeTab` uses it too, so closing by hand and closing on the switch share one rule. `windowTabs.ts` exposes `closeChangeTabs()`, which applies it to every window with a `change` tab, and `ws.ts` calls it when a `settings` message arrives with `openspec: false`. It is tested from `server/src/window-tabs.test.ts`, as the other functions of that module are.

**Alternative.** Leaving the tab open with a notice that OpenSpec is off. Refused: the spec asks for nothing of OpenSpec to show, and the tab would hold a notice nobody reads.

### D4. `GET /api/openspec/changes` answers 409 while the setting is off

The route checks `settings.value.openspec` before anything else and answers `409 { error: 'OpenSpec está desactivado en Ajustes' }`, running nothing on the machine. 409 is the server standards' code for «wrong state». A tab that asks between the setting going off and its closing gets the error as any failed reading, and closes right after.

### D5. The section «OpenSpec» sits after «Antigravity», with its own icon

`SETTINGS_BLOCKS` gains `{ id: 'openspec', label: 'OpenSpec' }` between `agy` and `dictation`; `sectionValue` gives «Activado» or «Desactivado» from a new `SectionFacts.openspec`, as it does for dictation. `OpenSpecSettings` in `Settings.tsx` shows `ScopeLabel` `all` and one `Toggle` «Mostrar OpenSpec». The row's icon is a new `IconSquareCheck` in `icons.tsx`, a ticked square as «☑» is everywhere else for OpenSpec; no existing icon says it.

## Risks / Trade-offs

- [A reading in flight puts the changes back after the setting went off] → the scanner checks the flag when the reading ends and keeps no changes while it is off; a test of `GitScanner` covers it.
- [Turning it on waits for a poll] → turning it on marks the scanner due and the settings handler already calls `host.refresh()`, so the reading starts at once.
- [A panel on an older build ignores the field] → it keeps showing the menu entry and the tab; the hub serves the panel, so both update together.

## Migration Plan

`settings.json` without `openspec` loads with the default, `true`: whoever updates sees no difference. Rolling back drops the field, which the older `update()` ignores.
