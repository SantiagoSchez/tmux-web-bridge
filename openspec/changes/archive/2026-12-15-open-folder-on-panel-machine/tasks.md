# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Work in branch `feature/198-abrir-carpeta-en-la-maquina-donde-se-usa-el-panel`, in its own worktree branched from `origin/master` (created when the task was launched); verify with `git branch --show-current`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches and confirm they still describe the intended behaviour: `server/src/files.test.ts` (reveal on the file's machine stays as is), `server/src/kit.test.ts` and `scripts/test-kit-update.sh` (extension on, off and uninstall, which now also cover the helper's registration), `browser-extension/src/logic.test.ts`. Output one line per module: "tests up to date" or "tests updated/added in this change"
  - `server/src/files.test.ts`: tests up to date (reveal on the file's machine does not change)
  - `server/src/kit.test.ts`: tests up to date (the scripts' builders keep their flags)
  - `scripts/test-kit-update.sh`: tests updated/added in this change (group 5: the helper's registration)
  - `browser-extension/src/logic.test.ts`: tests up to date (its guards are tested from `server/src/local-folder.test.ts`, group 3)

## 3. The message contract in shared

- [x] 3.1 Write failing tests in `server/src/local-folder.test.ts` for the guards of `shared/local-folder.ts`: `isPanelToExt` and `isExtToPanel` accept the `hello`, `reveal`, `ready` and `revealed` messages of design D1/D2 and refuse other shapes (a missing `twb` tag, a non-string path, an unknown type); `localRevealResult` narrows the helper's answer and turns anything else into `{ ok: false }` with a Spanish error. See them fail with `pnpm --filter server test`
- [x] 3.2 Add `LocalRevealRequest`, `LocalRevealResult`, `PanelToExt` and `ExtToPanel` to `shared/types.ts` and the guards to `shared/local-folder.ts` (design D8); verify the tests of 3.1 pass and `pnpm --filter server typecheck` passes
- [x] 3.3 Commit the group with `/ka:commit` (it also carries the change's OpenSpec artifacts), once `pnpm --filter server test` passes

## 4. The native messaging helper

- [x] 4.1 Write `scripts/test-native-host.sh` (Linux and macOS, a temporary physical folder, a fake `HOME`, fake `uname`, `open`, `xdg-open` and `setsid` first on `PATH` that record their arguments): it frames each request as Chrome does (32-bit native-order length, then UTF-8 JSON) and checks the framed answer for `ping` (`ok` and the machine's name); a path under the given home found under the fake `HOME`; a path outside the home looked up as is; a missing file answered with an error naming it under `~`, and nothing started; `open -R <file>` with `uname` = `Darwin`; `xdg-open <folder>` otherwise, never on the file; a path and an error with accents framed with the right byte length; a malformed message answered with an error; no `jq` on `PATH` answered with the fixed error. See it fail with no helper
- [x] 4.2 Write `host-kit/twb-native-host.sh` (design D3 to D6: `#!/bin/bash`, `set -u`, one message in and one out, `PATH` extended with the Homebrew prefixes, answers built with `jq -n --arg`, Spanish messages, comments as the kit's scripts have them), executable in git and in the `chmod +x` line of `host-kit/install.sh`; verify `scripts/test-native-host.sh` passes
- [x] 4.3 Add `scripts/test-native-host.sh` to the `host-kit` layer's `paths` and `test` command in `.claude/ka.json`, run `ka sync`, and verify `ka config` lists it and `.claude/rules/ka-mandatory-steps.md` names it in step 4 (`ka sync` also refreshes `docs/dev-standards/ka.md` to the installed plugin's text: keep that, it is generated)
- [x] 4.4 Commit the group with `/ka:commit`, once the `host-kit` test command passes
- [x] 4.5 (Adversarial review R1-01) Add a failing case to `scripts/test-native-host.sh`: a file under a folder of the fake `HOME` with mode `000` (skipped as root, which mode bits do not stop) gives an error that says permission is missing, on Linux and with `FAKE_OS=Darwin` the one that names System Settings › Privacy & Security › Files and Folders, and opens nothing
- [x] 4.6 In `host-kit/twb-native-host.sh`, tell a denied access from a missing file as design D4 says, until 4.5 passes
- [x] 4.7 Commit the fix with `/ka:commit`, once the `host-kit` test command passes

## 5. The kit registers and removes the helper

- [x] 5.1 Extend `scripts/test-kit-update.sh` with failing `expect` lines: with a fake `HOME` that has Chrome's and Brave's profile folders (Linux paths on Linux, `~/Library/Application Support` ones on macOS) and no Chromium or Edge, turning the extension on writes `tmux_web_bridge.host.json` into those two browsers' `NativeMessagingHosts` only, with the clone's helper as `path` and only the extension's origin in `allowed_origins`; a second run reports no change and leaves the files' contents as they were; turning it off removes both; with it on again, the uninstall removes both. See them fail
- [x] 5.2 In `host-kit/install.sh`, write and remove the manifests as design D7 says (compare with `jq -S`, one `say` per change, `same` when unchanged), and list them in its header; in `uninstallScript` of `server/src/kit.ts`, remove the file from every browser folder of D7; verify the `host-kit` test command passes and `pnpm --filter server test` and `pnpm --filter server typecheck` pass
- [x] 5.3 Update «Qué toca el kit» in `README.md` and the «Structure» list of `docs/dev-standards/host-kit-standards.md` with the helper's manifests, and add the helper's case to its «Testing» section; verify `ka docs-check` passes
- [x] 5.4 Commit the group with `/ka:commit`, once the `host-kit` and `server` test commands pass

## 6. The extension links the panel and the helper

- [x] 6.1 Add `nativeMessaging` and `scripting` to `browser-extension/static/manifest.json` and `panel` to the entries of `browser-extension/scripts/build.mjs`; verify `pnpm --filter browser-extension build` leaves `dist/panel.js` and a manifest with both permissions
- [x] 6.2 Write `browser-extension/src/panel.ts`: it answers only messages from its own `window` and origin that `isPanelToExt` accepts, pings the helper through the service worker at start and on `hello`, posts `ready` only when the helper answers, and passes `reveal` on with its `id` (design D1, D2)
- [x] 6.3 In `browser-extension/src/background.ts`, add the `helper` and `reveal` requests to `Request` (`src/types.ts`) and `handle()`, calling `chrome.runtime.sendNativeMessage('tmux_web_bridge.host', …)` and narrowing its answer with `localRevealResult`; refuse a `reveal` whose `sender.origin` is not the saved hub's origin; register `panel.js` for `hubPattern(hubUrl)` on `onInstalled` and when the saved settings change, and unregister it without the hub's permission (design D1)
- [x] 6.4 In `browser-extension/src/options.ts` (and `static/options.html`), add the line that says whether the helper answers, with the text of the spec «The options page says whether the helper answers»; re-export the guards from `src/logic.ts`
- [x] 6.5 Update `browser-extension/README.md` («Instalación», «Cómo funciona», the reload for the new permissions) and the «Stack», «Conventions» and «Common workflows» of `docs/dev-standards/browser-extension-standards.md` (the panel's content script, the helper through the service worker); verify `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck` and `ka docs-check` pass
- [x] 6.6 Commit the group with `/ka:commit`, once the `browser-extension` tests pass

## 7. The panel opens on this computer when it can

- [x] 7.1 Write `web/src/localFolder.ts`: it posts `hello` at load, keeps in a signal whether the extension said `ready` with `reveal: true` and the computer's name, and sends a `reveal` with an `id` that resolves on its `revealed` answer or fails after 10 seconds (design D2); verify `pnpm --filter web typecheck` passes
- [x] 7.2 Change `RevealButton` in `web/src/components/Files.tsx` to take the viewer's whole path (`abs`, or `probeFile` while it is the typed one) and the file machine's `HostInfo.home`, send them to the extension when it is ready, and post to `/api/files/reveal` as today otherwise; the toast says «Carpeta abierta en este ordenador (<nombre>)» or the helper's error; verify `pnpm --filter web typecheck` passes
- [x] 7.3 Add the panel's link with the extension to the «Conventions» of `docs/dev-standards/web-standards.md` (the decision is the extension's `ready`, never a fallback after a press); verify `ka docs-check` passes
- [x] 7.4 Commit the group with `/ka:commit`, once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 8. Check the whole flow in a browser

- [x] 8.1 Build the extension with `TWB_EXTRA_HOSTS` for a local hub, start a hub isolated as `docs/dev-standards/testing-standards.md` says (its own `TMUX_TMPDIR`, a `local` machine with the tmux wrapper), and run a headless Chromium with its own `--user-data-dir` holding the helper's manifest under `NativeMessagingHosts` and a fake `xdg-open` first on `PATH`. Check: the options page says the helper answers; «Abrir carpeta» on a file present under the fake home starts the fake `xdg-open` on its folder and the toast names this computer; a missing file shows the error and starts nothing; with the manifest removed and the panel reloaded, «Abrir carpeta» posts to `/api/files/reveal`; a page of another origin posting a `reveal` gets no answer. Record the outcome under this task
  - at 9db20b6: passed, in Chrome for Testing 156 headless with its own profile and `HOME`, the extension built with `TWB_EXTRA_HOSTS`, the real helper registered in `<profile>/NativeMessagingHosts` and a fake `xdg-open`. Against an isolated hub (own `TMUX_TMPDIR`, a `local` machine with the tmux wrapper and `-f /dev/null`, a fake `HOME`): «Abrir carpeta» on `Dropbox/notas/plan.md` from «Archivos» toasted «Carpeta abierta en este ordenador (…)» and opened `Dropbox/notas` under the browser's home, not the hub's; with the manifest removed and the panel reloaded, the press went to `/api/files/reveal` (the hub answered that the machine has no graphical session). On a page with the real `web/src/localFolder.ts`: `ready` named the computer, a missing file gave «~/trabajo/registro.txt no está en este ordenador» and started nothing, the options said folders open here (and, without the manifest, on the file's machine), and a page of `localhost` (another origin) got no answer and opened nothing.

## 9. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 9.1 Run, and see pass: `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck`, and the `host-kit` test command (`scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh`)
- [x] 9.2 Run the project checks that `ka scope` says apply, and see them pass: `ka features-check`, `ka docs-check`, `pnpm boundaries`

## 10. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 10.1 Run `/ka:update-docs` and check that the standards documents of the layers touched hold what groups 5 to 7 added (the helper, the panel's content script, the panel's link with the extension)
- [x] 10.2 Add a changelog entry with `/ka:changelog` for the user-visible flow: «Abrir carpeta» opens on this computer with the extension and the kit's helper, and the extension needs one reload in `chrome://extensions`
- [x] 10.3 Commit the group with `/ka:commit`, if it changed any file

## 11. Review loop
<!-- ka-step: 6 -->

- [x] 11.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 11.2 Run `/ka:adversarial-review open-folder-on-panel-machine`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its CRITICAL and REQUIRED findings through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`
  - at 2ffba65: round recorded with `--source pre-pr`; no blocker of its own; question R1-01 answered by the owner (the Mac has a `~/Dropbox` link; a denied access must say so), escalated and fixed in 1cab2a3 (tasks 4.5 to 4.7), re-verified with `/opsx:verify`; suggestion R1-02 waits for the evaluator
- [x] 11.3 Open the pull request with `/ka:commit --pr`
- [x] 11.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`
  - round 1 (full) on 23dfead: no blocker, R1-01 resolved; `ka review-rounds gate` passed; R1-02 scored 5 by `ka-evaluator` and listed in the final review comment of PR #202; R1-03 (nitpick) dropped

## 12. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 12.1 Run `/ka:update-features open-folder-on-panel-machine`
- [x] 12.2 Run `ka features-check --strict` and see it exit 0
- [x] 12.3 Commit the catalogue with `/ka:commit`

## 13. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 13.1 The project has no E2E suite: this step does not apply (the flow is checked in a browser in task 8.1)

## 14. Human review
<!-- ka-step: 9 -->

- [x] 14.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 388484b: asked and accepted; `deploy` run 49604804690 deployed the branch on the hub and ended green. The kit update installs the latest release, so the helper reaches the owner's machines only with the release: on the hub the panel keeps the hub fallback until then
- [x] 14.2 Ask the user, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval when a person reviews it
  - at 388484b: the owner reviewed PR #202 and approved it in the chat

## 15. features-check before the archive
<!-- ka-step: 10 -->

- [x] 15.1 Run `ka features-check --strict` as the last task before archiving and see it exit 0

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves with `/ka:commit`.
- Check the pull request's head against `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --match-head-commit <head>`, and confirm it shows merged.
- Run `/ka:harness-feedback`, then the after-merge action `Restore the hub after a branch trial`.
- Offer the issue comment and closing, and the worktree removal with `/ka:git-worktree remove`.
