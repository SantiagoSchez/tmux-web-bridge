# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/95-botones-adjuntar-y-dictado-flotando-sobre-el-terminal` (the issue's slug shortened to 64 characters) in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/keybar.test.ts`, `server/src/settings.test.ts`, `server/src/panes.test.ts` and the tests of `dictationSubmits` (`grep -rln dictationSubmits server/src`), and confirm they still describe the intended behaviour; record one line per module («tests up to date» or «tests updated/added in this change»). Tests that pin `DEFAULT_KEYBAR` with 📎 and 🎤, or a saved bar keeping `attach`/`mic`, are updated in group 3 before the code changes.
  - `server/src/keybar.test.ts`: tests updated in this change (the default bar pins 📎 and 🎤; group 3).
  - `server/src/settings.test.ts`: tests updated in this change (a saved bar keeps `mic`; group 3).
  - `server/src/panes.test.ts`: tests up to date; tests added in this change (`runsClaudeCode`).
  - `server/src/dictation.test.ts`: tests up to date (`dictationSubmits` keeps its behaviour).
- [x] 2.2 Record that `web` has no test runner: its pure logic goes to `shared/` and is tested from `server/`; the buttons are checked by hand in group 4.

## 3. Shared: the key bar without 📎 and 🎤, and «runs Claude Code»

- [x] 3.1 In `server/src/keybar.test.ts`, write the tests first and see them fail: `sanitizeKeybar` drops buttons of kind `attach` and `mic` from a saved bar and keeps the others in their order (📎, 🎤, ↑, Enter → ↑, Enter); the default bar has no `attach` nor `mic`. In `server/src/settings.test.ts`, a saved settings file whose `keybar` holds them is read without them. Then remove `attach` and `mic` from `SPECIALS` and `DEFAULT_KEYBAR` in `shared/keybar.ts` (design D3) and see them pass.
- [x] 3.2 In `server/src/panes.test.ts`, write the tests of `runsClaudeCode(pane)` (`command === 'claude'` true; a shell, `ssh`, and a shell with a Claude Code state left by the kit false) and see them fail; add it to `shared/panes.ts` (design D2) and use it in `dictationSubmits` (`shared/dictation.ts`) in place of its own comparison; see the new tests and the dictation tests pass.
- [x] 3.3 Audit every producer and consumer of the `keybar` setting and of `KeybarButton`: `SettingsStore` (`server/src/settings.ts`, read and patch), the `settings` broadcast, `TerminalView` (the bar), `KeybarSettings` (Ajustes › Teclas) and any other `grep -rn "KeybarButton\|SPECIALS\|DEFAULT_KEYBAR" server/src web/src shared trello-extension/src`; confirm each handles a bar without `attach`/`mic` and record the list in this task.
  - Producers: `KeybarSettings` (Ajustes › Teclas: `save` sends `{ t: 'settings', settings: { keybar } }`; its presets come from `DEFAULT_KEYBAR`, so 📎 and 🎤 are no longer offered) and `DEFAULT_KEYBAR` itself (`server/src/settings.ts` defaults).
  - Consumers: `SettingsStore` (`server/src/settings.ts`: the saved file on read and every patch go through `sanitizeKeybar`, which drops unknown kinds), the `settings` broadcast (carries the sanitised value), `TerminalView` (renders the bar; its `attach` and `mic` cases go in group 4), `HubSettings.keybar` in `shared/types.ts` (typed by `KeybarButton`).
  - `trello-extension/src` does not use the key bar.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; this first commit carries the change's OpenSpec artifacts.

- [x] 3.5 Fix the tests the adversarial review flagged: in `server/src/keybar.test.ts`, drop the restated list of the default bar's labels (the type no longer admits `attach` nor `mic`; `sanitizeKeybar(DEFAULT_KEYBAR)` equal to `DEFAULT_KEYBAR` stays); in `server/src/settings.test.ts`, drop the cast `mic` entry, which repeats the `bogus` one and the file-read test. Run `pnpm --filter server test` and `pnpm --filter server typecheck`.

## 4. Panel: the floating buttons (web)

- [x] 4.1 In `web/src/components/TerminalView.tsx`, add the `.term-actions` group in `.term-main` (design D1): `AttachButton` when `runsClaudeCode(pane)`, then `MicButton`, both with the `fab` class and `keepFocus` on `pointerdown` (design D4), rendered only when `!(pane.inMode || scrolledUp > 0)`; drop the key bar's `attach` and `mic` cases.
- [x] 4.2 In `web/src/components/Attach.tsx` and `web/src/components/Mic.tsx`, remove the `label` prop (only the bar set it) and let `AttachButton` take `onPointerDown`; the idle 🎤 always shows 🎤 (the `dictation-button` delta).
- [x] 4.3 In `web/src/components/WindowView.tsx`, remove the `.wv-bar` with the 🎤 above the terminal on a computer, and its CSS if nothing else uses it.
- [x] 4.4 In `web/src/styles.css`, style `.term-actions` (design D1, D5): the bottom right corner of `.term-main`, a column with the 🎤 at the bottom, the tap-mode clock and ✕ in a row growing to the left, `opacity: 0.6` idle and `1` on hover, active, focus-visible, `.rec` and `.busy`, colours from `:root`.
- [x] 4.5 Check by hand against an isolated hub (a `local` machine on its own tmux socket and `TMUX_TMPDIR`, as the testing standards say), with `vite`, on a wide viewport and on a phone-sized one with touch emulation through CDP: with Claude Code (a pane whose command the hub reports as `claude`) both buttons float in the corner, above the key bar on the phone, and none shows above the terminal on the computer; on a shell only the 🎤; with dictation off only the 📎; scrolled back, the page buttons show and these hide, and they come back at the end; the key bar shows no 📎 nor 🎤 with the default bar and with a saved bar that had them; Ajustes › Teclas does not offer them; the 📎 opens the file chooser and the phone keyboard stays as it was after tapping either. Record what was checked in this task.
  - Isolated hub (one `local` machine on its own socket and `TMUX_TMPDIR`, tmux with `-f /dev/null`; a pane running a binary named `claude`, another running `sh`; dictation on in tap mode; a saved bar of 📎, 🎤 «Hablar», ↑, Enter), vite, headless Chrome.
  - Computer, 1280×800: with Claude Code, 📎 above 🎤 in the bottom right corner of the terminal, at 0.6 opacity and 1 on hover; no bar above the terminal. On the shell, only the 🎤. With dictation off, only the 📎, which takes the corner (an empty `.term-mic` gave it a 10 px gap: hidden with `:empty`). In tmux's copy mode the page buttons show and these hide; out of it they come back. The 📎 click opens the file chooser.
  - Ajustes › Teclas: the saved bar reads ↑, Enter; «Añadir un botón» offers no 📎 nor 🎤.
  - Phone, 390×844 with touch emulation through CDP: both buttons above the key bar (bottom 773, bar from 787), the key bar shows ↑, Enter; a finger scroll shows the page buttons in their place, «Ir al final» brings them back; a tap on the 📎 opens the chooser and the terminal's input keeps the focus as it was.
  - Not checked here: the tap-mode clock and ✕ while recording (the test hub has no voice model, so a dictation fails before recording), and how the buttons sit over Claude Code's input box on a real phone (task 10.1). Seen: a toast on a phone spans the screen's width 132 px above the bottom and covers the 📎 while it shows.
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.
- [x] 4.7 In `TerminalView.tsx`, keep `.term-actions` mounted while a dictation of this pane records or transcribes (`dictating.value?.pane === pane.id`) even when scrolled back: then it holds only the 🎤 and takes the class `beside`, which `styles.css` places to the left of `.fabs` (design D1); the 📎 stays a conditional child before the 🎤, so the 🎤 keeps its element.
- [x] 4.8 In `web/src/components/Drawer.tsx`, ignore a touch that starts inside `.term-actions` in the edge swipe, as `.sel-handle` is (design D6).
- [x] 4.9 In `styles.css`, move `.term-actions .fab:hover` into `@media (hover: hover)` (design D5).
- [x] 4.10 Check by hand against the isolated hub, with touch emulation: a swipe that starts on the 🎤 near the right edge and goes left does not open the scratchpads, while one from the edge above the group still does; with a dictation state of the pane, a finger scroll back shows the page buttons and the 🎤 to their left. Record what was checked here.
  - Same isolated hub, a browser with a fake microphone, 390×844 with touch emulation, and an injected script that reports the hub's dictation as ready (its voice model is a placeholder).
  - Tap mode: a tap on the 🎤 shows the clock and the ✕ in a row growing left, both opaque, the 📎 still above. A finger scroll back while recording shows the page buttons in the corner and the clock and ✕ to their left (`term-actions beside`); the ✕ discards and the group goes.
  - Hold mode: a press on the 🎤's right half, 6 px from the edge, slid 120 px left shows «✕ suelta» and the scratchpads stay closed; released, the dictation is discarded. The same slide from the edge higher up opens them. With the `.term-actions` exclusion removed from `Drawer.tsx`, the first slide opened the scratchpads.
  - `pnpm --filter server test` 566 passed; both typechecks pass.
- [x] 4.11 Commit the fixes (3.5, 4.7 to 4.10) with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 4b. Review round 1 fixes

- [x] 4b.1 In `server/src/panes.test.ts`, write the tests of `terminalActions` first and see them fail: at the end of a Claude Code pane, the 📎 and the group in the corner; on a shell, no 📎; scrolled back with no dictation, nothing; scrolled back with a dictation of that pane recording or sending, the group beside the page buttons without the 📎; a dictation of the same pane id on another machine, or of another pane, does not keep it. Then add `terminalActions` to `shared/panes.ts` (design D1) and use it in `TerminalView.tsx` in place of its inline rule.
- [x] 4b.2 Commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass, with the spec, proposal and design fixed for R1-01 (the 🎤 of a dictation in progress stays while scrolled back; the 🎤 shows on any pane while dictation is on).
  - The `terminalActions` tests failed first (the export did not exist: 559 passed, 1 failed), then passed: `pnpm --filter server test` 568 passed; both typechecks pass. `/opsx:verify` run again: no issue.

## 5. Run tests, typecheck and lint

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`, and verify they pass.
- [x] 5.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `pnpm --filter server test` 566 passed; both typechecks pass.
  - `ka scope` lists both checks: `ka features-check` passes with the `terminal-buttons` sections pending (step 8; five once the review fixes added two requirements); `ka docs-check` finds no dead reference.

## 6. Documentation and changelog

- [x] 6.1 Run `/ka:update-docs`: the web standards if they describe the key bar's own buttons or where the 🎤 is, and the README's lines on the key bar and dictation if they place the 📎 or the 🎤.
  - `README.md`: the dictation line says the 🎤 floats in the terminal's bottom right corner, next to the 📎 for Claude Code. The standards documents do not place either button: unchanged.
- [x] 6.2 Add a changelog entry with `/ka:changelog` for the user-visible flow: 📎 and 🎤 float over the terminal on every device, and leave the key bar (a saved bar loses them).
- [x] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 25/28 tasks done before it (the rest are steps 7 to 11); every ADDED and MODIFIED requirement has its code (`TerminalView.tsx` `.term-actions`, `shared/panes.ts` `runsClaudeCode`, `shared/keybar.ts`, `Mic.tsx`); design D1 to D5 followed.
  - Fixed: in tap mode the ✕ next to the recording clock stayed half transparent, against «Recording in tap mode»; `.term-actions .fab.rec + .fab` makes it opaque.
  - Not verified by hand: the recording state (clock and ✕) itself, since the test hub has no voice model; left for the owner's check in 10.1.
- [x] 7.2 Run `/ka:adversarial-review float-attach-and-dictation-buttons`: it applies because the change narrows `KeybarButton`, the `keybar` of the hub's settings file and of its `settings` broadcast, which a stored file already holds.
  - 3 MEDIUM: the 🎤 unmounted when scrolled back mid-dictation (a held press loses its release); the group's right half inside the drawers' edge swipe; `keybar.test.ts` restating the default bar's labels. Fixed through the spec, design D1, D5, D6 and tasks 3.5, 4.7 to 4.11.
  - 5 LOW: the redundant cast in `settings.test.ts` and the sticky `:hover` (fixed in 3.5 and 4.9); the toast over the 📎, a split window and the chooser on unmount (risks in `design.md`); the catalogue line on the bar's label (step 8).
- [x] 7.3 Run `/opsx:verify` again after the fixes of its MEDIUM findings (tasks 3.5 and 4.7 to 4.11); the adversarial review does not run again, since the fixes touch no payload, wiring or migration.
  - The two new requirements have their code (`TerminalView.tsx` `dictatingHere` and `.term-actions.beside`, `Drawer.tsx` `onStart`) and their manual check (4.10); design D1, D5 and D6 followed.
  - Fixed: `dictatingHere` compared only the pane's id, which two machines can share (`%0`); it compares the machine too.
- [x] 7.4 Open the pull request (PR #96) with `/ka:commit --pr`.
- [x] 7.5 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full): R1-01 REQUIRED (the spec contradicted the dictating exception), fixed through the spec, proposal and design in group 4b with R1-02 and R1-03 (`terminalActions`), R1-04 and R1-05 nitpicks. Round 2 (incremental, `eb625a3`): all resolved, one nitpick (this evidence). `ka review-rounds gate` passed; no suggestion left for `ka-evaluator`.

## 8. Feature catalogue

- [x] 8.1 Run `/ka:update-features float-attach-and-dictation-buttons` for the new `terminal-buttons` capability and the modified `dictation-button` one.
  - New area «Botones sobre el terminal» (with its index line), five sections, one per `terminal-buttons` requirement; «Un anillo mientras se transcribe» no longer mentions the bar's label.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 163 sections verified.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. E2E pipeline

- [x] 9.1 The project has no E2E suite: this step does not apply.

## 10. Human review

- [x] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Where the buttons sit over Claude Code's input box on a real phone, and the tap-mode clock and ✕ while recording, are checked here.
  - The owner took PR #96 as good, without a manual review (2026-11-30). The real-phone checks (over Claude Code's input box, the clock and ✕ with the real voice model) were not done.

## 11. features-check before the archive

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #95 and to remove the worktree.
