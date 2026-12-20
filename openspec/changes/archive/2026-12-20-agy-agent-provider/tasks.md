# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/117-antigravity-agy-estado-avisos-y-reanudar` from `origin/master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`agents`, `agent-claude`, `choices`, `claude-image`, `refs`, `dictation`, `paste`, `panes`, `host`, `notifications`, `agent-messenger`, `window-details`, `kit`, the Stream Deck's `svg` and `keys`, and the kit scripts `test-window-title.sh`, `test-spaces.sh`, `test-kit-update.sh`, `test-statusline.sh`, `test-agent.sh`), and write one line per module, «tests up to date» or «tests updated/added in this change», as a note under this task
  - `agents`, `agent-claude`, `choices`, `refs`: tests updated/added in this change (Antigravity's detection, box, menus; `imageRefs` replaces `images` and the `IMAGE` expression)
  - `claude-image`: tests updated/added in this change (moves to `agent-images.test.ts`, answering a list)
  - `dictation`, `paste`: tests updated/added in this change (an `agy` box with a pending attachment)
  - `panes`: tests updated/added in this change (the per-agent count of the close and reload texts); its resume tests stay as they are
  - `host`: tests updated/added in this change (an `agy` mark without `agy` running; the window's and space's agent)
  - `notifications`, `agent-messenger`: tests updated/added in this change (`agy`'s buttons, an `agy` receiver, the list's agent, the «ningún agente» texts)
  - `window-details`, `kit`: tests up to date (no state or text changes; the uninstall is tested in `test-kit-update.sh`)
  - `svg`, `keys` (Stream Deck): tests up to date; they must pass unchanged once Clawd's drawing moves to `shared/`
  - `test-window-title.sh`, `test-spaces.sh`, `test-kit-update.sh`, `test-agent.sh`: tests updated/added in this change (the adapter, resume, close texts, `agy-panes.tsv`, `~/.gemini` install and uninstall, the list's agent)
  - `test-statusline.sh`: tests up to date (`agy-statusline.sh` is tested from `test-window-title.sh`)
- [x] 2.2 Capture what the fixtures need from `agy` 1.6.1 in an isolated tmux (every call with `-S <socket>` and `-f /dev/null`), into the scratchpad: the JSON of each hook event (`SessionStart`, `PreInvocation`, `PreToolUse` for `run_command` and `ask_question`, `PostToolUse`, a pausing and an idle `Stop`), the status line's JSON while working, waiting on a permission and idle, the screens of an empty box, a box with text, a pending attachment, a permission menu and a question menu, and the transcript lines and history line of one message with a 75 B image and one with an image over 1 KB; write as a note how `agy` formats sizes over 1 KB. Restore `~/.gemini/config/hooks.json` and `~/.gemini/antigravity-cli/settings.json` afterwards and verify with `jq` they are what they were
  - Saved in the scratchpad's `agy-cap/` (`ev/`, `sl/`, `scr/`, `transcript_full.jsonl`). Sizes: below 1024 B as `N B`, then whole KiB truncated (`69 B` + `4908 B` is `2 image(s) (4 KB)`, `1600 B` is `1 KB`), then MiB with one decimal (`1.3 MB`, seen only on a pending attachment: the history shows a large image recompressed, `600 B`). Design D5 records it.
  - Typing an option's number answers a permission or a question menu. A permission sets `tool_confirmation_pending` with `agent_state` `tool_use`; a question sets only `tool_use` and comes as `PreToolUse` of `ask_question` with `args.questions[0]`.
  - Esc runs no hook; the status line turns `idle`. A pause runs `Stop` with `fullyIdle: false` about 100 ms before the status line turns `idle` too: design D2 waits a second before reading an interruption.
  - The status line's `transcript_path` names a folder that does not exist; the hooks' `transcriptPath` is right. A box with a pending attachment shows no hint. `~/.gemini/config/hooks.json` did not exist before and was removed; `settings.json` is back to `{"altScreenMode":"always"}`.

## 3. The Antigravity provider
<!-- Group 3: design D5 (screen), D6 (detection) -->

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/**`, `server/src/*.test.ts`), tasks 3.2 to 3.5, `design.md` and the spec deltas of `agent-providers` and `dictation`; the fixtures come from 2.2, rewritten with generic paths (`/home/dev/shop`) and no account
- [x] 3.2 Write failing tests: `agents.test.ts` gives Antigravity for the process `agy` and for `@agent agy`, and none for a shell; `server/src/agent-agy.test.ts` finds the box between the last two rules, reads an SGR 90 hint as empty and typed text as not empty, sees `📎 … media attached` above the top rule as an attachment and `📎 N image(s)` in the history as none, and gives the menu's options without `Write-in...`; `dictation.test.ts` and `paste.test.ts` refuse to empty an `agy` box with a pending attachment; verify they fail
- [x] 3.3 Create `shared/agent-agy.ts` (`id: 'agy'`, `name: 'Antigravity'`, `processName`, `launch`, `resume`, `findInputBox`, `boxIsEmpty`, `boxHoldsAttachment`, `clearKeys`, `parseChoices` over `shared/choices.ts`, `attach`, `messages`), add `'agy'` to `AgentId` and the registry; verify 3.2 passes and Claude Code's tests pass unchanged
- [x] 3.4 Replace `images: boolean` with `imageRefs(line)` in `AgentProvider`: Claude Code's returns `[Image #N]` with `{ n }`, Antigravity's `📎 N image(s) (T)` with `{ count, size }`; move the `IMAGE` expression of `shared/refs.ts` into Claude Code's provider; tests in `agent-claude.test.ts`, `agent-agy.test.ts` and `refs.test.ts` with a Claude Code line holding the `agy` text (not a link); verify they pass
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. The images route
<!-- Group 4: design D5 (route) -->

- [x] 4.1 Delegate this group to `ka-developer`: layers server and web, tasks 4.2 to 4.4, `design.md` and the spec delta of `terminal-links`
- [x] 4.2 Write failing tests in `server/src/agent-images.test.ts`: Claude Code's finder answers what `claude-image.test.ts` pinned, now as `{ paths: [...] }`; Antigravity's picker, from a fixture transcript, returns the one image of `1 image(s) (75 B)`, both images of a two-image message, the later of two equal messages, nothing for no match, and never a path outside `.user_uploaded/`; a conversation id that is not a UUID is refused before any script; verify they fail
- [x] 4.3 Rename `GET /api/claude-image` to `GET /api/agent-images` in `server/src/index.ts`, `ClaudeImageResult` to `AgentImagesResult` (`{ paths: string[] } | { error }`) in `shared/types.ts`, move `server/src/claude-image.ts` into `server/src/agent-images.ts` with Antigravity's finder, and answer for the pane's `markedAgentOf` provider with its `agentSession`; verify 4.2 passes and `rg "claude-image|ClaudeImage" server/src shared web/src` comes back empty
- [x] 4.4 Make `TerminalView.tsx` link the ranges of the pane's provider's `imageRefs`, open every path of the answer in the file viewer, preview the first on hover, and show the error toast when none is found; verify `pnpm --filter web typecheck` passes
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. The kit's adapter for agy's events
<!-- Group 5: design D1, D2, D3 (kit), D4 -->

- [x] 5.1 Delegate this group to `ka-developer`: layer host-kit, tasks 5.2 to 5.6, `design.md` and the spec deltas of `push-notifications`, `window-title`, `agent-messaging` and `agent-providers`
- [x] 5.2 Write failing cases in `scripts/test-window-title.sh` that feed the fixtures of 2.2 to `host-kit/agy-hook.sh` and `host-kit/agy-statusline.sh`: `SessionStart` marks the pane `agy` with its conversation and folder and prints one `injectSteps` holding the paths, the agents sentence and the title instruction; `PreInvocation` sets busy; `PreToolUse` of the exact rename command prints `{"decision":"auto_approve"}` and of any other command `{}`; `ask_question` sets question with its text; a pausing `Stop` keeps busy and sends no notice, an idle `Stop` sets done with the last message cut to 200 characters; the status line with `tool_confirmation_pending` sets attention naming the tool's summary, `agent_state` idle after busy with no pause sets idle with no notice, and an unchanged status line makes no tmux call; a resume (status line only) records the conversation; every hook exits 0 with `{}` when `jq` is missing; verify they fail
- [x] 5.3 Implement `host-kit/agy-hook.sh` (the mapping table of design D1), `TWB_AGENT` in `write_state`, the `status` verb and `host-kit/agy-statusline.sh` (design D2), which then runs `statusline.sh`; verify 5.2 passes and the existing Claude Code cases pass unchanged
- [x] 5.4 Write failing cases for the title: the idle `Stop` of a first turn renames a window that still has `@name_auto` to `conversation_title` cut at a whole word to 30 characters; a window the agent already renamed, or renamed by hand, keeps its name; a resumed conversation asks nothing; implement them (design D4); verify they pass
- [x] 5.5 Write failing cases for an `agy` that exits: `refresh` of a pane whose `agy` state stands but whose process tree holds no `agy` drops the state and its files and unsets `@agent`; a Claude Code pane under a shell keeps its state; implement them in `state_of_pane` (design D3); verify they pass
- [x] 5.6 Check with the real `agy` in an isolated tmux: point a temporary `tmux-web-bridge` entry of `~/.gemini/config/hooks.json` and the `statusLine` at the worktree's scripts (both files saved first, never with `install.sh`), and watch the pane go busy, attention on a permission, done with its message, idle on Esc, and the window get its title; restore both files and verify with `jq`; write what was seen as a note under this task
  - Seen with agy 1.6.1 in an isolated tmux, the hooks and the status line pointing at the worktree: the first message took the pane from idle to busy (`@agent` agy, `@agent_session` the conversation), the model obeyed the title instruction in Spanish («Crear notas y contar letras») and the turn ended done; an `rm` in the default mode showed the permission menu and the pane turned attention, typing `1` took it back to busy, then done; Esc during an approved `sleep 40` left the pane idle about four seconds later, with no done. tmux reports the pane's command as `agy`. `conversation_title` came in Spanish too, so D4 no longer says it is always English. `~/.gemini/config/hooks.json` was removed again and `settings.json` is back to `{"altScreenMode":"always"}`. Not seen live: a pause (`Stop` with `fullyIdle` false), covered by the cases of 5.2.
- [x] 5.7 Commit the group with `/ka:commit` once the host-kit test command passes

## 6. Resume, close and reload, and the kit's install
<!-- Group 6: design D6, D7 -->

- [x] 6.1 Delegate this group to `ka-developer`: layers host-kit and server (`server/src/kit.ts`), tasks 6.2 to 6.5, `design.md` and the spec delta of `agent-providers`
- [x] 6.2 Write failing cases: `agent_resume agy <id> <folder>` gives `cd <folder> && agy --conversation <id>` and without an id `agy -c`; `agent_of_command agy` gives `agy`; `reload` of an `agy` pane sends `agy`'s command; the close popup of a window with one Claude Code and one `agy` says «un Claude y un Antigravity» (`test-window-title.sh`); `resurrect-save` writes `agy-panes.tsv` and `resurrect-restore` resumes it (`test-spaces.sh`); implement them; verify they pass
- [x] 6.3 Write failing cases in `scripts/test-kit-update.sh` on a fake `HOME`: with no `agy` and no `~/.gemini/antigravity-cli` nothing under `~/.gemini` is created; with `agy` on `PATH` the entry `tmux-web-bridge` and the `statusLine` are written with backups, the owner's other entries and settings kept, a second run changes nothing and makes no backup, a linked file stays a link; implement them in `host-kit/install.sh` with `host-kit/agy-hooks.json`; verify they pass
  - Checked with the real `agy` 1.6.1 in an isolated tmux: the commands the template gives, quoted and starting with `$HOME`, run through a shell; `SessionStart` marked the pane as agy and idle and the status line drew. Both files were restored after (`settings.json` back to `{"altScreenMode":"always"}`, no `hooks.json`).
- [x] 6.4 Write failing cases in `scripts/test-kit-update.sh`, which runs `uninstallKit` on a fake `HOME`: `uninstallScript` removes the entry and a `statusLine` naming `tmux-web-bridge`, keeps the rest, and prints a `LEFT=` line for a file it cannot edit; implement them; verify they pass
- [x] 6.5 Update the header of `host-kit/install.sh` and the README's «Qué toca el kit» with the two `~/.gemini` files, and verify `ka docs-check` passes
- [x] 6.6 Commit the group with `/ka:commit` once the host-kit test command and `pnpm --filter server test` pass

## 7. The hub's notices, menus and messages for agy
<!-- Group 7: design D3 (hub), D6 (texts), D11 -->

- [x] 7.1 Delegate this group to `ka-developer`: layers server, web and host-kit (`twb-agent.sh`), tasks 7.2 to 7.5, `design.md` and the spec deltas of `push-notifications`, `agent-messaging` and `agent-providers`
- [x] 7.2 Write failing tests: `host.test.ts` drops the state of a pane marked `agy` whose process is a shell and keeps a Claude Code mark's; `notifications.test.ts` gives an `agy` question's buttons from its menu without `Write-in...`, and `/api/respond` types nothing for a stale fingerprint; verify they fail, then implement them
- [x] 7.3 Write failing tests in `agent-messenger.test.ts`: a message from Claude Code to an `agy` pane is delivered when its box is empty and its state free; a receiver with no agent gets 409 «no ejecuta ningún agente»; `list` gives each pane's agent; add `agent` to `AgentList`, print it in `twb-agent.sh list` with a case in `scripts/test-agent.sh`; verify they pass
- [x] 7.4 Make the panel's close and reload dialogs (`web/src/menus.ts`) count panes per agent and name them with the provider's `name`, the count built in `shared/` with a test in `server/src/panes.test.ts`; verify it passes
  - The idle state's label (`STATE_LABEL.idle` in `shared/`, «Claude» since the agent provider layer) names the pane's agent with its provider's `name` wherever an agent is known, so an Antigravity window does not read «Claude» beside its mascot.
- [x] 7.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `scripts/test-agent.sh` pass

## 8. The mascots' drawings
<!-- Group 8: design D8 -->

- [x] 8.1 Delegate this group to `ka-developer`: layers server (`shared/**`) and stream-deck-plugin, tasks 8.2 to 8.4, `design.md` and the spec delta of `agent-mascots`
- [x] 8.2 Write failing tests in `server/src/mascots.test.ts`: every agent has the five states with four frames each, every rectangle inside the 16-column grid, the five poses of one agent differ in rectangles or mark, and an unknown agent gives Clawd; verify they fail
- [x] 8.3 Create `shared/mascots.ts`: Clawd's busy, attention and idle are the rectangles of `stream-deck-plugin/src/svg.ts`'s working, calling and sleeping, moved there; Clawd's question and done are new; Antigravity's five poses are drawn from the arch of `agy`'s launch logo (`scratchpad/agy-probe/splash.ansi`, colours from its 256-colour codes); verify 8.2 passes
- [x] 8.4 Make `svg.ts` draw from `shared/mascots.ts`; verify `svg.test.ts` and `keys.test.ts` pass unchanged and the key's SVG for each mood is byte for byte what it was (compare the output of the previous commit)
- [x] 8.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` pass

## 9. The mascots in the panel
<!-- Group 9: design D9, D10 -->

- [x] 9.1 Delegate this group to `ka-developer`: layers server and web, tasks 9.2 to 9.5, `design.md` and the spec delta of `agent-mascots`
- [x] 9.2 Write failing tests in `host.test.ts`: `rollUpStates` gives a window the agent of its most urgent pane, the first in tmux's order on a tie, Claude Code for a state with no known agent, none for a window with no state, and a space the agent of its most urgent window; verify they fail, then add `agent?: AgentId` to `WindowInfo` and `SessionInfo` and implement it
- [x] 9.3 Create `web/src/components/Mascot.tsx`: one inline SVG from `shared/mascots.ts`, the four frames shown in turn by a CSS `steps()` animation of one second, only the first under `prefers-reduced-motion: reduce`, `role="img"` with «<agent>: <state>»; the label built in `shared/` with a test in `server/src/mascots.test.ts`; verify it passes
- [x] 9.4 Replace the agent states' emoji with `<Mascot>` in `Tree.tsx`, `Rail.tsx`, `Palette.tsx`, `WindowTabs.tsx`, `Grid.tsx`, `WindowView.tsx`, `HoverTip.tsx`, `Tasks.tsx` and `Assist.tsx`, keeping 📡 and the text labels of `menus.ts`; verify `pnpm --filter web typecheck` passes and `rg` finds no state emoji left in those components but 📡
  - `WindowTabs.tsx` needed no change: its tab icons are file icons, not states; the pane tabs are drawn by `WindowView.tsx` and a collapsed space's summary by `Tree.tsx`.
- [x] 9.5 Check the panel in a browser against a hub with a fake Claude Code pane and a fake `agy` pane in an isolated tmux: each state shows its pose and moves, a window and a space show their most urgent pane's mascot, reduced motion stops it, tmux's bar, the page title and the favicon keep their emojis; save screenshots to the scratchpad and write what was seen as a note
  - Seen on a hub against an isolated tmux with ten one-pane windows (each agent in each state, marked with `@agent`) and one window holding a Claude Code pane done and an `agy` pane asking for attention; screenshots `s1.png` to `s3.png` in the scratchpad's `panel/`. The pending list, the window rows, the space heads, the window header and the pane tabs draw each agent's pose with its mark; the two-agent window and its space show Antigravity's attention mascot; all 21 mascots run their animation, none under `prefers-reduced-motion: reduce`; the labels read «Antigravity: pide atención» and so on. The page title and the favicon are unchanged code. Left for the owner's eye: sizes on a phone.
- [x] 9.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 10. Payload audit
<!-- Group 10: base standards, principle 6 -->

- [x] 10.1 List every producer and consumer of `WindowInfo.agent`, `SessionInfo.agent`, `AgentId` `agy`, `AgentProvider.imageRefs` (in place of `images`), `GET /api/agent-images` and `AgentImagesResult` (in place of `/api/claude-image`), `AgentList`'s `agent`, and the kit's `TWB_AGENT` and `status` verb, and confirm each was updated; write the list as a note under this task
  - `WindowInfo.agent` and `SessionInfo.agent`: produced by `rollUpStates` (`server/src/host.ts`); read by `windowDetails` (`shared/window-details.ts`) and in the panel by `Tree.tsx`, `WindowView.tsx`, `Grid.tsx`, `Palette.tsx` and `Tasks.tsx` through `StateIcon` and `stateLabel`. The Stream Deck plugin and the browser extension read neither: the Stream Deck keeps Clawd for every agent, a non-goal of the proposal.
  - `AgentId` `agy`: `shared/agents.ts` registers `shared/agent-agy.ts`; `shared/mascots.ts` draws it; the kit writes it as the `@agent` mark (`write_state` with `TWB_AGENT=agy`) and the hub reads it through `agentById`.
  - `AgentProvider.imageRefs`: implemented by `agent-claude.ts` and `agent-agy.ts`; read by `imageLinkProvider` (`web/src/refLinks.ts`) and by `imageLookup` (`server/src/agent-images.ts`). No `images` flag is left.
  - `GET /api/agent-images` and `AgentImagesResult`: served in `server/src/index.ts`, called only by `TerminalView.tsx`. `rg "claude-image|ClaudeImage"` finds nothing in the code, the README, the docs or the other layers.
  - `AgentList`'s `agent` (`AgentInfo.agent`): produced by `AgentMessenger.list`, served by `GET /api/agents`; read by `twb-agent.sh list`, which prints it when the hub sends it. `AgentRef.agent`, added by the fix of the message header, is written by `AgentMessenger.ref()` and read by `describe()` in `shared/agent-messages.ts`; stored messages without it read as Claude Code.
  - `TWB_AGENT` and the `status` verb: set only by `agy-hook.sh` and `agy-statusline.sh`; read by `write_state`, `cmd_status`, `cmd_status_idle` (`tmux-window-title.sh`) and `statusline.sh`.
- [x] 10.2 Commit the group with `/ka:commit` if it changed any file
  - The audit changed no code; its note goes in with the next group's commit.

## 11. Fix of the verification

- [x] 11.1 Delegate this group to `ka-developer`: layers web, host-kit, tasks 11.2 to 11.5 (verification findings W1, W2, W4, S2, S5), `design.md` and the spec deltas
- [x] 11.2 The dictation's notices name the pane's agent, never «Claude Code» for an `agy` pane (`web/src/dictation.ts`); the other panel texts that say only Claude Code where `agy` applies too become agent-neutral (`AgentRules.tsx`, the window-titles and dictation settings in `Settings.tsx`, the comments of `shared/dictation.ts`)
- [x] 11.3 Write the failing case in `scripts/test-window-title.sh`, then make the SessionStart sentence about messaging (`CONTEXT_AGENTS`) name Claude Code and Antigravity, for both agents, as the modified requirement «Claude Code learns about the command when its session starts» says
- [x] 11.4 Write a case in `scripts/test-window-title.sh` where the fake hub answers after a delay and an `agy` hook that notifies returns well before it («agy's hooks never block it»), see it fail against a hook that waits, and keep it passing
- [x] 11.5 Fix the comment of `host-kit/agy-hook.sh` that names `agy_tool_payload` for `tool_payload`
- [x] 11.6 Commit the group with `/ka:commit` once the web typecheck and the host-kit tests pass

## 12. Fix of the review before the pull request

- [x] 12.1 Delegate this group to `ka-developer`: layers host-kit and server, findings R1-01, R1-02, R1-03 (escalated), R1-04 and R1-05 of the adversarial round, tasks 12.2 to 12.6, `design.md` (D3, D6) and the spec deltas
- [x] 12.2 Write failing cases in `scripts/test-window-title.sh`: after `agy` exits, the pane's mark, state, session, folder and adapter files are gone within a few seconds with no other tmux event; a second start for a pane with a live watcher starts no other; then implement the watcher of D3 (`<pane>.agywatch`, started by `SessionStart` and by the status line when none holds the pane)
- [x] 12.3 Write failing cases: `reload` after `agy` exited (before the watcher cleared it) opens no `agy`, the close popup does not count it, and the resurrect save (`scripts/test-spaces.sh`) keeps no `agy` line for it; then implement the helper of `lib.sh` the three use
- [x] 12.4 Write the failing case in `server/src/host.test.ts`: an `agy` mark on a pane whose command is `sh` keeps its state, session and folder, and the notices' buttons (`markedAgentOf`); then remove `NEEDS_PROCESS` from `server/src/host.ts` and its comment, and update the case that asserted the drop
- [x] 12.5 Add `set -u` to `host-kit/agy-hook.sh` and `host-kit/agy-statusline.sh` with their tests passing, or, if a script must fail open on an unset variable, say so in the host-kit standards (R1-05)
- [x] 12.6 Commit the group with `/ka:commit` once the host-kit tests, the server tests and the server typecheck pass

## 13. Scope change: the window number in a corner and the busy hammer

- [x] 13.1 Delegate this group to `ka-developer`: layers web and server (`shared/mascots.ts`), tasks 13.2 to 13.4, `design.md` (D8, D13) and the `agent-mascots` delta (the hammer in «Each state's pose is told apart without colour» and the requirement «The side tree's window rows put the number in a corner»)
- [x] 13.2 Write the failing case in `server/src/mascots.test.ts`: every agent's busy pose carries the hammer mark, in every frame, inside the grid, and the hammer moves across the four frames; then draw the hammer for Clawd and Antigravity in `shared/mascots.ts`, leaving `stream-deck-plugin`'s key images unchanged (`pnpm --filter stream-deck-plugin test`)
- [x] 13.3 Move the window row's number (`.win-index`) and the one-window space row's number (`.session-num`) of `web/src/components/Tree.tsx` into a small square at the button's top-left corner, out of the flex row, and draw the mascot larger in the room it leaves (`.win-icon .mascot`), without making the row taller, in the normal and the compact tree
- [x] 13.4 Check the tree in a browser against a local hub, on a desktop and a phone width, with a busy, an idle and a stateless window, and attach the screenshots' paths to the hand-back
  - Isolated hub and tmux (own socket, `-f /dev/null`), panes marked by hand: Clawd busy, agy idle, Clawd attention, agy busy, a stateless window and one-window spaces. At 1280 px, 390 px and in the compact tree the badge reads in the corner, the mascot is larger, nothing overlaps and `button.win` stays 56 px (38 px compact). The mascot's column moved 7 px right so the badge does not cover Clawd's `!`.
- [x] 13.5 Commit the group with `/ka:commit` once the server tests, the stream-deck-plugin tests and the server and web typechecks pass
  - server 1281 pass / 0 fail, stream-deck-plugin 101 / 0 (key images unchanged), server, web and stream-deck-plugin typechecks pass; the hammer test was seen failing (9 pass, 2 fail) before `shared/mascots.ts` drew it.

## 14. Fix of round 4

- [x] 14.1 Delegate this group to `ka-developer`: layer web, tasks 14.2 to 14.3, `design.md` (D13) and the `agent-mascots` delta (scenarios «A two-digit number» and «A throwaway window»); findings R4-01 and R4-02
- [x] 14.2 R4-01: keep the corner badge clear of every mascot's marks with a two-digit number (windows 10 and up, spaces 10 and up), in the normal and the compact tree; check it in a browser with Clawd's attention «!» and the hammer at numbers 12 and 99
- [x] 14.3 R4-02: draw the badge above a throwaway window's dashed outline (`.win.temp::after`), and fix the nitpicks: `web/src/components/Mascot.tsx`'s comment lists the hammer among the marks
  - Badge 9 px font, `z-index: 1` with `isolation: isolate` on `.win`, mascot column 11 px from the badge's side. Measured in an isolated hub at 1280 px and 390 px, normal and compact: 0 px² overlap with the marks and the body for numbers 4 to 13, 99, 100 and 101 (43 px² on the «!» at two digits before); the dashed outline of throwaway windows 4 to 6 and space 7 runs under the badge; row heights unchanged (56 px, 38 px).
- [x] 14.4 Commit the group with `/ka:commit` once the web typecheck passes

## 15. Fix of the human review

- [x] 15.1 Delegate this group to `ka-developer`: layers web and server (`shared/mascots.ts`), tasks 15.2 to 15.5, `design.md` (D13 and its revision) and the `agent-mascots` delta (the mark in the state's colour, the square box, the badge inside the corner and clear of the current window's bar)
- [x] 15.2 Draw the mascot in a square box everywhere (`web/src/components/Mascot.tsx` `viewBox` and `.mascot` `aspect-ratio: 1`), and in the side tree smaller than 2.2em, keeping its marks clear of the corner badge
- [x] 15.3 Redraw the hammer in `shared/mascots.ts` as a clearer pixel hammer, test-first in `server/src/mascots.test.ts` where the shape is testable; the Stream Deck key images stay unchanged
- [x] 15.4 Draw every mark in the state's colour (`--state-color` of `.state-*`) and leave the body in the agent's colours, wherever the panel draws a mascot
- [x] 15.5 Place the corner badge inside the item's rounded corner, its radius concentric with the corner's, clear of the current window's bar, in the normal and the compact tree and in both themes; check it in a browser with the current window, a throwaway window, two- and three-digit numbers, at desktop and phone widths
  - Square `viewBox` (0 -7.5 17 17) and `aspect-ratio: 1`; tree mascot 2em (compact 1.6em); marks in `var(--state-color, currentColor)` with `.mascot-<state>` setting the colour wherever the mascot is drawn; badge 7 px inside the corner (5 px compact), radius `calc(var(--radius) - 1px - var(--num-inset))`, 4 px right of the current window's bar. Measured in an isolated hub, light and dark, normal and compact, 1280 px and 390 px: no overlap of the badge with any mark or the bar for numbers 1 to 12 and 101.
- [x] 15.6 Commit the group with `/ka:commit` once the server tests, the stream-deck-plugin tests and the server and web typechecks pass
  - server 1282 pass / 0 fail (the hammer-shape test seen failing on the old hammer first), stream-deck-plugin 101 / 0 with the key images unchanged, server, web and stream-deck-plugin typechecks pass.

## 16. Fix of round 6

- [x] 16.1 Delegate this group to `ka-developer`: layer web, tasks 16.2 to 16.3, `design.md` (D13's revision) and the `agent-mascots` delta (scenario «A compact pending card»); findings R6-01, R5-01 and the comment nitpick of round 6
- [x] 16.2 R6-01: the square mascot box no longer makes «Pendientes» cards taller, compact and normal, measured against the height they had with the emoji
  - `.mascot` counts for `--line` in the layout (`margin-block: calc((var(--line) - var(--side)) / 2)`), so the square box adds no height. Measured against 2e2ac63 in an isolated hub: «Pendientes» card 65.19 px and compact 40.36 px (40.34 before; 67.80 and 46.30 at 43c4a75); window header, grid tile, hover tip, tabs, chips, rail and palette within 0.03 px of 2e2ac63.
- [x] 16.3 Fix the comments of `.win-num` and `.win-icon` in `web/src/styles.css`: the badge's real positions, and no sticky headers (R5-01)
  - Comments of `.win-num` and `.win-icon` give the measured positions (badge 7 px in, ends near 22 px, 27 px with three digits; mascot from 30 px) and say `isolation` keeps the badge's z-index inside the button.
- [x] 16.4 Commit the group with `/ka:commit` once the web typecheck passes

## 17. Fix of round 7

- [x] 17.1 Delegate this group to `ka-developer`: layer web, task 17.2, the `agent-mascots` delta (requirement «The panel draws an agent's state as its mascot» and scenario «A compact pending card»); finding R7-01
- [x] 17.2 R7-01: the «Pendientes» card's mascot counts for the default line, so a compact card is as tall as with the emoji (its 40 px minimum), measured against `master`
  - `.card-icon .mascot` keeps `--side: 1.9em` and takes the default `--line` (1.5em). Measured against `master` with the emoji, isolated hub, 1280 px and 390 px: compact 40.00 px and normal 65.19 px on both.
- [x] 17.3 Commit the group with `/ka:commit` once the web typecheck passes

## 18. Fix of the second human review

- [x] 18.1 Delegate this group to `ka-developer`: layers server (shared) and web, tasks 18.2 to 18.5, `design.md` (D13's «Second revision») and the `agent-mascots` delta (requirement «The side tree's window rows put the number in a corner», scenarios «A window row of a busy Claude Code», «A two-digit number», «A space's header»)
- [x] 18.2 Move Clawd's «!» in the attention pose to its right, clear of its body and its waving arm, test-first in `server/src/mascots.test.ts` (no mark of any mascot in the columns and rows the badge covers)
  - Clawd's «!» is the two-column mark at x=14 above its right arm; Clawd hops one row with both arms at its sides, swinging them, so the Stream Deck's calling key changes too (its tests pass). Tests «no mark falls under the badge» and «the «!» clears body, arms and eyes» seen failing with the mark at x=0 and over the arm.
- [x] 18.3 In the side tree's window and one-window space rows, the mascot starts the row after the padding and the badge floats over its top-left corner, above it, normal and compact; the row's height does not change
  - `.win-icon` lost its 18 px margin: the mascot starts after the 12 px padding and the badge (7 px inset, 5 px compact, z-index 1, opaque fill) floats over its top-left corner. Rows 56 px and 38 px as before; the name starts 18 px further left. No mark covered with 1 to 3 digits; body covered up to 7 % in the normal tree, up to 17 % compact and 35 % compact with three digits.
- [x] 18.4 The space header's number takes the windows' badge size
  - `.session-num` shares the badge's rule: 14 px high, 9 px monospace, centred in the header within 0.5 px.
- [x] 18.5 Commit the group with `/ka:commit` once the server tests and the server and web typechecks pass

## 19. Fix of round 9

- [x] 19.1 Delegate this group to `ka-developer`: layers web and server, task 19.3, `design.md` (D13's «Second revision»); findings R9-02, R8-01 and the round's nitpicks
- [x] 19.2 R9-02: a changelog entry for the stream-deck-plugin scope, written with `/ka:changelog`, saying the «Claude esperando» key's Clawd now hops with its arms at its sides under the panel's new attention pose
- [x] 19.3 Correct the comments of `.mascot` and `.card-icon .mascot` in `web/src/styles.css` (R8-01) and the title of the «!» clearance test in `server/src/mascots.test.ts`
- [x] 19.4 Commit the group with `/ka:commit` once the server tests and the server and web typechecks pass

## 20. Fix of round 10

- [x] 20.1 R10-01: rewrite the stream-deck-plugin changelog entry with `/ka:changelog` so it no longer says the key shows a «!»: the key draws no mark but the «z» (no layer's code changes, so the group is not delegated)
- [x] 20.2 Commit the group with `/ka:commit`

## 21. The owner's second scope change: mascots off and «Agente esperando»

- [x] 21.1 Delegate this group to `ka-developer`: layers web, server and stream-deck-plugin, tasks 21.2 to 21.6, `design.md` (D14, D15) and the deltas of `agent-mascots`, `stream-deck-plugin` and `status-api`
- [x] 21.2 `web`: the device setting «Mascotas de los agentes» (`prefs.ts` field `mascots`, `true` by default; a toggle among the device's settings in `Settings.tsx`), and the mascot component drawing the state's emoji in its box, with the same accessible name, while it is off; the side tree's number floats over the emoji as over the mascot
  - `mascots` in `prefs.ts`, the toggle after «Vista de la lista», the emoji in the same box and with the same accessible name in `Mascot.tsx` (`.mascot-emoji`, `.mascot-glyph` at 0.55 of the side). Rows 56 / 38 px, space header 45 / 37 px, «Pendientes» cards 66.3 / 40.7 px against 66.5 / 40.7 with mascots: unchanged within sampling. Screenshots `scope2-*.png`.
- [x] 21.3 `server`: `StatusPane.agent` in `shared/types.ts`, filled by `server/src/status.ts` from the pane's agent, test-first in the status route's tests
  - `agent` filled by `stateAgent(pane)`, the panel mascot's rule (D15); two tests seen failing first; server 1285 / 0.
- [x] 21.4 `stream-deck-plugin`: the view names the mascot to draw (`{ agent, state, frame }`: most urgent waiting pane, else first busy pane, else the key's `mascot` setting asleep; a pane without `agent` is Claude Code's), and `svg.ts` draws the pose with its mark (ink over a state's colour, the state's panel colour over the resting background), test-first in `keys.test.ts` and `svg.test.ts`
  - `KeyMascot { agent, state, frame }`, `agentView`; marks in ink over a state's colour, in the panel's busy and idle colours over the rest background; the badge moved to the top left (a new test saw it hide the marks). New tests seen failing; seven mutations each caught. stream-deck-plugin 109 / 0.
- [x] 21.5 `stream-deck-plugin`: the action renamed «Agente esperando» (manifest name, tooltip and description, the README, the property inspector's title) with its UUID kept, its internal names made the agent's, and «Mascota por defecto» (Clawd, Antigravity) in its property inspector
  - Manifest name, tooltip and description; UUID kept; `actions/agent.ts`, `ui/agent.html`, `imgs/action-agent.svg`; «Mascota por defecto» in the property inspector; README. `streamdeck validate` passes.
- [x] 21.6 Audit of the status route's payload: list every producer and consumer of `StatusPane` and confirm each was updated
  - Producer: `server/src/status.ts` only (updated); the route passes it through. Consumers: the Stream Deck plugin (updated: `poll.ts`, `keys.ts`, `turn.ts`, `choices.ts`, `actions/*`); `StatusToken.tsx` shows only the token; browser-extension, scripts and host-kit do not read it. The root README's example of the route lacks `agent`: step 23.
- [x] 21.7 Commit the group with `/ka:commit` once the server and stream-deck-plugin tests and the server, web and stream-deck-plugin typechecks pass

## 22. Fix of round 12

- [x] 22.1 Delegate this group to `ka-developer`: layer stream-deck-plugin and the comment in `shared/mascots.ts`, findings R12-01, R12-04 and the nitpick on `shared/mascots.ts:118`, `design.md` (D15) and the stream-deck-plugin spec delta
- [x] 22.2 R12-01: `svg.test.ts` checks `COLORS.busy` and `COLORS.idle` against `--yellow` and `--blue` of the dark theme read from `web/src/styles.css`, not against literals
  - The test reads `--yellow` and `--blue` from the first `:root` block of `web/src/styles.css`; seen failing with `COLORS.busy` changed.
- [x] 22.3 R12-04: a test checks that `AgentAction`'s `manifestId` is `dev.twb.status.claude` and that the manifest has an action with that UUID, so the keys placed before the rename keep their action
  - `actions.test.ts` checks `AgentAction.manifestId` and the five actions' ids against the manifest's UUIDs; seen failing with a mutated id.
- [x] 22.4 The comment of Clawd's attention pose in `shared/mascots.ts` no longer says the key draws no mark
  - The comment says the frames differ in the body so the hop reads without its mark. stream-deck-plugin 110 / 0, server 1285 / 0, typechecks pass.
- [x] 22.5 R12-02: D8 and D13 of `design.md` say the key painted only the «z» until D15; R12-03: a server changelog entry for `agent` in `GET /api/status`; the web standards name the «Agente esperando» key, not the Stream Deck's Clawd
- [x] 22.6 Commit the group with `/ka:commit`

## 23. The owner's fourth review: the mascots act out their state

- [x] 23.1 Delegate this group to `ka-developer`: layers server (`shared/mascots.ts`), web and stream-deck-plugin, tasks 23.2 to 23.5, `design.md` (D16) and the spec deltas of agent-mascots and stream-deck-plugin; the source of the drawings is variant C of the mascot lab
- [x] 23.2 `shared/mascots.ts` on a 20 × 20 grid with variant C's poses, bubbles, particles and tempos for both agents, test-first in `server/src/mascots.test.ts`: the grid, the top-left corner free of glyphs and eyes, five silhouettes per agent that differ without marks
  - Variant C ported to one 20 × 20 grid (`MASCOT_GRID`), checked against the lab's data with no difference but Antigravity's first busy frame, whose eyes move one column right to clear the compact badge; seen failing first; server 1293 / 0.
- [x] 23.3 `Mascot.tsx` and its CSS: the frames at each state's tempo, the transforms per state (squash and stretch, shake, tilt, zoom), the ring behind question and attention, the bubble's glyph light on the light theme, one still frame under reduced motion; the mascot box, rows and cards keep their sizes
  - Frames with `steps()` at each tempo, per-state keyframes for figure, camera and bubble, the ring, particles with one keyframe per kind; theme tokens `--px-*`; reduced motion one frame. Rows and cards keep their sizes; no horizontal overflow at 1280, 390 and 360 px. Screenshots `scope3-*.png`.
- [x] 23.4 The Stream Deck key draws the new poses, bubbles and particles in four stepped frames, test-first in `svg.test.ts`: distinct frames, the bubble in the key's ink with the glyph in the state's colour over a state's background
  - Four stepped frames with particles and bubble, ink bubble and state-coloured glyph over a state's background; 10 tests seen failing first; stream-deck-plugin 113 / 0. `streamdeck validate` is not installed here.
- [x] 23.5 `.win-num` and `.session-num` translucent, the mascot or the emoji showing through, the digits still readable in both themes, normal and compact
  - Background `color-mix(var(--num-bg) 55%, transparent)`, digits `subtext1` at 85%: the mascot shows through, digits readable in both themes, normal and compact.
- [x] 23.6 Commit the group with `/ka:commit`

## 24. Fix of round 14

- [x] 24.1 Delegate this group to `ka-developer`: layers server, web and stream-deck-plugin, findings R14-01 to R14-04 and R13-01, `design.md` (D16) and the spec deltas of agent-mascots and stream-deck-plugin
- [x] 24.2 R14-01: the artifacts, the standards and the catalogue say half the sparks take the state's colour, as `shared/mascots.ts` draws them; the comment of `web/src/styles.css` says the same
- [x] 24.3 R14-02: the tempo and still-frame tests of `server/src/mascots.test.ts` check the order of the tempos and the still frame's properties instead of restating the poses' literals, under a title that says what they check
  - Tempo test checks attention quickest, done and idle at least four times slower, question and busy between; the still frame is a valid frame, the highest in attention, done and idle, sparks visible in busy; seen failing on changed tempos and still frames.
- [x] 24.4 R14-03: a test reads the particle and bubble keyframes of `web/src/styles.css` and checks them against `particlePath` and the bubble's motion of `shared/mascots.ts`, seen failing on a changed path
  - Two tests parse the `mascot-<kind>` and `mascot-bub-*` keyframes of `styles.css` and compare them with `particlePath` and `bubble.motion`; seen failing on five deliberate changes, reverted.
- [x] 24.5 R14-04: the Stream Deck key steps its four frames at its pose's tempo (a quarter per frame), test-first in `stream-deck-plugin`
  - `agentView` takes the frame from the clock at the pose's tempo / 4; `animate` is `FASTEST_FRAME_MS` (120 ms) and `draw()` skips unchanged images; seen failing with the fixed 250 ms clock.
- [x] 24.6 R13-01: the stray apostrophe in the title of `stream-deck-plugin/src/actions.test.ts:403`
- [x] 24.7 Commit the group with `/ka:commit`

## 25. Fix of round 15

- [x] 25.1 Delegate this group to `ka-developer`: layer stream-deck-plugin, finding R15-01, `design.md` (D16) and the stream-deck-plugin spec delta
- [x] 25.2 R15-01: remove the test of `stream-deck-plugin/src/keys.test.ts` that recomputes `FASTEST_FRAME_MS` (the action's test pins the redraw interval); R15-02, D16's sparks, fixed in `design.md`
- [x] 25.3 Commit the group with `/ka:commit`

## 26. Fix of the owner's fifth review

- [x] 26.1 Delegate this group to `ka-developer`: layers web and server, the owner's finding (in the production build the z's of the idle mascot, and every particle, play once and vanish), `design.md` (D16) and the agent-mascots spec delta
- [x] 26.2 The particles loop in the production build: `.mascot-particle` sets its timing and its repetition with longhands (`animation-timing-function: linear`, `animation-iteration-count: infinite`), since the CSS minifier rewrites the nameless shorthand `animation: linear infinite` as `animation: none`; a test minifies `web/src/styles.css` as the build does and fails when a particle's animation no longer repeats
  - The build minifies CSS with lightningcss (not esbuild, which keeps the shorthand), so the test minifies with lightningcss, a new devDependency of the server; it failed with `'1' !== 'infinite'` before the fix. `vite build` now keeps `animation-iteration-count:infinite` on `.mascot-particle`; the other `animation:none` of the build are the reduced-motion ones. web-standards gains the longhand rule. Server 1296/0, server and web typecheck clean.
- [x] 26.3 Commit the group with `/ka:commit`

## 27. Fix of the owner's sixth review

- [x] 27.1 Delegate this group to `ka-developer`: layers web, server and stream-deck-plugin, the owner's finding (the sleeping mascot's «z» are too many and too close to it), `design.md` (D16) and the agent-mascots spec delta
- [x] 27.2 Idle carries two small «z» (`z4`) a half cycle apart, each visible for under half its cycle, so mostly one is seen; each is born at least one row above the highest pixel of every idle frame of both agents and drifts up and away from the head, inside the 20 × 20 grid; the `mascot-zee` keyframes follow the new path (the sync test holds), and a test pins that no «z» overlaps an idle frame's body and that at most two are visible at any moment
  - Two `z4` at (12, 7) and (11, 7), delays 0 and 0.5, drifting up and right (+3, -6) and seen for about 4% to 43% of their cycle, so one is on screen at a time; the highest idle pixel is row 12 (Antigravity), so the «z» clears it by more than a row. `z5` removed. The new tests failed first (`3 !== 2`; a «z» at row 12 not a row above the body). The key's four frames each show one «z». Server 1298/0, stream-deck 115/0, typechecks clean.
- [x] 27.3 Commit the group with `/ka:commit`

## 28. Fix of the owner's seventh review

- [x] 28.1 Delegate this group to `ka-developer`: layer web (and server if the test lives there), the owner's finding (after a live change of state the sparks fly with the hammer in the air), `design.md` (D16) and the agent-mascots spec delta
- [x] 28.2 The mascot is mounted anew when its agent or its state changes (a key on what `Mascot` renders), so its frames, particles, bubble and ring start on one clock; a test pins it where the testing standards place it, seen failing first
  - `Mascot` keys its SVG by agent and state. The web layer has no runner, so the test in `server/src/mascots.test.ts` bundles the real `Mascot.tsx` with esbuild and checks that each agent and state gives a root of its own and an unchanged render keeps it; it failed first (`1 !== 5`). In a test hub, after idle → busy live, the sparks showed in frame 3 before the fix and only in frame 2 (the blow) after. Server 1299/0, web and server typecheck clean.
- [x] 28.3 Commit the group with `/ka:commit`

## 29. Fix of round 18

- [x] 29.1 Delegate this group to `ka-developer`: findings R18-01 (the testing section of `docs/dev-standards/web-standards.md` records the server test that bundles a web component with esbuild and a fake `matchMedia`, and its limit: no DOM), and the nitpicks R17-01 (the longhand rule names what the test runs: lightningcss, not a `vite build`), D16 and the older «z» scenario (no «large» «z», none rising from the head) and the `visible <= 2` loop of `server/src/mascots.test.ts` (checks at most one); `design.md` and the agent-mascots spec delta
- [x] 29.2 Fix R18-01 and the three nitpicks
  - The web standards record the server test that bundles `Mascot.tsx` with esbuild and its limit (no DOM); the longhand rule names the lightningcss `transform`; D16 and the older scenario speak of small «z» rising above Clawd; the «z» test checks at most one shown, seen failing with a moved delay (`claude at 4%: 2 z shown`). Server 1299/0, server typecheck clean.
- [x] 29.3 Commit the group with `/ka:commit`

## 30. Fix of the owner's eighth review

- [x] 30.1 Delegate this group to `ka-developer`: layers web, server and stream-deck-plugin, the owner's finding (the sleeping mascot shows one «z» where it should show two), `design.md` (D16) and the agent-mascots spec delta, scenario «A sleeping mascot does not distract»
- [x] 30.2 Each «z» stays in view for most of its rise, so the two show together, one above the other, most of the time, still clear of the head and inside the grid; the `zee` path, the `mascot-zee` keyframes and the tests change with it, seen failing first
  - Each «z» is in view for about 84% of its cycle and the two together for about 68%, about four rows apart, never overlapping, still clear of the head; the `zee` path and the `mascot-zee` keyframes match. The test failed first (`a z is shown for 39% of its cycle`). Server 1299/0, stream-deck-plugin 115/0, server, web and stream-deck-plugin typecheck clean.
- [x] 30.3 Commit the group with `/ka:commit`

## 31. Fix of round 20

- [x] 31.1 Delegate this group to `ka-developer`: layers stream-deck-plugin, server and web, finding R20-01 (on the Stream Deck key the two idle «z» touch and read as one), `design.md` (D16) and the agent-mascots spec delta, scenario «Two «z» on the Stream Deck key»
- [x] 31.2 The two «z» keep a clear pixel between them on the key in every frame, corners included, and stay apart in the panel; a test in `stream-deck-plugin/src/svg.test.ts` pins it, seen failing first
  - The `zee` path rises faster through the middle of its cycle, so on the key's frames the two «z» sit five rows apart with a clear row between them; `mascot-zee` matches. The new test in `svg.test.ts` failed first (`claude frame 0: the z touch`). Server 1299/0, stream-deck-plugin 116/0, server, web and stream-deck-plugin typecheck clean.
- [x] 31.3 Commit the group with `/ka:commit`

## 32. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 32.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
- [x] 32.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 32.3 Run `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`, and verify both pass
- [x] 32.4 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`, and verify it passes
- [x] 32.5 Run `ka pr-check --before-review`, and fix every failure it reports
  - At 1235a21: server 1282 / 0 (one run had one intermittent failure that two reruns did not repeat), stream-deck-plugin and browser-extension 0 failures, every typecheck passes, host-kit exit 0, `ka pr-check --before-review` passed.
  - At the fix of round 7 (CSS only): web typecheck passes, `ka pr-check --before-review` passed; the other layers as at 1235a21.
  - At e293f83: server 1284 / 0, stream-deck-plugin and browser-extension 0 failures, every typecheck passes, host-kit exit 0, `ka pr-check --before-review` passed.
  - After the fix of round 9 (comments, a test title, a changelog entry): server 1284 / 0, stream-deck-plugin 0 failures, server, web and stream-deck-plugin typechecks pass, `ka pr-check --before-review` passed; browser-extension and host-kit as at e293f83.
  - At b452867 (the owner's second scope change): server 1285 / 0, stream-deck-plugin 109 / 0, browser-extension 0 failures, every typecheck passes, host-kit exit 0; `ka pr-check --before-review` fails only on the two catalogue sections step 25 writes.
  - At f8387d5 (variant C): server 1293 / 0, stream-deck-plugin 113 / 0, browser-extension 0 failures, every typecheck passes, host-kit exit 0, `ka pr-check --before-review` passed.
  - At ada4b11 (fix of round 14): server 1295 / 0, stream-deck-plugin 116 / 0, browser-extension 0 failures, every typecheck passes, host-kit exit 0, `ka pr-check --before-review` passed after shortening the agent key's requirement to 500 characters.
  - After the fix of round 15 (one stream-deck-plugin test removed, a design line): stream-deck-plugin 115 / 0 and its typecheck pass, the actions test seen failing with a 250 ms interval; the other layers as at ada4b11; `ka pr-check --before-review` passed.


## 33. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 33.1 Run `/ka:update-docs`: the server standards name Antigravity's provider and `imageRefs` in place of `images`; the web standards name `Mascot` as the way a component shows an agent's state; the host-kit standards document `agy-hook.sh`, `agy-statusline.sh`, `TWB_AGENT`, the `status` verb, the `~/.gemini` files and how to test against the real `agy` without `install.sh`; the stream-deck-plugin standards say Clawd's drawing lives in `shared/mascots.ts`; verify `ka docs-check` passes
- [x] 33.2 Add a changelog entry with `/ka:changelog` (es-ES): `agy` in the panel (states, notices with buttons, title, dictation, 📎, images, messages, close, reload, restore), the kit configures it after updating where it is installed, and each agent's mascot in the panel
- [x] 33.3 Commit the group with `/ka:commit`
  - After the second scope change: the stream-deck-plugin standards name «Agente esperando», `agentView` and the kept UUID (new bullet: an action's UUID never changes); the root README's status route example and the Stream Deck line; the web standards' emoji fallback; the stream-deck-plugin and web changelog entries rewritten.
  - At f8387d5 (variant C): web standards on the mascot's bubble, CSS motion and translucent number squares; stream-deck-plugin standards on the key's four frames and bubble; the web and stream-deck-plugin changelog entries describe the new poses and particles.
  - At ada4b11: the standards and the catalogue already say half the sparks and the key at its pose's tempo (written with the fix's artifacts); the changelog entries still hold.


## 34. Review loop
<!-- ka-step: 6 -->

- [x] 34.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - Found no missing implementation; 4 warnings and 5 suggestions, handled in group 11 (code), the `agent-messaging` delta (two MODIFIED requirements), `design.md`'s risks, a note under 9.4, a wider 18.2 and a check for the owner's trial under 17.2. Tests, typechecks and `ka pr-check --before-review` rerun after group 11: all pass.
- [x] 34.2 Run `/ka:adversarial-review agy-agent-provider`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers through the artifacts
  - Round recorded with `--source pre-pr`: 2 REQUIRED (R1-01, R1-02), 1 QUESTION (R1-03), 2 nitpicks, no suggestions to triage. R1-03 asked: the owner chose that agy's mark behave like Claude's (the kit publishes when agy exits, the hub trusts the mark), so it was escalated; D3 rewritten, three scenarios added to the `agent-providers` delta, fixed in group 12 with R1-04 (D6) and R1-05.
  - Re-verified after group 12 (`25506e3`): the three new scenarios have their cases (`test-window-title.sh`, `test-spaces.sh`, `host.test.ts`), D3 and D6 match the code; no finding.
- [x] 34.3 Open the pull request with `/ka:commit --pr`
- [x] 34.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered
  - Owner's review (square, smaller mascot; hammer; marks in the state's colour; badge in the corner): fixed in 43c4a75, rounds 6 to 8 outside the budget (R6-01 routed to fix, R7-01), gate passed on 3c51049 with no follow-up to offer.
  - Owner's second review (the number floating over the mascot, the space's number smaller): fixed in e293f83 and 1e73cc8; round 9 raised R9-01 (QUESTION, the badge over an ssh window's 📡: the owner leaves it, withdrawn) and R9-02 (SUGGESTION routed to fix: a changelog entry for the Stream Deck's calling key), fixed in 461bf92 with the round's nitpicks and R8-01; round 10 raised R10-01 (REQUIRED, that entry named a «!» the key does not draw), fixed in b5f80eb; round 11 approved; `ka review-rounds gate` passed on b5f80eb with no follow-up to offer.
  - Round 1 (PR #214, `7e93fd8`): no blocker, R1-01 to R1-05 resolved, two nitpicks (stale comments in `tmux-window-title.sh`); `ka review-rounds gate` passed; no suggestion, so no follow-up to offer.
  - Round 2 (incremental, `f5fd9bf`): no blocker, R2-01 and R2-02 resolved, one nitpick (R3: the scenario «Not replaced outside Claude Code» keeps its name because OpenSpec refuses a renamed scenario inside a MODIFIED block; its text already says «not an agent»); gate passed.
  - After the owner's scope change (`ka review-rounds reset`): round 1 on 92c854b raised R4-01 and R4-02 (REQUIRED, the corner badge over Clawd's «!» at two digits and under the temp outline) and two nitpicks, fixed in abb3c75; R3-01 withdrawn (OpenSpec refuses the rename inside MODIFIED; renamed in 38.2). Round 2, incremental on 2e2ac63, resolved them and left one nitpick (a comment naming sticky headers). Gate passed on 2e2ac63, 2 of 3 rounds used; no suggestions to offer.
  - After the owner's second scope change (`ka review-rounds reset`): round 12 on d08557d (source human) raised R12-01 to R12-03 (REQUIRED: a test restating literals, D8 and D13 stale, no changelog entry for `agent`) and R12-04 (SUGGESTION, routed to fix: the kept UUID unpinned), fixed in 8d78430; round 13 on 8d78430 resolved them and left one nitpick (a test title). Gate passed on 8d78430; no follow-ups to offer.
  - After the owner's fourth review (variant C, budget reset): round 14 (source human, on 42fee11) two blockers, a suggestion routed to fix and a question escalated with the owner's answer (the key at its pose's tempo); round 15 (on a8b905e) one blocker and a nitpick; round 16 (on c4a4b92) approved. `ka review-rounds gate` passed on c4a4b92; no follow-up to offer.
  - After the owner's fifth review (the particles played once in the production build): round 17 (source human, on 59743a6) approved with one nitpick on the wording of the new web-standards rule. `ka review-rounds gate` passed on 59743a6; no follow-up to offer.

## 35. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 35.1 Run `/ka:update-features agy-agent-provider` for the capabilities it adds and modifies
  - The catalogue showed that «The dictation is sent when it ends» and «The cleanup replaces the typed text at the end» still named only Claude Code while `dictationSubmits`/`takesCleanText` take any agent (`server/src/dictation.test.ts`, agy case): both added as MODIFIED to the `dictation` delta with an Antigravity scenario, and the proposal's line updated. 30 new sections, 8 rewritten, a renamed one («De un agente a otro»), a new area «Mascotas de los agentes».
- [x] 35.2 Run `ka features-check --strict`, and verify it exits 0
- [x] 35.3 Run the test command of each layer the change touches, and commit with `/ka:commit` once they pass
  - host-kit (six scripts) pass; server 1280/0; stream-deck-plugin 101/0; browser-extension 23/0; four typechecks pass. The same commit fixes round 1's two nitpicks (stale comments of `reload` and `close` in `tmux-window-title.sh`).
  - After the second scope change: the status route's and the Stream Deck's renamed sections (anchors renamed), «La mascota por defecto de la tecla» and «Apagar las mascotas en un dispositivo» added; `ka features-check --strict` 470 sections; server 1285 / 0, stream-deck-plugin 0 failures.
  - At 22356cf (variant C): «Cada postura se distingue sin color», «El número de la ventana, en una esquina», «La mascota se mueve, salvo con el movimiento reducido» and «La tecla de los agentes» rewritten; `ka features-check --strict` 470 sections in sync; server, stream-deck-plugin and browser-extension tests pass.
  - At ada4b11: «La tecla de los agentes» and «Cada postura se distingue sin color» rewritten; `ka features-check --strict` 470 sections in sync; tests as in the run step.


## 36. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 36.1 The project has no E2E suite; this step does not apply

## 37. Human review
<!-- ka-step: 9 -->

- [x] 37.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at f5fd9bf: deployed on the owner's go-ahead (deploy run 50608255859, success); the hub ran v1.48.0 before the trial.
  - at 2e2ac63 (after the scope change): the owner said yes; deployed by run 50613393064, which succeeded. The hub ran v1.48.0 before the first trial; the post-merge action restores that.
  - at 42292eb: deployed on the hub after the owner's review fixes (run 50618609915 succeeded); the owner said yes.
  - at 89e5967: deployed on the hub after the fixes of the owner's second review (run 50621600367 succeeded); the owner said yes.
  - at 92131a2: deployed after the owner's third review (yes asked again), run 50624817669 succeeded.
  - at 54a39c6: deployed on the owner's yes after the fourth review (run 50634588233, success).
  - at 4ac02d6: deployed on the owner's yes after the fix of the fifth review (run 50642036496, success).
  - at fa50a51: deployed on the owner's yes after the fixes of the sixth and seventh reviews and of round 18 (run 50648510308, success).
  - at 45e2214: deployed on the owner's yes after the fixes of the eighth review and of round 20 (run 50663678007, success; run 50661539191 stayed queued on GitHub with no job and was cancelled).
- [x] 37.2 Ask the owner with `AskUserQuestion` who reviews the pull request, naming any before-human-review action that failed, and record the answer here; the drawing of Antigravity's mascot is shown for approval in the same question
  - Asked at f5fd9bf: the owner reviews it (trying the branch on the hub); waiting for the approval.
  - For the owner's trial: watch an `agy` pane in the panel while `agy` runs a long command (a `sleep 30` it is allowed to run): it must stay busy, and it must clear within a few seconds after `/quit`, with no other action on the pane. The kit's watcher clears the mark when `agy` leaves the pane's process tree and the hub trusts the mark, and the real check of 5.6 did not record the pane's command during a tool call.
  - The owner, reviewing on the hub, asked for a change of scope: the side tree's window number in a small square at the item's top-left corner, so the mascot can be larger, and a hammer on the busy pose like the other poses' marks. `ka review-rounds reset` started a new budget; group 13 implements it, and steps 4, 6 (review rounds), 7 and 9 run again.
  - Asked again at 3d53fde: the owner reviews it on the hub; waiting for the approval.
  - Asked again at af34d53, after the fixes of the owner's review: the owner reviews it on the hub; waiting for the approval.
  - Asked again at 0f17d6a, after the fixes of the owner's second review: the owner reviews it on the hub; waiting for the approval.
  - The owner's third review asked for a change of scope: the mascots can be turned off on a device, and the Stream Deck's key becomes «Agente esperando» with the waiting agent's mascot and a default mascot (group 21).
  - Asked again at 92131a2, after the third review's scope change: the owner reviews it on the hub; waiting for the approval.
  - Asked again at 54a39c6, after the fourth review's scope change (variant C): the owner reviews it on the hub; waiting for the approval.
  - Asked again at 4ac02d6, after the fix of the fifth review (the particles' loop): the owner reviews it on the hub; waiting for the approval.
  - Asked again at fa50a51, after the fixes of the sixth and seventh reviews (fewer «z», sparks at the blow) and of round 18: the owner reviews it on the hub; waiting for the approval.
  - After the owner's approval at c494e0c, the archive was undone before it was committed: the owner saw one «z» where two belong (groups 30 and 31).
  - Asked again at 45e2214, deployed on the hub: the owner takes it as good without a further manual review.

## 38. features-check before the archive
<!-- ka-step: 10 -->

- [x] 38.1 Run `ka features-check --strict` as the last task before `/opsx:archive`, and verify it exits 0
- [x] 38.2 After `openspec archive`, rewrite the Purposes of `openspec/specs/agent-providers/spec.md` and `openspec/specs/agent-messaging/spec.md`, which still says Claude Code is the only agent, and of `openspec/specs/stream-deck-plugin/spec.md` and `openspec/specs/status-api/spec.md`, which speak of Claude panes, rename the scenario «Not replaced outside Claude Code» of `openspec/specs/dictation/spec.md` to «Not replaced outside a ready agent» (OpenSpec refuses the rename inside a MODIFIED requirement; review finding R3-01), and tick this task in the archived `tasks.md` before `ka pr-check --archived`

## Workflow follow-up

- Archive with `openspec archive agy-agent-provider -y`, run `ka pr-check --archived`, commit the archive moves, merge with `--squash`, run `/ka:harness-feedback` and the post-merge actions.
