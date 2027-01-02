# Proposal

## Why

Many tests of the repository fail now and then, most of them only when the machine is loaded, so a red run says nothing until it is repeated. Four have an issue (#237, #261, #278 and #281); the others were seen in full runs or while this change reproduced the first ones.

Reproducing them showed that seven of the failures are bugs of the product that an owner can meet on a slow device or with a loaded machine:

- A loaded machine can leave a line of its list of windows unfinished. The hub dropped that line, took the window as closed and ended a task whose agent was still at work.
- On a loaded machine, the kit never takes back the lock of a process that died, so every hook of that tmux server waits 10 seconds and loses the state of its agent.
- A question being read for one device is read again for another that asks more than 1.5 seconds later, which adds load to a machine that already has too much.
- «Marcar como leída» reads the machine again 300 ms after asking the kit to turn the mark. A machine that takes longer leaves the card in «Te esperan» until the next reading (#278).
- A Gemini switch can end with the machine on the old account: a login read before the switch wrote its own counts as another account, and closing the last agy completes a switch whose login had been overwritten (#237).
- The detail of a task takes the focus after its first paint, away from what the owner has started to write, so Enter closes the detail instead of sending (#281).
- The search, the menus and the dialogs listen to Escape only after their first paint, so an Escape pressed right away is lost.

The other failures are tests that measure too early, wait a fixed time or start a real program by accident.

## What Changes

- The hub waits until the kit has turned the mark of a finished turn, whatever it takes, and only then reads the machine.
- A list of windows that a machine leaves unfinished changes nothing, and after a minute of them the machine counts as one that does not answer.
- The kit takes back the lock of a dead process after 5 seconds at most.
- A question being read for one device is not read again for another that asks meanwhile, however long it takes.
- A login read that began before the hub wrote another one on that machine is discarded, and no look at the machine acts in the middle of a switch.
- A Gemini switch with no agy left is complete only once the machine is on the account chosen.
- The focus and the Escape of what opens over the panel are ready when it shows, not after.
- Each flaky test waits for the condition it needs. No timeout is raised, no retry is added and no test is skipped or removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gemini-accounts`: when a switch is complete, and which readings of a machine's login count after one.
- `task-board`: a turn marked as read on a machine that takes long to do it.
- `agent-providers`: the lock of a dead process on a loaded machine.
- `space-list`: what the hub makes of a list a machine leaves unfinished.
- `keyboard-shortcuts`: what opens over the panel answers the keyboard from the moment it shows.

## Impact

- **Layers**: `server` (`actions.ts`, `gemini-accounts.ts`, `host.ts`, `answers.ts` and their tests), `web` (the components that take the focus or listen to Escape, and the browser tests) and `host-kit` (`tmux-window-title.sh`, `scripts/test-spaces.sh` and `scripts/test-window-title.sh`).
- **External services**: none.
- **Contracts**: none. No endpoint, payload, stored file, migration or environment variable changes. `POST /api/tasks/<id>/seen` answers once the mark is turned, so it can take longer on a slow machine, and still fails after the 10 seconds every tmux command has.
- **Issues**: closes #237, #261, #278 and #281.

## Non-goals

- The tests' runners, their number of workers and their timeouts stay as they are.
- The tips that show beside an element (the window's details, a limit's) keep their listeners after the paint: they close by themselves when the pointer leaves.
- The restart of agy and the limit of one rewrite of the login a minute stay as they are.
- Making the whole suites faster.
