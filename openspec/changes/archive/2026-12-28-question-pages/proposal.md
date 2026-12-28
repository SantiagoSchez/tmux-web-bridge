# Proposal

## Why

When an agent asks several questions at once, its task on the board shows only the one on the agent's screen, and the next one after answering it. The owner cannot read what comes next before deciding, nor go back to change an answer, which the terminal does allow. The agent's hook already carries every question, in Claude Code, Antigravity and Copilot CLI alike; the kit keeps only one text of them.

## What Changes

- The card and the detail of a task show **every question the agent asks at once as pages**, with «2/3», the name of the page and two arrows. Any page can be read without answering the ones before it.
- Pressing an option **marks it and goes on to the next page without an answer**. It can be changed until the answers are sent.
- One **«Enviar» gives all the answers together**, as soon as one page has one: the card says how many are left, and those go unanswered. Claude Code's confirmation step is no longer shown: that press is the confirmation.
- A page already answered in the window counts as answered, and can be changed from the board.
- The answers not sent yet stay while the panel is open, as a text half written does today.
- If the agent stops taking the answers half way, nothing is confirmed, the pages keep them and «Enviar» gives them again.
- A question asked alone and a permission do not change: one press answers them.
- A question of Copilot CLI with no options, a text or a number, is a page with a text box. A value Copilot CLI proposes shows as the answer of its page, to keep or to change.
- The kit publishes the questions of the three agents in the pane. A machine with an older kit goes on as today, one question after another.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `task-agent-reply`: several questions asked at once show as pages and are answered together; the one by one way stays for what the hub cannot list.
- `agent-providers`: the kit publishes the questions asked at once in an option of the pane.

## Non-goals

- A text or a number Copilot CLI asks for alone is answered in the window, as today.
- The buttons of the notifications do not change: they answer the question on the agent's screen.
- The descriptions Claude Code writes under each option are not shown, as today. They are read in the window.
- Sending with no page answered at all stays for the window.
- An option marked on the card is not unmarked, only changed for another: a page is left unanswered by not marking it.
- Pages do not move with a finger: on a phone that gesture changes the board's column.

## Impact

- **Layers**: `host-kit` (`tmux-window-title.sh`, `agy-hook.sh`, `copilot-hook.sh` and `scripts/test-window-title.sh`), `server` (`answers.ts`, `task-replies.ts` and, in `shared/`, the three providers (`agent-claude.ts`, `agent-agy.ts`, `agent-copilot.ts`), `choices.ts` and `types.ts`) and `web` (`TaskReply.tsx`, `taskReplies.ts`, `taskDrafts.ts`).
- **Contracts**: a new pane option, `@agent_questions`. `GET /api/tasks/questions` gains an optional `pages` in each question. New route `POST /api/tasks/:id/answers`. `POST /api/tasks/:id/answer` and `/api/notify` do not change.
- **Machines**: the pages need the new kit on each machine. The hub works with older ones, and an older hub ignores the option.
- **External services**: none.
- **GitHub issue**: none; the owner asked for it in the chat.
