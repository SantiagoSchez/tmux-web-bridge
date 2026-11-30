# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/87-boton-abrir-carpeta-en-el-visor-de-archivos` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/files.test.ts` (the `shHost` helper and the folder and file tests); record «tests up to date» or «tests updated/added in this change» for `server/src/files.ts`. No test covers the `/api/files/page` route or `Files.tsx`.
  - `server/src/files.test.ts`: tests up to date for what `files.ts` does today; `revealHostFile` gets its tests in 3.1.

## 3. Open the file manager on the machine

- [x] 3.1 Write failing tests in `server/src/files.test.ts` for `revealHostFile` (design D2), with fake `uname`, `open`, `xdg-open` and `systemctl` on `PATH`: macOS runs `open -R` with the absolute path; Linux takes `DISPLAY` from `systemctl --user show-environment` and runs `xdg-open` on the folder; Linux with no display reports no graphical session; Linux without `xdg-open` reports it missing. See them fail.
- [x] 3.2 Implement `revealHostFile` in `server/src/files.ts`, throwing `FileError` with 409 for `NOGUI` and `NOTOOL`; verify 3.1 passes.
- [x] 3.3 Rename `FilePageRequest` to `FileRef` in `shared/types.ts` and its two users; add `POST /api/files/reveal` in `server/src/index.ts` (design D1), with its doc comment; verify `pnpm --filter server typecheck` passes.
- [x] 3.4 Test the route by hand with `curl` against an isolated hub: 200 for a file, 400 without host or path, 404 for a missing file, 409 on a machine with no graphical session.
  - Done against an isolated hub with a fake macOS host (fake `uname` and `open` on `PATH` over a fake `ssh`): 200 `{"ok":true}`, and `open` received `-R <folder>/src/app con espacio.ts`; 400 «Falta el fichero» without path; 400 «Máquina desconocida» without host and with an unknown host; 404 «No existe en <machine>» for a missing file; 409 «<machine> no tiene una sesión gráfica donde abrir la carpeta» on a Linux host with no display.
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and the server and web typechecks pass; this first commit carries the change's OpenSpec artifacts.

## 4. The button in the viewer

- [x] 4.1 Add «Abrir carpeta» to `FileView` in `web/src/components/Files.tsx` (design D3): after «Abrir aparte» or «Descargar», disabled while its request runs, a toast «Carpeta abierta en <máquina>» on success and an error toast with the hub's message on failure; verify `pnpm --filter web typecheck` passes.
- [x] 4.2 Check by hand against an isolated hub, on a wide and a phone-sized viewport: the button for a text, an HTML, an image and a binary file; the success toast; the error toast for a machine with no graphical session and for a deleted file.
  - Done at 1280×800 on the fake macOS host: «Abrir carpeta» follows «Abrir aparte» for a text file (`src/app con espacio.ts`), an HTML page and an image, and «Descargar» for a binary file; each press showed «Carpeta abierta en <machine>» and `open` received `-R` with that file's path. A file deleted while its viewer was open gave the error toast «No existe en <machine>». At 390×844 on the Linux host with no display, the button wraps to a second row and the error toast reads «<machine> no tiene una sesión gráfica donde abrir la carpeta».
- [x] 4.3 Commit the group with `/ka:commit` once the web typecheck passes.

## 5. Run tests, typecheck and lint

- [x] 5.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and verify they pass.
  - Server tests: 548 pass, 0 fail; both typechecks exit 0.
- [x] 5.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check` exits 0 with the change's two requirements pending for the catalogue step; `ka docs-check` exits 0 with no dead reference.

## 6. Documentation and changelog

- [x] 6.1 Run `/ka:update-docs` for the new endpoint and the renamed type, and add a changelog entry with `/ka:changelog`.
  - `docs/dev-standards/server-standards.md` › Conventions: one line on reaching a Linux desktop from SSH (`systemctl --user show-environment`, detached start). No standards document named `FilePageRequest` or listed the file routes' bodies, so the rename needed no edit. Changelog entry: `added`, scope `web`, Issue 87.
- [x] 6.2 Commit the group with `/ka:commit`.

## 7. Review loop

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No critical issue or warning: 2/2 requirements and 5/5 scenarios covered, D1–D3 followed. One suggestion kept as designed: the script answers one word (D2) instead of tagged lines, since it reports a single state.
- [x] 7.2 The adversarial review does not apply: the change adds an endpoint and renames a request type whose fields stay the same; it touches no message or job payload, no dependency wiring and no migration.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
- [x] 7.5 Fix of review round 1 (R1-02, escalated by the owner): extend the Linux test of `revealHostFile` in `server/src/files.test.ts` so the fake `systemctl` also gives `XAUTHORITY` and `XDG_CURRENT_DESKTOP` and the fake `xdg-open` reports both; see it fail.
- [x] 7.6 Add `XAUTHORITY` and `XDG_CURRENT_DESKTOP` to the variables `revealHostFile` imports (design D2); verify 7.5 passes, then `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 7.7 Run `/opsx:verify` again and commit the fix with `/ka:commit`.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.

## 8. Feature catalogue

- [x] 8.1 Run `/ka:update-features reveal-file-in-file-manager` for the two new `file-viewer` requirements.
- [x] 8.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 8.3 Commit the catalogue with `/ka:commit`.

## 9. E2E pipeline

- [x] 9.1 The project has no E2E suite: this step does not apply.

## 10. Human review

- [x] 10.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes it as good without a manual review (2026-11-30); the check on a real Mac over SSH and a real Linux desktop is left to them.

## 11. features-check before the archive

- [x] 11.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, commit the archive moves with `/ka:commit`, merge with `gh pr merge --squash --match-head-commit <head>`, follow the `deploy` run, then offer to comment on and close Issue #87 and to remove the worktree.
