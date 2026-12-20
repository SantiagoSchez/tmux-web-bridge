# Design: agy as the second agent provider, and each agent's mascot in the panel

## Context

Phase 1 (PR #212) put every agent-dependent decision of the hub and the panel behind `AgentProvider` (`shared/agents.ts`), with Claude Code as its only implementation (`shared/agent-claude.ts`). The host kit already writes the agent as the state file's fourth column (`<pane>.agent`), names `@agent` on the pane, keeps `<agent>-panes.tsv` for tmux-resurrect and resumes through `agent_resume` of `host-kit/lib.sh`. All of that only ever sees `claude`.

`agy` 1.6.1 was probed in an isolated tmux (findings in Issue #117's refinement). What shapes this design:

- Its hooks (`~/.gemini/config/hooks.json`) carry camelCase JSON: `hookEventName`, `conversationId`, `cwd`, `transcriptPath`, `lastUserInput`, `toolCall {name, args}` on tool events, `fullyIdle` and `continuationActive` on `Stop`. `SessionStart` arrives only with the first message of a new conversation, never on a resume. No hook runs when `agy` exits or when Esc interrupts a turn.
- Its status line (`statusLine` of `~/.gemini/antigravity-cli/settings.json`) runs at start, on resume and on every change (up to every 300 ms while it works), with a 5 s limit, and is disabled after 30 failures. It carries `conversation_id`, `cwd`, `agent_state`, `tool_confirmation_pending` and `conversation_title`.
- `SessionStart` may answer `injectSteps` with a `systemMessage`; `PreToolUse` may answer `{"decision":"auto_approve"}`.
- Its screen: the input box is a `>` row between two rules, its empty hint in SGR 90; a pending attachment is a line `▸ 📎 N media attached (…)` above the box; a sent message with images shows `▸ 📎 N image(s) (T)`; menus number their options and add `Write-in...`.

The panel shows a pane's, window's and space's state as an emoji string the hub sends (`PaneInfo.icon`, `WindowInfo.icon`, `SessionInfo.icon`), in about a dozen components. Clawd exists only in the Stream Deck plugin (`stream-deck-plugin/src/svg.ts`), as rectangles on a grid in three moods of four frames.

## Goals / Non-Goals

**Goals:**

- `agy` gets everything a Claude Code pane has except launching and accounts, with the kit's state machine in `tmux-window-title.sh` unchanged for Claude Code.
- One drawing of each mascot, shared by the panel and the Stream Deck key, and an animation that costs no request and no JavaScript timer.

**Non-Goals:**

- The non-goals of the proposal: launching `agy` (Issue #118), its accounts and quota (Issue #119), Agent Plugins, the desktop app, any `agy` setting but `statusLine`, mascots outside the panel.

## The flow, end to end

```
agy (in a tmux pane)
 ├─ hook event ──► host-kit/agy-hook.sh <event>        (reads agy's JSON on stdin)
 │                  ├─ translates it to the payload a verb of tmux-window-title.sh reads
 │                  ├─ TWB_AGENT=agy tmux-window-title.sh state|start|tool|context …
 │                  │     └─ state file + @pane_icon/@agent/@agent_session/@agent_cwd
 │                  │        + hub_notify (background curl) ──► POST /api/notify ──► push
 │                  └─ prints agy's answer: {} | injectSteps | {"decision":"auto_approve"}
 └─ status line ──► host-kit/agy-statusline.sh          (fast path: nothing changed → draw)
                    ├─ on change: TWB_AGENT=agy tmux-window-title.sh status …
                    └─ statusline.sh draws the line from the same JSON

hub (poll) ──► PaneInfo {agent, agentMark, icon, state, agentSession, path}
           ──► rollUpStates: WindowInfo/SessionInfo {icon, state, agent}
panel      ──► <Mascot agent state> where it showed the state emoji
           ──► GET /api/agent-images?host&pane&… ──► the pane's provider finds the files
```

## Decisions

### D1. agy's events go through an adapter into the existing verbs

**Context.** `tmux-window-title.sh` holds the state machine: priorities, the lock, the notices, `.since`, the title, the approvals. A second state machine for `agy` would duplicate all of it and drift.

**Decision.** `host-kit/agy-hook.sh` reads `agy`'s JSON, maps it to the Claude-shaped payload each verb already reads, and calls the verb with `TWB_AGENT=agy`, which `write_state` writes as the agent instead of `claude`. The mapping:

| `agy` event | Verb | Notes |
|---|---|---|
| `SessionStart` | `start` (source `startup`), then `context` and `prompt` | `context` and `prompt` print one `injectSteps` with one `systemMessage`: the paths, the agents sentence when there is a token, and the title instruction when it applies |
| `PreInvocation` | `state busy` | clears a pending pause |
| `PreToolUse` | `tool pre` | `run_command` maps to `Bash` with `CommandLine` as `command`, so `allow_rename` and `allow_agent` judge the same string; their allow becomes `{"decision":"auto_approve"}`. `ask_question` maps to a question with `args.questions[0].question`. The tool's summary is kept in `<pane>.lasttool` for the permission notice |
| `PostToolUse` | `tool post` | |
| `Stop`, `fullyIdle` and not `continuationActive` | `state done` | `last_assistant_message` read from `transcriptPath`; then the title fallback (D4) |
| any other `Stop` | none | writes `<pane>.pause` (the file `background_wakeups` writes for Claude Code) |

Every exit path prints valid JSON and exits 0: a missing `jq` or tmux prints `{}`.

**Consequences.** Claude Code's path does not change. A field `agy` renames breaks only the adapter, whose cases in `scripts/test-window-title.sh` feed captured JSON.

### D2. The status line updates the state only when it changes, without the lock

**Context.** The status line runs up to every 300 ms and `agy` disables it after 30 failures or on a 5 s timeout.

**Decision.** `agy-statusline.sh` keeps the last signature it acted on (`conversation_id`, `cwd`, `agent_state`, `tool_confirmation_pending`, `conversation_title`) in `<pane>.agysl`. When it is the same, it runs `statusline.sh` with the JSON and exits, with no tmux call. When it differs, it calls a new verb, `status`, under the lock, which:

- records the session and folder (`@agent_session`, `@agent_cwd`, `.cwd`), also on a resume, where no `SessionStart` comes;
- sets attention with a notice naming `<pane>.lasttool` when `tool_confirmation_pending` turns true, and busy when it turns false;
- sets idle, with no notice, when `agent_state` is `idle`, the pane is busy and no `.pause` is pending: the interrupted turn. The status line also turns `idle` during a pause, about 100 ms after the pausing `Stop`, so the verb waits one second in the background and reads `.pause` and the state again before it acts;
- keeps `conversation_title` in `<pane>.agytitle` for D4.

**Consequences.** A redraw with nothing new costs one file read and the line's drawing. The `.pause` file decides between a pause and an interruption: a `Stop` that is not idle writes it, the next `PreInvocation` or idle `Stop` clears it.

### D3. The kit clears agy's mark when agy exits

**Context.** No hook runs when `agy` exits, so its mark and state would stay on the pane. Claude Code's `SessionEnd` clears them, which is why the hub can trust Claude Code's mark even when tmux reports the launching shell (a shell without job control). The hub only reads tmux's options, so it cannot tell by itself whether `agy` still runs; and the kit's own `refresh` fires only on tmux events (focus, pane exit), which may not come for hours after `agy` exits.

**Decision.** The kit watches `agy` itself. When `agy` marks a pane (its `SessionStart`, or its status line when no watcher holds the pane), the adapter starts one detached watcher for that pane, its pid in `<pane>.agywatch`: it checks every 2 seconds whether the pane's process tree still holds `agy` (`tree_runs`), and when it no longer does it takes the pane's lock, forgets the pane (`forget_pane`: the state, the adapter's files and the `@agent` options) and refreshes the window's icon. A second start for the same pane finds the live watcher and leaves. `cmd_reload`, the close popup's pane list and tmux-resurrect's save also skip an `agy` state whose pane no longer runs `agy` (one helper in `lib.sh`), so nothing acts on a mark the watcher has not cleared yet. The hub trusts an `agy` mark as it trusts Claude Code's (`markedAgentOf`): no rule of its own for `agy`.

**Consequences.** After `agy` exits, the mark, the state, the conversation and the folder are gone within about 2 seconds, and the hub reads the pane as the shell it is. An `agy` started under a shell without job control keeps its state and its notices' buttons in the panel, as Claude Code does. Each `agy` pane costs one sleeping shell loop. A watcher that dies (killed by hand) is started again at the next status line.

### D4. agy's own title is the fallback of the generated one

**Context.** The title instruction in a `systemMessage` worked in one of two probes. The owner chose to ask and fall back to `agy`'s title.

**Decision.** When `SessionStart` asks for the title, the adapter writes `<pane>.agyask` with the window's name at that moment (`prompt` removes `<pane>.title` as it asks, so that file cannot be the mark). The idle `Stop` of the first turn renames the window to `<pane>.agytitle`, cut at a whole word to 30 characters, only when `<pane>.agyask` is there, the window still carries `@name_auto` and the name it recorded, and `<pane>.agytitle` holds a title; then it removes `<pane>.agyask`, so it acts once. `conversation_title` comes in the language `agy` picks, which is not always the message's.

**Consequences.** Every new `agy` window gets a title, in the message's language when the model obeys.

### D5. The provider reads agy's screen and image lines; the image route asks the provider

**Context.** `refs.ts` hard-codes `[Image #N]`, and `/api/claude-image` looks up Claude Code's own layout.

**Decision.**

- `AgentProvider` gains `imageRefs(line): ImageRef[]`, the ranges of a terminal line that stand for images, each with the query that finds them: Claude Code's `[Image #N]` (`{n}`), Antigravity's `📎 N image(s) (T)` (`{count, size}`). `images: boolean` goes; a provider with no images returns none. The terminal's image link provider asks the pane's marked agent.
- `GET /api/claude-image?host&pane&n` becomes `GET /api/agent-images?host&pane&<the ref's query>`, answering `{ paths: string[] }` (`AgentImagesResult`). The hub calls the pane's agent's finder in `server/src/agent-images.ts`: Claude Code's script moves there unchanged; Antigravity's lists, from `brain/<conversation>/.system_generated/logs/transcript_full.jsonl`, each user message's uploaded files with their sizes, and a pure function picks the latest message with `count` files whose total, formatted as `agy` formats it, equals `size`. Only paths under that conversation's `.user_uploaded/` are answered. The conversation id is checked as a UUID before it reaches the script.
- `agy`'s `findInputBox` finds the `>` row between the last two rules; `boxIsEmpty` treats SGR 90 text as blank (Claude Code's treats SGR 2); `boxHoldsAttachment` looks for `📎 … media attached` on the row above the top rule; `parseChoices` reuses `shared/choices.ts`, which already reads `>` as the cursor, and drops `Write-in...`.

**Consequences.** The route's rename is a contract change between hub and panel, deployed together; nothing else calls it.

The capture of task 2.2 settled the matcher's details:

- `agy` writes a size below 1024 bytes as `N B`, below 1 MiB as the whole KiB truncated (`4908 B` is `4 KB`, `1600 B` is `1 KB`), and above as MiB with one decimal (`1.3 MB`). The matcher accepts the decimal truncated or rounded, since no history line with MB was seen: `agy` stores a large image recompressed, and the history counts the stored files (a 1.3 MB PNG became a 600 B JPEG).
- Each `USER_INPUT` line of `transcript_full.jsonl` lists its files in `media[].uri`; the sizes come from the files themselves.
- The conversation lives under `~/.gemini/antigravity-cli/brain/<id>/`, as the hooks' `transcriptPath` says. The status line's `transcript_path` names `~/.gemini/antigravity/brain/`, which does not exist: the finder never uses it.

### D6. The resume command, the close texts and the resurrect file come from the agent

**Decision.** `agent_resume agy <id|-> <folder>` prints `agy --conversation <id>` or `agy -c`; `agent_of_command` returns `agy` for `agy`. `cmd_reload` uses the pane's agent instead of a fixed `claude`. The kit's close popup and the panel's close and reload dialogs count panes per agent and name them with the provider's `shortName` («Claude», «Antigravity», D11). `tmux-spaces.sh` already writes `<agent>-panes.tsv` and resumes through `agent_resume`: it gets no change beyond its tests.

### D7. The kit edits agy's files only when agy is installed

**Context.** `~/.gemini` belongs to `agy` and the owner's other tools; a machine without `agy` must not get it.

**Decision.** `install.sh` wires `agy` when `command -v agy` succeeds or `~/.gemini/antigravity-cli` exists. `hooks.json` gets the entry `tmux-web-bridge` from `host-kit/agy-hooks.json`, with `@KIT@` replaced by the kit's path, replacing an entry of that name; `settings.json` gets `statusLine`. Each is compared with `jq -S` first, backed up as `.bak.<stamp>` and written with `cat` (links stay links), as Claude Code's `settings.json`. `uninstallScript` removes the entry and a `statusLine` whose command holds `tmux-web-bridge`, and prints a `LEFT=` line for a file it cannot edit. The header of `install.sh`, the README's «Qué toca el kit» and `scripts/test-kit-update.sh` list both files.

### D8. One drawing of each mascot, in shared

**Context.** The Stream Deck key draws Clawd from rectangles; the panel needs the same Clawd, small, in more poses, and a second mascot.

**Decision.** `shared/mascots.ts` holds, per agent and per state (question, attention, done, busy, idle), four frames, each a list of rectangles on a 16-column grid with its colours, plus the state's mark (`?`, `!`, `✓`, `z`, and a hammer for busy, which swings down and up over the four frames). Clawd's busy, attention and idle poses are the Stream Deck's working, calling and sleeping, rect for rect; `svg.ts` draws them from there and, until D15, painted only the `z` mark, so the key's images and `svg.test.ts` did not change with the hammer; since D15 the key draws every pose of both agents with its mark. Antigravity's mascot is the arch of `agy`'s launch logo in its colours (green, teal, blue, violet, orange), with two eyes in the arch: it floats up and down at work beside its swinging hammer, settles with closed eyes and a «z» when idle, hops under a `!` when it calls, raises under a `?` when it asks, and bounces under a `✓` when done. The drawing is the owner's to approve in the human review. D16 replaced these drawings, the grid and the marks.

**Consequences.** `server/src/mascots.test.ts` checks every agent has five states of four frames, inside the grid, and that the five poses of one agent differ in shape (rectangles and mark), which the spec asks for without colour.

### D9. The panel animates the mascot with CSS only

**Decision.** `web/src/components/Mascot.tsx` renders one inline SVG with the four frames as groups; a CSS animation with `steps()` shows one at a time over one second (since D16, at each state's tempo, with a transform per state over it), so no timer, no render and no request runs, and a hidden page stops painting it. Under `prefers-reduced-motion: reduce` only the first frame shows. The SVG has `role="img"` and an `aria-label` with the agent's and the state's names. It replaces the state emoji in every component that shows it as an element of its own: the tree's window, space and card icons, the rail, the tabs, the window header and its panes, the grid, the palette, the hover tip, «Pendientes», the task explorer and the assist list. A label built as text (`menus.ts`) keeps the emoji.

### D10. A window and a space carry the agent of their most urgent pane

**Context.** The panel needs an agent for each window and space icon, and only panes have one.

**Decision.** `rollUpStates` sets `WindowInfo.agent` to the agent of the pane that gives the window its state (`agentMark`, else `agent`, else `claude` for a state with no known agent, as only Claude Code's hooks ran before the mark existed), the first in tmux's order on a tie, and `SessionInfo.agent` the same from its windows. Both are optional `AgentId`; a window with no state has none.

**Consequences.** A payload change: its producers (`server/src/host.ts`) and consumers (the web components of D9) are audited in the tasks. The Stream Deck's status route (`StatusPane`) does not change.

### D11. Agent messages and their list name the agent

**Decision.** `AgentMessenger` already gates on `agentOf(pane)?.messages`; Antigravity's provider sets it. The error texts that say «no ejecuta Claude Code» say «no ejecuta ningún agente». `AgentList` entries gain `agent` (the provider's `name`), and `twb-agent.sh list` prints it. Delivery reads the box with the receiver's provider (already the case).
Each provider gets a `shortName` beside its `name` («Claude», «Antigravity»): the close and reload dialogs and the idle state's label use it, so Claude Code's wording stays as it was; the messages and the mascots' labels use `name`.


### D12. AGENT_KIT stays where it is

**Context.** The refinement of Issue #117 expected `AGENT_KIT` (`server/src/host.ts`) to rise with this change.

**Decision.** It stays at 1.48.0. `AGENT_KIT` guards the tmux options the hub reads, and this change adds or renames none: an `agy` pane uses `@agent`, `@agent_session` and `@agent_cwd` as Claude Code's does, and the window's and space's agent come from the hub's own roll-up. A machine whose kit predates this change shows no `agy` state until it updates from the banner, as any kit feature.

### D13. The side tree's window rows give the number's room to the mascot

**Context.** In the side tree a window row shows the window's number (`.win-index`) and a one-window space row the space's number (`.session-num`, a filled square) in a column of their own before the mascot, which therefore stays as small as the emoji it replaced. The owner asked for the number in a small square at the item's top-left corner, so the mascot can grow.

**Decision.** In both rows (`WindowRow` and the one-window space row of `Tree.tsx`) the number becomes a small square badge placed absolutely in the button's top-left corner, over its padding, and leaves the flex row; the mascot's column takes that room and the mascot is drawn larger there (`.win-icon .mascot`). The badge keeps the number readable (monospace, the row's muted colour, the filled square of `.session-num`), stays out of the accessible name order only as a visual change (its text still precedes the mascot in the DOM), and the compact tree (`.tree.compact`) keeps the same layout at its smaller size. A row with no state shows the badge too. The mascot's column starts far enough right that a two-digit badge clears the marks at the mascot's left edge (Clawd's «!»), and the badge is drawn above a throwaway window's dashed outline. Other places (grid cards, rail, tabs) do not change.

**Consequences.** The row's height does not grow; the mascot grows only within it. The number no longer lines up in a column, which the owner accepts in exchange for the mascot's room.

**Revision after the owner's review.** The owner found the mascot too wide and too large, the hammer ugly, and the badge on the very edge, with square corners against the item's rounded ones and over the current window's bar. So: the mascot's SVG box is square everywhere it is drawn (`viewBox` and `aspect-ratio: 1`, the drawing centred in it), and in the tree it is smaller than the 2.2em of the first try; the hammer is redrawn as a clearer pixel hammer (a head wider than its handle, swinging on the slant); the badge sits inset from the item's corner, its radius the corner's minus the inset so the two curves are concentric, and starts right of the current window's bar. The marks are drawn in `--state-color` (the colours `.state-*` already give each state) instead of `currentColor`: the shape still tells the states apart without colour, the colour adds a reading at a glance, and the body keeps the agent's colours. The Stream Deck key is not touched.

The square box adds empty rows above and below the drawing, so where a place is sized to the icon's line (the «Pendientes» card, whose compact form has a 40 px minimum) a negative block margin takes them back and the card keeps its height.

**Second revision after the owner's review.** The owner found the space header's number too large, and too much free room left and below the windows' badge. So the mascot moves to the start of the row, right after the button's padding, and the badge floats over its top-left corner, above it: the drawing's top-left is mostly empty rows above the body, so the badge covers little of it, and the room the badge's column took goes to the name. Clawd's «!» moves to its right, above its right arm, as every other mark already is, so the badge never covers a mark. To fit it there Clawd no longer waves: it hops one row with both arms at its sides, swinging them so its four frames stay distinct. The Stream Deck draws this pose's body for its calling key, so that key's Clawd hops with its arms down too; it painted no mark but the «z» until D15 gave the key every pose's mark. The space header's `.session-num` takes the windows' badge size (14 px, 9 px monospace) inline in the header.

### D14. The mascots are a device setting, with the emojis as their fallback

**Context.** The owner wants to turn the mascots off and get the emojis back.

**Decision.** A `mascots` field in `web/src/prefs.ts`, `true` by default, shown as a toggle among the device's settings in `Settings.tsx`, next to «Tema» and «Vista de la lista», which are per device too. The mascot component reads it: off, it renders the state's emoji (the ones the kit's `icon_for` and the panel drew before: 🙋 💬 ✅ 🔨 🤖) in the same square box, with the same accessible name, so every place that draws a mascot falls back without its own code. The side tree keeps one layout: the number floats over the emoji's top-left corner as over the mascot, as the owner chose; the emoji is centred in the box. The Stream Deck keeps its mascots: it drew Clawd before this change.

**Consequences.** The number covers part of an emoji's top-left corner, as it already does with 📡; the owner accepts it.

### D15. «Agente esperando» draws the reported pane's agent in its pose

**Context.** The key showed Clawd only, in three moods (calling, working, sleeping) with only the «z». The owner wants it named after any agent, with the mascot of the agent it reports, the same poses as the panel's, and a default mascot of their choice.

**Decision.** The status route adds `agent` to each `StatusPane`, by the rule the panel's mascot follows (`stateAgent`: the kit's mark, else the agent running in the pane, else `claude`), so the key and the panel never draw two agents for one pane. The plugin's view replaces the mood with the mascot to draw, `{ agent, state, frame }`: the most urgent waiting pane's agent and state; else the first busy pane's agent, busy; else the key's `mascot` setting (`claude` by default), idle. A pane without `agent` (an older hub) is `claude`'s. `svg.ts` draws `mascotPose(agent, state)` whole, marks included: in the key's ink over a state's colour, where the state's colour would vanish, and in the panel's colour of the state (busy yellow, idle blue, of its dark theme) over the resting background. The action keeps its UUID `dev.twb.status.claude`, so the keys already placed keep their place and settings; only its name, tooltip and the plugin's description change, and the internal names become the agent's (`AgentAction`, `agentView`, `ui/agent.html`). The property inspector adds «Mascota por defecto» (Clawd, Antigravity). The count's badge moves from the top right corner to the top left: the marks of every pose sit at the mascot's top right, where the badge hid them.

**Consequences.** The key's image changes for every state: a question shows the question pose, not the calling one. The plugin depends on the hub for the agent; with an older hub every pane is Claude's, as before.

### D16. The mascots act out their state (variant C of the mascot lab)

**Context.** The owner found the animations poor and the states hard to tell apart: each mascot kept one silhouette in the five states, a two-pixel mark told them apart, the frames moved one row, and the drawing left half the square box empty. A throwaway page, the mascot lab, drew three variants at the panel's real sizes; the owner chose C, the boldest.

**Decision.** `shared/mascots.ts` moves to a 20 × 20 grid that fills the square box, with the top-left corner kept for the window's number. Each pose has a silhouette of its own: tilted and scratching its head (question), jumping high with both arms up (attention), arms in a V (done), hammering an anvil (busy), lying flat, Clawd as a puddle and Antigravity's arch squashed (idle). The «?», «!» and «✓» sit in a 9 × 9 bubble of the state's colour with the glyph in dark ink (light on the light theme); busy carries no bubble, its hammer (grey and wood) and its sparks being its mark, and idle carries small rising «z». As in the lab, some poses repeat a frame: done shows three different images, and idle's body only breathes between two shapes while its «z» rise. After the owner's trial the «z» were too many and too close to the head: idle shows two small «z», mostly one at a time, born clear of its head and drifting up and away from it. The owner then missed the pair: one «z» at a time read as a single «z». Each «z» now stays in view for most of its rise, so the two show together, one above the other, most of the time, and at least one is always in view. The Stream Deck key paints each «z» whole, unscaled and on whole pixels, so the pair keeps a clear pixel between them there too, corners included. The owner also saw the sparks fly with the hammer in the air: when a pane changed state live, the panel kept the SVG, so its frames ran on the clock of its first mount while the particles and the bubble, whose animations changed, started theirs then. The mascot is mounted anew whenever its agent or its state changes, so every motion of a pose starts together. Particles belong to the pose's data: sparks at each blow (half in the state's colour, half in the theme's spark colour), confetti when done, rising «z», speed lines and rays when calling. Each state has its tempo, attention the quickest and done and idle the slowest (attention 480 ms, busy 640 ms, question 720 ms, done 3.6 s, idle 4 s). `Mascot.tsx` steps through the frames with `steps()` as before and adds, in CSS, a transform per state over the frames: squash and stretch on landing, a shake, a tilt, a zoom towards the urgent states and away from idle, and a ring that pulses behind question and attention. Under `prefers-reduced-motion` one representative frame shows, with no transform and no ring. The Stream Deck key draws the same poses, bubbles and particles in four stepped frames at the pose's tempo (a quarter of it per frame), with no transform: on a key whose background is the state's colour the bubble is in the key's ink and its glyph in the state's colour.

The side tree's number squares (`.win-num`, `.session-num`) become translucent, so the mascot or the emoji under them shows through and the number stands out less.

**Consequences.** `MASCOT_GRID` replaces the columns and rows constants. `server/src/mascots.test.ts` checks the new grid, that no glyph or eye sits under the number's corner (Antigravity's arch looks one column further right in its first busy frame than in the lab, for that), and that the five silhouettes of one agent differ without the marks; `svg.test.ts` checks the key's frames and the bubble's colours, and a test reads the particle and bubble keyframes of `styles.css` against `particlePath` and the bubble's motion, so the panel and the key cannot drift apart. A list of many windows animates more transforms; they run on the compositor and stop with the page hidden. The lab's data is the source of the port; the lab itself is not kept in the repository.

## Risks / Trade-offs

- `agy` is young and its hook and status line fields may change: the adapter is the only place that reads them, and its tests replay captured JSON. A field that disappears leaves `agy` without a state, never blocked (the hooks fail open).
- The title instruction may be ignored often: the fallback gives `agy`'s own `conversation_title`, in the language `agy` picks.
- The size formatting of image lines was seen for bytes and KiB (D5); MiB is inferred: a line the matcher misses opens nothing, never the wrong image.
- The probe's captures hold the owner's paths and account: fixtures are rewritten with generic paths (`/home/dev/shop`) and no email before they are committed.
- The mascot drawn from Antigravity's logo is a stand-in for a mascot `agy` does not have; Clawd is drawn as in the Stream Deck key today.
- No boot wiring changes: the hub gains a route rename and a provider, not a service; the server's tests and typecheck cover it, and no boot smoke test is needed.
