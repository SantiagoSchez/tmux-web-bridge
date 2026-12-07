# Design

## Context

See proposal.md for the motivation and specs/window-title/spec.md for the behaviour.

What exists today:

- `host-kit/tmux-window-title.sh` owns the window names. `cmd_refresh` names a window after its active pane's state (the Claude project, the SSH host) unless the window option `@name_pinned` is `1`. `cmd_rename` (the user's `prefix + r` in their dotfiles) pins or unpins a name. Per-pane state lives in files under `$STATE_DIR` (`/tmp/tmux-window-state-<uid>-<server pid>`), and every command that changes state takes the `lock`.
- `host-kit/claude-hooks.json` calls the script from Claude Code's hooks: `SessionStart` runs `start` (state 🤖 and `session_id`, JSON on stdin) and `context` (the instruction to write paths as links), `UserPromptSubmit` runs `state busy`, `SessionEnd` runs `clear`.
- The hub pins every window it names: `openSpace`, `folderWindow`, `newWindow`, worktree windows and `tempSpace` in `server/src/actions.ts`, task windows in `server/src/tasks.ts`, and `renameWindow` (the panel's «Renombrar ventana»). The agent of a Trello or GitHub task renames its own pinned window with a bare `tmux rename-window -t "$TMUX_PANE" '…'`.
- The hub already carries one setting to every machine's tmux: `HostMonitor.poll()` writes the global `@claude_limits_in_status` when tmux lost it or holds the other value, from `HubSettings.limitsInStatusLine`, which `index.ts` copies onto every `HostMonitor` at attach and on every settings change.
- `install.sh` merges the kit's hooks into `<claude dir>/settings.json` with one `jq` program and rewrites the file only when its content changed. The kit's `PreToolUse` hook (`tool pre`) runs on every tool call and today prints nothing.

## Goals / Non-Goals

**Goals:**

- The rename is done by the Claude in the window, with the instruction carried by the hook's `additionalContext`, so the title costs no hub round trip and no local model.
- The decision of whether to ask is taken on the machine from tmux options and `$STATE_DIR` files only, so the hook never waits on the network (host-kit standards, «Claude Code hooks never block»).
- The hub reads `@name_auto` only to style the name, and writes only the setting's option and the mark's removal on a manual rename.

**Non-Goals:**

- Detecting a manual rename made with a bare `tmux rename-window` or tmux's own `prefix ,`: only the kit's `rename` and the panel clear the mark (see Risks).
- Removing `@twb_window_titles_off` or `@name_auto` from tmux on uninstall: `@claude_limits_in_status` is not removed either, and both are inert without the kit.

## Decisions

### D1. Claude renames its own window, told by the `UserPromptSubmit` hook

**Context:** The issue first proposed the hub's local model. The owner chose instead the mechanism of Trello and GitHub tasks: Claude runs the rename itself.

**Decision:** The hook prints `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"…"}}` on the first prompt that qualifies. The text is in English, for the model (host-kit standards, «A Claude Code hook»), and reads close to: «Before anything else, rename this tmux window with a short title for what this prompt asks: run `tmux rename-window -t "$TMUX_PANE" '<title>'`, with 2 to 6 words in the language of the prompt, at most 30 characters, cut at a whole word, without quotes, `;`, `#` or a final period. If the command fails, go on. Then do what the prompt asks, without mentioning the rename.» The JSON is built with `jq -n --arg` so the quotes of the command are escaped.

**Consequences:** One tool call per session from the account's usage. The title follows the prompt's language with no language detection in the kit.

### D2. One new kit command, `prompt`, replaces `state busy` on `UserPromptSubmit`

**Decision:** `claude-hooks.json` calls `tmux-window-title.sh prompt "<project>"` on `UserPromptSubmit`. `prompt` reads the hook's JSON from stdin (it joins `state`, `start` and `tool` in the `PAYLOAD` list and in the `lock` list), runs what `state busy` ran, and then decides the title under the same lock. A second hook entry was the alternative; it would read tmux and `$STATE_DIR` without the lock and race the `state busy` of the same event.

**Consequences:** This command breaks the host-kit convention that a hook giving context takes no lock and touches no tmux state. The convention in host-kit standards changes to say so: a context hook that also changes state does it under the lock, in the one command of its event, and prints only the JSON on stdout.

### D3. A pending file marks the session that has not had its first prompt

**Decision:** `start` reads `source` from the `SessionStart` JSON. With `startup` or `clear` it creates `$STATE_DIR/<pane>.title`. With `resume` it removes it. With `compact` it leaves it as it is, so a session compacted before its first real prompt still gets its title. `clear` (`SessionEnd`) removes it with the pane's other files. `prompt` acts only when the file exists and the prompt is not a lone command (`^/[^[:space:]]+[[:space:]]*$`), and then removes it whatever it decides, so a session is asked at most once and a missed rename is never retried.

**Consequences:** A stale pending file of a pane whose Claude exited without a prompt does no harm: the next Claude in that pane goes through `start`, which sets or removes it.

### D4. The window is marked `@name_pinned 1` and `@name_auto 1` before Claude renames

**Decision:** When `prompt` gives the instruction, it sets both options on the pane's window first. With the window pinned, `cmd_refresh` does not rename it under Claude, and Claude's bare `tmux rename-window` is enough, as in Trello and GitHub tasks. The instruction is given only when the window is not pinned, or pinned with `@name_auto 1`, and the global `@twb_window_titles_off` is not `1`.

**Consequences:** If Claude does not rename, the window keeps its name pinned and stops following its active pane until the owner unpins it. A second Claude in another pane of the same window re-titles a generated title on its own first prompt.

### D5. A manual rename clears `@name_auto`

**Decision:** The two places that rename an existing window by hand unset `@name_auto` in both of their branches: `cmd_rename` of the kit and the `renameWindow` action of `server/src/actions.ts`. The other sites that set `@name_pinned` name a window they have just created: D9 says which of them also set `@name_auto`. One more site pins existing windows: `tmux-spaces.sh` saves the pinned windows with tmux-resurrect (`resurrect-save`, `pinned-windows.tsv`) and pins them again after a restore. It saves `@name_auto` as a third column and sets it again, so a generated title is still one after tmux restarts; a file saved by an older kit has no third column and restores every window as pinned by hand, as before. The audit of every site is a task.

### D6. The setting travels as the global tmux option `@twb_window_titles_off`

**Decision:** `HubSettings.windowTitles: boolean`, `true` by default, narrowed in `SettingsStore.update()`. `HostMonitor` gets a `windowTitles` field set by `index.ts` next to `limitsInStatusLine`. The poll reads `@twb_window_titles_off` with the other global options and writes it as it writes `@claude_limits_in_status`: only a `1` turns the titles off, so an unset option on a machine whose tmux restarted, or a kit with no hub, keeps them on. The decision of which global options to write moves into a pure exported function of `host.ts`, tested without tmux, used for both options.

**Alternative:** a file under `~/.config/tmux-web-bridge/` written by the hub over SSH. Rejected: a second channel for what tmux options already carry, and one more remote script.

### D7. The panel reads `@name_auto` and shows a generated title as unpinned

**Decision:** `host.ts` adds `@name_auto` to its fields, and `WindowInfo.pinned` becomes `@name_pinned === '1' && @name_auto !== '1'`. `WindowInfo` does not change: the list, the header and the grid stop marking the title as pinned, and `renameWindow` of `web/src/menus.ts` opens with an empty field and the title as placeholder, as it already does for an unpinned name. `parse` of `host.ts` is exported so the test can feed it a polled line.

### D8. The `PreToolUse` hook allows the exact rename, and no rule goes into Claude Code's settings

**Context:** The first version added `Bash(tmux rename-window:*)` to `permissions.allow`. The adversarial review showed that tmux takes an argument `;` (written `\;` in the shell) as the end of one command and the start of another, so that prefix rule let `tmux rename-window -t x 'a' \; run-shell '…'` run any shell command with no prompt, in every Claude session of the machine.

**Decision:** `tool pre` checks, before its fast path, whether the call is Bash and its whole command is `tmux rename-window -t "$TMUX_PANE" '<title>'`, the title being 1 to 100 characters with no single quote, `;`, backslash, `#` or control character. It extracts `tool_input.command` with `jq` only when the payload holds `rename-window`, so the other calls pay nothing more. On a match it prints `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","permissionDecisionReason":"…"}}` and goes on with its state work, which prints nothing. Anything else gets no output, and Claude Code's own rules decide. `install.sh` writes no permission rule and `uninstallScript` does not change; the hook is merged and removed with the others, and `--skip-claude` skips it with them.

**Alternatives:** a kit command (`tmux-window-title.sh title <text>`) with a rule granting it, which keeps a rule with the clone's path, a marker and the uninstall logic; or no automatic permission at all, which shows a prompt on every new session. The owner chose the hook.

**Consequences:** The task agents of Trello and GitHub, which run the same command, stop asking too. A title with `#`, `;` or a quote is not refused: Claude Code asks for permission as before, and the instruction asks for titles without them.

### D9. The hub marks the windows it names at launch as generated titles

**Context:** After the first review, the owner asked that the windows the hub names when it opens them also get a title from their first prompt: their name is the hub's choice (an automation's or a scheduled message's name, a worktree's folder, `tmp-<suffix>`), not one typed for that window.

**Decision:** Those sites set `@name_auto 1` next to `@name_pinned 1`, before Claude starts, so the kit treats the window as one holding a generated title:

- `launchTask` (`server/src/tasks.ts`) when it is called without `opts.item`: automation runs, scheduled messages and the panel's «Nuevo worktree». The tasks of the «Tareas» board always pass their card or issue, and keep their window pinned without the mark.
- `openWorktree` (`server/src/actions.ts`), in both of its branches (a new space, a window of an open space).
- `tempSpace` in an open space, in the same `set-option` that writes `@twb_temp`. As a new space its window is not pinned, so it already gets a title.

`newWindow` with a typed name, `openSpace` and `folderWindow` on their own, and the task windows keep only the pin.

**Consequences:** The list shows these names without the pinned colour from the start (D7). An automation whose window should keep its name has to be renamed by hand, or the switch turned off.

## Flow

```
Claude Code (machine)            tmux-window-title.sh             tmux (machine)              hub
SessionStart {source}  ──start──▶ startup|clear: touch <pane>.title
                                  resume: rm <pane>.title
UserPromptSubmit {prompt} ─prompt▶ lock; state busy (🔨)
                                  pending ∧ ¬lone command?
                                  rm <pane>.title
                                  read @twb_window_titles_off,
                                       @name_pinned, @name_auto ◀── options
                                  ask? set @name_pinned 1, @name_auto 1 ──▶
                         ◀─stdout─ {additionalContext}
PreToolUse {Bash command} ─tool pre▶ exact rename? print {permissionDecision: allow}
Claude: tmux rename-window -t "$TMUX_PANE" '<title>' ─────────────────────▶ window name
                                                                            poll ◀── hub reads @name_auto,
                                                                                     writes @twb_window_titles_off
panel «Renombrar ventana» ──────────────────────── renameWindow: rename, pin, unset @name_auto
```

## Risks / Trade-offs

- [A manual rename with a bare `tmux rename-window` or tmux's `prefix ,` keeps `@name_auto`, so a later `/clear` re-titles it] → The kit's `rename` and the panel are the documented ways; the README says so. Rebinding `prefix ,` is out of scope.
- [Claude Code changes the `UserPromptSubmit` output contract or `SessionStart`'s `source` values] → An unknown `source` sets no pending file, and invalid output is ignored by Claude Code: the worst case is no title.
- [The rename asks for permission when Claude writes the command in another form (double quotes, another target)] → The instruction gives the exact command; any other form falls back to Claude Code's permission prompt, which is safe.
- [Claude Code changes the `PreToolUse` decision contract] → The hook's output is ignored and Claude Code asks for permission: the worst case is the prompt.
- [Claude puts a single quote in the title and the command fails] → The instruction asks for no quotes; a failed rename leaves the name as it was (spec: «A missed rename is not asked again»).
- [A second Claude in the same window re-titles a generated title] → Accepted (D4): the window's subject is then that session's.

## Migration Plan

No data migration: `windowTitles` defaults to `true` when `settings.json` lacks it. The hub part ships with the release that holds it. The kit part reaches each machine at that release through «Actualizar» or the checkout of its tag; until then the machine gives no instruction. Rolling back is checking out the previous tag: the hooks merge again from that kit. Nothing is left in Claude Code's settings.
