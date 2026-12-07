# Proposal

GitHub issue: [#141 — Poner a cada ventana un título a partir del primer prompt](https://github.com/SantiagoSchez/tmux-web-bridge/issues/141)

## Why

A new window with Claude Code is named after its folder or its command (`claude`, `zsh`). With several windows open on the same project, the list does not say what each one is doing until you open it. Tasks launched from Trello and GitHub already rename their window after their card or issue; every other Claude session does not.

## What Changes

- On the first prompt of every new Claude Code session (a start or a `/clear`; not a resume, not a compaction after the first prompt, and not a lone command such as `/model`), the kit's `UserPromptSubmit` hook gives Claude extra context: before anything else, rename its own tmux window with a summary of what was asked (2 to 6 words, in the prompt's language, at most 30 characters, cut at a whole word), then do what was asked. Claude does it, as the agents of Trello and GitHub tasks already do; no local model and no hub call is involved.
- The instruction is given only when the window has no pinned name or has a generated one. A name set by hand, or the launch name of a Trello or GitHub task, is never replaced.
- The windows the hub names when it opens them, for an automation run, a scheduled message, a worktree or a «Carpeta temporal» in a space, are marked as holding a generated title from the start, so their first prompt titles them too. The owner asked for it after the first review of the pull request.
- A generated title is marked with the window option `@name_auto`. Renaming the window by hand (the kit's `rename`, the panel's «Renombrar ventana») clears the mark, so the title is the owner's from then on. A `/clear` gives a generated title a new one.
- When Claude does not rename, the window keeps its name and the instruction is not given again in that session.
- A new hub setting, `HubSettings.windowTitles` (on by default), switches it off for every machine from Ajustes › Máquinas. The hub carries it to each machine's tmux as the global option `@twb_window_titles_off`, as it already does for `limitsInStatusLine`.
- The kit's `PreToolUse` hook allows, with no permission prompt, the exact rename the instruction asks for (`tmux rename-window -t "$TMUX_PANE" '<title>'`, with a title that cannot end the tmux command or start another), so nobody sees a permission prompt for it. No permission rule is written into Claude Code's settings: a prefix rule such as `Bash(tmux rename-window:*)` would also let through a rename chained with `\;` to any other tmux command, `run-shell` included.
- The panel does not show a generated title as a pinned name.

No change is **BREAKING**: a machine whose kit predates the change gets no instruction, and a kit without a hub keeps the feature on.

## Capabilities

### New Capabilities

- `window-title`: how a window gets a title from the first prompt of a Claude Code session, which names it never replaces, the setting that turns it off, and the permission the kit grants for it.

### Modified Capabilities

None. The launch names of Trello and GitHub tasks (`trello-card-launch`, `github-issue-launch`) keep behaving as their specs say: those windows are pinned at creation and never carry `@name_auto`.

## Impact

- **Layers**: host-kit (`host-kit/tmux-window-title.sh`, `host-kit/claude-hooks.json`, `scripts/test-window-title.sh`, `scripts/test-spaces.sh`, `host-kit/tmux-spaces.sh`); server (`shared/types.ts`, `server/src/settings.ts`, `server/src/host.ts`, `server/src/index.ts`, `server/src/actions.ts`, `server/src/tasks.ts`); web (`web/src/components/Settings.tsx`).
- **External services**: none. Claude Code's hook contract (`UserPromptSubmit` with `hookSpecificOutput.additionalContext`, `SessionStart`'s `source`) is the only outside interface used.
- **Contracts**:
  - Shared type: a new field `HubSettings.windowTitles: boolean`, read and written over the existing `settings` websocket message. No new REST route, message or job payload.
  - tmux options between hub and kit: the new global option `@twb_window_titles_off` and the new window option `@name_auto`.
  - Claude Code hooks: the `UserPromptSubmit` hook calls a new kit command, `prompt`, instead of `state busy`; `SessionStart`'s `start` reads `source`; `PreToolUse`'s `tool pre` may print a permission decision (`permissionDecision: "allow"`) for the exact rename.
- **Data**: `settings.json` of the hub gains a field with a default; no migration.
- **Environment variables**: none.
- **Cost**: one tool call per session, taken from the account's Claude usage.
- **Shipping**: the kit part reaches the machines only with the next release (`Releases only` in the host-kit standards).

## Non-goals

- Agents other than Claude Code.
- Renaming spaces (tmux sessions).
- Re-titling a window in the middle of a conversation, or when its subject changes.
- Generating the title on the hub or with the local model.
