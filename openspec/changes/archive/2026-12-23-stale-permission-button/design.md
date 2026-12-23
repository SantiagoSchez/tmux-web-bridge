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

### D2. The box starts at the highest of the longest rules at column 0, or at its `╭` when its rows start with `│`

When the first option's row starts with `│` at column 0, the box starts at the nearest row above that starts with `╭` at column 0: all the rows of such a box start with `│`, so nothing in it can look like its top.

Otherwise its top is a rule: a row of only `─` or `━`, ten or more, from column 0. A command, a file or the text of a question can hold a row like it, so the nearest one is not always the box's. In every captured screen of the three agents the box's rule is as long as the pane is wide, so no row of the screen is longer, and it is the only rule of that length above the options. The top is, then:

1. Among the rules above the first option, those of the greatest length, leaving out the ones that open a turn of `agy`'s conversation: a rule, or several rows of rule in a row, whose next row starts with `> `, the owner's message.
2. Of those, the highest. A full-width row of `─` in the request's text is under the box's rule, so it is never the one taken.
3. If a row between it and the last option is longer than it, it is not the box's rule, and every row from the screen's top counts.

`agy` draws a rule of 60 `─` above each message of the owner, whatever the width of the pane. In a pane of 60 columns or fewer, a phone's, it is as long as the box's rule or longer, and higher: without the exception the conversation would count, and a waiting request would lose its button as soon as it moved. Several rows count as one because a pane narrower than 60 may cut the rule in two. The rest of the cut may be shorter than ten, so a row of the group counts whatever its length. The exception does not let a request's text choose the top: the box's own rule is followed by its title, never by `> `, so it stays among the candidates and is above any row of the text.

With no rule, every row from the screen's top counts too. Rows are measured in code points, without the blanks at their end: a row that measures more than it takes on screen only leads to 3, which is the safe side.

Any other rule as long as the pane in the conversation above makes the rows between it and the box count, so the button is refused if they change. Alternative: take the nearest one. It would keep that button, and let a question's text choose what is compared. Discarded.

### D3. A box cut by the pane counts from the screen's top, with its number of hidden rows

Claude Code writes `↑ 79 more lines` under the options when the box does not fit. That row, when it is right after the options, says that the box's top is off the screen: no rule is looked for, every row from the screen's top counts, and the row itself is part of the identity. It tells apart most requests whose visible rows are the same.

### D4. The parser gives the text and the hub hashes it with SHA-256

`ChoicePrompt.fingerprint` becomes `identity: string`, the text of D1. `notifications.ts` hashes it with `node:crypto` for the payload and for the comparison, in one function. The command's text is now part of what is hashed, and whoever writes a command could make two of them share a 32-bit hash on purpose. `shared/` cannot use `node:crypto`, since the panel's bundle imports the agents' registry. The two copies of the old `hash` go away.

Alternative: send the text itself in the payload. A push service takes about 4 KB, and a diff may be longer. Discarded.

### D5. Copilot CLI's questions use the same rule

`parseQuestion` builds its identity from the rows between the box's rule and the last option it offers, without the cursor's `❯`, which is replaced only on the option that has it: these options carry no number, so a `>` or a `❯` at the start of another one is its own text. `Other (type your answer)` stays out.

## Risks / Trade-offs

- [Two long requests whose visible rows and number of hidden rows are the same in a low pane count as one] → the hub cannot see the difference, and taking the buttons away from every cut box would remove them from most diffs on a phone. The owner's panel shows the box whole when it is opened.
- [A box cut by the pane with no count of hidden rows (not seen in Claude Code), whose visible text has a row of `─` as long as the pane, would count from that row, or from a later one like it when the first is followed by `> `] → it takes a pane too low for the box, that text in it, and a second request with the same rows below; nothing on the screen tells that row from a box's rule.
- [If an agent left the terminal to wrap its long rows, `capture-pane -J` would join them, and a row of `─` longer than the pane at column 0 in a command's text would be longer than the box's rule and be taken for its top: what is above it would not count] → not seen: every captured agent cuts its rows itself, and Claude Code indents its commands. A capture of `agy` in a narrow pane would settle it.
- [No capture shows `agy` in a pane of 60 columns or fewer: how it cuts its rule and its long options there is deduced] → if it differs, the button of a waiting request is refused when the conversation moves and opens the panel; no key is typed.
- [An agent that draws something that moves inside the box would have its buttons refused] → not seen in 200 samples of Claude Code; the captured screens of `agy` and Copilot CLI show nothing of the kind. It fails on the safe side.
- [A new version of an agent changes the top of its box] → with no top found, all the screen counts, so the button is refused when the conversation moves. It fails on the safe side too.
- [Between reading the screen and the keystroke another menu may appear] → as today, a few milliseconds, or one round trip over SSH; tmux has no «type only if the screen is this».
- [Notices already on a phone when the hub is updated] → refused, as any stale button.
