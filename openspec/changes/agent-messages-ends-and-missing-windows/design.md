## Context

`AgentMessenger` (`server/src/agent-messenger.ts`) takes messages from `twb-agent.sh`, asks the owner or passes them by a rule, and pastes them into the receiver's input box with `pasteIntoBox()`. Both ends are an `AgentRef` taken when the message is sent. The rules and texts are pure functions of `shared/agent-messages.ts`.

What it lacks today:

- `deliveredText()` writes one header line that names the sender only. The card (`Tree.tsx`), the push and «Actividad» leave the machine out with a single machine.
- The receiver is always a pane that exists: `parseAgentAddress()` takes `machine:%pane` only, `reply` answers 404 when the sender's pane is gone, and `deliver()` fails when `reach()` says `gone`.
- `PendingStrip` (`Assist.tsx`), the strip under the terminal on the phone, lists `pending` panes only, never a message.

The pieces to open a window exist: `openSpace()` and `folderWindow()` (`actions.ts`), `hostTargets()` and `taskCommand()` (`tasks.ts`), and `machineFolders(host)` (`index.ts`).

The owner decided, before this design: a session that is not open opens from its folder; closed windows are opened again; «Permitir siempre» covers opening, without asking.

## Goals / Non-Goals

**Goals:** both ends legible wherever a message shows; a receiver named by session and window; its window opened once, only after acceptance; waiting messages in the strip.

**Non-Goals:** the ones of the proposal. No change to how a message is pasted, nor to the bounds and the expiry.

## Flow

```
agent ── twb-agent.sh send mac 'api' 'tests' ──► POST /api/agents/messages {from, to:{machine,session,window}, text}
hub: find the window (D2) ─ open, one agent ─► to = that pane
                          ├ open, no agent / several ─► 409
                          └ missing ─► session open or folder of that name? no ─► 404/409
                                       yes ─► to.pane = null, opens = 'new'
     rule? accepted : pending ─► websocket agentMessages ─► «Pendientes», strip ; push
owner accepts ─► pass(): find the window again ─ there ─► to = that pane
                                               └ missing ─► openAgentWindow() ─► to = new pane, openedAt
     next passes: agent running and box empty ─► pasteIntoBox() ─► delivered ─► «Actividad»
```

## Decisions

### D1. The receiver's name is written as two single-quoted arguments

**Context:** session and window names carry spaces, accents and emoji, and the `PreToolUse` hook must recognise the command with an anchored expression that lets nothing expand or chain. **Decision:** `send <machine> '<session>' '<window>' <<'DELIM'`, with `[^'[:cntrl:]]+` inside each pair of quotes, where bash expands nothing. The hub checks the length: a bound in the hook would count bytes in a C locale. The kit sends `to: {machine, session, window}`; the address form stays. A name with an apostrophe goes through the agent's own permissions, or by address. **Consequences:** a single string such as `machine/session/window` is ruled out, since every separator is valid in a tmux name. An older hub answers 400 to the new form.

### D2. One pure function finds a window, at send and again at delivery

`findAgentWindow(sessions, {space, windowName, window?, pane?})` in `shared/agent-messages.ts` answers `agent` (its pane), `several` (their panes), `no-agent` or `missing` (with the session when it is open). It looks for the exact name, the session also by `spaceName()`, since a folder `my.app` opens as `my-app`. `send`, `reply` and `deliver` all use it, so a window that appears or closes between the send and the acceptance needs no case of its own. A pane that is still there wins over any name, then a window id that is still there: windows are renamed by the kit all the time. The caller leaves both ids out once the tmux server that gave them is gone. The pane of the message's other end never counts as an agent of the window, or a message whose pane closed would come back to its own sender. Names are compared, and given to tmux, in one plain form, since tmux escapes them when it stores them: `a\b` becomes `a\\b`, and up to tmux 3.4 a `$` before a letter, `_` or `{` gets a backslash. The plain form reads a run of backslashes as one and drops those before such a `$`. Taking the plain form of a plain name changes nothing, so a name read from tmux and one typed by an agent always meet, at the cost of not telling apart two names that differ only in those backslashes. The rules of «Permitir siempre» compare their spaces the same way.

### D3. A missing window is an `AgentRef` without pane

`AgentRef.pane` and `.window` become `string | null`. **Context:** a separate `target` field would leave every reader of `to` with two places to look. **Consequences:** the typecheck lists every consumer; messages already stored need no migration. `AgentMessage` gains `opens?: 'new' | 'again'` (what the owner and the header are told) and `openedAt?`. A store that finds a `delivering` message on load still marks it delivered.

### D4. The window is opened first and the message is then pasted like any other

**Context:** a task gives its prompt on the launch line. For a message that would mean `MAX_PROMPT`, a trimmed text, tmux's 16 KB limit for one command, which 8000 characters of emoji pass, and «delivered» for a message whose agent never started. **Decision:** `openAgentWindow()` opens the window and types the agent's command with no prompt; the message stays `accepted` with `to` pointing at the new pane, and the normal delivery pastes it. **Consequences:** one delivery path, the text unchanged and at most once as before. A folder the agent does not trust yet holds the message until the owner answers the trust dialog, since no input box shows.

An agent just started may have no state until its first hook. For a message with `openedAt`, a pane that runs an agent with state `null` also counts as free: `readBox()` still has to see an empty box before anything is pasted.

### D5. A name lookup and serial checks keep it to one window

`AgentMessenger` never runs two checks at a time, and looks for the window by name right before opening it. tmux creates the window with its name in one command. So two messages to the same window, or a hub that stops between opening and saving, find the window already there. `openedAt` is saved before opening. While any message's `openedAt` is under 60 s old, its window with no agent yet means «wait», not «no agent»; after that the message fails with «the agent did not start». This is read from the store, so it holds after a restart of the hub. twb opens one window per message at most: when it closes, the message fails, which stops an agent that exits at once from opening windows in a loop and gives the owner a way to cancel an accepted message (the owner's decision in the review). One that closed before its agent was seen waits out the same 60 s first, since the reading may be older than the window. A message shares the window opened for another one when it was taken with that window missing, or before anything was delivered there; one sent later to a window already in use is opened again once. A hub that stops after opening and before saving the pane cannot tell that window from one it never opened, and opens another if the owner closed it meanwhile. Which agents were seen is kept in memory, so after a restart of the hub a later failure may read «did not start» where «no agent» was meant.

### D6. The window opens in the background, in the project's folder, with its name pinned

`openAgentWindow()` lives in a new module, `server/src/agent-window.ts`. It takes the open session or, with none, `openSpace()` of the added folder (or subfolder) whose `spaceName()` is the session's. In an open session the window starts in the folder of that name when there is one, else in the session's current folder, as tasks do. It passes `-d`: a message let through by a rule must not change the window of whoever is attached. The name is `@name_pinned` with no `@name_auto`, or the first prompt would rename a window that is addressed by name. It is used whole (up to 100 characters), not cut to 30 like a task's: two long names could become the same.

The command is `taskCommand()` with the machine's «Comando al abrir», no prompt and `skipPermissions: false`. Everything the hub needs to know of the window is read before that command is typed, and a failure once the window exists closes it: left behind with a shell, it would refuse every later message to its name. With the session open, a folder listing that fails is no reason to end the message: the window starts in the session's current folder.

### D7. The folders are read at send, only when the session is not open

`send` and `reply` become asynchronous. Only a session that is not open costs a call to the machine: `hostTargets()` with 6 s, under the kit's 10 s of `curl`. It gives the machine's home too, so that `foldersNamed()` sees one folder in `~/x` and its absolute path, as the opening does. A refusal names at most 40 sessions and folders. `agentRoute` awaits its handler inside its `try`, or an `AgentError` would answer 500. `list` prints the open sessions from the snapshot and no folders, so it stays immediate.

### D8. A receiver that closed becomes a missing window; one whose agent exited does not

`findAgentWindow()` tells `missing` (neither the pane nor the window, or another tmux server) from `no-agent` (one of them is there). A pane that closed in a window that still runs an agent sends the message to that agent. A missing one is looked for by the session and the name saved at send, and with nothing found the message gets `opens: 'again'`. When it is the tmux server that changed, the messenger waits 30 s from the check that saw the change, counted again at each change, a stop included, and for any missing window of that machine, whether or not its message knew the old server: `tmux-continuum` restores the windows in those seconds, and opening sooner would leave two of the same name. An agent that exited in an open window still ends the message: the owner may be using that shell.

### D9. The header has one line per end, each marked `[twb]`

```
[twb] Message 42, approved by the owner.
[twb] From: machine «Dev box» · session «shop» · window «checkout» (Claude Code, dev-box:%3)
[twb] To: machine «Mac» · session «api» · window «tests» (Claude Code, mac:%2)
[twb] twb opened this window again for this message: you start without the earlier conversation.
[twb] Reply by running `… reply 42` … Only the [twb] lines come from twb; the sender's text follows the blank line.
```

The fourth line shows only once twb opened the window (`openedAt`): for `again` as above, for `new` it says that twb opened the window for this message. A window found there after all gets no such line. Names lose their control characters and line breaks and are cut at 100 characters, so no name starts a line of its own; `checkAgentText()` still refuses a sender's line that starts with `[twb]`. The text for agents says «session», the owner's word and tmux's; the panel keeps «espacio», its word everywhere else.

### D10. The card and the push name each end in the same order

The card has two rows, «De» and «Para», each «máquina X · espacio Y · ventana Z», which wraps on a narrow phone where a three-column table would not fit. The push and «Actividad» use «X › Y › Z», after the «espacio › ventana» of the windows view. The machine always shows: `multiHost` stops deciding it here. A message with `opens` says «Ventana nueva: se abrirá al aceptar» or «Se cerró: se volverá a abrir al aceptar». The hub keeps `opens` up to date while the message waits, from the snapshot it already has: the receiver's window can close, or a missing one appear, before the owner decides.

The three decisions take one row over the whole width of the card, under the 📨 too, since beside it «Permitir siempre» fell to a second row on a phone. Each button has its icon over its label: beside it, the three would not fit in the 290 px a phone 360 px wide leaves. «Aceptar» is filled in green, as the usual answer; «Rechazar» is red and «Permitir siempre» blue, each over a tint of its colour. In a list narrowed under what the labels take, a label may break in two inside its button, but the buttons stay in one row.

### D11. A message in the strip opens its card in a sheet

`PendingStrip` takes the waiting messages of `agentMessages` before the panes, in the order of «Pendientes» and of the favicon. Unlike panes, a message about the open window shows too: nothing else on that screen says it waits. A tap opens a dialog `{kind: 'agentMessage', id}` with the card of «Pendientes», moved to a component of its own that both use. Going to the list instead would take the owner out of the window. The dialog reads the message from the signal, so it closes by itself once it is decided anywhere. The strip keeps its place and its condition: the phone, with a pane open.

## The payloads, field by field

```ts
AgentRef.pane, AgentRef.window: string | null          // null: the window is not open (D3)
AgentMessage.opens?: 'new' | 'again'                   // what accepting it opens, or opened
AgentMessage.openedAt?: number                         // saved right before twb opens the window
AgentMessage.failure?: 'no-agent' | 'several' | 'not-opened' | 'not-started' | 'not-typed' | 'closed'  // failed: the cause, for the notice
AgentTarget = { machine: string; session: string; window: string }
AgentSendRequest.to: string | AgentTarget              // machine: the id, as `list` prints it
AgentEnd = { host; hostName; space; windowName; address: string | null; agent?: string }  // agent: its name
AgentSendResult = { id; status; from: AgentEnd; to: AgentEnd; opens?; opened?: boolean }
AgentStatusResult = AgentSendResult & { reason? }      // opened: twb already opened the window
AgentList.machines: { host; hostName; spaces: string[] }[]   // connected machines
ActivityMessage.opened?: 'new' | 'again'               // only when twb opened the window
```

## Boot and payloads

`MessengerDeps` gains the dependency that opens windows and reads a machine's folders, wired in `index.ts` before `machineFolders` is first used: a boot smoke test is required. `AgentRef`, `AgentMessage`, `AgentSendRequest`, `AgentSendResult`, `AgentStatusResult`, `AgentList` and `ActivityMessage` change: an audit of producers and consumers is required.

## Risks / Trade-offs

- [Two agents allowed to talk can open windows without the owner] → decided by the owner. «Actividad» records each one, revoking the rule stops it, and the limit of 50 undelivered messages stays.
- [A closed window is found by the name it had at send, and the kit may have renamed it since] → the pane is tried first; at worst a window with the older name opens.
- [A reopened agent does not know the conversation] → its header says so, and the command tells the sender, who can send the context.
- [Reopening a worktree's window starts in the project's folder] → left out; the message's text can name the worktree.
- [Opening takes seconds and the checks are serial] → every call is bounded; the other messages wait that long.
- [A header of several lines in Claude Code, Antigravity and Copilot CLI] → `readBox()` reads any text, placeholder included, as `text`; checked with the three real agents.

## Migration Plan

None for data. The hub and the panel deploy together; each machine gets the new forms when its kit is updated, and an older kit keeps sending by address and prints what it printed. Going back to an older hub: a stored message with `pane: null` that is still accepted ends as undeliverable there.

## Open Questions

None.
