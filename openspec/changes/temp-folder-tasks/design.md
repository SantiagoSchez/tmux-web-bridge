# Design

## Context

See proposal.md for why. The pieces this change builds on:

- A task's target is `{ folder, sub? }` in `TaskRequest`, `TaskEdit` and `BoardTask` (`shared/types.ts`). `parseFields` in `server/src/board.ts` requires the folder; `taskError` in `shared/board.ts` refuses a task whose folder is no longer among the machine's; `TaskBoard.launch` hands the target to `launchTask` (`server/src/tasks.ts`) through `ExtLaunchRequest`, whose `ExtLaunchTarget` is a space, a folder, or both.
- «Nuevo espacio › Temporal» is `tempSpace` in `server/src/actions.ts`: `makeTempDir` makes `${TMPDIR:-/tmp}/twb-tmp-xxxx` (mode 700) and returns its real path (`pwd -P`); the space `tmp-xxxx` is opened there, its window gets `@twb_temp`, and the machine's command is typed through `projectCommand`. `TempFolders` (`server/src/temp.ts`) removes a folder once no marked window or pane uses it, and sweeps orphans older than 2 minutes after a reconnect. Only paths matching `TEMP_DIR` are ever removed.
- An agent's launch line comes from its provider's `launch(o: LaunchOptions)` (`shared/agent-claude.ts`, `shared/agent-agy.ts`).
- The panel's task form uses the shared launch fields (`web/src/components/LaunchFields.tsx`), also used by automations and scheduled messages. The extension's dialog is `browser-extension/src/content.ts`; its memory per board or repository is `PlaceMemory` (`logic.ts`).

What the agents do with trust, checked on a machine with Claude Code 2.1.353 and Antigravity 1.6.1 in an isolated tmux:

- Claude Code keeps trust in its account file (`~/.claude.json`, or `<CLAUDE_CONFIG_DIR>/.claude.json`) as `projects["<path>"].hasTrustDialogAccepted`. A folder inside a trusted folder starts without the prompt: trust is inherited from a parent. Its `--trust-workspace` flag is for non-interactive runs, not for an interactive session.
- Antigravity keeps trust in `~/.gemini/antigravity-cli/settings.json` as `trustedWorkspaces`, an exact-path list: trusting a parent does not cover a child. `agy --settings '{"trustedWorkspaces":["<dir>"]}'` merges into the settings for that session and skips the prompt, without writing the file. On the test machine that list already held three stale `/tmp/twb-tmp-xxxx` entries from earlier answers.

### The flow of a temporary task

```
panel / extension / mail client
  │ POST /api/tasks · /api/ext/tasks   { target: { temp: true }, … }
  ▼
hub: parseFields ── temp + worktree/base ──► 400
  │ TaskBoard.add / edit (Inbox, nothing on the machine yet)
  │ planQueue → taskError: machine still in the panel? (no folder check)
  ▼
TaskBoard.launch → launchOnHost → launchTask(target { temp: true })
  │ ssh: openTempSpace → mkdir twb-tmp/xxxx, new-session tmp-xxxx, @twb_temp
  │ ssh (Claude Code only, once per connection): trust twb-tmp/ in .claude.json
  │ send-keys: taskCommand({ …, trust: dir })   (Antigravity: --settings trustedWorkspaces)
  ▼
window closes → task to Done (existing rule) → TempFolders removes twb-tmp/xxxx
```

`GET /api/ext/targets` (and `/api/targets`) answers `tempTasks: true`, read by the extension to offer the choice.

## Goals / Non-Goals

**Goals:**

- One path for every temporary folder: «Temporal» and temporary tasks share the code that makes the folder, opens the space and trusts the folder.
- No write outside twb's own folder except the one trust entry in Claude Code's account file, and that write never loses what Claude Code wrote.

**Non-Goals:**

- Removing the stale `trustedWorkspaces` entries earlier versions left in Antigravity's settings: twb did not write them (the owner did, answering the prompt), so twb leaves the file alone.
- Removing old entries from Claude Code's `projects` that Claude Code adds for each `twb-tmp/xxxx` it runs in: Claude Code owns them.

## Decisions

### D1. A task's target is a folder or `{ temp: true }`

**Context.** A temporary task has no folder until it launches, so the folder cannot be its target. A separate field (`temp: true` beside an empty `folder`) would let both be set at once.

**Decision.** `target` becomes a union, `{ folder: string; sub?: string } | { temp: true }`, in `TaskRequest`, `TaskEdit`, `BoardTask` and `ExtLaunchTarget`. A helper `isTempTarget(t)` in `shared/` narrows it. `parseFields` accepts `{ temp: true }` (any other value of `temp` is refused), and refuses it with `worktree` or `base` with «Una tarea en una carpeta temporal no va en un worktree». `taskError` checks only the machine for a temporary target. `launchTask` handles it before the space and folder cases. The temporary task keeps its title as the window's name, as a task in a folder does.

**Consequences.** Every reader of `target.folder` must narrow first; the compiler lists them (the board card, the form, `launchTask`, the planner, the automations' and scheduled messages' checks, which keep refusing anything but a folder). `tasks.json` written before loads unchanged. An older hub refuses a temporary target with «Falta la carpeta», which is why D5 gates the extension on a flag.

### D2. Temporary folders live in `${TMPDIR:-/tmp}/twb-tmp/`

**Context.** Claude Code inherits trust from a parent folder, so one trusted parent covers every temporary folder only if they share one that holds nothing else. Trusting the machine's temp dir would trust whatever anyone drops there.

**Decision.** `makeTempDir` makes `twb-tmp/` (mode 700) if missing, then refuses to go on when it is a symbolic link or its owner is not the current user, then makes `twb-tmp/<suffix>` (mode 700) and returns its real path. All in one shell script. It answers both paths: the folder and its parent's real path (macOS answers `/private/var/folders/…`). `TEMP_DIR` accepts `…/twb-tmp/xxxx` and the old `…/twb-tmp-xxxx`; the sweep lists both. The space and window keep the names `tmp-xxxx`.

**Consequences.** Folders made by the previous version are still removed by the same rules, so no migration. A `twb-tmp` made by another user on a shared `/tmp` blocks temporary folders for this one, with a message that says so; on macOS `$TMPDIR` is per user, so this only matters on a shared Linux `/tmp`.

### D3. One function opens a temporary space for «Temporal» and for tasks

**Context.** `tempSpace` in `actions.ts` does the folder, the space or window, and the mark, then types the machine's command. A task needs the same, then types its own command.

**Decision.** Move that part into `openTempSpace(host, session?)` in `server/src/temp.ts`, returning the folder, its parent, the space and window ids and the pane. `tempSpace` and `launchTask` call it, then each types its own line. The task path opens a new space (a task never goes into an existing one).

**Consequences.** «Temporal» keeps its behaviour; its tests move with the function.

### D4. Claude Code: the hub trusts `twb-tmp/` once per machine, with a check-and-swap write

**Context.** The prompt can only be skipped by an entry in Claude Code's account file. The file is large and Claude Code rewrites it often (each start, each project), so a read-modify-write can lose an update. The server standards ask for a check and a change in one script with a SHA-256 version compare, and for the Claude Code folder to come from `CLAUDE_CONFIG_DIR` in the tmux server's global environment.

**Decision.** `ClaudeTrust` in a new `server/src/claude-trust.ts`, one per host:

1. A script reads the file's path (`<CLAUDE_CONFIG_DIR>/.claude.json`, else `~/.claude.json`) and prints it with its content; the hub hashes the bytes it read, so the hash is the one of the text it parses.
2. The hub parses it. When `projects["<twb-tmp real path>"].hasTrustDialogAccepted` is already true, it stops. A missing file is created with only that entry; an unparsable one is left alone.
3. Otherwise it sets that entry (keeping the rest of the object as it is) and sends the new content on stdin to a second script, which hashes the file again, writes to a temp file in the same folder and, only when the hash still matches, `mv`s it over the file keeping the file's mode; a symbolic link is written at its target with `cat >`, so it stays a link, and a file that was not there is made with `ln`, which fails rather than replace one made meanwhile. A mismatch means Claude Code wrote meanwhile: the hub retries from step 1, up to 3 times, then gives up for this launch.
The write script holds the account file's lock (`<file>.lock`, the folder the account switch of `host-creds.ts` takes with `mkdir`) from its hash check to its write: the switch reads the file and rewrites it whole under that lock, so a trust written between its read and its write would pass the hash check and then be lost. A lock older than a minute is taken as left behind; one that stays held makes the write give up for this launch.
4. Once it succeeds or finds the entry, the host remembers it until it disconnects. The state lives in a `WeakMap` keyed by the host's monitor, made on first use and reset on a status other than `ok`, so `index.ts` wires nothing.

It runs only when the launch starts Claude Code (task or «Temporal»), after the folder exists and before the line is typed. A failure is logged, and the launch goes on: Claude Code then asks, as today.

**Consequences.** One entry is added to a file twb did not write before. The window between the second hash and the `mv` is a few milliseconds; a Claude Code write in that window is lost, and Claude Code rewrites the file from memory on its next change, so the loss is one of its own transient fields. The alternative, trusting each folder through its own entry, needs the same write on every launch and leaves an entry per folder; trusting the machine's temp dir trusts files twb did not make.

### D5. Antigravity: the launch line trusts the one folder for its session

**Context.** Antigravity needs the exact folder, and `--settings` merges a session-only setting.

**Decision.** `LaunchOptions` gains `trust?: string`, a folder the agent should trust for this session without asking. Antigravity's `launch` adds `--settings '{"trustedWorkspaces":["<dir>"]}'` (quoted with `shellWord`) when it is set; Claude Code's ignores it, since D4 handles it. `projectCommand` and `taskCommand` pass it through.

**Consequences.** Nothing is written to Antigravity's settings. An `agy` older than one that knows `--settings` would refuse to start in a temporary folder; it was checked with 1.6.1 only.

### D6. Clients learn from `tempTasks` and offer «Carpeta temporal»

**Context.** The extension talks to hubs of any version; the panel is always served by its own hub.

**Decision.** `ExtTargets` gains `tempTasks?: true`, set by this hub on `GET /api/ext/targets` and `/api/targets`. The extension offers «Carpeta temporal» only with it. In the panel, the shared launch fields take an option `temp`, set only by the task form, that adds «Carpeta temporal» first among the folder choices of any connected machine and makes `finalTarget` `{ temp: true }`; the worktree box hides while it is chosen. The board card shows «Carpeta temporal» where a folder's name goes.

The memories keep the choice: the panel's `taskLaunch` pref and the extension's `PlaceMemory` store `{ temp: true }` (the extension as `temp: true` beside an empty folder). The agent of a temporary task is remembered per machine, not per folder (no `LaunchPlace`), so it does not need a key of its own.

**Consequences.** The flag is additive: an older extension ignores it, a newer extension with an older hub never sends a temporary target. Automations and scheduled messages do not get the option.

## Risks / Trade-offs

- [Claude Code changes how it stores trust] → the write is skipped or does nothing, and the prompt comes back; the launch still works. The real-agent check of tasks.md catches it on an update.
- [The hub corrupts `.claude.json`] → the content is the parsed object re-serialised with the change; the swap is atomic (`mv` in the same folder), only after the hash matches, so a half-written file never replaces the real one. An unparsable file is never written.
- [A temporary folder of another user in a shared `/tmp`] → `twb-tmp/` is per user only by mode; the owner check refuses one that belongs to someone else.
- [A temporary task sits in the Inbox long after its machine lost its folders] → it needs no folder, so it launches anyway, as asked.

## Migration Plan

No data migration. The first temporary folder after the update makes `twb-tmp/`; folders of the old layout stay until nothing uses them and are then removed by the same rules. Rollback: an older hub sweeps only `twb-tmp-xxxx`, so `twb-tmp/` and the folders in it stay until removed by hand; an older hub loads a temporary task of `tasks.json` but has no folder for it, so it never launches it and its panel fails to draw the card (it reads `target.folder`). Remove the temporary tasks from the Inbox and Doing before rolling back.
