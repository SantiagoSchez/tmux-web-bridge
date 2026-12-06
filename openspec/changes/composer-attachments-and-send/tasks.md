# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/151-adjuntos-y-envio-del-campo-de-texto` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/composer.test.ts` (the box, its markers, `composerShows` and `composerKey`, among them «a held key does not repeat into the terminal from an empty composer», which this change contradicts for Backspace) and the tests of `POST /api/upload`, if any. `web` has no tests
  - `server/src/composer.test.ts`: tests updated/added in this change (3.1, 4.1, 4.2); the box and marker tests are up to date.
  - `POST /api/upload` has no tests; its file name is tested through `uploadName` in `server/src/composer.test.ts` (3.1).

## 3. The markers' icon and label, and the upload name, in `shared/` (D1, D2)

- [x] 3.1 Write failing tests in `server/src/composer.test.ts`: `uploadName` builds `<yyyymmdd>-<hhmmss>-<hex>-<name>` from a raw name, a date and a tag, sanitising the name as the hub does today (accents, separators, leading dots, the 80-character tail, `fichero` for none); `uploadedName` reads back the original name of `${UPLOAD_DIR}/${uploadName(…)}` for several names, returns the part left of a path Claude Code partly deleted, never an empty name, and null for a path outside `UPLOAD_DIR` or for `[Image #1]`; `markerView` gives `image` and the text for `[Image #1]`, `file` and the text for `[Pasted text #1 +50 lines]`, and for an uploaded `captura.png` and `informe.pdf` the type by its name, the original name as label and the whole path. See them fail
- [x] 3.2 Move `uploadName` from `server/src/index.ts` to `shared/composer.ts` as a pure function of the raw name, the date and the tag, and call it from `POST /api/upload` with `new Date()` and `randomBytes(2).toString('hex')`; add `uploadedName` and `markerView` until the tests of 3.1 pass
- [ ] 3.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. A held Backspace and the send's cover, in `shared/` (D4, D5)

- [x] 4.1 Update the test «a held key does not repeat into the terminal from an empty composer» so that a repeated Backspace from an empty composer goes to the terminal while ↑, ↓ and Enter stay kept, and a repeated Backspace with text stays in the composer. See it fail, then let Backspace repeat in `composerKey` until it passes
- [x] 4.2 Write failing tests for `composerShows` with `sending: true`: a box holding text (`2.1.337-typed`, `2.1.337-three-lines`, `2.1.337-image-text`) is still the composer's box; a choice menu (`2.1.337-permission`), copy mode, a scroll back, a pane without Claude Code and a window that does not fit still hide it. Add `sending` to `ComposerState` and to `composerShows` until they pass, and pass `sending: false` where nothing sends
- [ ] 4.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. The composer draws the markers and covers the send (D2, D3, D5, D6)

- [ ] 5.1 Export from `web/src/components/icons.tsx` an icon component that takes a `FileType` (the one `FileTypeIcon` uses by name), and in `Composer.tsx` draw each marker of `markerView` as its icon in a `2ch` box and its label, with the whole path as `title` for an uploaded one; indent the textarea by the markers' columns (`2 + label` per marker, plus one space after each); let pointer events reach the markers, and focus the textarea on a press on them. Styles in `web/src/styles.css`. Verify with `pnpm --filter web typecheck`
- [ ] 5.2 Add the `onSend(phase)` prop to `Composer` (`start` before `POST /api/paste`, `sent` when it answers `sent: true`, `over` when it answers `sent: false` or fails, before `onPasted`), and make the composer's height the larger of its rows and the box's rows. In `TerminalView.tsx` keep the cover in a ref: `start` covers up to 5 s, `sent` until `detect` finds the box empty or 1 s passes, `over` ends it; pass `sending` to `composerShows`, and run `detect` again at each limit. Verify with `pnpm --filter web typecheck`
- [ ] 5.3 Check by hand against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a `tmux -f /dev/null` wrapper, `TMUX` unset) with a fake Claude Code that draws the box, at a phone's width and in a wide window, and write here what each check showed: an uploaded `captura.png` shows as an image icon and `captura.png` with the whole path on hover; `[Image #1]` shows with the image icon; the text written after the markers starts right after them; with two markers and «ab», a held Backspace empties «ab» and then sends Backspaces to the pane; sending «hola» never leaves the box visible with «hola» under the composer (frames read through CDP during the send); a send while Claude Code works leaves the text in the box with the composer aside
- [ ] 5.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 6. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [ ] 6.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass
- [ ] 6.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable

## 7. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [ ] 7.1 Run `/ka:update-docs`: the web standards' composer line (the markers come from `markerView`, the send's cover in `TerminalView`) and the upload name in `shared/composer.ts`
- [ ] 7.2 Add a changelog entry with `/ka:changelog` (attachments with icon and short name, a held Backspace deletes them, the send no longer shows in Claude Code's box)
- [ ] 7.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 8. Review loop

<!-- ka-step: 6 -->

- [ ] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [ ] 8.2 Run `/ka:adversarial-review composer-attachments-and-send`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts
- [ ] 8.3 Open the pull request with `/ka:commit --pr`
- [ ] 8.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`

## 9. Update the feature catalogue

<!-- ka-step: 7 -->

- [ ] 9.1 Run `/ka:update-features composer-attachments-and-send` for the changed `claude-composer` requirements
- [ ] 9.2 Run `ka features-check --strict` and verify that it exits 0
- [ ] 9.3 Commit the catalogue with `/ka:commit`

## 10. Green E2E pipeline run

<!-- ka-step: 8 -->

- [ ] 10.1 The project has no E2E suite, so this step does not apply. Record it here

## 11. Human review

<!-- ka-step: 9 -->

- [ ] 11.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good

## 12. features-check before the archive

<!-- ka-step: 10 -->

- [ ] 12.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #151, and to remove the worktree.
