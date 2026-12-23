# Design

## Context

`Notifier.send` (`server/src/notifications.ts`) reads the pane's menu with the agent's `parseChoices` and puts its `fingerprint` in the push payload. The service worker posts it back to `/api/respond`, and `respondToChoice` reads the pane again and compares it before `send-keys`. The fingerprint is a 32-bit hash of the question's line and of the labels, made in two places: `parseChoices` (`shared/choices.ts`: Claude Code, `agy`, Copilot CLI's permissions) and `parseQuestion` (`shared/agent-copilot.ts`: Copilot CLI's questions).

What the captured screens show (`server/src/fixtures`, and 200 samples of a real Claude Code 2.1.357, with ordinary tools and in Code Mode):

| Agent | Top of the box | Between the top and the options |
|---|---|---|
| Claude Code | a rule of `─` from column 0 | title, description, command or diff between rules of `╌`, question |
| Claude Code, low pane | not on screen | the last rows of the diff, question; `↑ 79 more lines` under the options |
| `agy` | a rule of `─` from column 0 | `Requesting permission for:`, the command indented, question |
| Copilot CLI, permission or trust | `╭` at column 0, every row starts with `│` | title, an inner rule, the diff, or the folder in a nested box, question |
| Copilot CLI, question | a rule of `─` from column 0 | `Copilot needs information.`, question, the field's label |

While a permission waits, the rows above the box change every second (a clock, a blinking mark, new rows). In all the samples, the box kept its rows, but for blanks at their end.

## Goals / Non-Goals

**Goals:**
- One request, one identity, for the three agents, with the content above the question in it.
- A valid button keeps working: the identity does not change by itself while the request waits.
- When in doubt, refuse: a refused tap costs opening the panel; a wrong key approves a command.

**Non-Goals:**
- Those of the proposal.

## Decisions

### D1. The identity of a menu is the rows of its box, as they are on screen

From the row under the box's top to the last option's last row, each without the blanks at its end and with the cursor's glyph replaced by a space on an option's first row. Nothing else is normalised: joining or collapsing blanks would make `build/tmp` and `build /tmp` closer than they are, and dropping rows would hide a difference. The options count with their rows, so their descriptions and the text past the 90 characters of a label count too. The rows of an option are the ones the parser already gives it; the row «Submit» or «Next», which only carries the cursor, is not among them. An option that `omit` leaves out («Write-in...») is left out here too, since the owner may be typing in it.

Alternative: number the requests in the hub, raising the number each time a pane leaves its waiting state. It would tell two equal commands apart, but the state comes from hooks that also fire for subagents and teammates while the permission is still on screen, so valid buttons would be refused. Discarded.

Consequence: a pane that changes its width between the notice and the tap wraps the box in another way and the button is refused. The options already caused that when they wrapped.

### D2. The box starts at the last rule at column 0, or at its `╭` when its rows start with `│`

When the first option's row starts with `│` at column 0, the box starts at the nearest row above that starts with `╭` at column 0. Otherwise it starts at the nearest row above that starts with ten `─` or `━` at column 0. Every agent indents what it shows of a command or a file, so a row of `─` inside a command is never at column 0 and does not cut the identity; Copilot CLI's inner rule and nested box start with `│`, so they do not either.

With no such row, the box's top is off the screen and every row from the screen's top counts.

### D3. A box cut by the pane also counts its number of hidden rows

Claude Code writes `↑ 79 more lines` under the options when the box does not fit. That row, when it is right after the options, is part of the identity: it tells apart most requests whose visible rows are the same.

### D4. The parser gives the text and the hub hashes it with SHA-256

`ChoicePrompt.fingerprint` becomes `identity: string`, the text of D1. `notifications.ts` hashes it with `node:crypto` for the payload and for the comparison, in one function. The command's text is now part of what is hashed, and whoever writes a command could make two of them share a 32-bit hash on purpose. `shared/` cannot use `node:crypto`, since the panel's bundle imports the agents' registry. The two copies of the old `hash` go away.

Alternative: send the text itself in the payload. A push service takes about 4 KB, and a diff may be longer. Discarded.

### D5. Copilot CLI's questions use the same rule

`parseQuestion` builds its identity from the rows between the box's rule and the last option it offers, without the cursor's `❯`, which is replaced only on the option that has it: these options carry no number, so a `>` or a `❯` at the start of another one is its own text. `Other (type your answer)` stays out.

## Risks / Trade-offs

- [Two long requests whose visible rows and number of hidden rows are the same in a low pane count as one] → the hub cannot see the difference, and taking the buttons away from every cut box would remove them from most diffs on a phone. The owner's panel shows the box whole when it is opened.
- [The text of an agent's own question (not of a permission) is drawn at column 0, so a row of `─` written in it would be taken for the box's top, and two questions that differ only above that row would count as one] → the answer goes to a question with the same options and the same rows under that line, and it approves no command. Telling such a row from the box's own needs the pane's width, which the reading does not have.
- [An agent that draws something that moves inside the box would have its buttons refused] → not seen in 200 samples of Claude Code; the captured screens of `agy` and Copilot CLI show nothing of the kind. It fails on the safe side.
- [A new version of an agent changes the top of its box] → with no top found, all the screen counts, so the button is refused when the conversation moves. It fails on the safe side too.
- [Between reading the screen and the keystroke another menu may appear] → as today, a few milliseconds, or one round trip over SSH; tmux has no «type only if the screen is this».
- [Notices already on a phone when the hub is updated] → refused, as any stale button.
