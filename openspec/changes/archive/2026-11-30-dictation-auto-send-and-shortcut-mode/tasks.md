# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/88-dictado-envio-automatico-y-modo-del-atajo` in its own worktree with `/ka:git-worktree create` (the issue's slug, shortened to fit 64 characters); verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/settings.test.ts` (the dictation settings test), `server/src/dictation.test.ts` and `server/src/shortcut.test.ts`; record per module «tests up to date» or «tests updated/added in this change». The settings test gains `dictationSend` in group 4.
  - `server/src/settings.test.ts`: tests updated in this change (group 4, `dictationSend`).
  - `server/src/dictation.test.ts`: tests added in this change (group 3, `dictationKeyStep`).
  - `server/src/shortcut.test.ts`: tests up to date (the combinations do not change).
  - `pasteText` had no test: `server/src/paste.test.ts` is added in group 4.

## 3. The shortcut follows the recording mode

- [x] 3.1 Write failing tests in `server/src/dictation.test.ts` for `dictationKeyStep` (design D1): hold mode starts on down, stops on an up held 300 ms or more, discards a shorter one, stops on a down while recording; tap mode starts on down, stops on the next down, ignores every up. See them fail.
- [x] 3.2 Add `dictationKeyStep` and the shared `MIN_HOLD_MS` (300 ms) to `shared/dictation.ts`; verify the tests of 3.1 pass.
- [x] 3.3 Make `dictationKeyDown`, `dictationKeyUp` and `dictationBlur` in `web/src/dictation.ts` act on `dictationKeyStep` with `hubSettings.dictationButton`, show «Mantén pulsado el atajo mientras hablas» on `discard-short`, keep Escape and key repeat as they are, and still claim the shortcut's key-up from the terminal in tap mode; make `Mic.tsx` use the shared `MIN_HOLD_MS`. Verify `pnpm --filter web typecheck` passes.
- [x] 3.4 Rename the «Botón 🎤» section of Ajustes › Dictado to «Modo de grabación» and make its description and the «Atajo de teclado» one follow the mode (design D4); verify by typecheck and by hand in 6.1.
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; this first commit carries the change's OpenSpec artifacts.

## 4. «Enviar al terminar»

- [x] 4.1 Extend the dictation settings test in `server/src/settings.test.ts`: `dictationSend` is `false` by default and for a `settings.json` without it, a boolean is kept and a non-boolean ignored. See it fail.
- [x] 4.2 Add `dictationSend: boolean` to `HubSettings` (`shared/types.ts`) with its comment, its default in `server/src/settings.ts` and its validation in `SettingsStore.update`; verify 4.1 passes.
- [x] 4.3 Write `server/src/paste.test.ts` (design D3) against an isolated tmux server: own `TMUX_TMPDIR`, its own socket (`-S` in a `/tmp` folder of its own), a wrapper that runs `tmux -f /dev/null`, `TMUX` and `TMUX_PANE` unset, a pane running `cat`. With `submit`, `capture-pane` shows the line echoed back by `cat`; without it, the line is typed and not echoed. See it fail.
- [x] 4.4 Move `pasteText` to `server/src/paste.ts` as `pasteIntoPane(exec, pane, text, { submit })` with the 150 ms pause before `send-keys Enter`; update its three callers in `server/src/index.ts`, and make `/api/dictate` submit, without the trailing space, when `dictationSend` is on and the text is not empty. Verify 4.3 passes.
- [x] 4.5 Audit the `HubSettings` payload: list every producer and consumer of the settings message and of `HubSettings` (`grep -rn "HubSettings\|t: 'settings'"` over server, shared, web and trello-extension) and confirm each handles `dictationSend` or does not need to; record the list here.
  - `shared/types.ts`: `HubSettings` gains `dictationSend`; the `settings` client message (`Partial<HubSettings>`) and server message (`HubSettings`) carry it with no change.
  - `server/src/settings.ts`: the default (`false`), the merge of an older `settings.json` with the defaults, and the validation in `update` (only a boolean).
  - `server/src/index.ts`: broadcasts the settings on change and sends them on connect (whole object, no change); the client `settings` message goes to `settings.update`; `/api/dictate` reads `dictationSend`.
  - `web/src/ws.ts` and `web/src/state.ts`: keep the whole object in `hubSettings` (no change). `web/src/components/Settings.tsx` sends `{ dictationSend }` (4.6); the other senders (`KeybarSettings`, `AccountRotation`, `Trello`, `Machines`, `ShortcutSettings`, `Folders`) send other keys and need no change.
  - `trello-extension`: does not use `HubSettings`.
- [x] 4.6 Add the «Enviar al terminar» `Toggle` to Ajustes › Dictado, below «Modo de grabación», with its description; verify by typecheck and by hand in 6.1.
- [x] 4.7 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass.

## 5. Run tests, typecheck and lint

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and verify they pass.
- [x] 5.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.

## 6. Manual check, documentation and changelog

- [x] 6.1 Check by hand against an isolated hub (own `TMUX_TMPDIR`, a `local` machine with the `tmux -f /dev/null` wrapper) with dictation on: both modes with the shortcut (held, short press, two presses, release in tap mode, Escape), the button in both modes, and «Enviar al terminar» on and off with a pane running Claude Code, through the local machine and through an SSH one; confirm the Enter submits and does not add a new line.
  - Setup: isolated hub (own `HOME`, `TMUX_TMPDIR`, tmux servers on their own sockets with `-f /dev/null`), two `local` machines and one reached through a fake `ssh` that runs the command locally after 80 ms; Parakeet downloaded into the hub's data folder; cleanup off; headless Chrome with a fake microphone playing a 5.3 s Spanish recording. The shortcut was driven with keydown and keyup events, the button with the mouse.
  - Hold mode: shortcut held 6 s → `● 0:03` while held, text typed on release (6.3 s of audio); held 100 ms → nothing sent, toast «Mantén pulsado el atajo mientras hablas»; Escape while held → discarded, the later release did nothing; button held 6.5 s → sent on release.
  - Tap mode: shortcut held 2 s and released → still recording (`● 0:04`), the next press sent it; Escape → discarded; button tapped twice → started and sent.
  - «Enviar al terminar» off: a pane running `cat` showed the text once (typed, no Enter). On: `cat` showed it twice (typed, then its copy after Enter), on the local machine and on the SSH one.
  - Claude Code (`--setting-sources local --strict-mcp-config`, an empty folder) with «Enviar al terminar» on: the dictation arrived as a sent message and Claude answered, on the local machine and on the SSH one; no new line was left in the prompt.
  - The settings texts change with the mode; the «Dictado» description said «sin Enter» and now says «sin Enter salvo con «Enviar al terminar»».
- [x] 6.2 Run `/ka:update-docs` for the settings payload change and add a changelog entry with `/ka:changelog`.
- [x] 6.3 Commit the group with `/ka:commit`.

## 7. Review loop

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 7.2 Run `/ka:adversarial-review dictation-auto-send-and-shortcut-mode`: it applies because the change adds a key to `HubSettings`, a payload the hub sends to every panel over the websocket and keeps in `settings.json`.
  - Findings: HIGH, the Enter accepted a permission or a question of Claude Code; HIGH, Escape did not discard while the shortcut's modifiers were held; MEDIUM, the Enter ran a command in a terminal; LOW, a double toast on a short press when the dictation is not ready, the pause has no test, the key repeats reached the terminal, a stale comment in `WindowView.tsx`. The owner chose to send only to Claude Code waiting or working. Fixed in 7.3 to 7.9.
- [x] 7.3 Write failing tests in `server/src/dictation.test.ts` for `dictationSubmits(send, state, text)` (design D3): true only with the setting on, a non-empty text and the state `claude`, `done` or `busy`; false for `question`, `attention`, `ssh`, `null`, an empty or blank text, or the setting off. See them fail.
- [x] 7.4 Add `dictationSubmits` to `shared/dictation.ts`; make `/api/dictate` poll the host when `dictationSend` is on, read the pane's state with `host.findPane` right before typing, and submit only when `dictationSubmits` says so. Verify 7.3 passes.
- [x] 7.5 In `web/src/dictation.ts` (design D1): Escape discards a recording whatever modifiers are held; while `keyHold` lasts, every repeat of its key is claimed; the «Mantén pulsado el atajo mientras hablas» toast shows only when a recording was going or opening. Fix the comment of the shortcut's listener in `WindowView.tsx`. Verify `pnpm --filter web typecheck` passes.
- [x] 7.6 Say in the description of «Enviar al terminar» (Ajustes › Dictado) that it sends only to Claude Code waiting or working, never to a dialog or a terminal; update the changelog entry the same way.
- [x] 7.7 Check by hand against the isolated hub: Escape with Ctrl and Shift held discards in both modes; a short press while the dictation is not ready shows only the not-ready toast; with «Enviar al terminar» on, Claude Code waiting gets the Enter, a permission dialog of Claude Code and a shell pane get the text without Enter.
  - Same isolated hub as 6.1, restarted with the fix, «Enviar al terminar» on. The kit's state was set by hand on each pane (`@pane_icon`), since the isolated Claude Code runs without the kit's hooks.
  - A pane running `cat`: unmarked → the text once (no Enter); 🤖 → twice (sent); 💬 → once. Over the SSH machine: 🙋 → once; 🔨 → twice.
  - Claude Code marked 🤖 on the local machine: the dictation arrived as a sent message and Claude answered.
  - Shortcut held, then Escape with `ctrlKey` and `shiftKey` set: Escape claimed, nothing sent, in hold mode and in tap mode.
  - Shortcut held 3 s with five repeats of Space after Ctrl was let go: every repeat claimed, the release sent the dictation.
  - Dictation turned off and on (the model loading for 3 s), then a 100 ms press: only «Cargando el modelo de voz…»; once loaded, the same press shows «Mantén pulsado el atajo mientras hablas».
- [x] 7.8 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; run `/opsx:verify` again.
- [x] 7.9 Run `/ka:adversarial-review dictation-auto-send-and-shortcut-mode` again: it applies because the fix changes when the hub sends Enter after a dictation.
  - Findings: HIGH, a permission is on screen a few seconds before the kit marks it, while the pane is still 🔨, so the Enter could accept it; MEDIUM, a 🤖 mark left by a Claude Code that died without `SessionEnd` sends Enter to the shell; LOW, the route's refresh, read and decide have no test; LOW, a failed poll decides on the last tick's state; LOW, stale texts (`Mic.tsx`, the README, a task reference). The owner chose to send only to Claude Code waiting or finished. Fixed in 7.10 to 7.16.
- [x] 7.10 Update the tests of `dictationSubmits` in `server/src/dictation.test.ts` (design D3): it takes the pane's state and command; true only with the setting on, a non-empty text, the command `claude` and the state `claude` or `done`; false for `busy`, and for `claude` with another command. See the new cases fail.
- [x] 7.11 Write tests in `server/src/paste.test.ts` for `typeDictation` with a real `HostMonitor` on the isolated tmux (design D3): a pane running `2.1.999` marked 🤖 gets the Enter; marked 🔨 it does not; marked 🤖 after a first poll and then 💬, it does not; a `cat` pane marked 🤖 does not. See them fail.
- [x] 7.12 Make `dictationSubmits` take the pane (`state`, `command`) and drop `busy`; add `typeDictation(host, pane, text, send)` to `server/src/paste.ts` (poll when `send` is on, no submit when the host's status is not `ok`); make `/api/dictate` use it. Verify 7.10 and 7.11 pass.
- [x] 7.13 Say in the description of «Enviar al terminar» and in the changelog entry that it sends only when Claude Code is waiting, not while it works; fix the comment of `Mic.tsx` and add «Enviar al terminar» to the dictation section of `README.md`.
- [x] 7.14 Check by hand against the isolated hub: Claude Code waiting gets the Enter; a pane marked 🔨 and a shell marked 🤖 get the text without Enter.
  - Isolated hub restarted with the fix, «Enviar al terminar» on, states set by hand with `@pane_icon`.
  - Claude Code marked 🤖: the dictation was sent and Claude answered. Marked 🔨: the text stayed in its prompt, not sent.
  - A `bash` pane marked 🤖 (a mark left behind): the text was typed at the prompt and not run.
  - Seen on the way: after vite hot-reloaded `WindowView.tsx`, the panel showed the window twice, each copy with its own shortcut listener, so a press started and stopped at once. A page reload left one; it is a development hot-reload leftover, not something a built panel does.
- [x] 7.15 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; run `/opsx:verify` again.
- [x] 7.16 Run `/ka:adversarial-review dictation-auto-send-and-shortcut-mode` again: it applies because the fix changes when the hub sends Enter after a dictation.
  - Findings: MEDIUM, the scenario «Sent with Enter» still said «a pane running Claude Code», against «Not sent while Claude Code works»; LOW, `refresh()` may reuse a poll already running (the design said otherwise); LOW, a pane in copy mode swallows the Enter; LOW, the icon lags an interrupted Claude Code and Claude Code's own menus; LOW, no test sees the trailing space or a failed poll; LOW, `as Config` casts in the tests (an existing pattern of the repository, left for a follow-up). Fixed in 7.17 to 7.20; the fix touches no payload, wiring or migration, so the adversarial review does not run again.
- [x] 7.17 Add to the tests of `dictationSubmits` that a pane in copy mode (`inMode`) gets no Enter, and to `server/src/paste.test.ts` that an unsent dictation ends with a space and a sent one does not (the pane writes what it gets to a file), and that a pane in copy mode gets the text without Enter. See the new cases fail.
- [x] 7.18 Make `dictationSubmits` take `inMode` and refuse a pane in copy mode. Verify 7.17 passes.
- [x] 7.19 Say in the description of «Enviar al terminar» and in the README that it follows the pane's icon.
- [x] 7.20 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; run `/opsx:verify` again.
- [x] 7.21 Open the pull request with `/ka:commit --pr`.
- [x] 7.22 Fix round 1 of the review of PR #91: test in `server/src/paste.test.ts` that a dictation to Claude Code waiting gets no Enter when the poll fails (a tmux wrapper that refuses `list-panes` once a flag file exists), and see it fail with the status check removed; remove the doubled blank line left in `server/src/index.ts` where `pasteText` was. The proposal and the design were corrected to describe the conditions of the Enter and how the tests read what the app got.
- [x] 7.23 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; run `/opsx:verify` again.
- [x] 7.24 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.

## 8. Feature catalogue

- [x] 8.1 Run `/ka:update-features dictation-auto-send-and-shortcut-mode` for the new `dictation` capability.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. E2E pipeline

- [x] 9.1 The project has no E2E suite: this step does not apply.

## 10. Human review

- [x] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes PR #91 as good without a manual review (2026-11-30).

## 11. features-check before the archive

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #88 and to remove the worktree.
