# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/158-miniaturas-y-borrado-de-los-adjuntos-del-campo` from `master` in its own worktree with `/ka:git-worktree create` (the issue's slug shortened to fit 64 characters); verify `git branch --show-current` prints it. Done

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/composer.test.ts` (`findInputBox`, `markerView`, `markerLayout`, `composerKey`'s Backspace from an empty composer) and `server/src/file-types.test.ts` if it exists (the types do not change); `web/` has no tests (its standards), so `Composer.tsx`, `TerminalView.tsx`, `icons.tsx`, `Explorer.tsx` and `Files.tsx` are checked by hand in 5.4. Done: `server/src/composer.test.ts`, tests updated/added in this change (`markerLayout`'s two tests go, the Backspace tests take `erase`, `markerView` gains `image`, the removal keys are new); `server/src/file-types.test.ts`, tests up to date (the types do not change)
- [x] 2.2 Trace the bugs before the fix changes their lines: run `ka review-rounds escape --path shared/composer.ts --line <the line of composerKey that sends one Backspace from the empty composer> --reason "One Backspace per press deletes one character of an uploaded path that Claude Code keeps as text"`, and `ka review-rounds escape --path web/src/components/Composer.tsx --line <the line that renders title={v.path}> --reason "The composer's markers hide the preview and the viewer the terminal gives the same text"`; verify `review.json` holds both escapes. Done: E01 (`shared/composer.ts:270`, from PR #150) and E02 (`web/src/components/Composer.tsx:218`, from PR #156) in `review.json`
- [x] 2.3 Write the question a reviewer needed into the web standards with `/ka:update-docs`: when the panel draws its own copy of text the terminal shows (the composer over Claude Code's box), does the copy keep what the terminal does with that text (links, previews, how a key edits it in the program)? When the standards already ask it, name the section and change nothing. Done: the web standards did not ask it; a convention added after the composer's line

## 3. The keys that remove an attachment, in `shared/` (D2, D3)

- [x] 3.1 Capture with Claude Code 2.1.337 in an isolated tmux (`-f /dev/null`, `TMUX` unset, a socket in the scratchpad), never with Enter, into `server/src/fixtures/composer/` with `capture-pane -e`, with the header and the status line of the existing fixtures instead of the real ones, each with its cursor (`#{cursor_x},#{cursor_y}`) written down for the tests: `2.1.337-attachments-three` (`[Image #1]`, a pasted `/tmp/twb-uploads/<stamp>-notas.txt ` path and `[Image #2]`, 100 columns), `2.1.337-attachments-moved` (the same, the cursor moved left into the path with ←), `2.1.337-attachments-narrow` (the path alone wrapped over two rows at 48 columns) and `2.1.337-attachments-pushed` (the three at 34 columns, `[Image #2]` moved whole to a row of its own). Verify each screen shows the box and the cursor lies where the screen says. Done: the four fixtures, cursors three 70,26; moved 58,26; narrow 6,26; pushed 12,26 (0-based column, row)
- [x] 3.2 Write failing tests in `server/src/composer.test.ts` for D2: `markerSpans` gives each marker of the four fixtures with the cells of its first and last character (the path over two rows in `narrow` and `pushed`); `seekKeys` from the end of `three` to the path is one ← (over `[Image #2]`) and a ← for the space, to `[Image #1]` adds one ← per cell of the path, and from the cursor of `moved` to `[Image #2]` it is →; on `pushed`, from the end to the path is two ←; `afterMarker` is true for the cursor on the cell right after the marker's last character (the next row's first text cell when the marker ends its row) and false anywhere else; and the Backspaces of a marker are one for a placeholder and its length for a path. And for `composerKey`: from the empty composer, Backspace is `{ kind: 'remove' }` while the box holds attachments, held too, and a Backspace for the terminal without them. Verify they fail. Done: they failed on the missing exports
- [x] 3.3 Implement D2 in `shared/composer.ts` (`markerSpans`, `seekKeys`, `afterMarker` and the Backspaces of a marker, from the box, the pane's rows and the cursor) and the `remove` kind of `composerKey` (its context gains whether the box holds attachments), update `composerKey`'s doc comment, and remove `markerLayout` with its tests; verify the tests of 3.2 pass with every other test of the file. Done: 910 server tests pass; `markerSpans` returns the box, its spans, the joined text and where each row starts, which `seekKeys` and `afterMarker` take; an uploaded path's marker is `[\w.-]+` (what `uploadName` keeps), so it ends where a placeholder starts on the next row; `Composer.tsx` keeps the old column count until 5.1
- [x] 3.4 Add `image` (N of `[Image #N]`) to `markerView`, with its test (`[Image #3]` → 3; an uploaded path and `[Pasted text #1 +5 lines]` → none); verify it passes. Done
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. The file types' colours (D5)

- [x] 4.1 Give each `FileType` its colour in `styles.css` (a variable per type from the theme's accents, `--overlay1` for the generic file) and draw `TypeIcon`'s page and mark in it with a light fill of the same colour; the explorer and «Ficheros cambiados» keep calling `FileTypeIcon`. Verify `pnpm --filter web typecheck` passes. Done: `.type-icon` takes the type's colour, `.type-page` a fill of 18 % of it; the typecheck passes
- [x] 4.2 Check by hand in the explorer and in «Ficheros cambiados», in the dark and the light theme, with a folder holding `captura.PNG`, `actual.mp4`, `nota.m4a`, `factura.pdf`, `INDICE.md`, `app.ts`, `backup.tar.gz`, `notas.txt` and `LICENSE`: each type shows its own colour and its mark, the generic file a neutral one, and every icon reads against the background. Write what was seen here. Seen in a headless Chrome on an isolated hub, the same in both views: dark theme, image rgb(202,158,230), video rgb(239,159,118), audio rgb(129,200,190), pdf rgb(231,130,132), markdown rgb(140,170,238), code rgb(166,209,137), archive rgb(229,200,144), the generic file (`notas.txt`, `LICENSE`) rgb(131,139,167); light theme, image rgb(136,57,239), video rgb(188,69,1), audio rgb(19,119,125), pdf rgb(210,15,57), markdown rgb(21,96,245), code rgb(49,123,33), archive rgb(151,96,20), the generic file rgb(104,107,127). Each page has the light fill of its colour and its mark (play, brackets, zip, picture, PDF band, M↓, note); in the screenshots every icon reads against the sheet in both themes
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 5. The row of attachments, its X, the preview and the viewer (D1, D3, D4)

- [x] 5.1 In `Composer.tsx`, draw the attachments as a row above the text area (D1): each a button with `TypeIcon`, its label and an X button, wrapping onto more rows upward, with `--tap` targets on a touch screen; drop the `title`, `markerLayout`, the probe span, its `ResizeObserver`, the text area's `text-indent` and its padding for a row of markers, and their CSS. Verify `pnpm --filter web typecheck` passes. Done: `.composer-attachments` holds a `.composer-attachment` per marker, an open button (a plain span for `[Pasted text …]`, which opens nothing) and an X; on a touch screen both are `--tap` high and the row sits above the send button; the typecheck passes
- [x] 5.2 In `TerminalView.tsx`, read xterm's cursor relative to the pane in `detect` and run the removal of D2 and D3 there: `onRemove(index)` for the composer (from its X and from `composerKey`'s `remove`), the seek, the check on each redraw once the cursor has moved or 300 ms have passed, at most four tries before End, the Backspaces and End once the cursor is checked, and one removal at a time until the box shows the marker gone or two seconds pass. Verify `pnpm --filter web typecheck` passes. Done: `screenSeen` keeps the box, the rows and the cursor of each `detect`; `removalStep` waits for the cursor to stay 80 ms after it moved (so every key of a seek has landed) or 300 ms; the typecheck passes
- [x] 5.3 Move `imagePath` and its one-minute cache out of the terminal's effect to module level, use them from `imageLinkProvider`'s handlers as before, and pass the composer `hover`, `leave` and `open` for an attachment (D4): an image through `/api/claude-image` then `peekFile`/`openFile`, an uploaded path straight to them, `[Pasted text …]` nothing, the hover after `PEEK_DELAY` and only with `canHover`; a click or a tap on an attachment calls `open`, its X does not; call `leave` when the markers change and on unmount. Verify `pnpm --filter web typecheck` passes. Done: the typecheck passes
- [x] 5.4 Check by hand against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a `tmux -f /dev/null` wrapper, `TMUX` unset) with a fake Claude Code that draws the box, keeps a pasted path as text with its cursor after the space, crosses a placeholder in one step with the arrows and answers `/api/claude-image`, in a Chrome with a fine pointer and hover (`--blink-settings`) at 1280 px and in touch emulation at 390 px: the row shows above the composer and the text starts at its first column; resting the mouse on `informe.txt` shows its preview and a click opens the viewer; resting on `[Image #1]` shows its image; `[Pasted text #1 +5 lines]` shows nothing; the X of the middle attachment removes only it; one Backspace removes a whole path; a held Backspace (CDP `autoRepeat`) removes the attachments one per press; with the cursor moved into the path from the terminal, the X of `[Image #1]` removes only it; at 390 px four images wrap onto more rows, nothing scrolls sideways, the send button takes a tap, a tap on an attachment opens the viewer and a tap on its X removes it with the keyboard where it was. Write what was seen here. Seen with the real Claude Code 2.1.337 in place of a fake one (it answers `/api/claude-image` through its own `@claude_session`), uploads through `/api/upload`: at 1280 px the row showed above the composer with `[Image #1]`, `informe.txt` and `[Image #2]`, the text area starting at its first column; the mouse on `informe.txt` showed its three lines, on `[Image #1]` the image Claude Code saved, on `[Pasted text #9 +60 lines]` nothing, and a click on it opened nothing and kept the keyboard; a click on `[Image #1]` opened `1.png` in the viewer; the X of `informe.txt` left `[Image #1] [Image #2]`; one Backspace removed a whole uploaded path; a held Backspace (20 repeats) removed `[Image #2]` then `[Image #1]`, and with «ab» written (40 repeats) deleted «ab» then the three attachments; with the cursor moved 15 cells into the path, the X of `[Image #3]` left the path and `[Image #4]`, the cursor at the end; two clicks on an X 60 ms apart removed one attachment. In touch emulation (500 px, the narrowest the headless window goes) four images wrapped onto two rows of 44 px above the composer, the page did not scroll sideways, the send button took a tap at its top, a tap on `[Image #4]` opened the viewer with the keyboard down, a tap on the X of `[Image #5]` removed only it, and with the composer focused a tap on an X kept the keyboard there. At 34 columns Claude Code broke `[Image #7]`, glued to a path, at its own space, and once the path went broke `[Image #8]` at a full row's end dropping the space: the composer hid; after the fix (the placeholders' optional spaces, design D2, with the fixtures `split` and `split-end`) it showed the four attachments, the X of the path left `[Image #6] [Image #7] [Image #8]`, and the X of `[Image #7]` left `[Image #6] [Image #8]`, the cursor at the end
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass
- [x] 5.6 The adversarial review's fix (D2, D3): write `startRemoval` and `removalStep` in `shared/composer.ts`, test-first in `server/src/composer.test.ts` (no seek sent while the last one has not shown a move, even after 300 ms; the erase once the cursor moved, stayed 80 ms and is right after the marker; a correction once it moved elsewhere; End and nothing deleted when it never moves within two seconds or the marker is not at its place; the end of an erase only once the box shows its markers less that one; a request whose marker is not the screen's starts nothing; another pane ends it with nothing sent), each test seen failing first. Done: nine tests; each of the review's faults put back in turn (a seek re-sent after 300 ms, an erase ended by any change, no pane check, no marker check, a give-up that frees at once) fails its test, and the code as written passes all 65
- [x] 5.7 In `TerminalView.tsx`, drive the removal with them (the screen with the pane's id, the keys they return, their wait as the timer), take `onRemove(index, marker)` from the composer, make `leave` hide only a preview an attachment opened, and mark the attachments' unawaited promises with `void`. Verify `pnpm --filter web typecheck` and `pnpm --filter server test` pass. Done: both typechecks pass, 922 server tests pass
- [x] 5.8 Check by hand against the isolated hub with the real Claude Code: the X of a path in the middle, a held Backspace, and the X with the hub's traffic delayed (the seek's keys landing after more than 300 ms). Write what was seen here. Seen with the hub behind a proxy that delays every chunk each way: with a 1.2 s round trip, the X of `informe.txt` between `[Image #10]` and `[Image #11]` moved the cursor right after the path and then removed it alone, leaving `[Image #10] [Image #11]` with the cursor at the end; a held Backspace (40 repeats) removed the path at the end whole and nothing else; with a 2.4 s round trip, the X of `[Image #10]` moved the cursor, the screen did not show it within two seconds, End took it back to the end and nothing was deleted
- [x] 5.9 Commit the fix with `/ka:commit`

## 6. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 6.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`. Verify that all pass. Done: 913 tests pass, both typechecks pass
- [x] 6.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: all three apply and pass; `features-check` lists as pending the two catalogue sections group 9 writes; `boundaries` finds no violation (its warning about TypeScript 7.0 is the project's, not this change's)

## 7. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: the web standards' composer line (the row of attachments, the X, the preview and the viewer through `TerminalView`, the keys counted from the cursor; `markerLayout` and the probe gone), the file types' colours, and the list of `shared/composer.ts` in the testing line. Done: `web-standards.md`, the composer line rewritten (the row above it, its X, `TerminalView` owning the preview, the viewer and the removal, the seek checked before deleting), the file types' line with their colours, and `composer.ts` in the list of shared modules; no stale name left, `ka docs-check` passes
- [x] 7.2 Add the changelog entries with `/ka:changelog`: `changed`, scope web (the attachments of the composer in a row above it, each with an X, its preview and the viewer; the file types' icons in colour across the panel) and `fixed`, scope web (Backspace removes an uploaded file whole). Done: both entries written, with Issue #158
- [x] 7.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 8. Review loop

<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: no requirement left unimplemented; D2 now says the check waits for the cursor to stay 80 ms, and the proposal's impact names the wrapped placeholders; the web scenarios rest on the manual checks of 4.2 and 5.4, the project having no web tests
- [x] 8.2 Run `/ka:adversarial-review composer-attachment-preview-and-erase`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions in one `AskUserQuestion`, and fix its blockers through the artifacts. Done: recorded as the pre-PR round; no questions; its REQUIRED finding (a seek re-sent while the last was in flight) fixed through D2, D3, two scenarios and tasks 5.6 to 5.9; its suggestions and nitpicks on the pane, the erase's end, the preview and `void` fixed in the same tasks
- [x] 8.3 Open the pull request with `/ka:commit --pr`. Done: PR #162
- [ ] 8.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`

## 9. Update the feature catalogue

<!-- ka-step: 7 -->

- [ ] 9.1 Run `/ka:update-features composer-attachment-preview-and-erase` for the changed `claude-composer` and `file-explorer` requirements (the removed «The text starts after the attachments» takes its section out)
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

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive into the pull request, merge it with `squash` once its head is the last pushed commit, and follow the deploy.
