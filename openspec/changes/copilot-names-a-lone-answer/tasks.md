# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/265-copilot-cli-una-respuesta-suelta-sin-su-pregunta` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/answers.test.ts`, `server/src/page-answers.test.ts` and the Copilot CLI part of `scripts/test-window-title.sh`, and write one line per module: up to date, or updated in this change
  - `answers.test.ts`: updated in this change. Its tests of a last page left out with Enter expect the lone answer to go alone
  - `page-answers.test.ts`: up to date. It covers what the card sends, which does not change
  - `test-window-title.sh`: updated in this change. It never looks at what the `PostToolUse` hook of a form prints
- [x] 2.2 Before the fix, run `ka review-rounds escape --path shared/agent-copilot.ts --line 444 --reason "A lone answer sent from the card reaches Copilot CLI's model without its question"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: what does the agent's model get for each combination of answers, seen in the model's request and not on the screen? Name the section instead if it already asks it
  - `server-standards.md`, the rule on the keys that answer what a pane shows

## 3. A lone answer from the card carries its question

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.4, `design.md` and the spec deltas
- [x] 3.2 In `server/src/answers.test.ts`, add tests for the scenarios of `task-agent-reply` that change: a lone answer with a last page of a text, a number and several answers; a lone answer to the last page; another answer held in the window; two answers with an unanswered last text; a page to clear that gets the placeholder; a page that cannot be written in. Update the tests that expect Enter alone there. Verify the new ones fail with the previous code
- [x] 3.3 Add the flag to `AgentPages` and to Copilot CLI's provider (D1), and write the placeholder in `PageRun` (D2); verify the tests of 3.2 pass and those of Claude Code and Antigravity pass unchanged
- [x] 3.4 Bring the comments of `NO_ANSWER`, `skip` and `sendWithout` up to date with what they do now
- [x] 3.5 Commit the group with `/ka:commit` once `answers.test.ts` and `page-answers.test.ts` pass

## 4. The kit says when a lone answer has no question

- [x] 4.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 4.2 and 4.3, `design.md` and the spec deltas
- [x] 4.2 In the Copilot CLI part of `scripts/test-window-title.sh`, add checks of what the `PostToolUse` hook prints for every row of the design's table, the first ones also with jq 1.6, and verify that those with a note fail with the previous code
- [x] 4.3 In `host-kit/copilot-hook.sh`, add the note (D3) and update its line of the header; verify the checks of 4.2 pass
- [x] 4.4 Commit the group with `/ka:commit` once `scripts/test-window-title.sh` passes

## 5. Check against the real Copilot CLI

- [x] 5.1 With a Copilot CLI of its own (a throwaway `COPILOT_HOME`, a tmux of its own and a fake model on a loopback port), answer with `answerPages` a lone answer in each place and kind of page, and write under this task what the model gets
  - Copilot CLI 1.0.129. A lone answer to the first question, with a text, a number, several answers, a yes or no or options last: `User responded: base=PostgreSQL, <the last one>=(sin contestar)` in the five
  - A lone answer to the last question, with a text, a number, several answers or options before it: `User responded: <the one before>=(sin contestar), <the last one>=…` in the four
  - With another answer already in the window, before or at the page of the placeholder, or with two on the card: the two answers with their names and no «(sin contestar)». A box ticked in the window and taken off on the card: `extras=(sin contestar)`
- [x] 5.2 In the same Copilot CLI, with the kit's hook wired by hand, give a lone answer and two answers in the window, and write under this task what the model gets
  - Only the copies, and only the name with «base=x»: `User responded: 3` and `User responded: base=x`, each followed by the note under «Additional guidance from postToolUse hooks»
  - Two answers, none, and a form with one question: no note

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 6.2 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 6.3 Run `ka pr-check --before-review` and fix every failure

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 With `/ka:update-docs`, bring the standards up to date with the change
- [x] 7.2 Add the changelog entry with `/ka:changelog`
- [x] 7.3 Commit the group with `/ka:commit`

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - No issue: the four requirements and their scenarios have code and tests, D1 to D4 are followed, and the real Copilot CLI gave the results of 5.1 and 5.2
- [ ] 8.2 Run `/ka:adversarial-review copilot-names-a-lone-answer`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [ ] 8.3 Open the pull request with `/ka:commit --pr`
- [ ] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 9.1 Run `/ka:update-features copilot-names-a-lone-answer` and verify `ka features-check --strict` exits 0
- [ ] 9.2 Run the test commands of `server` and `host-kit` and commit with `/ka:commit` once they pass

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 10.1 The project has no E2E suite; this step does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [ ] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 11.2 Ask the owner who reviews the pull request and record the answer

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 12.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive copilot-names-a-lone-answer -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
