# Design

## Context

The model of Copilot CLI gets the result of a form as one text, which its own binary writes. These are the texts Copilot CLI 1.0.129 gives, captured from its `PostToolUse` hook with a model of our own behind it:

| What the owner does | `tool_result.text_result_for_llm` |
|---|---|
| Two answers | `User responded: nota=(sin contestar), copias=3` |
| One answer of several | `User responded: 3` |
| One answer, a text that reads «base=x» | `User responded: base=x` |
| One answer, two ticks of a question with several | `User responded: Correo, Avisos` |
| A form with one question | `User responded: Ventas` |
| Sent with no answer | `User accepted but provided no values.` |
| Declined | `The user is not available to respond and will review your work later. …` |
| Cancelled | `User cancelled the request.` |
| An answer of 30,000 characters and another | `Output too large to read at once (29.3 K…` |

In the first row, the names are the keys of `requestedSchema.properties`, in the order of the form.

The hub answers a form from the card with `PageRun` (`server/src/answers.ts`): it goes back to the first page and gives or passes over each one. Copilot CLI has no step that confirms them all, so the keys of the last page send them. `sendWithout` already writes «(sin contestar)» in a last page with options and one answer, where no key gives nothing.

Copilot CLI accepts «(sin contestar)» in a text, in a number, in the row for another answer of a yes or no and of a question with several answers, and gives it to its model as it is.

## Goals / Non-Goals

**Goals:** a lone answer from the card reaches the model with its question; a lone answer from the window reaches it with a warning.

**Non-Goals:** those of the proposal.

## Flow

```
card ── POST /api/tasks/:id/answers ─→ hub (PageRun) ── tmux keys ─→ Copilot CLI ─┐
window ── keys of the owner ────────────────────────────────────────→ Copilot CLI ─┤
                                                                                   ▼
                              kit: copilot-hook.sh PostToolUse ── additionalContext ─→ model
```

## Decisions

### D1. The provider says that its agent gives a lone answer no name

`AgentPages` gets an optional flag that says that the agent's model gets a lone answer without its question, and only `shared/agent-copilot.ts` sets it. `answers.ts` asks the flag, never the agent's id, as the server standards ask. Alternative rejected: write «(sin contestar)» for every agent, which would give Claude Code and Antigravity an answer they can do without.

### D2. The placeholder goes in the last question, or in the one before when the last has the answer

Whether an answer is alone is only certain once the other pages have been seen, since the window may hold one that the card does not show. The last page is where that is known, so it gets the placeholder. When the last page is the one with the answer, its keys send them all, so the placeholder goes in the last but one, by then the only page left to see. Only one question gets it: two names are enough.

A run looks for this only when the card brings one answer, counting as such a page answered in the window (`null`). In that case the hub also looks at each unanswered page it passes over, with `answered()`, and counts what it finds. With two answers or more on the card no page gets a look it did not get before.

The placeholder is written with `give`, as an answer of the owner's would be. A page to be cleared is cleared first. A page with options and no row the hub can write in gets none, and it is passed over or sent as today: the note of D3 then tells the model.

The same goes for a page whose field holds something half written. In a page with options that text is out of sight until the cursor is on the row for another answer, so the hub opens the field first and, when it is not empty, takes the cursor off it and goes on as if the page could not be written in. Refusing instead would stop a send that worked before this change, and only to add a placeholder. A page with one answer in the last place still refuses, as before: Copilot CLI has no key that sends it with no answer.

Nor does a window too low stop a send that worked before. When the box of a question fills the pane, the hub can only read it with the cursor on its first option, and with the field open the options may not fit. Copilot CLI 1.0.129, with a question of two options, loses the first at 17 rows and the second at 18 and 19. The page says so before any key (its box reaches the top of the pane), so the hub does not take the look that only serves to name a lone answer: it passes the page over as before this change, and writes no placeholder in this send, since it does not know what that page holds. The note of D3 covers it. A look the send already needed (a page answered in the window, the last page) is taken as before, and stops it as before. Finding it out by a look that fails was tried and rejected: by the time the wait ends the question may be gone, and the arrows that put the cursor back would go to Copilot CLI's input box, where they bring an earlier prompt.

The same look is not taken in a question with a single option: from it, the arrow goes to the row for another answer, whose field takes from the box as many rows as its text has. Such a question is passed over without a placeholder.

Out of a field with something half written, the hub first goes to the start of the text with Ctrl+Home, and then up. The rows of the text cannot be counted: Copilot CLI takes an arrow for each one, blank ones included, and shows only part of a long text. Measured in Copilot CLI 1.0.129: Ctrl+Home keeps the text, and with the cursor on an option it scrolls the conversation, so it is pressed only with the field open.

Alternatives rejected: write the placeholder in every unanswered question, which gives the model answers nobody gave; and write it in the first unanswered one, which is seen before knowing whether the window holds another answer.

### D3. The hook knows a lone answer by the names that are missing

The hook adds the note when the form has two questions or more, the result starts with `User responded: ` and what follows is not a list of names. It is a list of names when it starts with `<a question>=` and also holds `, <another question>=`. Asking for both is what tells the lone text «base=x» from two answers. Every other text of the table starts otherwise or belongs to a form with one question.

The note goes in `additionalContext`, which Copilot CLI adds under the result. Alternative rejected: `modifiedResult`, which replaces the result, so a mistake of the hook would lose the owner's answer. The hook reads the text `jq` prints, never its exit code, as the rest of the script does because of jq 1.6.

The note is in English, as the other texts the kit gives a model, and says what to do: ask the user when the answer alone does not make the question plain.

### D4. The two halves do not overlap

What the hub sends with a placeholder has two names, so the hook adds nothing to it. A hub with this change and a kit without it, or the other way round, work each with its half.

### D5. «(sin contestar)» in the window takes another answer

A run that stops after writing the placeholder leaves it in the window, and the owner may then answer that question on the card. The rule that a text of the window is only changed there would refuse it for a text nobody wrote, so `NO_ANSWER`, whole, takes another answer as the agent's proposal does. The hub goes by the text and not by the memory of having typed it: it says the same whoever wrote it, and the memory is lost when the hub restarts.

What takes it off, checked in Copilot CLI 1.0.129:

| Page | New answer | Keys |
|---|---|---|
| Text or number | A text | `Home` `C-k`, those of a proposal, and the text |
| One answer or several | A text | `C-u` in the field, and the text |
| One answer | An option | None: the option replaces it |
| Several | Options alone | `C-u` in the field, `Enter`, which hides it, and `Space`, which unticks the row |

Only the provider that gets a placeholder in such a page says these keys. When the page has no answer on the card either, the placeholder stays: it says what the hub would. If something else is half written over it in a last page with one answer, the run stops, since the key that sends the page would give that text.

## Risks / Trade-offs

- [The placeholder is an answer the owner did not write] → It is the text the hub already uses for a last question with options, and it says itself that nobody answered.
- [A run that stops after writing the placeholder in the last but one leaves it in the window] → The next «Enviar» finds it there as an answer of the window, so the two names still come out, and an answer given on the card takes its place (D5).
- [A newer Copilot CLI words its result otherwise] → The hook then finds no `User responded: ` and adds nothing; the card's half does not depend on that text.
- [A lone text may hold two of the names itself, as «base=a, copias=2»] → It gets no note. The text then says what it answers.

## Migration Plan

The hub's half comes with its next release; the kit's, with the update of each machine's kit. There is no data to migrate, and reverting the change undoes both.
