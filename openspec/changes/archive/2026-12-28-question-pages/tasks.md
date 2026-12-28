# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/question-pages` from `master` in its own worktree with `/ka:git-worktree create`. There is no GitHub issue: the owner asked for it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/answers.test.ts`, `task-replies.test.ts`, `agent-copilot.test.ts`, `actions.test.ts` (the readings of a menu) and the cases of `scripts/test-window-title.sh` on questions, and write one line per file under this task: up to date, or updated in this change
  - `server/src/answers.test.ts`: up to date for one question; the pages add cases of their own in 4.3, 4.5 and 4.6
  - `server/src/task-replies.test.ts`: up to date; the pages and the new route add cases in 4.4 and 4.5
  - `server/src/agent-copilot.test.ts`: up to date for a question asked alone; the reader of a page and of a field with no options adds cases in 4.3 and 4.6
  - `server/src/actions.test.ts`: up to date: a notice goes on offering the question in sight
  - `scripts/test-window-title.sh`: up to date for the notices; its case of Copilot CLI's question has a payload poorer than the real one (no `requestedSchema`), and 3.4 adds the real one

## 3. The kit publishes the questions (host-kit)

- [x] 3.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 3.2 to 3.5, `design.md` (D1) and the spec delta `agent-providers`
- [x] 3.2 `@agent_questions` for Claude Code: set with two questions or more, unset when the agent goes on, ends or leaves the pane, not set for one question or over the limit. Verify with new cases of `scripts/test-window-title.sh`, seen failing first, one per scenario of the delta
- [x] 3.3 `agy-hook.sh` maps every question, with the notice as it is today. Verify with the same script, also with jq 1.6
- [x] 3.4 `copilot-hook.sh` maps every property of the form to a question: `enum`, `enumNames`, `oneOf`, `items.enum`, `items.anyOf`, `boolean`, text and number, with `default` and `message`, and the notice as it is today. Verify with the same script, also with jq 1.6
- [x] 3.5 Run the script in the containers of the host-kit standards (tmux 3.2a and 3.3a) and write the result under this task
  - 677 checks with no failure here (tmux 3.8, jq 1.7) and in containers with no network, with tmux 3.2a and 3.3a (jq 1.6), 3.4 and 3.5a. The containers need `-e LANG=C.UTF-8`, which goes to the standards in 8.1. macOS not tried
- [x] 3.6 Commit the group with `/ka:commit` once `scripts/test-window-title.sh` passes. This commit carries the change's artifacts

## 4. The hub reads and gives the pages (server)

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, tasks 4.2 to 4.7, `design.md` (D2 and D4) and the spec delta `task-agent-reply`
- [x] 4.2 Capture the screens of a question with an earlier answer, of ticks, of a given text and of the step that confirms, in Claude Code, Antigravity and Copilot CLI (this one with a local model, and also its pages of a text and of a number, with and without a proposed answer), with an isolated tmux, as fixtures under `server/src/fixtures/`. Verify that each is read by a test
- [x] 4.3 The published list and its match with the screen, test-first: marks, wrapped texts, the field's row, two equal pages, a stale list, a value that is not the expected JSON, and in Copilot CLI the name in brackets, the page's own text and a page with no options. Verify with `server/src/answers.test.ts`
- [x] 4.4 `pages` in `GET /api/tasks/questions`, test-first, with one tmux command per pane as today. Verify with `server/src/task-replies.test.ts`
- [x] 4.5 `POST /api/tasks/:id/answers`, test-first: from any page, with `null`, a page gone past, a stop half way and again, a field with the same text and with another, the lock, the step that confirms and Antigravity's last answer. Verify with `task-replies.test.ts` and `answers.test.ts`
- [x] 4.6 The same route in Copilot CLI, test-first: `Tab` and `BTab`, an answer under the cursor told from none, a page with no options, a proposed answer replaced and another text respected, and the last answer sent only after every other page was seen with its own. Verify with `answers.test.ts` and `agent-copilot.test.ts`
- [x] 4.7 Audit the producers and consumers of `TaskQuestion` and of `@agent_questions` and write the list under this task
  - `@agent_questions`, producer: `host-kit/tmux-window-title.sh` (`questions_json`), fed by the hook of Claude Code, `agy-hook.sh` and `copilot-hook.sh`. Consumer: `server/src/answers.ts`, which reads it with the screen and hands it to `server/src/question-pages.ts`
  - `TaskQuestion`, producer: `server/src/answers.ts` (`taskQuestion`, `boardQuestion`, `QuestionReader`), served by `task-replies.ts`. Consumers: `shared/board.ts`, `web/src/taskReplies.ts`, `web/src/components/TaskReply.tsx` and `web/src/taskBoard.ts` (`sawQuestion` keys on `fingerprint`, which changes with the page the window shows: 5.3). The notices do not use it
- [x] 4.8 Commit the group with `/ka:commit` once the tests it touched pass

## 5. The pages on the board (web)

- [x] 5.1 Delegate this group to `ka-developer`: layers `web` and `server` (`shared/`, for the logic with a test), tasks 5.2 to 5.4, `design.md` (D3 and D5) and the spec delta `task-agent-reply`
- [x] 5.2 The answers of the pages, the page in sight, the next one with no answer and how many are left, as functions of `shared/`, test-first. Verify with their test in `server/src/`
- [x] 5.3 The pages on the card and the detail: arrows, number and name, marks, text, «Enviar» with what is left, a page answered in the window, a page with only its text box, a proposed answer and what the agent says of them all. Verify with `pnpm --filter web typecheck` and in 6.1
- [x] 5.4 The drafts: they stay with the panel open, start empty with other questions, and a text whose questions are gone shows as unsent. Verify in 6.1
- [x] 5.5 Commit the group with `/ka:commit` once the tests it touched and the typecheck of `web` pass

## 6. Check with real agents

- [x] 6.1 With a hub and a tmux of its own and the kit of the branch, a real Claude Code, a real Antigravity and a real Copilot CLI (with a local model) that ask three questions: every scenario of the delta, at 1280 px and at 360 px, with a wide window and one of 48 columns and 15 rows. Write the result under this task
  - Checked end to end with the hooks of the branch's kit on Claude Code 2.1.358, Antigravity 1.6.4 and GitHub Copilot CLI 1.0.129 (with a local fake model), tmux 3.8: an isolated hub serving the built panel, driven in headless Chrome at 1280 px (mouse) and 360 px (touch), with 120x40 and 48x15 tmux windows. The task-agent-reply scenarios tried, and those of agent-providers that a real agent can show, passed, checked against what each agent received.
  - Not covered: not every scenario ran at every width and window size, «Stopped half way» ran only on Claude Code at 120x40, and «A field the hub does not recognise» cannot be produced with real agents.
  - Noted, not a failure: a page the window went past without an answer says «Contestada en la ventana» until the hub refuses it (D4).
- [x] 6.2 The same hub with the released kit: one question after another, as today. Write the result under this task
  - With the host kit of v1.57.0 and the hub of the branch, the questions of the three agents came one after another, with no pages and `@agent_questions` unset. Claude Code ended on «Submit answers / Cancel», Antigravity got both answers with the second one, and Copilot CLI took its option questions from the card. Its number field cannot be read from the panel and is answered in the terminal, as with the hub of v1.57.0.
- [x] 6.3 Fix what they show, test-first where it is logic, and commit with `/ka:commit` once the tests touched pass; with nothing to fix, say so here
  - Fixed: the refusal for something written in the window did not say which question holds it. The 409 now names its page and the panel goes to it.

## 14. Fix of the review before the pull request

- [x] 14.1 Delegate this group to `ka-developer`: layers `server` (with `shared/`) and `web`, tasks 14.2 to 14.5 (findings R1-01 to R1-06 of `review.json`), `design.md` (D2 to D4) and the spec delta `task-agent-reply`
- [x] 14.2 R1-01 and R1-05: a second «Enviar» sends a long or folded text the hub typed there, and stops with 409 and `page` at one it did not type, test-first with each agent's screens
- [x] 14.3 R1-02: a test for a text changed on the card after a stop: 409, its page, and the text of the window as it was
- [x] 14.4 R1-03 and R1-04: the page the window shows starts with the options marked there, and a test of who goes back in the terminal, test-first
- [x] 14.5 R1-06: the card keeps its pages while they are sent, whatever the reading of the questions leaves out. Verify with `pnpm --filter web typecheck`
- [x] 14.6 Run the full test commands of `server` and `host-kit` and the typechecks, and commit with `/ka:commit` once they pass

## 15. Fix of round 2

- [x] 15.1 Delegate this group to `ka-developer`: layer `server` (with `shared/`), and the line of the card in `web`, tasks 15.2 to 15.4 (findings R2-01 and R2-02 of `review.json`), `design.md` (D2 and D4) and the spec delta `task-agent-reply`
- [x] 15.2 R2-01: `freeText` of the pages follows the field of the page in sight, and a text for a page with no recognised field stops with 409 and its `page` with no key typed in it, test-first with a renamed and a missing row
- [x] 15.3 R2-01: a text already written in a page stays in its box when the page stops offering one. Verify with `pnpm --filter web typecheck`
- [x] 15.4 R2-02: a mark in the name of an option is no answer, in Claude Code and Antigravity, test-first: no `initial` with nothing answered, still marked when the agent marks it, and 409 with its `page` when gone past
- [x] 15.5 Run the full test commands of `server` and `host-kit` and the typechecks, and commit with `/ka:commit` once they pass

## 16. Send with questions unanswered (asked by the owner after trying the branch)

- [x] 16.1 Probe what each agent gets for a question sent with no answer, first, middle and last. Results in D4
- [x] 16.2 Delegate this group to `ka-developer`: layers `server` (with `shared/`) and `web`, tasks 16.3 to 16.7, `design.md` (D4 and D5) and the spec delta `task-agent-reply` («The answers of the pages are sent together», «The pages with no answer are sent unanswered», «What is answered in the window counts»)
- [x] 16.3 `shared/page-answers.ts`: what the request says of a page with no answer (`keep`, or `clear` when the owner took off its ticks or text), whether there is anything to send, and a page the hub refused as unanswered counting among those left, test-first
- [x] 16.4 `POST /api/tasks/:id/answers` takes `unanswered`, refuses with 400 when nothing is answered, and its 409 for a page gone past carries `unanswered`, test-first
- [x] 16.5 `server/src/answers.ts` and the three providers: a page with no answer, first, middle and last, with every kind of page of each agent, a proposal taken off and an answer of the window kept, test-first
- [x] 16.6 The card: «Enviar» enabled with one answer, how many are left, and the second «Enviar» after a refusal. Verify with `pnpm --filter web typecheck`
- [x] 16.7 Every scenario of the three requirements has a test, or is listed here as checked with the real agents
  - Each one has its test in `answers.test.ts`, `page-answers.test.ts` or `task-replies.test.ts`; the card itself has none and is checked in 16.9
- [x] 16.8 Run the test files of the group and commit with `/ka:commit` once they pass
- [x] 16.9 The scenarios of «The pages with no answer are sent unanswered» with the three real agents through the hub. Write the result under this task
  - At d261c6a8, with Claude Code 2.1.358, Antigravity 1.6.4 and Copilot CLI 1.0.129 (fake model), and the card in headless Chrome at 1280 px and 360 px with touch: every scenario passes, read from what each model received. The first, the middle and the last unanswered, ticks and proposals taken off on the card, a later page answered in the window, one gone past (the first «Enviar» stops, the second sends) and the three answered
  - An answer lost once in Antigravity came from the test folder, whose hooks were installed twice and published the list twice: 12 of 12 quick runs right with one install
  - A press in the first milliseconds of the card stayed on its page instead of going on: corrected in `TaskReply.tsx`, checked only by its typecheck
  - Not tried: a real phone, Safari, Firefox, macOS

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify they pass
- [x] 7.2 Run `pnpm --filter web typecheck` and verify it passes
- [x] 7.3 Run the host-kit test command of the rule and verify it passes
- [x] 7.4 Run `ka pr-check --before-review` and fix every failure

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 With `/ka:update-docs`, add `@agent_questions` and the new route to the standards of `host-kit`, `server` and `web`
- [x] 8.2 Add the changelog entry with `/ka:changelog`
- [x] 8.3 Commit the group with `/ka:commit`

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 9.2 Run `/ka:adversarial-review question-pages`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 9.3 Open the pull request with `/ka:commit --pr`
- [x] 9.5 Verify the scope of group 16 with `/opsx:verify`, and update the standards and the changelog entry with `/ka:update-docs`
- [x] 9.6 Rewrite the pull request's description to the new scope
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features question-pages` and verify `ka features-check --strict` exits 0
- [x] 10.2 Run the test commands of `server` and `host-kit` and commit with `/ka:commit` once they pass

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 8bf82e6d: deployed on the hub with the owner's yes, which answered with that commit; the three kit scripts of the branch copied to one machine for the trial, to put back at its end
  - at f3683f0f: not run, the owner asked to wait before deploying
  - at 86cb6d99: deployed on the hub at the owner's word, which answered with that commit; the three kit scripts are still those of the branch
- [x] 12.2 Ask the owner who reviews the pull request and record the answer
  - The owner tried it on the hub at 86cb6d99, sent three questions with one unanswered, and took it as good without a manual review

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive question-pages -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- The machines get the pages once their kit is updated from the panel: tell the owner.
