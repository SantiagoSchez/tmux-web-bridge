# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/145-campo-de-texto-propio-para-escribir-a-claude` from `master` in its own worktree with `/ka:git-worktree create` (the issue's full slug passes 64 characters, so it is shortened); `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches and write one line per module saying «tests up to date» or «tests updated/added in this change»: `server/src/paste.ts` and `typeDictation`, `shared/dictation.ts`, `shared/choices.ts`, `shared/panes.ts`, `shared/tap.ts`, `shared/keybar.ts`, `server/src/scratchpads.ts`. Any test they hold that matches a refused pattern of the testing standards is fixed in the group that touches its module.
  - `server/src/paste.ts` (`paste.test.ts`, real isolated tmux): tests updated/added in this change (`sendComposer`, group 4).
  - `server/src/dictation.ts` / `/api/dictate`: tests updated/added in this change (`into=composer`, group 4).
  - `shared/dictation.ts` (`dictation.test.ts`): tests up to date; `dictationSubmits` is reused unchanged.
  - `shared/choices.ts`: no test file of its own and not changed; the composer's tests of group 3 run it on a real permission screen.
  - `shared/panes.ts` (`panes.test.ts`): tests up to date; `paneAt` and `runsClaudeCode` are reused unchanged.
  - `shared/tap.ts` (`tap.test.ts`): tests up to date; `typing` keeps its meaning (D10).
  - `shared/keybar.ts` (`keybar.test.ts`): tests up to date; `keySeq` is reused unchanged.
  - `server/src/scratchpads.ts` (`scratchpads.test.ts`): tests up to date; the composer removes a note through the existing delete route.
  - No refused pattern found in them.

## 3. Detect Claude Code's input box (shared)

- [x] 3.1 Capture real screens of Claude Code in an isolated tmux (no `TMUX`/`TMUX_PANE`, its own `TMUX_TMPDIR`, `-L`, `-f /dev/null`) with `capture-pane -e -p`: the empty box with its placeholder, a typed prompt of one and of three lines, a long line soft-wrapped, `[Image #1]` and an uploaded path before text, the task list and «? for shortcuts» under the box, a permission menu, and the box in a split window. Save them as fixtures under `server/src/fixtures/composer/`, named with the Claude Code version. Check which attribute the placeholder uses (D2); if it is not faint, update D2 in `design.md` before going on. Done when the fixtures exist and D2 states the verified attribute.
  - Captured on Claude Code 2.1.337 at 100 columns: `empty` (placeholder in SGR 2, the attribute D2 assumed), `typed`, `three-lines`, `wrapped`, `image-text`, `image-only`, `upload-path`, `pasted-text`, `permission` and `after-turn` (a past prompt in the conversation, an empty box without placeholder). Under the box: the owner's status line and the mode line; above it, right-aligned hints («ctrl+g to edit in Vim»). The task list was not produced (it needs a turn with tasks); the hints and status lines cover lines moving around the box. Machine paths in them were replaced with generic ones.
  - The older form no longer exists in Claude Code: `old-box-typed` and `old-box-empty` are written by hand.
  - No split-window fixture: `findInputBox` takes the active pane's rows already cut by the web reader (D1 updated), so the split window is checked by hand in 6.5.
- [x] 3.2 Write failing tests in `server/src/composer.test.ts` for `findInputBox(rows)` of `shared/composer.ts` over the fixtures: both box forms, the position and size of the text area, markers split from the text (`[Image #N]`, `[Pasted text #N +M lines]`, an uploaded path), soft-wrapped rows joined, the lowest box when the conversation shows an older prompt, the placeholder dropped (faint cells blanked as the reader of D2 does), and null for a permission, an unknown form and a screen without a box. See them fail.
- [x] 3.3 Implement `findInputBox` and `COMPOSER_MAX_CHARS` in `shared/composer.ts` (plain TypeScript, no imports beyond `shared/`) until 3.2 passes; break a line of it and watch a test fail, then restore it.
- [x] 3.4 Write failing tests for `composerShows(o)` (D3): the preference off, a pane not running Claude Code, copy mode, scrolled back, a choice menu (`parseChoices`), a window that does not fit, no box, a box with text after its markers, and an empty box with markers (shows). Implement it until they pass.
- [x] 3.5 Write failing tests for `composerKey(e, state)` (D9): Enter, Shift+Enter, Alt+Enter, an Enter during composition, Esc, Tab, Shift+Tab, Ctrl+C and Ctrl+X with and without a selection off a Mac, Ctrl+V and Ctrl+Z off a Mac and on a Mac, ↑/↓ and Backspace with the composer empty and not empty, and a plain letter, each with the sequence it sends (pinned against `keySeq`). Implement it until they pass.
- [x] 3.6 Run `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group, with the change's OpenSpec artifacts, with `/ka:commit`.

## 4. Paste route and the dictation's composer mode (server)

- [x] 4.1 Write failing tests in `server/src/paste.test.ts` for `sendComposer(host, pane, text, send)` against the file's own isolated tmux and fake Claude Code, as the dictation's tests there: with `send` and Claude Code waiting the app gets the text as is (several lines in one message, no trailing space) and Enter; working, in copy mode, or after a failed poll it is pasted without Enter and returns false; without `send` it is pasted without Enter. See them fail.
- [x] 4.2 Implement `sendComposer` in `server/src/paste.ts`, add `PasteRequest` and `PasteResult` to `shared/types.ts`, and the route `POST /api/paste` in `server/src/index.ts` under the dictation's section: body narrowed as the scratchpad paste route, 400 for a bad host, pane id, `send`, an empty text or one over `COMPOSER_MAX_CHARS` (message in Spanish naming the limit), 404 for a pane gone, 502 for a tmux failure, and the log line of D5 without the text. 4.1 passes.
- [x] 4.3 Add `into=composer` to `POST /api/dictate`: with it the route skips `typeDictation` and returns the `DictateResult`. Move the choice into a function of `server/src/paste.ts` or `server/src/dictation.ts` with its test (with `into=composer` nothing reaches tmux), so the route only wires it.
- [x] 4.4 Audit every caller of `/api/dictate` and of `DictateResult` (`grep -rn "api/dictate\|DictateResult"` over `server`, `web`, `shared`, `browser-extension`) and list them in this task; only `web/src/dictation.ts` is expected.
  - Producer: `server/src/index.ts` (the route, which now passes `into` to `deliverDictation`). Type: `shared/types.ts` (`DictateResult`, its comment updated). Consumer: `web/src/dictation.ts` only (the `fetch` and the `FALLBACK` messages), updated in 6.1. `browser-extension` has none.
- [x] 4.5 Boot smoke test: start an isolated hub (its own `TMUX_TMPDIR`, data dir and port, a `local` machine with the `tmux -f /dev/null` wrapper), wait for its ready log line, and call `POST /api/paste` with `curl` for 400 (bad pane id, text over the limit), 404 (unknown pane) and a real paste into a test pane (200, `sent` false without Claude Code); then stop it. Record the answers here.
  - The hub logged «tmux-web-bridge escuchando en http://127.0.0.1:7695». Answers: bad pane id, blank text, `send` not a boolean, unknown machine → 400 «Petición inválida»; 20 001 characters → 400 «El mensaje pasa de 20000 caracteres»; `%999` → 404 «El panel ya no existe»; `echo campo-de-prueba` with `send: true` into a shell → 200 `{"sent":false}`, typed in the pane without Enter. Log line: `[campo] local %0: 20 caracteres, sin enviar`, without the text. Hub and its tmux stopped afterwards.
- [x] 4.6 Run `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.

## 5. The composer (web)

- [x] 5.1 Add `Prefs.composer` (`true` in `DEFAULTS`) to `web/src/prefs.ts` and the toggle «Campo de texto propio» to `DeviceSettings` of `web/src/components/Settings.tsx`, with a line saying it writes the message in the panel and sends it at once.
- [x] 5.2 Create `web/src/composer.ts` (D7): drafts under `tmux-web-bridge:drafts` keyed `host\tpane`, saved on input and removed when empty, every `localStorage` access in `try`/`catch`; the `composerAt` signal with `insert(text)`.
- [x] 5.3 In `TerminalView.tsx`, read the active pane's rows on `onRender` at most once per animation frame, blanking the placeholder cells (D2), and evaluate `findInputBox` and `composerShows` with the 150 ms hysteresis of D3.
- [x] 5.4 Create `web/src/components/Composer.tsx` mounted in `.term-main`: placed by `cellBox()` over the box's text area with the terminal's font, size, line height and background, markers as a fixed prefix, growing upwards to half the terminal's height then scrolling (D8), the send button inside (a press of 500 ms or more pastes without Enter), and styles in `web/src/styles.css` with the theme's custom properties.
- [x] 5.5 Wire the keys (D9): the composer's `keydown` through `composerKey`, forwarded keys through `sendRaw`; in `attachCustomKeyEventHandler`, a printable key while the composer shows moves to it. Opening a window and `terminalFocus` focus the composer when it shows (terminal-focus delta).
- [x] 5.6 Sending: `POST /api/paste` through `api<PasteResult>()`; sent clears the composer and the draft; not sent clears them, toasts «No se ha enviado: Claude Code no está esperando» and gives the terminal the keyboard; pasted on purpose toasts «Pegado sin enviar» and gives the terminal the keyboard; an error toasts and keeps the text; a text over `COMPOSER_MAX_CHARS` is refused before sending.
- [x] 5.7 Run `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.

## 6. Destinations and touch (web)

- [x] 6.1 Dictation (D6): `web/src/dictation.ts` sends `into=composer` when `composerAt` targets the dictation's pane, and inserts the returned text at the cursor, or appends it to the pane's draft if the composer hid meanwhile; «No se ha entendido nada» leaves the composer as it was.
- [x] 6.2 Scratchpads: the paste button inserts the note into the composer when `composerAt` targets the active pane, removes the note with the delete route unless pinned, and focuses the composer on a computer; otherwise it pastes as today.
- [x] 6.3 Paste and drop: text pasted with the composer focused stays in it; images and files pasted, dropped or attached go through `uploadFiles()` as today (`WindowView.tsx`), and the composer keeps its text; on a Mac, Ctrl+V reaches the pane.
  - Nothing to change: `WindowView`'s `onPaste` leaves text to the focused composer and uploads only files without text; `composerKey` sends Ctrl+V to the pane on a Mac.
- [x] 6.4 Touch (D10): `focusInput()` focuses the composer when it shows; `tapAction`'s `typing` stays «the proxy has the keyboard»; the composer's textarea has `autocapitalize="sentences"`, autocorrection, `spellcheck` and `enterkeyhint="enter"`; the key bar keeps the composer's focus; when the composer hides while focused, the proxy takes the focus in the same task.
  - Nothing to change beyond group 5: the key bar's `keepFocus` cancels its `pointerdown`, and `hideComposer` hands the focus to the proxy before the composer unmounts.
- [x] 6.5 Check by hand with an isolated hub (as 4.5) and a real Claude Code in its test tmux, in a browser on a 390 px touch viewport and on a wide one: every scenario of `specs/claude-composer/spec.md` and of the deltas that a browser can show (placement over both box forms if available, steps aside on a permission and on text from another client, send, paste without Enter, Claude Code working, markers, dictation and note into the composer, the preference off). Record what was checked and what needs a real phone.
  - Checked in a wide browser and in a 390 px one with `maxTouchPoints` 5 and CDP touch, against Claude Code 2.1.337: no composer over the folder trust menu; over the empty box, focused, with the placeholder hidden; the draft survives a reload; Enter sends (`[campo] … enviado`, no text in the log) and the composer covers the box again; sent while Claude Code works, the text goes into the box without Enter with «No se ha enviado: Claude Code no está esperando», the composer steps aside and the terminal takes the keyboard; text typed into the box from tmux hides it, the next key reaches the pane and it comes back once the box is empty; `[Image #1]` shows fixed before the text, and image and text arrive as one message; Shift+Enter grows it upwards with the box's rule and `❯`; Alt+Enter pastes without Enter; ↑ with it empty brings Claude Code's history; a note goes into it at the cursor and disappears, a pinned one stays; the preference off removes it, keys reach the pane and the draft returns when it is on again; in a split window only the active pane's box is covered; on the phone a tap on the conversation (tmux mouse off) brings the keyboard into it, Enter adds a line, a tap on the send button sends one two-line message, a long press pastes without Enter with «Pegado sin enviar», the key bar's ↑ reaches the pane, and with tmux's mouse on a tap on the conversation keeps the keyboard in it.
  - Found and fixed: the 📎 and 🎤 covered the send button (the composer keeps room for them, D8); grown past the box, the box's rule and `❯` showed beside it (it now covers the gutter and draws the rule above, D8); a one-pixel overflow scrolled the textarea and hid the markers; Ctrl+A went to the pane off a Mac (it now selects the composer's text, D9 and a scenario).
  - Not checked in a browser: the dictation into the composer (no speech model in the test hub; covered by the `deliverDictation` tests), the older box form (no older Claude Code; covered by its fixtures), the permission screen (covered by its fixture; the trust menu takes the same path), whether the tap with tmux's mouse on reached the pane as a click (the socket was not read). For a real phone: the on-screen keyboard's autocorrection and capital letter, the 40 px send button of a coarse pointer next to the 📎, and the keyboard staying up through the focus handoffs.
- [x] 6.6 Run `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.

## 6A. Fixes from the adversarial review

- [x] 6A.1 R1-01 (D1): `findInputBox` joins a current-form row as long as the rule's width minus four to the next one without a line break, before splitting the markers; test with the captured fixture `2.1.337-narrow-upload.ansi` (48 columns, an uploaded path over two rows): one marker, the whole path, and `composerShows` returns the box. Seen failing first.
- [x] 6A.2 R1-03 (D9): `composerKey` returns `terminal` with `\r` for Enter with the composer empty off a touch device; `Composer`'s send button presses Enter in the terminal when the composer is empty, and is enabled while the box holds a marker. Test first.
- [x] 6A.3 R1-02 (D5): `Composer.submit` clears the text and the draft before the request, and on a failure puts the sent text back before whatever was written meanwhile.
- [x] 6A.4 R1-04 (D3): `TerminalView` hides the composer only after no empty box has been found for 100 ms; keys typed meanwhile stay in the composer.
- [x] 6A.5 Check 6A.2 to 6A.4 by hand in the isolated hub with a real Claude Code: Enter with only `[Image #1]` sends the image; a send whose answer is held back (the request delayed in the browser) does not bring the text back; typing continuously while Claude Code works keeps every key in the composer.
  - Checked against Claude Code 2.1.337: with only `[Image #1]` the send button is enabled and Enter sends the image alone; with `/api/paste`'s answer held back 3 s in the page, the composer and its draft are empty 1.5 s after sending and the message reaches Claude Code once; with a 502 held back 1.5 s and «y el logout» typed meanwhile, the composer and its draft hold «revisa el login», a line break and «y el logout»; 40 words typed one by one over the 19 s Claude Code worked on a poem all stayed in the composer (391 characters) and its box stayed empty.
- [x] 6A.6 Run `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.

## 6B. Fixes from the first review round of PR #150

- [x] 6B.1 R2-02 (D9): `ComposerKeyEvent` gets `repeat`; a repeated ↑, ↓, Backspace or Enter from an empty composer is `keep`. Test first.
- [x] 6B.2 R2-01 (D9): `ComposerKeyContext` gets `prefix` (the machine's prefix bytes) and `composerKey` sends it to the terminal before the kept Ctrl keys; `ctrlSeq(e)` is exported for `TerminalView`. Test first.
- [x] 6B.3 R2-01 (D12): `TerminalView` arms «the next key goes to the terminal» on the prefix from the composer, from the terminal and from the key bar, and on a sticky Ctrl or Alt set while the composer shows; armed from the composer it moves the focus to the terminal (the proxy on touch), the letter redirect stands aside, and the first key sent disarms it and gives the composer the keyboard back.
- [x] 6B.4 Check by hand in the isolated hub: Ctrl+B then «c» from the composer and from the focused terminal opens a tmux window and the composer keeps its text and focus; a held Backspace stops at `[Image #1]`; on the 390 px touch browser, the key bar's Ctrl then «r» reaches Claude Code and the composer gets the keyboard back.
  - Checked: Ctrl+B then «c» from the composer opened a tmux window; back on Claude Code's window, the composer showed its text «revisa» with the focus. From the focused terminal, Ctrl+B then «n» (not «c», which leaves the client on the new window) changed window and wrote nothing into the composer, and the next letter went into it. A repeated Backspace left `[Image #1]` in place and one press removed it. On touch, the key bar's Ctrl then «r» opened Claude Code's history search, and after Esc the composer came back with «hola» and the focus; Ctrl then «l» gave the focus back at once.
- [x] 6B.5 Changelog: the description ends with a period (R2 nitpick), through `/ka:changelog`.
  - `ka changelog add` strips the final period, and no pending entry carries one, so the nitpick changes nothing. The rewrite through `/ka:changelog` updated the description instead: the tmux prefix goes to Claude Code's pane and the Ctrl editing shortcuts stay in the composer.
- [x] 6B.6 Run `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.

## 6C. Fixes from the second review round of PR #150

- [x] 6C.1 R3-01 (D12): `nextKey` gets `hold`; the prefix (from the composer, from the terminal, from the key bar's prefix button) holds it until the terminal sends `\r` or `\x1b` alone (`term.onData`, the input proxy, the key bar), the composer takes the focus, or the composer shows again after hiding; a sticky Ctrl or Alt keeps the single key. The composer gets the class `aside` (dimmed) while a hold lasts.
- [x] 6C.2 Check by hand in the isolated hub, with a test tmux whose prefix+R opens a `command-prompt`: from the composer holding «revisa», prefix, «R», «trabajo», Enter renames the session, sends nothing to Claude Code, and the composer comes back undimmed with «revisa» and the focus; after prefix+z a click on the composer gives it the keyboard; prefix and «c» still create a window and the composer keeps «revisa» when coming back; on the 390 px touch browser, the key bar's Ctrl then «l» gives the keyboard back at once.
  - Checked: from the composer holding «revisa», the prefix, «R», «trabajo» and Enter renamed the session through tmux's prompt and sent nothing to Claude Code; the composer was dimmed (`aside`, the focus on the terminal) until Enter and then held «revisa» with the focus. The prefix, «R» and Esc ended the hold the same way. After prefix+z a click on the composer gave it the keyboard and « x» went into it. The prefix and «c» opened a window with the keyboard on the terminal; the prefix and «p» back on Claude Code showed the composer with «revisa x» and the focus. On the 390 px touch browser, the key bar's Ctrl then «l» gave the keyboard back at once, and its prefix button, «R», «zz» held it dimmed until Esc. The first try faded the whole composer and Claude Code's placeholder showed through it: only its content fades now.
- [x] 6C.3 Run `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck`; commit the group with `/ka:commit`.

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`, and see them pass.
  - 860 server tests pass; both typechecks are clean (run again after groups 6A, 6B and 6C).
- [x] 7.2 Run the project checks `ka scope` says apply: `ka features-check`, `ka docs-check` and `pnpm boundaries` (the branch changes `server/**`, `web/**` and `shared/**`); see them pass.
  - `ka features-check`: in sync, 22 sections pending for the catalogue step (run again after group 6B). `ka docs-check`: no dead reference. `pnpm boundaries`: no violation (232 modules); its warning about `typescript@7.0` comes from the repository's compiler, not from this branch.

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs`: `server-standards.md` names `/api/paste` and `sendComposer` beside the other text typed for the owner, and `into=composer`; `web-standards.md` says the composer module owns drafts and the insert target that the dictation and the scratchpads read, and adds `composer.ts` to the `shared/` modules tested from `server`.
- [x] 8.2 Add the changelog entry with `/ka:changelog` (a flow visible to the end user and a new endpoint).
- [x] 8.3 Commit the group with `/ka:commit`.

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning: the 15 added requirements of `claude-composer` and the added or modified ones of `dictation`, `scratchpads`, `terminal-focus`, `terminal-paste` and `terminal-touch` map to `shared/composer.ts`, `server/src/paste.ts`, `server/src/index.ts` and the web components; their pure logic is tested from `server`, the rest was checked by hand in 6.5. Suggestion: `/api/paste`'s refusals (400, 404, 502) are checked by hand only, since the project has no HTTP-level route tests.
  - Run again after group 6B: no critical issue or warning. The requirement «The tmux prefix and the key after it» maps to `composerKey` and `ctrlSeq` in `shared/composer.ts` (tested from `server`) and to D12 in `TerminalView.tsx`; its three scenarios, the held Backspace and the collapsed paste were checked by hand in 6B.4 and 6.5.
  - Run again after group 6C: no critical issue or warning. The requirement «The terminal keeps the keyboard after the prefix» maps to `endsPrefixHold` in `shared/composer.ts` (tested from `server`) and to the hold of D12 in `TerminalView.tsx` (`armNextKey(true)`, `releaseKeys`, the composer's `aside` and `onFocus`); its two scenarios were checked by hand in 6C.2.
- [x] 9.2 Run `/ka:adversarial-review claude-composer`: it applies because the change has a spec delta. Record its JSON block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings in one `AskUserQuestion`, and fix its CRITICAL and REQUIRED findings through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - Recorded on feb86b7: R1-01 and R1-02 REQUIRED; the owner's answers escalated the questions R1-03 (Enter from an empty composer reaches the terminal) and R1-04 (hide after 100 ms). All four fixed through the spec (new requirements «A redraw does not hide the composer» and «Sending with the composer empty», scenarios for the wrapped path, the early clear and a send failing while typing), D1, D3, D5 and D9, group 6A, `/opsx:verify` again and commit 2a9f130. Suggestions R1-05 and R1-06 wait for the evaluator; the D9 nitpick was fixed with them.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
  - PR #150.
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 36231c3): R2-01 and R2-02 REQUIRED, fixed in group 6B; the collapsed-paste question withdrawn with the owner's answer. Round 2 (incremental, a3e04dd): R3-01 REQUIRED, fixed in group 6C. Round 3 (final, a9c0e8b): no finding; `ka review-rounds gate` passed on a9c0e8b. `ka-evaluator` scored R2-03 6, R2-04 5 (listed in the final comment of PR #150), R1-05 3 and R1-06 4 (dropped); none reached 8. Extra round 4 (final, ac08aa2), granted by the owner to fix the two non-blocking details of round 3 (a CSS comment over the wrong rule, the D3 wording in Risks): no finding; the gate passed on ac08aa2.

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features claude-composer` for the new capability and the modified ones.
  - Wrote the 19 sections of the new area «Campo de texto propio» with its index line, the new sections of `dictation`, `scratchpads`, `terminal-paste` and `terminal-touch`, and rewrote the modified ones of `dictation`, `terminal-focus` and `terminal-touch`.
- [x] 10.2 Run `ka features-check --strict` and see it exit 0.
  - `ka features-check --strict`: 268 sections verified, exit 0.
- [x] 10.3 Commit it with `/ka:commit`.

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply.
  - Not applicable: the project has no E2E suite.

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Ask the owner with `AskUserQuestion` who reviews the pull request, and record the answer here: a person's approval, or the owner taking it as good.
  - The owner took PR #150 as good without a manual review.

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and see it exit 0.
  - `ka features-check --strict`: 268 sections verified, exit 0.

## Workflow follow-up

- `/opsx:archive`, then `ka pr-check --archived` and `/ka:commit` with the archive moves.
- Check that the pull request's head is the last commit pushed, and merge it with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`.
- Follow the `deploy` run of the merge commit with `gh run watch`.
- Offer the comment on Issue #145 (with the change of D4 to its refinement) and the removal of the worktree.
