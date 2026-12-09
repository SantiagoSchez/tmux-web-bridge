# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/176-la-app-instalada-en-android-sigue-mostrando` from `master` in its own worktree with `/ka:git-worktree create` (the issue's slug cut to fit 64 characters); verify with `git branch --show-current` in the worktree.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Look for tests of the static serving in `server/src/index.ts` (route handlers have no tests, per the server standards) and of `web/src/main.tsx` and `web/src/ws.ts` (`web` has no test runner); write one line per module saying "tests up to date" or "tests updated/added in this change". `server/src/web-cache.test.ts` and `server/src/panel-build.test.ts` are new in this change (groups 3 and 4).
  - `server/src/index.ts` (static serving): no tests, as the server standards say of route handlers; the cache policy moves to `web-cache.ts`, tested in `server/src/web-cache.test.ts` (tests added in this change), and the boot smoke test of 3.3 checks the headers.
  - `web/src/main.tsx`, `web/src/ws.ts`: no tests exist (`web` has no test runner); the rules live in `shared/panel-build.ts`, tested in `server/src/panel-build.test.ts` (tests added in this change), and 5.2 checks the panel by hand.
- [x] 2.2 Trace the bug before the fix changes its line: run `ka review-rounds escape --path server/src/index.ts --line 1805 --reason "the panel's shell is served with no-cache, which Chrome reuses without revalidating when it restores a page"`, on the `else res.header('Cache-Control', 'no-cache')` line; verify `review.json` of the change records the escape.
  - Recorded as `E01`: the line comes from the initial commit `0a3de0e`, with no earlier pull request.
- [x] 2.3 Write the question a reviewer would have needed into the standards of the layer with `/ka:update-docs`: in `server-standards.md`, what `Cache-Control` a new file the hub serves gets and whether a browser may bring back a copy the hub no longer serves (the shell is `no-store`, hashed files `immutable`); when the section already asks it, name the section and change nothing.
  - The section did not ask it: a convention added under «Conventions» of `server-standards.md` (what a browser may keep of `web/dist`, decided by `webCacheControl`).

## 3. Hub: the cache headers of the panel's files

- [x] 3.1 Write `server/src/web-cache.test.ts` first, failing: `webCacheControl` gives `no-store` for `index.html`, `sw.js` and `manifest.webmanifest`, `public, max-age=31536000, immutable` for `assets/index-1a2b3c.js` and `assets/index-1a2b3c.css`, and `no-cache` for `icons/icon-192.png` and a font under `fonts/`; it takes the path relative to `web/dist`, with either separator. Run `pnpm --filter server test` and see it fail because the module is missing.
- [x] 3.2 Implement `server/src/web-cache.ts` (design D1) with its JSDoc and a module comment, and make `setHeaders` in `server/src/index.ts` call it with the file's path relative to `webDist`; `pnpm --filter server test` passes. See it fail for the right reason by turning the shell's `no-store` back into `no-cache`, then restore it.
- [x] 3.3 Boot smoke test: build the panel and the hub (`pnpm --filter web build`, `pnpm --filter server build`), start `node server/dist/index.js` with a temporary `TMUX_WEB_CONFIG` (a free loopback port, a temporary `dataDir`, no machines), `TMUX` and `TMUX_PANE` unset and its own `TMUX_TMPDIR`; wait for the line «tmux-web-bridge escuchando en …», check with `curl -sI` that `/` and `/sw.js` answer `no-store`, an `/assets/` file `immutable` and `/icons/icon-192.png` `no-cache`; stop it and record the result here.
  - At the tip of group 3: the hub logged «tmux-web-bridge escuchando en http://127.0.0.1:<port> (0 máquinas, …)»; `/`, `/index.html`, `/sw.js` and `/manifest.webmanifest` answered `no-store`, `/assets/index-zDUU9nQB.js` `public, max-age=31536000, immutable`, `/icons/icon-192.png` and `/fonts/OFL.txt` `no-cache`; stopped.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; the commit also carries the change's OpenSpec artifacts.

## 4. Shared: what a build is and when to reload

- [x] 4.1 Write `server/src/panel-build.test.ts` first, failing, with shells shaped like Vite's output (design D2, D3): `builtFiles` returns the `/assets/` paths of `src` and `href` (the module script, the stylesheet, a `modulepreload`), ignores other paths (`/manifest.webmanifest`, `/icons/…`) and returns nothing for the dev server's page (`/src/main.tsx`); `otherBuild` is false for the same set in another order, true when the entry script or only the stylesheet changes, and false when the served set is empty; `buildKey` is the same for the same set in any order; `reloadFor` gives the served key once and null when the tab already reloaded for it, for the same build or an unknown one, and a new key for a later build; `reloadWhen` gives `'when-saved'` with unsaved tabs whatever the rest, `'now'` on the first connection or when hidden, and `'when-hidden'` otherwise. Run `pnpm --filter server test` and see it fail.
- [x] 4.2 Implement `shared/panel-build.ts` (plain TypeScript, no DOM), with JSDoc; `pnpm --filter server test` passes. See each rule fail by breaking it once (an empty served set counted as another build, unsaved tabs ignored), then restore it.
  - Broken one at a time: an empty served set counted (tests 5 and 7 fail), unsaved tabs ignored (8), the loop guard removed (7), a hidden page ignored (9); restored, 10 pass.
- [x] 4.3 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Panel: the check and the reload

- [x] 5.1 Write `web/src/panelBuild.ts` (design D4, D5): the own build from `document.documentElement.outerHTML` at import; an `effect` on `wsStatus` that, on each `'open'`, fetches `/` with `cache: 'no-store'` and a timeout and, when `otherBuild` says so and `sessionStorage` (`tmux-web-bridge:reloaded-for`, in `try`/`catch`) does not hold the served key, acts on `reloadWhen`; a pending reload run by `visibilitychange` to hidden and by an `effect` on `editedTabs`; the key written before `location.reload()`. Import it in `web/src/main.tsx` before `render`. `pnpm --filter web typecheck` passes.
- [x] 5.2 Check by hand in a browser against the hub of 3.3 (isolated as there): load the panel, then rebuild the panel with a visible change and restart the hub. With the page in front it does not reload; switching to another tab and back shows the new build. With a file tab holding unsaved changes it does not reload until the change is saved and the page next goes to the background. A page loaded from the old build (an old `index.html` served once by hand) reloads at once on its first connection, and only once if the hub keeps serving the old page. The Vite dev server (`pnpm --filter web dev`) never reloads. Record the results here.
  - Isolated hub (own data, `HOME`, a tmux server on a scratch socket with `-f /dev/null`, one local machine) and headless Chrome through agent-browser; headless keeps every tab visible, so the background is stood in for by redefining `document.visibilityState` and dispatching `visibilitychange`. A page marker (`window.__mark`) and the navigation type tell a reload.
  - Same build: no reload after the first connection.
  - Hub restarted with a new build, page in front: no reload; sent to the background: reloaded onto the new build (`reload`, the new assets, the key in `sessionStorage`).
  - Page in the background when the hub restarted with a new build: reloaded at once.
  - `notas.txt` edited and not saved (tab «notas.txt ●»), new build, page sent to the background: no reload. Brought back to front and saved: no reload; sent to the background again: reloaded onto the new build.
  - The old build's page served as `old.html` beside its assets, the hub serving a newer one: reloaded at once on its first connection, came back old (the same copy), and did not reload again.
  - Vite dev server against the hub: its page names no built file; no reload on connecting, on the hub's restart or in the background.
  - Test hub, Vite and tmux server stopped; the temporary style changes reverted.
- [x] 5.3 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass.

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 server: `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 6.2 web: `pnpm --filter web typecheck` passes.
- [x] 6.3 Project checks from `ka scope`: `ka features-check`, `ka docs-check` and `pnpm boundaries` pass (the branch changes `server/**`, `web/**` and `shared/**`).
  - At `f79ac9d`: server 1080 tests pass, both typechecks clean; `ka features-check` passes with the 4 `panel-build` sections pending for step 7; `ka docs-check` finds no dead reference; `pnpm boundaries` finds no violation (272 modules), with dependency-cruiser's warning that it does not support TypeScript 7.0, which predates this change.

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: `web-standards.md` (the PWA line: the shell is never cached and the panel reloads itself onto the hub's build through `web/src/panelBuild.ts`; `panel-build.ts` among the shared modules tested from `server`) and `server-standards.md` (the cache policy of the static panel in `web-cache.ts`); verify with `ka docs-check`.
- [x] 7.2 Add the changelog entry with `/ka:changelog`: the installed app no longer stays on an old build after an update, and a phone that already shows an old build needs one clear of Chrome's cached files (Chrome › Ajustes › Privacidad y seguridad › Borrar datos de navegación › Archivos e imágenes almacenados en caché).
- [x] 7.3 Commit the group with `/ka:commit`.

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 8.1.1 Fix «a pending reload outlives the hub going back to the panel's build»: the scenario «The hub goes back to the panel's build before the reload» in the `panel-build` delta and its sentence in design D4; `check` in `web/src/panelBuild.ts` drops the pending reload when the served page names built files but gives no build to reload for. Checked against the isolated hub: page in front, new build (reload waits), build undone, page to the background: no reload; the same run without the fix reloaded. `pnpm --filter web typecheck` passes.
- [x] 8.2 Run `/ka:adversarial-review stale-panel-reload`: it applies because the change has a spec delta. Record its block with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
- [x] 8.2.1 Fix R1-01 (the loop guard requirement, design D5): in `server/src/panel-build.test.ts` first, the case B, A, B (a tab that reloaded for B reloads for A, the hub's earlier build, and then for B again) and the test renamed to say «not again for the build it last reloaded for»; then `reloadFor`'s JSDoc in `shared/panel-build.ts`, the module comment of `web/src/panelBuild.ts` and the `panel-build.ts` line of `web-standards.md` say the same. `pnpm --filter server test` passes.
  - The B, A, B case passed before any change: the code already did it, and only the texts promised more.
- [x] 8.2.2 Fix R1-02 (the requirement «The panel waits for what the owner would lose», design D6): first `server/src/panel-build.test.ts` with `reloadWhen`'s field renamed to `unsaved`, failing until `shared/panel-build.ts` takes it; then `web/src/panelBuild.ts` computes `unsaved` from `editedTabs`, `dialog`, `sheet`, `taskLayer` and the focused text field (not `.composer-input`, `.term-input` or `.xterm-helper-textarea`), and settles on their changes and on `focusout`. `pnpm --filter server test` and `pnpm --filter web typecheck` pass.
- [x] 8.2.3 Check by hand against the isolated hub, as in 5.2: with «Programar mensaje» open and text typed, a new build and the page sent to the background do not reload, and closing the dialog then sending the page to the background reloads; with the focus in a scratchpad note, no reload; with the focus in the composer (or no field), it reloads; a tab that reloaded for build B reloads for the earlier build A when the hub goes back to it. Record the results here.
  - Isolated hub and headless Chrome as in 5.2, alternating builds A and B. «Programar mensaje» open with «un mensaje a medias» in its prompt, hub on another build, page to the background: no reload and the text kept. Dialog closed (Escape), page to the background: reloaded onto A, the build before the one the tab had reloaded for (the B, A case of R1-01).
  - Focus in a scratchpad note with text typed, hub on another build, page to the background: no reload.
  - Focus in a field with the composer's class (`.composer-input`, created by hand: no Claude Code runs on the test machine), page to the background: reloaded.
  - Two false starts, recorded so they are not read as failures: a stray click on «Ajustes» closed the dialog in the first run, and a click on «Cancelar» did not reach the button (out of view in headless), so the dialog stayed open and correctly held the reload.
- [x] 8.2.4 Run `/opsx:verify` and commit the fix with `/ka:commit`.
- [x] 8.3 Open the pull request with `/ka:commit --pr`.
- [x] 8.4 Run `/ka:review-pr` in rounds, recording each with `ka review-rounds record <file> --pr <number>`, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

- [x] 8.4.1 Fix R2-01 (the requirement «The panel waits for what the owner would lose», design D6): `web/src/upload.ts` exports `uploading` (files on their way, counted around each request) and `pickingFiles` (set by `AttachButton` when it opens the picker, cleared on `change`, `cancel` or the page back in front); `unsavedWork` in `web/src/panelBuild.ts` also reads `dictating`, `uploading` and `pickingFiles`. `pnpm --filter web typecheck` passes.
- [x] 8.4.2 Check by hand against the isolated hub, as in 8.2.3: with `dictating`, `uploading` or `pickingFiles` set, a new build and the page to the background do not reload; cleared, the page reloads when it next goes to the background; a file picked through 📎 is uploaded with the reload pending. Record the results here.
  - Upload: `fetch` of `/api/upload` held 8 s in the page, a picture pasted into the window, hub on another build, page to the background: no reload while the upload was on its way; once it ended, with the page still in the background, reloaded onto the new build, and the file had reached the pane's machine.
  - File picker: a process named `claude` in the test pane to show 📎. Headless Chrome cancels a file picker at once (its `cancel` event fires, logged), so the input's `click()` was stubbed to leave the picker «open», as on a phone. 📎 tapped, hub on another build, page to the background: no reload. Back in front and a file picked (`change`): the file was uploaded and the reload stayed pending; page to the background again: reloaded.
  - Dictation was not checked by hand: it needs a microphone. `dictating` holds the reload through the same `unsavedWork` read as `uploading` and `pickingFiles`.
- [x] 8.4.3 Reword the changelog entry with `/ka:changelog` so it names what holds the reload (R2's nitpick), run `/opsx:verify` and commit with `/ka:commit`.

- [x] 8.4.4 Fix R2-01 of round 2 (scenario «Picking files on a phone», design D6): in `AttachButton`'s `onChange`, clear `pickingFiles` after `uploadFiles` has counted the files; fix the comment broken mid-sentence above the `unsavedWork` effect in `web/src/panelBuild.ts` (the round's nitpick). `pnpm --filter web typecheck` passes.
- [x] 8.4.5 Check by hand as in 8.4.2, with the file picked (`change`) while the page is still in the background: no reload while the upload is on its way, the file reaches the pane, then the reload. Record the results here.
  - Same setup as 8.4.2 (picker kept «open», uploads held 8 s, a `claude`-named process for 📎). 📎 tapped, hub on another build, page to the background: no reload. File picked with the page still in the background: no reload while the upload was on its way; once it ended, still in the background, reloaded onto the new build, and the file had reached the pane's machine. The reviewer reproduced the failure of the previous order with the same signals library.
- [x] 8.4.6 Run `/opsx:verify` and commit with `/ka:commit`.

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features stale-panel-reload` to write the sections of the new `panel-build` capability in `docs/FEATURES.md`.
- [x] 9.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 9.3 Commit the catalogue with `/ka:commit`.

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite; this step does not apply.

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 0671d16: deployed on the hub on the owner's yes (deploy run 48357838388, success); the hub ran v1.42.0 before the trial.
- [x] 11.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or record that the owner takes it as good.
  - The owner reviewed it on the hub trial and approved it (2026-12-09).

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check that the pull request's head is the last commit pushed, merge with `gh pr merge <n> --squash --match-head-commit <commit>`, and check its state on GitHub.
- Run the post-merge action «Restore the hub after a branch trial», then offer the comment and closing of Issue #176 and the removal of the worktree.
