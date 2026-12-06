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
- [x] 3.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. A held Backspace and the send's cover, in `shared/` (D4, D5)

- [x] 4.1 Update the test «a held key does not repeat into the terminal from an empty composer» so that a repeated Backspace from an empty composer goes to the terminal while ↑, ↓ and Enter stay kept, and a repeated Backspace with text stays in the composer. See it fail, then let Backspace repeat in `composerKey` until it passes
- [x] 4.2 Write failing tests for `composerShows` with `sending: true`: a box holding text (`2.1.337-typed`, `2.1.337-three-lines`, `2.1.337-image-text`) is still the composer's box; a choice menu (`2.1.337-permission`), copy mode, a scroll back, a pane without Claude Code and a window that does not fit still hide it. Add `sending` to `ComposerState` and to `composerShows` until they pass, and pass `sending: false` where nothing sends
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. The composer draws the markers and covers the send (D2, D3, D5, D6)

- [x] 5.1 Export from `web/src/components/icons.tsx` an icon component that takes a `FileType` (the one `FileTypeIcon` uses by name), and in `Composer.tsx` draw each marker of `markerView` as its icon in a `2ch` box and its label, with the whole path as `title` for an uploaded one; indent the textarea by the markers' columns (`2 + label` per marker, plus one space after each); let pointer events reach the markers, and focus the textarea on a press on them. Styles in `web/src/styles.css`. Verify with `pnpm --filter web typecheck`
- [x] 5.2 Add the `onSend(phase)` prop to `Composer` (`start` before `POST /api/paste`, `sent` when it answers `sent: true`, `over` when it answers `sent: false` or fails, before `onPasted`), and make the composer's height the larger of its rows and the box's rows. In `TerminalView.tsx` keep the cover in a ref: `start` covers up to 5 s, `sent` until `detect` finds the box empty or 1 s passes, `over` ends it; pass `sending` to `composerShows`, and run `detect` again at each limit. Verify with `pnpm --filter web typecheck`
- [x] 5.3 Check by hand against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a `tmux -f /dev/null` wrapper, `TMUX` unset) with a fake Claude Code that draws the box, at a phone's width and in a wide window, and write here what each check showed: an uploaded `captura.png` shows as an image icon and `captura.png` with the whole path on hover; `[Image #1]` shows with the image icon; the text written after the markers starts right after them; with two markers and «ab», a held Backspace empties «ab» and then sends Backspaces to the pane; sending «hola» never leaves the box visible with «hola» under the composer (frames read through CDP during the send); a send while Claude Code works leaves the text in the box with the composer aside

  Done with headless Chrome 156 (`agent-browser`, keys and frames through CDP) against an isolated hub, with a fake Claude Code (a Python script run as `claude`, marked 🤖, that draws the box, takes bracketed pastes, Enter, Backspace, which deletes a whole `[Image #N]`, and toggles 🔨):
  - Wide window (1280×800): `[Image #1]` and `[Image #2]` show with the image icon; a `captura.png` uploaded through `POST /api/upload` shows as the image icon and `captura.png`, with `title` set to `/tmp/twb-uploads/20261206-201601-3750-captura.png`. The markers measure 39.01 columns of the terminal's font and the textarea is indented 40 `ch`, so the caret starts one space after the name.
  - Held Backspace (one key down and nine auto-repeats through `Input.dispatchKeyEvent`): with «ab» and two images, the first two presses emptied «ab» and the next ones reached the pane, which deleted `[Image #2]` and `[Image #1]`; the composer ended empty with no marker. With an uploaded path as the last marker, the repeats deleted it one character at a time and the label shrank to `capt`, as the design expects.
  - Sending «hola» (every animation frame recorded for 2.5 s): the box held «hola» for 156 ms before the Enter and the composer was there in every frame, three sends in a row. With the cover disabled by hand, the same send left 12 frames without the composer, from 171 to 354 ms. Three lines sent: the composer grew to three rows when the paste reached the box and back to one when Claude Code emptied it, with no frame without it.
  - Claude Code working (🔨): the composer stepped aside about 170 ms after the send, «y añade un test» stayed in the box and the panel said «No se ha enviado: Claude Code no está esperando».
  - Phone width (390×844, touch through `maxTouchPoints`, a 53-column pane): an uploaded `informe-trimestral-de-ventas.pdf`, wrapped by Claude Code over two rows of the box, shows as the PDF icon and its name, and the composer covers both rows.
- [x] 5.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 6. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 6.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass. Done: 890 server tests pass, both typechecks clean
- [x] 6.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: all three apply and pass; `ka features-check` lists the two new `claude-composer` requirements as pending for step 7; `pnpm boundaries` finds no violation and warns, as on `master`, that TypeScript 7.0 is not a compiler dependency-cruiser supports

## 7. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: the web standards' composer line (the markers come from `markerView`, the send's cover in `TerminalView`) and the upload name in `shared/composer.ts`
- [x] 7.2 Add a changelog entry with `/ka:changelog` (attachments with icon and short name, a held Backspace deletes them, the send no longer shows in Claude Code's box)
- [x] 7.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 8. Review loop

<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: the four requirements of the delta are implemented (`markerView` and `uploadedName` in `shared/composer.ts`, the markers in `Composer.tsx`, `sending` in `composerShows` and the cover in `TerminalView.tsx`, Backspace in `composerKey`), their pure logic is tested in `server/src/composer.test.ts` and the rest was checked by hand in 5.3; D1 to D6 followed; the only open tasks are the review loop and the steps after it; nothing to fix
- [x] 8.2 Run `/ka:adversarial-review composer-attachments-and-send`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Recorded at 69cb031: R1-01 (REQUIRED: the markers take the send button's taps), R1-02 (REQUIRED: the spec omits the cover's limit before the hub answers) and R1-05 (QUESTION, escalated by the owner: a tap on a marker on a phone) fixed through the spec delta and the design (D5, D7) in 8.2.1 to 8.2.3; the nitpick R1-06 in 8.2.2; the suggestions R1-03 and R1-04 wait for the evaluator
  - [x] 8.2.1 R1-01, R1-05: in `web/src/styles.css`, give `.composer-markers` pointer events only under `@media (hover: hover) and (pointer: fine)`, put `.composer-send` above it (`position: relative`, `z-index`) and clip the composer at its right edge (`overflow-x: clip`). Check by hand against the isolated hub, at a phone's width with touch (53 columns, `[Image #1]` to `[Image #4]`), with `document.elementFromPoint` over the whole send button and over a marker: the button and the textarea take them, and the page does not scroll sideways; and with a mouse in a wide window, that the hover still shows an upload's whole path. Done against the isolated hub with the fake Claude Code: at 390×844 with touch (a 51-column pane, `[Image #1]` to `[Image #4]` reaching 118 px past the send button), 24 points over the whole send button hit the button, the centre of `[Image #1]` hits the textarea, the page is 390 px wide for a 390 px screen (it was wider, with a sideways scrollbar, before the clip), and a touch on the bottom half of the button (CDP `Input.dispatchTouchEvent`) sent Enter to the pane, which sent the images. With a mouse (Chrome with `--blink-settings` for a fine pointer and hover, the media query matching): the centre of `[Image #1]` hits the marker, `captura.png` shows its whole path as `title`, and 24 points over the send button still hit the button with the markers 16 px under it
  - [x] 8.2.2 R1-06: write the combining-mark range of `uploadName` in `shared/composer.ts` as `\u0300-\u036f`; `pnpm --filter server test` still passes
  - [x] 8.2.3 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: the five requirements are implemented and D1 to D7 followed; «A hub slower than the limit» was checked by reading `composerSend` and `detect`, not by hand; 890 server tests pass, both typechecks clean
- [x] 8.3 Open the pull request with `/ka:commit --pr`. Done: PR #156
- [x] 8.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Round 2 at f95a9c2 kept R2-01 open (dpr 1 and 2); round 3 at 6129c82 approved with R2-01 resolved, and the gate passed on 6129c82. `ka-evaluator` scored R1-04 5 (listed in the final comment of PR #156) and R1-03 3 (dropped); none reached 8. Round 1 at e1bb0a8: R1-01, R1-02, R1-05 and R1-06 resolved; R2-01 (REQUIRED: markers wider than the textarea push the text out of sight) fixed in 8.4.1 to 8.4.3 and, after round 2 at f95a9c2 found it still open on screens of pixel ratio 1 and 2, in 8.4.4 and 8.4.5; this also fixes the pre-existing suggestion R2-02 (the line count after the markers change)
  - [x] 8.4.1 R2-01: write failing tests in `server/src/composer.test.ts` for `markerLayout` of `shared/composer.ts`: the columns of `[Image #1]` and an uploaded `captura.png` (icon, label and a space each); no row of their own while they leave room; a row of their own when they take the text area's columns or more (four images in 45 columns). See them fail, then implement `markerLayout`
  - [x] 8.4.2 R2-01, R2-02: add `cellW` to `ComposerPlace` (set by `TerminalView`), and in `Composer.tsx` measure the textarea's columns, use `markerLayout` for the indent or the top padding of one row, and measure the line count again when the layout changes. Check by hand against the isolated hub at a phone's width with `[Image #1]` to `[Image #4]` in a 51-column pane: typing «mira estas» shows it on the row under the markers, the textarea's `scrollWidth` equals its `clientWidth`, and the composer is one row higher; with one image the text still starts right after it. Done against the isolated hub at 390×844 with touch (a 51-column pane, the textarea 276 px wide): with `[Image #1]` to `[Image #4]` the textarea had a 15 px top padding and no indent, «mira estas» showed on the row under the markers, `scrollWidth` 276 equalled `clientWidth` 276, the composer was two rows high (30 px) and the page 390 px wide; with `[Image #1]` alone, a 13 `ch` indent on the same row and one row high. R2-02: with «mira estasmira» written, an `[Image #2]` arriving in the box (no key in the composer) took the indent to 26 `ch` and the composer to two rows at once
  - [x] 8.4.3 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: six requirements implemented, D1 to D8 followed; 892 server tests pass, both typechecks clean
  - [x] 8.4.4 R2-01 (round 2): in `Composer.tsx`, measure `textCols` with the composer's own column width (a hidden probe of ten `0` in its font) and a `ResizeObserver` on the textarea and the probe, and remove `cellW` from `ComposerPlace` and `TerminalView`. Check by hand against the isolated hub in a wide window at device pixel ratio 1 and 2 (`--force-device-scale-factor`), with attachments that fill the row in the field's font but not in terminal cells: the text starts on the row under them and the textarea's `scrollWidth` equals its `clientWidth`; and at a phone's width with four images, as in 8.4.2. Done against the isolated hub, in a Chrome 1280 px wide launched with `--force-device-scale-factor` 1 and 2: the composer's column measured 7.80 px while the terminal's cell was 7.0 px (dpr 1, 602 px for 86 columns) and 7.5 px (dpr 2, 600 px for 80); the textarea held 64 columns of its font, so five images (65 columns), which fit in terminal cells (72 and 67), got a row of their own at both ratios, «mira» started on the row under them and `scrollWidth` equalled `clientWidth` (506 and 505 px); four images (52 columns) kept the text on their row with a 52 `ch` indent. At 390×844 with four images, as in 8.4.2: own row, `scrollWidth` 276 equal to `clientWidth`
  - [x] 8.4.5 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. Done: D8 matches the code (the probe in the field's font, no `cellW`), the six requirements are implemented; 892 server tests pass, both typechecks clean

## 9. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features composer-attachments-and-send` for the changed `claude-composer` requirements. Done: four new sections in «Campo de texto propio» (El envío no se ve en la caja; Los adjuntos, con su icono y un nombre corto; El texto empieza después de los adjuntos; Los adjuntos no se quedan los toques) and two rewritten (El campo nunca se queda el texto de la caja; Los adjuntos se quedan en la caja)
- [x] 9.2 Run `ka features-check --strict` and verify that it exits 0. Done: exit 0, 285 sections verified
- [x] 9.3 Commit the catalogue with `/ka:commit`

## 10. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite, so this step does not apply. Record it here. Recorded: not applicable

## 11. Human review

<!-- ka-step: 9 -->

- [x] 11.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. The owner took PR #156 as good without a manual review (2026-12-06)

## 12. features-check before the archive

<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #151, and to remove the worktree.
