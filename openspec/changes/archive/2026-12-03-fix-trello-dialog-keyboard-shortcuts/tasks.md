# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/129-los-atajos-de-trello-se-comen-las-teclas-al-escribir` (the issue's title, shortened to fit 64 characters) in its own worktree with `/ka:git-worktree create`, from `origin/master`; verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests that cover `trello-extension/src/content.ts` and write one line per inspected module saying whether its tests are up to date or which ones this change updates.
  - `trello-extension/src/content.ts`: no automated test covers it, by the layer's standards (`logic.test.ts` tests only `logic.ts`); the Chrome check of 3.1 and 3.3 stands in for it. Tests up to date.
- [x] 2.2 Trace the bug: run `ka review-rounds escape --path trello-extension/src/content.ts --line 99 --reason "The launch dialog stops only keydown, so Trello's keypress shortcuts on document eat the keys typed in its fields"` on the line that registers only the `keydown` listener, before the fix changes it.
  - Recorded as `E01`: the line comes from commit `4f9ba2f`, which moved the extension into the repository without a pull request.
- [x] 2.3 With `/ka:update-docs`, write into `docs/dev-standards/trello-extension-standards.md` the question a reviewer would have needed: which key events reach the Trello page while the dialog is open (Trello's shortcuts listen to `keypress` on `document`, so stopping `keydown` alone is not enough); or name the section that already asks it.
  - No section asked it. Added the convention «The open dialog keeps every key event from Trello» to «Conventions», with the question a review asks. `/ka:update-docs` also wrote the changelog entry of 5.2.

## 3. Keep the keyboard in the open dialog

- [x] 3.1 See the bug fail in Chrome: build the extension with `TWB_EXTRA_HOSTS='http://127.0.0.1/*' pnpm --filter trello-extension build`, load `dist/` in a headless Chrome on a public Trello board, open the dialog against a stand-in for the hub's `/api/ext/*` routes on `127.0.0.1` (fixed answers, launches logged; no tmux and no Claude start), focus the prompt and press `q`, `f`, `b`, `t`, `w`, `l`, `m`, `d`, `a`, `c` and a space with real key events; record that letters are missing from the prompt or the focus left the dialog.
  - Before the fix, no key reached the prompt: `f` moved the focus to Trello's filter field, the rest went into that filter, and the board's URL became `?filter=btwlmdac+`.
- [x] 3.2 In `openDialog()` of `trello-extension/src/content.ts`, stop `keypress` and `keyup` as well as `keydown` on `document` in the capture phase while the dialog is open (design D1); only `keydown` answers Escape and Ctrl/Cmd+Enter, and `close()` removes the three listeners. Keep the comment saying why the three events are stopped.
  - `KEY_EVENTS` lists the three events; `onKey` answers Escape and Ctrl/Cmd+Enter only on `keydown` and stops every one.
- [x] 3.3 Rebuild and repeat the check of 3.1 for every scenario of `specs/trello-launch-dialog/spec.md`: the letters and the space reach the prompt with the focus kept and the board unchanged; Escape closes the dialog and the focus returns; Ctrl+Enter launches from the prompt (the stand-in hub logs the launch); after closing, `f` moves the focus to Trello's filter again. Record each result.
  - Letters: the prompt ends with «qfbtwlmdac », the focus stays in it and the board's URL does not change.
  - Escape: the dialog closes and the focus goes back to the page element it came from.
  - After closing, `f` moves the focus to Trello's filter field.
  - Ctrl+Enter: the stand-in hub logs `POST /api/ext/launch` with the prompt «Haz la tarjeta https://trello.com/c/abcd1234»; the dialog closes and the focus returns. The extension trims the prompt before sending it, so the log cannot show whether a line break was added.
- [x] 3.4 Commit the group, with the change's OpenSpec artifacts, with `/ka:commit` once `pnpm --filter trello-extension test` and `pnpm --filter trello-extension typecheck` pass.

- [x] 3.5 Stop the `keyup` of the Escape that closes the dialog (found by `/opsx:verify`: `close()` removed the listeners on `keydown`, so that `keyup` reached Trello): in the Escape branch of `onKey`, after `close()`, add a `keyup` listener on `document` with `{ capture: true, once: true }` that calls `stopPropagation()` (design D1).
- [x] 3.6 Rebuild and repeat the check of 3.3, adding a `keyup` listener of the page on `document` that logs what reaches it: the Escape that closes the dialog logs no `keyup`, the next key typed on the board does, and the other scenarios give the results of 3.3.
  - Before 3.5 the page logged the Escape's `keyup` (`["Escape"]`); after it, nothing, and the next `f` logs `["f"]` and moves the focus to Trello's filter. Letters, Ctrl+Enter and the focus give the results of 3.3.
- [x] 3.7 Commit the fix with `/ka:commit` once `pnpm --filter trello-extension test` and `pnpm --filter trello-extension typecheck` pass.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - The branch changes code only in `trello-extension`: `pnpm --filter trello-extension test` passes (11 tests) and `pnpm --filter trello-extension typecheck` passes. `server`, `web` and `host-kit`: not applicable, the branch changes none of their paths.
- [x] 4.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: passes (199 sections verified, 1 pending: the section of `trello-launch-dialog` that step 7 adds). `ka docs-check`: no dead reference. `pnpm boundaries`: no dependency violations (213 modules).

## 5. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs` and record what it changed beyond 2.3, or that nothing else applies.
  - Nothing else applies: no API contract, data model, payload or environment variable changes; `trello-extension/README.md` still describes the dialog's keys (Ctrl/Cmd+Enter) correctly, and the convention of 2.3 matches the committed code.
- [x] 5.2 Add a changelog entry with `/ka:changelog`: typing in the extension's dialog no longer fires Trello's shortcuts (a flow visible to the end user).
  - `changelogs/unreleased/20261203T200908650-bugfix-129-…json`: `fixed`, scope `trello-extension`, `Issue #129`; committed with group 3.
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter trello-extension test` passes.

## 6. Review loop
<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - First pass: the `keyup` of the Escape that closes the dialog reached Trello; fixed through design D1 and tasks 3.5 to 3.7. Second pass: no critical issue or warning; one suggestion (the check cannot show that Ctrl+Enter adds no line break, which the `preventDefault()` of its `keydown` ensures).
- [x] 6.2 Run `/ka:adversarial-review fix-trello-dialog-keyboard-shortcuts`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
  - Round 1 (`pre-pr`, at `a3fcea0`): no blocker. R1-01 (QUESTION) withdrawn on the owner's answer: Trello's `window` capture `keydown` listener only detects the first interaction and ignores the key. R1-02 (SUGGESTION) and R1-03 (NITPICK) wait for the evaluator.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 at `c4f4b5b` (full): R2-01 REQUIRED, the requirement promised more than the code does; fixed by narrowing the spec in `28078ef`. Round 2 at `28078ef` (incremental): approved, no blocker; `ka review-rounds gate` passes. `ka-evaluator` scored R1-02 at 5 (listed in the pull request's final comment) and R2-02 at 4 (dropped); none reached 8, so no follow-up was offered.

## 7. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 7.1 Run `/ka:update-features fix-trello-dialog-keyboard-shortcuts` to add the section of the new requirement of `trello-launch-dialog` to `docs/FEATURES.md`.
  - New area «Diálogo de la extensión de Trello» after «Tareas desde tarjetas de Trello», with its line in the index, and the section «El diálogo abierto se queda con el teclado».
- [x] 7.2 Run `ka features-check --strict`; it exits 0.
  - Exits 0: 200 sections verified.
- [x] 7.3 Commit the catalogue with `/ka:commit`.

## 8. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 8.1 Record that the project has no E2E suite, so this step does not apply.
  - The project has no E2E suite: not applicable.

## 9. Human review
<!-- ka-step: 9 -->

- [x] 9.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good. Remind the user to reload the extension in `chrome://extensions` after rebuilding it.
  - The user takes the pull request as good, without a manual review.

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [x] 10.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.
  - Exits 0: 200 sections verified.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash` and follow the deploy (a change to `trello-extension/**` alone may deploy nothing).
