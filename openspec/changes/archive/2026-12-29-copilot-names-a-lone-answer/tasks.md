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

## 6. Fix of the review before the pull request

- [x] 6.1 Delegate this group to `ka-developer`: layers `server`, tasks 6.2 to 6.4, the findings R1-01 and R1-02 (and the nitpick on the wording of the spec), `design.md` (D2, D5) and the spec delta of `task-agent-reply`
- [x] 6.2 Test first: a lone answer whose naming page holds something half written goes on without «(sin contestar)» and leaves that text where it is, in the last page and in the one before
- [x] 6.3 Test first: a page with «(sin contestar)» in the window takes another answer from the card, in a text page, one with one answer and one with several (a text, options and both), and stays when the card has none
- [x] 6.4 Any other text of the window is still refused; run `server/src/answers.test.ts` and `pnpm --filter server typecheck`
- [x] 6.5 Write the question that would have caught it into the server standards with `/ka:update-docs`
- [x] 6.6 In the real Copilot CLI, repeat the cases of 6.2 and 6.3 and write under this task what the model gets
  - Copilot CLI 1.0.129. «Fax» half written, the cursor on its row or off it: before the answer, in a page with several answers or with one, `User responded: 3` and the note; in a last page with several, `User responded: PostgreSQL` and the note; in a last page with one answer, the refusal of before
  - A first try with the cursor on the row ended in «revisa la ventana»: the hub went on with the page as it was before moving the cursor. Fixed with its tests, and tried again
  - Over «(sin contestar)»: a text `nota=Ventas`, one answer `base=Oracle` and `base=SQLite`, several `extras=Avisos`, `extras=Fax` and `extras=Correo, Fax`. With no answer on the card, `extras=(sin contestar)` stays. A send stopped at the last page and then sent with the first one answered: `nota=Ventas, copias=3`
- [x] 6.7 Run the full test commands of `server` and `host-kit`, `/opsx:verify` again, and commit the group with `/ka:commit`

## 7. Fix of round 2

- [x] 7.1 Delegate this group to `ka-developer`: layers `server`, tasks 7.2 and 7.3, the finding R2-01, `design.md` (D2) and the spec delta of `task-agent-reply`
- [x] 7.2 Test first, with screens of a real low window: a page passed over whose box fills the pane does not stop a lone answer, nor does the field opened to name it when the options no longer fit
- [x] 7.3 A look the send already needed still stops it; run `server/src/answers.test.ts` and `pnpm --filter server typecheck`
- [x] 7.4 In the real Copilot CLI, repeat it with 17, 18 and 19 rows and write under this task what the model gets
  - 17 rows: `extras` passed over goes as `User responded: 3` with the kit's note, with and without a half-written «Fax»; `base` cleared goes as `base=(sin contestar), copias=3`
  - 18 and 19 rows: `extras=(sin contestar), copias=3`; with «Fax» half written, `User responded: 3` with the note, and in the last page `User responded: PostgreSQL` with the note
  - 45 rows: as before
  - At 17 and 18 rows with the cursor left inside the field, the send is refused before any key, as `master` does: the question cannot be read from the start
- [x] 7.5 Run the full test commands of `server` and `host-kit`, `/opsx:verify` again, and commit the group with `/ka:commit`
  - `server`: 3088 pass, typecheck passes. `host-kit`: the six scripts pass; `test-window-title.sh` failed once at «es el único vigilante de ese panel», a count of agy's watchers this change does not touch, and passed in the two complete runs after it
  - `/opsx:verify`: no issues but the tasks still open

## 8. Fix of round 3

- [x] 8.1 Delegate this group to `ka-developer`: layers `server`, tasks 8.2 to 8.4, the findings R3-01 and R3-02, `design.md` (D2) and the spec delta of `task-agent-reply`
- [x] 8.2 Test first: the hub leaves a field with something half written whatever rows it takes, with «Fax» and two blank rows, and with a text longer than its box
- [x] 8.3 Test first: a page passed over whose box fills the pane is not looked at, and a question cancelled during a look gets no more keys, with the screen of Copilot's input box
- [x] 8.4 Remove what the fix of round 2 no longer needs; run `server/src/answers.test.ts` and `pnpm --filter server typecheck`
- [x] 8.5 In the real Copilot CLI, repeat both cases and those of 7.4, and write under this task what the model gets
  - 45 rows, «Fax» with two blank rows before or after, or a text of 25 rows, the cursor in or out of the field: `User responded: 3` with the kit's note; in the last page, `User responded: PostgreSQL` with the note
  - 17 rows: `User responded: 3` with the note, with no key but Tab in the page passed over; 18 rows: `extras=(sin contestar), copias=3`, and with a draft `3` with the note; 40 columns: as 45 rows
  - 28 columns: refused before any key, since the question cannot be read there, as in `master`
  - The cancelled question is covered by the test only: with no wait left to run out in a low window, it takes a cancel within milliseconds
- [x] 8.6 Run the full test commands of `server` and `host-kit`, `/opsx:verify` again, and commit the group with `/ka:commit`
  - `server`: 3088 pass, typecheck passes. `host-kit`: the six scripts pass
  - `/opsx:verify`: no issues but the tasks still open

## 9. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 9.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 9.2 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 9.3 Run `ka pr-check --before-review` and fix every failure

## 10. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 10.1 With `/ka:update-docs`, bring the standards up to date with the change
- [x] 10.2 Add the changelog entry with `/ka:changelog`
- [x] 10.3 Commit the group with `/ka:commit`

## 11. Review loop
<!-- ka-step: 6 -->

- [x] 11.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - No issue: the four requirements and their scenarios have code and tests, D1 to D4 are followed, and the real Copilot CLI gave the results of 5.1 and 5.2
- [x] 11.2 Run `/ka:adversarial-review copilot-names-a-lone-answer`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
  - Round recorded: R1-01, R1-02 and a nitpick on the wording of the spec, fixed in group 6. The first review of the pull request verifies the fix
- [x] 11.3 Open the pull request with `/ka:commit --pr`
- [x] 11.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - Three counted rounds: the first left R2-01 (fixed in group 7), the second R3-01, R3-02 and a nitpick (fixed in group 8), the third approved 7939c71c with no findings. The gate passes and there are no suggestions to offer
  - Seen by the last round and not raised as a finding: when the question is cancelled in the terminal just as the hub is about to type, the text can stay in Copilot CLI's input box, not sent. This change does not touch that write
  - `master` merged after PR #263: one conflict, in `server-standards.md`, kept with both texts, and the board named «Agentes» as it is now. Full tests of `server` (3213) and `host-kit` pass on the merge. Reviewed in a round of `--source conflict`, with no findings

## 12. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 12.1 Run `/ka:update-features copilot-names-a-lone-answer` and verify `ka features-check --strict` exits 0
  - Four sections: two new and two rewritten; 758 verified
- [x] 12.2 Run the test commands of `server` and `host-kit` and commit with `/ka:commit` once they pass

## 13. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 13.1 The project has no E2E suite; this step does not apply

## 14. Human review
<!-- ka-step: 9 -->

- [x] 14.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 30fbf280: the owner declined it
- [x] 14.2 Ask the owner who reviews the pull request and record the answer
  - The owner takes it as good, without a manual review

## 15. features-check before the archive
<!-- ka-step: 10 -->

- [x] 15.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive copilot-names-a-lone-answer -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
