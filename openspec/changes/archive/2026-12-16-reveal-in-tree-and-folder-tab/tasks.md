# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/206-abrir-carpeta-en-el-arbol-archivos-y-en-la-pestana` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`server/src/files.test.ts` «Abrir carpeta» block, `server/src/local-folder.test.ts`, `scripts/test-native-host.sh`; `web` and `browser-extension/src/panel.ts` have none) and confirm they still describe the intended behaviour; output one line per module saying «tests up to date» or «tests updated/added in this change»

## 3. Hub: reveal a folder and open it

- [x] 3.1 Write failing tests in `server/src/files.test.ts` for `revealHostFile` with `{ open: true }` on a folder: macOS runs `open <folder>` (no `-R`), Linux runs `xdg-open <folder>` itself in the graphical session; and that without `open` a folder shows as a file does (`open -R <folder>`, `xdg-open <parent>`); see them fail
- [x] 3.2 Add the `open` option to `revealHostFile` (`server/src/files.ts`) and verify the tests of 3.1 pass
- [x] 3.3 Add `FileReveal` (`FileRef & { open?: boolean }`) to `shared/types.ts` and make `POST /api/files/reveal` (`server/src/index.ts`) take a folder: on a `FileError` with `dir` from `locateFile`, reveal that whole path, passing `open` only for a folder and only when the body's `open` is `true`; verify with `pnpm --filter server typecheck`
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` passes (this first commit also carries the change's OpenSpec artifacts)

## 4. Helper and extension: carry `open` to the panel's computer

- [x] 4.1 Write failing tests: in `server/src/local-folder.test.ts`, `isPanelToExt` accepts a reveal with `open: true` or `false` and refuses one with a non-boolean `open`; in `scripts/test-native-host.sh`, a reveal of a folder with `open: true` runs `open <folder>` on macOS and `xdg-open <folder>` on Linux, a file with `open: true` still shows in its folder, and a folder without `open` keeps `open -R` / the parent; see them fail
- [x] 4.2 Add `open?: boolean` to `LocalRevealRequest` (`shared/types.ts`) and to `isPanelToExt` (`shared/local-folder.ts`); verify the `local-folder` tests pass
- [x] 4.3 Make `host-kit/twb-native-host.sh` open the folder itself when the message carries `"open": true` and the path is a folder, and update its header comment; verify `scripts/test-native-host.sh` passes
- [x] 4.4 Make `browser-extension/src/panel.ts` forward `open` in the request it rebuilds; verify `pnpm --filter browser-extension typecheck` and `pnpm --filter browser-extension test` pass
- [x] 4.5 Audit every producer and consumer of the changed payloads, the panel's `PanelToExt` reveal message with `LocalRevealRequest` and the body `FileReveal` of `POST /api/files/reveal`, and confirm each was updated: list them with `grep` over `web/`, `browser-extension/`, `server/`, `shared/` and `host-kit/`
  - Producers: `web/src/reveal.ts` (`FileReveal` to `/api/files/reveal`, and `revealHere` with `open`), `web/src/localFolder.ts` (posts the `PanelToExt` reveal); `revealEntry` is called by `Files.tsx`, `ProjectTree.tsx` and `Explorer.tsx`. All carry `open` only from the explorer tab.
  - Consumers: `server/src/index.ts` (route reads `open === true`, passes it to `revealHostFile`), `shared/local-folder.ts` (`isPanelToExt` checks `open` is a boolean), `browser-extension/src/panel.ts` (rebuilds the request with `open`), `browser-extension/src/background.ts` (spreads `msg.req` to the helper), `host-kit/twb-native-host.sh` (reads `.open == true`). All updated; the stream deck plugin and scripts send neither payload.
- [x] 4.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter browser-extension test` and `scripts/test-native-host.sh` pass

## 5. Panel: one reveal for the viewer, the tree and the explorer tab

- [x] 5.1 Create `web/src/reveal.ts` with `revealEntry(origin, path, { open?, whole? })` as design D3 says (computer from `localFolders`, whole path from `whole`, an absolute path, or the hub's probe with the `dir` of its refusal for a folder; the confirmation text), and make the viewer's `RevealButton` (`web/src/components/Files.tsx`) call it; verify `pnpm --filter web typecheck` passes
- [x] 5.2 Add `IconReveal` to `web/src/components/icons.tsx` (24 px grid, `currentColor`, `aria-hidden`)
- [x] 5.3 Add the reveal button to the tree's folder and file rows in `web/src/components/ProjectTree.tsx` (file rows wrapped in `.ptree-file`, the buttons siblings), with `aria-label` and `title` «Mostrar <nombre> en su carpeta», disabled while in flight, and the toast of its result; style `.ptree-file` and `.ptree-reveal` in `web/src/styles.css` as design D4 says (hidden unless `(hover: hover) and (pointer: fine)`, shown on row hover or focus); verify `pnpm --filter web typecheck` passes
- [x] 5.4 Add «Abrir carpeta» to the explorer tab's `TabPage` actions in `web/src/components/Explorer.tsx`, with `open: true` on `x.at.path`, disabled until the listing arrives and while in flight; verify `pnpm --filter web typecheck` passes
- [x] 5.5 Check by hand in a browser against a hub isolated as the testing standards say (own `TMUX_TMPDIR`, wrapper unsetting `TMUX`, `-f /dev/null`) with a fake `xdg-open` and a fake graphical session for the `local` machine: hover a file row and a folder row on a wide viewport and press the button (the fake records the parent folder), press «Abrir carpeta» in an explorer tab (it records the folder itself), the viewer's «Abrir carpeta» still records the file's folder, and on a phone-sized touch viewport no tree row shows the button while the explorer tab's button shows
- [x] 5.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 6. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
- [x] 6.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 6.3 Run `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`, and verify both pass
- [x] 6.4 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh`, and verify it passes
- [x] 6.5 Run `ka scope`, then `ka features-check`, `ka docs-check` and `pnpm boundaries` where they apply, and verify each passes or record it as not applicable

## 7. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 7.1 Update the standards with `/ka:update-docs`: the «Abrir carpeta» convention of `docs/dev-standards/web-standards.md` (the tree and the explorer tab go through `revealEntry` of `web/src/reveal.ts`; the tree's button only with a hovering fine pointer), the `test-native-host.sh` line of `docs/dev-standards/host-kit-standards.md` (the `open` case), and `browser-extension/README.md` «Abrir carpeta» en este ordenador (the tree and the explorer tab too); verify `ka docs-check` passes
- [x] 7.2 Add a changelog entry with `/ka:changelog` (es-ES: the tree's button, the explorer tab's button, and that an older helper or extension opens the folder above until it updates), and verify the entry file exists under `changelogs/unreleased/`
- [x] 7.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes

## 8. Review loop

<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 8.2 Run `/ka:adversarial-review reveal-in-tree-and-folder-tab`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, triage its suggestions, and fix its blockers through the artifacts
- [x] 8.3 Fix R1-01 and R1-02 test-first: in `server/src/files.test.ts`, real temporary folders for the `open` cases, a file with `open: true` still shown in its folder (`open -R`, the parent), and on macOS a folder named `Shop.xcodeproj` with `open: true` shown with `open -R`; in `scripts/test-native-host.sh`, that package case on macOS and a folder with a dot opened itself on Linux; see them fail
- [x] 8.4 Move the open-only-a-folder rule into `revealHostFile`'s script (`[ -d "$p" ]`, and on macOS no name with an extension, design D2 and D6), make the route pass the body's `open` as is, and add the package rule to `host-kit/twb-native-host.sh`; verify the tests of 8.3, `pnpm --filter server test`, `pnpm --filter server typecheck` and `scripts/test-native-host.sh` pass
- [x] 8.5 Update the comments of `web/src/localFolder.ts` (R1-04: `revealHere` opens a file's or a folder's folder, or the folder itself, for the viewer, the tree and the explorer tab), the helper's line of `docs/dev-standards/host-kit-standards.md` and the «Abrir carpeta» convention of `docs/dev-standards/web-standards.md` for the package rule; verify `ka docs-check` passes
- [x] 8.6 Re-verify with `/opsx:verify`, then commit the fix with `/ka:commit` once `pnpm --filter server test` passes
- [x] 8.7 Open the pull request with `/ka:commit --pr`
- [x] 8.8 Fix R2-01 and R2-03 in the tests: the test of a folder revealed without `open` in `server/src/files.test.ts` uses the real `docs` folder of `revealPlace()`, and a hidden folder (`.config`) with `open: true` on macOS is opened itself, in `server/src/files.test.ts` and in `scripts/test-native-host.sh`; see each fail against the code mutated for it (the folder opened without `open`, the `.*) ;;` branch deleted), then pass against the real code
- [x] 8.9 Re-verify with `/opsx:verify`, then commit the fix with `/ka:commit` once `pnpm --filter server test` and `scripts/test-native-host.sh` pass
- [x] 8.10 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered

## 9. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features reveal-in-tree-and-folder-tab` to write the two new requirements into `docs/FEATURES.md`
- [x] 9.2 Run `ka features-check --strict` and verify it exits 0
- [x] 9.3 Commit the catalogue with `/ka:commit`

## 10. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite; this step does not apply. Recorded: no E2E suite exists (`ka scope` reports none), nothing to run

## 11. Human review

<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 4f5fe26: deployed on the hub on the owner's yes (deploy run 49780315735, success); before the trial the hub ran v1.45.0
- [x] 11.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here; wait for the approval or the owner taking it as good
  - The owner tried the branch on the hub and approved it: «Ya lo he probado, funciona bien»

## 12. features-check before the archive

<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before archiving, and verify it exits 0

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, then merge it with `gh pr merge <n> --squash --delete-branch --match-head-commit <commit>`.
- Run `/ka:harness-feedback` and the post-merge action «Restore the hub after a branch trial», then offer the Issue #206 comment and the worktree removal.
