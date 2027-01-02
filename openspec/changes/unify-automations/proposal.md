## Why

The panel has two near-identical features for the same need. The clock button of the left list creates «mensajes programados», which launch once, and Ajustes › Automatizaciones creates tasks that repeat. Each has its own store, form and list, so an owner who opens the clock button finds no way to repeat a task and does not learn that the other one exists. Neither can write to an agent that is already open, and every run of a repeated task leaves a window, and often a worktree, behind.

There is no GitHub issue: the owner asked for this change in the chat.

## What Changes

- One concept, «Automatizaciones», replaces both. An automation runs once, on chosen days at a time, every N hours, on a cron expression, or before the weekly limit of the machine's Claude account resets while enough of it is left.
- The right column gets a third tab, «Automatizaciones», beside «Notas» and «Archivos». It holds the whole list and everything done with it: create, pause, run now, edit, duplicate, delete, see the history of runs and go to the agent of a run.
- An automation can write to an agent that is already open instead of launching a new one. It delivers as the messages between agents do: at once even while the agent works, and opening the agent again when it was closed.
- An automation that launches agents can close the earlier runs the owner has already seen, with their worktrees when nothing in them would be lost.
- **BREAKING** The clock button «Programar mensaje» of the left list, the «Programados» list of the «Notas» tab and the section Ajustes › Automatizaciones are removed.
- **BREAKING** The endpoints `/api/scheduled` and the websocket message `scheduled` are removed. `/api/automations` takes the new fields, and the websocket message `automations` carries the list to every device. Only the web panel uses them.
- The hub migrates the stored data when it starts: `scheduled.json` goes into `automations.json`, and a copy of each file is kept as it was.

## Capabilities

### New Capabilities

- `automations`: what an automation is, when it runs, what it does, what happens to its earlier runs and how the panel shows and edits it.

### Modified Capabilities

- `scheduled-messages`: every requirement is removed; `automations` takes its behaviour over.
- `settings-screen`: the section «Automatizaciones» leaves Ajustes.
- `project-tree`: the right column has three tabs, and its folded strip three buttons.
- `space-list`: the head of the list loses the button «Programar mensaje».
- `palette`: «Acciones» also opens the new automation form, and no longer points at the settings.
- `agent-start`: its requirements name only automations, whose results show in the new tab.
- `agent-messaging`: twb delivers the message of an automation, which has no sending agent, and what only holds for the messages of agents says so.
- `board-agent-messages`: the last message an agent received can be that of an automation.
- `scratchpads`: the drawer of a phone has the three tabs.
- `push-notifications`, `panel-build`, `window-title`, `launch-agent`, `launch-place`, `worktree-base`, `agent-providers`: they name the scheduled message or its old places in the panel.

## Impact

- **Layers**: `server` (with `shared/`) and `web`. `browser-extension`, `stream-deck-plugin` and `host-kit` do not change.
- **Server**: `automations.ts` absorbs `scheduled.ts`, `agent-messenger.ts` takes messages with no sending agent, and `index.ts` changes its wiring and routes.
- **Shared**: `types.ts`, `schedule.ts` and `agent-messages.ts`; `scheduled.ts` goes away.
- **Web**: a new tab in `SideTabs.tsx`, one form and one list instead of two of each, and the texts of Ajustes, the palette and «Actividad».
- **Stored data**: `automations.json` gains fields and `scheduled.json` is no longer used.
- **External services**: none new. The limits come from the readings of the Claude accounts the hub already has.

## Non-goals

- Starting an automation from outside the hub (an API call, a GitHub event): it needs its own authentication and is a change of its own.
- Automations that depend on the limits of other agents' accounts than Claude's.
- Chaining automations, or running one when another ends.
- Catching up the missed runs of an automation that repeats: it waits for its next time, as today.
