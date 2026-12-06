# Design

## Context

See proposal.md, Why. The pieces involved:

- `host-kit/tmux-window-title.sh` runs on every Claude Code hook of `host-kit/claude-hooks.json`: `start` (SessionStart), `state` (UserPromptSubmit, Notification, Stop), `tool` (PreToolUse and PostToolUse of every tool) and `clear` (SessionEnd). The hook's JSON arrives on stdin as `$PAYLOAD` for `state`, `start` and `tool`. Every Claude Code hook payload carries `cwd`, the session's current folder.
- The kit keeps one file per pane under `$STATE_DIR` (`<state>\t<name>\t<session id>`), plus `<pane>.since` and `<pane>.pause`. `cmd_refresh` turns them into the pane options `@pane_icon` and `@claude_session`, and unsets both when the pane has no state. `cmd_clear` (SessionEnd) and `cmd_reload` remove the files.
- `tool` has a fast path before the lock: when the pane is already `busy` it exits without touching tmux. Most hook calls of a turn take it, because Claude calls many tools per turn.
- The hub polls each machine every second with one `list-panes -a -F` whose fields are `FIELDS` in `server/src/host.ts`, and builds each `PaneInfo` from a row, `path` from `pane_current_path`. Everything that follows a pane's folder reads `PaneInfo.path`: `GitScanner` (worktree, branch, OpenSpec changes), `paneFolders()` (relative paths in `/api/files` and `/api/dir`), the panel's details and palette, and `TempFolders` (whether a temporary folder is still in use).

## Goals / Non-Goals

**Goals:**

- One definition of a pane's folder, decided once in the hub's poll, so every consumer of `PaneInfo.path` follows Claude's folder without a change of its own.
- No extra cost on the hook calls that change nothing: the fast path of `tool` stays free of tmux and of `jq`.

**Non-Goals:**

- Telling the panel whether a pane's folder came from Claude or from tmux: nothing in the panel needs it.

## Decisions

### D1. Claude's folder comes from the hooks' `cwd`, published as the pane option `@claude_cwd`

**Context.** Two sources know Claude's folder: the process table (`/proc/<pid>/cwd` on Linux, `lsof` on macOS, after finding the `claude` process under the pane's shell), and the `cwd` of every hook payload.

**Decision.** The kit records the payload's `cwd` and publishes it as `@claude_cwd`, as it already does for `@claude_session`. The hub reads it with the other pane options in the poll it already makes.

**Consequences.** It works the same on macOS and Linux, and costs the hub nothing: one more field in the existing `list-panes`. It moves when a hook fires, not when the process changes folder: entering a worktree happens inside a tool call, so the next PostToolUse (at the latest, the next PreToolUse) carries the new folder. A machine needs the new kit, from the next release.

Rejected: reading the process table from the hub, which needs a per-platform script per poll or in the git scan, and finding which process of the pane is Claude.

### D2. The hub uses `@claude_cwd` as `PaneInfo.path` itself, not as a separate field

**Context.** The bug shows in the worktree and branch, but the details' folder, the resolution of relative paths and the OpenSpec changes read the same `path`. When `claude` runs in its own process group (the panel's own launches), tmux already reports Claude's folder as `pane_current_path`, and all of them follow it.

**Decision.** `path` is `@claude_cwd` when the pane has one, else `pane_current_path`. No new field in `PaneInfo` (`shared/types.ts`).

**Consequences.** A `claude` started from a shell without job control behaves exactly as one the panel launched. No consumer changes, no shared type changes, no web change. `TempFolders` keeps a temporary window's folder through its `@twb_temp` mark even when Claude moves out of it. The tmux-side actions that use `#{pane_current_path}` («Nueva ventana», splits, `tasks.ts`) keep tmux's folder: a format the hub cannot change, and out of scope (proposal, Non-goals).

Rejected: a `PaneInfo.claudePath` read only by `GitScanner`. It fixes the branch but leaves the details showing the shell's folder next to the worktree's branch, and relative links resolving against the wrong folder.

### D3. Claude's folder lives in its own state file, `<pane>.cwd`, beside the pane's state

**Context.** The pane's state file is read in several places with `IFS=$'\t' read -r state name sid`. A fourth field would end up inside `sid` for every reader that is not updated.

**Decision.** The folder goes to `$STATE_DIR/<pane>.cwd`, like `.since` and `.pause`. `cmd_refresh` publishes `@claude_cwd` from it under the same condition as `@claude_session` (the pane has a Claude state, not `ssh`) and unsets it otherwise. `cmd_clear` and `cmd_reload` remove it with the other files.

**Consequences.** Claude's folder has the lifecycle of `@claude_session`: it goes away on SessionEnd, on a reload, and whenever the pane has no state. A Claude killed without SessionEnd leaves both behind until the next reload of the pane, as `@claude_session` already does.

### D4. A hook records the folder only when it changed; the fast path of `tool` compares without `jq`

**Context.** PreToolUse and PostToolUse fire for every tool. The fast path exists so that those calls cost no lock and no tmux call.

**Decision.** `start`, `state` and `tool` call one function, `note_cwd`, that reads `.cwd` with `jq` and keeps it only when it is an absolute path without a tab or a newline. When it differs from `<pane>.cwd`, the function writes the file and sets `@claude_cwd` on the pane right away, because `tool` returns without a refresh when the pane is already busy. The fast path of `tool` takes `cwd` from the payload with a bash regex and compares it with `<pane>.cwd`. When they are equal, it exits as before. Otherwise it goes on to the lock and `cmd_tool`, where `note_cwd` reads the real value with `jq`.

**Consequences.** A turn whose folder does not change costs, per tool call, one small file read more than today. A payload the regex reads wrong (a nested `"cwd"` before the top-level one, a folder with an escaped character) only sends that call down the slow path, where `jq` decides. It never records a wrong folder.

### D5. The hooks of a subagent leave Claude's folder alone

**Context.** The tool hooks match every tool, also a subagent's, and a subagent with `isolation: "worktree"` works in a worktree of its own (adversarial review R1-01). Claude Code marks a subagent's hook payload with `agent_id`; the main session's has none.

**Decision.** `note_cwd` ignores the `cwd` of a payload whose top-level `agent_id` is set (`jq`). The fast path of `tool`, while the pane is busy, exits for any payload in which its regex finds `"agent_id"`, without comparing the folder.

**Consequences.** The pane follows the main session's folder whatever its subagents do, and a subagent's tool calls keep the fast path. A main-session payload whose tool input happens to hold an `"agent_id"` key takes the fast path for that one call and records no folder change; the next hook records it.

## Risks / Trade-offs

- [A `cwd` that is a subfolder (Claude ran `cd apps/api`)] → The pane's folder becomes that subfolder. The worktree and branch are the same, since they come from `git rev-parse` from any folder inside the repository. Relative paths resolve against the folder Claude reports, which is the one it prints them from.
- [A Claude killed without SessionEnd] → `@claude_cwd` stays until the pane's state goes. This is the same window `@claude_session` already has (D3). The shell's prompt does not refresh it.
- [Hub before the kit, or kit before the hub] → Each side ignores what the other lacks (proposal, Impact).

## Migration Plan

No data to migrate. The hub's part deploys with the merge, and each machine's kit takes its part at the next release through «Actualizar». Rolling back either side leaves the other harmless.
