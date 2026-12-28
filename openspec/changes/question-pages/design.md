# Design

## Context

The board reads an agent's question from its screen (`server/src/answers.ts`, `shared/choices.ts`), which draws one question at a time. The hook that runs before the question (`PreToolUse` of `AskUserQuestion`, which Copilot CLI also calls its `ask_user`; `ask_question` in Antigravity) carries them all, and the kit keeps only one text, for the notice.

What the agents do with several questions was probed in an isolated tmux (Claude Code 2.1.358, `agy` 1.6.4, and Copilot CLI 1.0.129 with a local model):

| | Claude Code | Antigravity | Copilot CLI |
|---|---|---|---|
| Move between questions | `Left` and `Right`, answered or not | The same | `Tab` and `BTab`, answered or not; each stops at its end |
| In a field with text | They move inside the text: the cursor has to leave the row first | `Escape` closes the field first | They work the same, and the text stays in the field |
| An option chosen before | `2. SQLite ✔`, under the cursor | `1. ✓ PostgreSQL`, under the cursor | The cursor is on it, drawn as in a question with no answer; ` ✓ SQLite` once the cursor is on another row |
| Ticks | Kept, and the page's name has `✔` | Kept | Kept |
| A text given before | On the field's row, with `✔` | On the field's row, which is no longer called «Write-in...» | ` ✓ Other: MariaDB`; the field, open, while the cursor is on it |
| A text written and not given with Enter | Stays on its row, its box unticked in a question with several answers | `Escape` discards it | Stays in the field, its row with no mark, and is left out of the answer |
| Choosing another | Replaces the answer and goes on | The same | The same |
| At the end | A step with «1. Submit answers / 2. Cancel», which says «Not answered» of what is missing | The answer to the last question sends them all | The same as Antigravity, and what has no answer is left out with no word |

The hook's payload: `tool_input.questions[]` with `question`, `header`, `multiSelect` and `options[].label` in Claude Code; `toolCall.args.questions[]` with `question`, `is_multi_select` and `options[]` as texts in Antigravity. In Copilot CLI, `tool_input.message` for the whole form and `tool_input.requestedSchema.properties`, one question per property in the order it draws them, with `title`, `description`, maybe `default`, and by type:

| Property | Options |
|---|---|
| `string` with `enum` (maybe `enumNames`) or `oneOf` (`const` and `title`) | Those, one answer |
| `array` with `items.enum` or `items.anyOf` | Those, several answers |
| `boolean` | `Yes` and `No`, one answer |
| `string`, `number` or `integer` alone | None: a field between two rules, under its name and description. It takes any text, and `C-u` empties it |

It starts with the `default` of each property as its answer. The page in sight has its name in brackets (`Base  [Extras]  Sitio`): the `title`, or the property's key without one. Every question with options has a row for a text of the owner's.

## Goals / Non-Goals

**Goals:** read every question before answering, go back to change one, and confirm once. Never leave an agent with answers the owner did not see on the board or give in the window; the one exception is the «(sin contestar)» of D4.

**Non-Goals:** those of the proposal. Reading the other pages by moving the agent's screen is out too: looking would type in the window.

## Decisions

### D1. The kit publishes the questions in a pane option

**Context:** the hub needs the questions of a remote machine as soon as they are asked, with no new channel.

**Decision:** `cmd_tool pre` sets `@agent_questions` on the pane when the call has two questions or more, and every other change of state, `clear` and the clean-up of a pane with no agent unset it. Its value is one line of JSON in ASCII (`jq -a`), so no locale changes it:

```json
{"at": 1767225600, "message": "¿Cómo montamos el informe?", "questions": [{"header": "Base", "text": "¿Qué base de datos?", "options": ["PostgreSQL", "SQLite"], "multiple": false, "default": ["SQLite"]}]}
```

`at` is the time of the machine and tells the same questions asked twice. `message` and `default` come only from Copilot CLI and are left out when there is none. `default` holds the labels of the options it starts with, or the one text of a question with no options, whose `options` is empty. Descriptions stay out. Over 12,000 bytes the option is not set: tmux refuses a command over 16 KB. `agy-hook.sh` maps the whole list to Claude Code's form instead of the first text, and `copilot-hook.sh` maps the properties to it, with the labels the screen shows and `description` as the text (else the name). The notice of Copilot CLI keeps saying `message`. Both run under jq 1.6.

**Alternatives:** a file in the state folder, which costs the hub another command per reading over SSH. Posting it with `/api/notify`, which a hub that restarts loses. Claude Code's transcript, which Antigravity does not write the same.

**Consequences:** the option may outlive its questions after an Escape, which runs no hook. D2 never trusts it alone.

### D2. The screen says whether the list holds

**Decision:** the hub reads the option in the same tmux command as the pane's screen, not in the general poll. The list gives pages only when the screen shows one of its questions, or the step that confirms them. A question is the one of page `i` when their texts are the same without blanks and so are the options, without the marks of an answer (`✔`, `✓`) and without the field's row, which is the one after the last option of the list. The reader of the pages gets the options of the list, since only they tell a mark the agent draws beside an option from one written in its own name: a row is marked when it has the agent's mark over what its option says. When two pages would match, or none does, there are no pages and the question is offered as today; a list with two questions no screen could tell apart gives none either.

Copilot CLI's page is read by its provider, since today's reading of its question gives `message` and not the page's own text: the name in brackets, the text under it and the options have to match. A page with no options is a field with no menu, which `parseChoices` goes on giving as none: only the reader of the pages knows it, so neither the notices nor a field asked for alone change. While such a page is on the agent's screen the question is made from the list.

`TaskQuestion` gains:

```ts
interface TaskQuestionPages {
  /** Hash of the published list, its time included. */
  fingerprint: string;
  /** The page on the agent's screen; as many as pages there are in the step that confirms them. */
  at: number;
  /** What the agent says of them all, over the pages. */
  message?: string;
  /** With no options, the page is its text box. `initial`: what the agent proposes or, in the page `at`, what is marked in the window. */
  pages: { header?: string; text: string; options: { key: string; label: string }[]; multiple: boolean; freeText: boolean; initial?: { options?: string[]; text?: string } }[];
}
```

**Consequences:** pages before `at` are taken as answered in the window until the hub sees otherwise (D4); those after it, which the owner may have answered before going back, are not, since no screen says so. The page `at` carries in `initial` the options its screen marks or ticks, unless its text is marked too: with a text the card does not show, sending the options alone would drop it unseen. In a question with several answers the boxes of the screen replace the `default`, ticked or not. In Copilot CLI, with no mark in sight and the cursor off the `default`, the `default` is no longer its answer and is left out. An older kit gives no option, and everything works as today.

`freeText` says, as in a question asked alone, whether the hub recognises the row to answer in. Only the page `at` is seen: the other pages with options take what it says, since one version of an agent draws them alike, and the step that confirms them and a page with no options, which say nothing of that row, leave it offered. The row is recognised when it is there, after the options of the list, and reads as the agent's row to write in, as a text given or as one half written; Claude Code's has no text of its own to know it by, so there its place is enough. When a page turns out to have none, D4 stops there with 409 and `page` before any key of its field.

### D3. The answers live in the panel until «Enviar»

**Decision:** `TaskDraft` keeps, by the list's fingerprint, the answer of each page and the page in sight. Marking types nothing. The page in sight is the panel's own: it does not follow the terminal. A page with `initial` starts with that answer, and «Enviar» gives it as any other, unless the window has gone past it: it then counts as answered there, since the owner may have changed it; the page in sight at first is the first one with no answer, or the first when all have one. «Enviar» keeps what the agent proposed as the owner's own, so a run that stops half way does not leave it looking answered in the window. The draft also keeps which pages were sent, whose window a stopped run may have left with something to take off, and which the hub refused as gone past with no answer, which count among those left. While the answers are typed the panel keeps the pages as they were sent, since the window shows them half way.

**Alternatives:** giving each answer as it is marked and going back in the terminal to change it. It types more, an Antigravity could not be corrected after the last one, and two devices would move each other's page.

**Consequences:** two devices may hold different answers; the first «Enviar» wins and the other is told that the questions are gone.

### D4. One route gives every answer, checking each page

**Decision:** `POST /api/tasks/:id/answers` with `{ pane, fingerprint, answers: ({ options?: string[]; text?: string } | { unanswered: 'keep' | 'clear' } | null)[] }`: `null` for a page the card takes as answered in the window, and `unanswered` for one that goes with no answer. At least one is not `unanswered`, or the hub answers 400. With the pane locked and its window held at one height for the whole run (`TallWindows.hold`), the hub:

1. Reads the pane and answers 409 unless the list and its fingerprint are the same.
2. Goes back to the first page with the provider's key, leaving the field first where the agent needs it, and sees each page before the next key.
3. On each page checks that it is that one. With an answer, gives it as `answerQuestion` does: the mark, the ticks that differ, the text. With `null`, requires a mark on the screen and goes on with the provider's key; with no mark it stops with 409, `page` (the page that lacks it) and `unanswered: true`, which tells the card that it may be sent without one. Copilot CLI draws no mark under its cursor, so with none in sight the hub moves the cursor one row, reads again and puts it back. In a page with no options the mark is a text in its field.
4. In Claude Code, chooses «Submit answers» once its step is on the screen, which has to say «Not answered» only of the pages sent as `unanswered`. In Antigravity and Copilot CLI the last answer sends, so a `null` on the last page is given again by choosing what is marked, or with Enter in a page with no options. Copilot CLI would leave out a question with no answer and say nothing: step 3 is what keeps that from happening unknown to the owner, so the last page's keys go only after every other page was seen with its answer or is one sent as `unanswered`.

A page sent as `unanswered` is passed over with the provider's key, which gives nothing, never with Enter. `keep` is for a page the owner did not touch on the card: an answer it has in the window, as one given there before going back, stays. `clear` is for one whose ticks or text the owner took off on the card: the hub unticks what is ticked and empties the proposed text first, and stops with 409 at a text of the window, as with any answer. On the last page, probed with the versions of the table above:

| Agent | Last page with no answer |
|---|---|
| Claude Code | `Right` goes on to the step that confirms |
| Antigravity | `Right` does nothing and Enter gives the option under the cursor. `Escape`, with its field closed, skips that question and sends the others. It also drops an answer the page has, so it is only pressed on one with none |
| Copilot CLI, several answers, a text or a number | Enter with nothing ticked or written leaves it out |
| Copilot CLI, one answer or a boolean | No key: Enter gives the option under the cursor. The hub writes «(sin contestar)» in `Other`, or stops with 409 and `page`, saying that the question has to be answered, where it does not recognise that row |

The owner chose that text over keeping «Enviar» disabled for that one page.

A field that already holds the same text is sent as it is, so that a second «Enviar» works after a stop. A field may show only the end of a long text, or how many lines a paste has: what it shows is not enough to tell it from a text corrected on the card or pasted in the terminal. The hub therefore remembers, in memory and for the last list of each pane, a hash of the text it typed in each page, and takes such a field as the card's text only when what it shows agrees and that is the text it typed there. A hub that restarted has forgotten it and stops, as with another text. In Claude Code the mark of a given answer shows beside the first row of the field and is no part of its text. With another text it stops with 409 and `page`, the page that holds it, which the card then shows: the hub never empties a text of the window, its own included, so a text corrected on the card after a stop is changed in the window too. The one text it empties is a page's `default`, shown whole and word for word, which Copilot CLI wrote there. A wait that ends without what it expects stops with 502 and confirms nothing. A text ticked in the window, in a question with several answers, that the answer does not have is unticked where the agent lets it be, and stops the run with 409 where it does not. In Claude Code the digits and the page keys do nothing while the cursor is on «Next» or «Submit», so the hub climbs off that row first, also for a question asked alone.

The keys and marks belong to the provider: `AgentProvider` gains an optional `pages` with the keys to go back and forward, whether they work inside the field, the reader of the page in sight and of the step that confirms, how a mark reads for a page with no options, the keys that empty its field and send it, and the keys that send the others from a last page with no answer, where there are some. A provider without it has no pages.

**Alternatives:** calling `/answer` once per page from the web: another device or a closed tab would leave it half done.

**Consequences:** the request lasts as long as the typing, some hundred milliseconds per page, more over SSH. The card says «Enviando» meanwhile, as today.

### D5. The pages on the card

**Decision:** a row over the question with the arrow back, «2/3 · Extras» and the arrow forward, each arrow a button with its name and 44 px on a touch screen. Marked options use `aria-pressed`. The change of page is announced (`aria-live`). «Enviar» stays under the question on every page, enabled once a page has an answer, on the card or in the window, with «Falta 1 pregunta» or «Faltan 2 preguntas» beside it while some have none. A page answered in the window says «Contestada en la ventana». After a 409 with `unanswered` the page counts as one of those left, and the message says that «Enviar» sends it with no answer. The agent's `message` goes over the row, on every page. A page with no options shows its text box at once, with no «Otra respuesta…» nor «Cancelar». The focus goes to the new page's first option only when the page changed from a key or press on the card; to its text box when it has no option, and on a touch screen, where that would raise the keyboard, to an arrow. Enter in a text box sends when no page is left and otherwise goes to the next one with no answer. Any failure offers «Ver ventana». A text not sent holds back the panel's reload, as the other drafts do; a mark does not.

**Consequences:** there is no swipe: on a phone it changes the column.

## Flow

1. The agent calls its tool. Its hook runs the kit, which sets the pane's state and `@agent_questions`.
2. The hub sees the state in its poll. With a board open, `GET /api/tasks/questions` reads the screen and the option, and gives the question with its pages.
3. The owner marks answers. They stay in the panel.
4. «Enviar» sends them all. The hub types them page by page and confirms.
5. The agent goes on. Its hook unsets the option, and the card says that it works.

## Risks / Trade-offs

- [An agent changes how it draws a page or a mark] → the page does not match and the question is offered one by one, or the run stops before confirming.
- [The window shows a question in part] → the hub makes it taller as today; when it cannot, the card offers the window.
- [A stop half way leaves marks in the window] → nothing was confirmed, and sending again replaces them, except a text changed on the card meanwhile, which the window has to be emptied of by hand. In Antigravity and Copilot CLI the last answer is the only one that sends, and it is typed only after the others were seen.
- [The owner answers in the terminal while the hub types] → each page is checked before its keys, and one that is not the expected stops the run.
- [Copilot CLI gives the model a lone answer without saying whose question it is («User responded: Local»)] → it does the same when that is the only one answered in its own window. The hub adds nothing to the owner's words.
- [The option takes room in tmux] → 12 KB at most per pane that asks, gone with the answer.

## Migration Plan

The hub and the panel first: with older kits nothing changes. Each machine gains the pages when its kit is updated from the panel. Going back to an older kit leaves at most an option nobody reads; going back to an older hub, an option it ignores. No stored data changes.

## Open Questions

None.
