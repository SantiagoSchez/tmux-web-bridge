# Proposal

## Why

The dialog that adds a task to twb exists twice outside the panel: in the Chrome extension, with the browser's own drop-downs and no mascots, and in the mail client, another repository with its own copy of the rules that choose the folder, the machine and the agent. Every change to the panel's launch fields has to be written three times, and the two copies fall behind: the last one, the folder before the machine, left the drop-downs of the extension as they were.

The owner decided that there is one dialog, made in twb, with twb's drop-downs, mascots and colours, and that both clients show it. On 2026-12-29 the owner chose how: the hub serves the dialog as a page, and each client shows it in a frame. This replaces the earlier idea of a compiled file attached to each release. No GitHub issue tracks this change.

## What Changes

- **The hub serves the dialog as a page of its own**, built with the panel from the same components. A client shows it in a transparent frame that covers its window. There is nothing to install, copy or update in the client when the dialog changes.
- **The page and its client talk by messages.** The client gives the title, the subtitle, the prompt, a help text, the proposed worktree name, the remembered choice and the theme, and does what the page asks: read the targets, read the branches and add the task. The page uses no session, makes no request to the hub and never sees the token.
- **The same page chooses a destination without a task**, for a client's settings: folder, machine and agent, with «Guardar».
- **The extension shows that page.** Its dialog gains twb's drop-downs and the mascots, always on, and takes twb's colours, light or dark as Trello or GitHub shows itself. Its own form goes.
- **Escape closes the open list first**, and only then the dialog.
- **The site's scripts cannot read or press the dialog.** Today they can: its elements are open to the page, and it answers a Ctrl+Enter that a script simulates, which launches an agent.
- **The button on GitHub waits for the page.** It appears once GitHub has built the page, some tenths of a second later than today. Until now a press in the first second was lost, and the buttons of a list made GitHub build the page twice.
- **What an option adds to its name stands at the right**, in the closed drop-down and in the mouse's list as in the sheet of a phone: a folder's machines, a machine's count. It reaches every drop-down of the panel.
- **What fails is said inside the dialog**, which keeps what the owner wrote. Today a refusal shows in a notice of the page.
- **BREAKING for an extension newer than its hub**: with a hub that has no such page, the extension says that the hub must be updated and adds no task. Today it works with fewer choices. An older extension with a newer hub works as before.
- **The dialog gets tests in real browsers**, run before the merge.

### Contract changes

- **New, for clients outside the repository**: the address of the page and its messages, described in the design and in `docs/launch-dialog.md`. From this release on, a change to them only adds optional fields and messages; a break is named in the changelog.
- **None in the API**: `GET /api/ext/targets`, `GET /api/ext/branches` and `POST /api/ext/tasks` stay as they are. What the extension keeps in `chrome.storage.local` keeps its shape.

## Capabilities

### New Capabilities

- `shared-launch-dialog`: the dialog twb gives to other programs: what it shows, what the client supplies, what comes back and how it behaves over a page that is not twb's.

### Modified Capabilities

- `browser-extension`: the dialog is the hub's page, in the site's light or dark; Escape closes an open list first on GitHub; a hub without the page, or that does not admit the browser, is reported; the button on GitHub is there only once a press on it counts; the behaviour with hubs that announce less goes, since the dialog now comes with the hub.
- `trello-launch-dialog`: Escape closes an open list before the dialog on Trello.
- `launch-agent`: the extension's agent selector shows the mascots.
- `launch-place`: the case of a hub that gives the extension no loads goes; a folder's machine shows at its right.
- `task-queue`: a machine's count shows at its right where a drop-down offers it.
- `panel-dropdowns`: with a mouse and in the closed drop-down, what an option says after its name shows at the right.
- `panel-build`: the dialog's page is never stored by a browser, like the panel's own.

## Impact

- **web**: a second build with the dialog, one file with a policy that forbids it any request; the launch fields take their data from who uses them, the panel or the page; the settings of the device are written to the browser's storage only by the panel. The panel behaves as before, and its look changes only in its drop-downs, whose options show their machine or count at the right. The layer gets a test command.
- **shared**: the types of the messages, and the rules of the choice that today live in the extension.
- **server**: the page is never cached.
- **browser-extension**: `content.ts` loses the form and its styles; the extension gains a page of its own, needed because GitHub's policy forbids frames of other sites, and which holds the hub's page.
- **Documentation**: `docs/launch-dialog.md` for who writes a client, the web, extension, server and testing standards, both `README.md` files and the feature catalogue.
- **External services**: none. Playwright comes in as a development dependency of `web`.

### Conditions for a client

- The browser has to reach the hub, not only the client's server. Both clients meet it today: whoever opens them is on the hub's network.
- A client with a content policy has to allow the hub's address in `frame-src`.
- A client served from a public address, with a hub on a private one, gets the browser's question about the local network. The extension does not, since its own page stands between.

### Non-goals

- The change of the mail client, which starts in its own repository once a release has the page.
- The panel's own form, «Nueva tarea» included: it also edits tasks, automations and scheduled messages, and shares only the pieces.
- An npm package, a custom element, or a file attached to the release.
- Themes other than twb's two, and languages other than Spanish.
- A setting to turn the mascots off in the extension.
- Limiting which sites may show the panel itself in a frame.
