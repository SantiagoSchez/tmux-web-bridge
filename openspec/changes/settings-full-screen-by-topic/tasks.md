# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/188-ajustes-a-pantalla-completa-en-el-movil` (the issue's slug shortened to fit 64 characters) from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec delta and the design, and write one line per module: «tests up to date» or «tests updated/added in this change». Expected: `web/src/updates.ts` (`newer`) and the settings components have no test; `server/src/versions.test.ts` and `server/src/settings-sections.test.ts` are new in group 3; the specs whose settings move (`window-title`, `account-auto-switch`, `claude-accounts`, `machine-stats`, `status-api`) have hub-side tests that name no settings path.
  - `web/src/updates.ts` (`newer`): no test anywhere (the hub compares no versions: `server/src/updates.ts` leaves it to the panel); tests added in this change (`server/src/versions.test.ts`, group 3).
  - `web/src/components/Settings.tsx`, `Sheet.tsx` and the section components: `web` has no test runner; the sections and their values get `server/src/settings-sections.test.ts` (group 3), the rest is checked by hand (4.5, 5.6).
  - `server/src/updates.test.ts`, `settings.test.ts`, `rotation.test.ts`, `accounts.test.ts`, `status.test.ts`, `bearer-token.test.ts`, `machine-stats.test.ts`: tests up to date (they test what the hub keeps and decides, which this change does not touch; `accounts.test.ts` names Ajustes › Máquinas only in a comment about adding a machine, which stays).

## 3. The sections and their row values in `shared/`
<!-- Tests first: each test is seen failing before the code it guards. -->

- [x] 3.1 Write `server/src/versions.test.ts` for `newer(a, b)` (D1): a higher major, minor or patch is newer; the same version and a lower one are not; a missing part counts as 0 (`1.2` against `1.2.0`). See it fail (no module yet).
- [x] 3.2 Move `newer` from `web/src/updates.ts` to `shared/versions.ts` and import it from there in `web/src/updates.ts`, `web/src/components/Extension.tsx` and `web/src/components/Settings.tsx` (`findReferences` first); verify `versions.test.ts` passes and `pnpm --filter web typecheck` is clean.
  - Seen failing: with the comparison flipped, the three tests fail; restored, they pass. `newer` had no test before.
- [x] 3.3 Write `server/src/settings-sections.test.ts`, one test per behaviour of the requirements «The sections come in blocks by topic» and «Each row shows its icon and a short value»: without a password login `settingsBlocks` has no «Cuenta» and no block is left empty; with one, «Cuenta» is the last section; `sectionValue` gives «Oscuro», «Claro» or «Sistema» for «Apariencia», the machine count for «Máquinas», «Activado» or «Desactivado» for «Dictado», the version for «Acerca de twb», «Nueva: 1.43.0» when the latest release is newer, the version when the latest is the same or older, and null for a section with no value. See them fail.
- [x] 3.4 Implement `shared/settings-sections.ts` (`SettingsSectionId`, `SETTINGS_BLOCKS`, `settingsBlocks`, `sectionValue`) as D1 says, and make `SettingsTab` in `web/src/state.ts` that type (`device` becomes `appearance`; `claude` and `about` added); verify the tests pass.
  - Seen failing: first for the missing module, then with the «Cuenta» filter removed (the no-password test fails) and with the newer-release check removed (the about test fails); restored, the 7 tests pass. `Settings.tsx` takes the `appearance` id for now; groups 4 and 5 rewrite it.
- [x] 3.5 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; commit the group with `/ka:commit` (this first commit carries the change's OpenSpec artifacts).
  - Both typechecks clean; `pnpm --filter server test`: 1019 pass, 0 fail.

## 4. The full-screen settings on the phone

- [x] 4.1 Add the `screen` prop to `Sheet` (`web/src/components/Sheet.tsx`) as D2 says: on a phone, no `sheet-top`, no drag, the sheet fills the viewport with the safe areas as padding; on a computer, no change. Styles in `web/src/styles.css`, with the `.tasks-layout` copy the web standards ask for each new sheet rule of a layout class.
- [x] 4.2 Add one `Icon…` per section to `web/src/components/icons.tsx` (24 px grid, `currentColor`, `aria-hidden`) and a round close icon and back arrow if none fits.
- [x] 4.3 Write `ScreenPage` (D4) in `web/src/components/Settings.tsx`: the top bar with its round button and small title, the large title and the scrolling body, with the `IntersectionObserver` that shows the small title once the large one is under the bar.
- [x] 4.4 Rewrite the phone branch of `Settings` (D3): the list page always mounted, built from `settingsBlocks`, each row a button with its icon, name and `sectionValue` (facts from `prefs`, `machinesInfo`, `hubSettings` and `updateInfo`), the block titles, and with a password login the red row «Cerrar sesión» (D7); over it the section page that slides in, the local `shown` state that keeps it for the slide out, the list `inert` while covered, no slide under `prefers-reduced-motion: reduce`, and the `Sheet`'s `onClose` going back to the list from a section and closing from the list.
- [x] 4.5 Check in a browser at a phone-sized viewport against an isolated hub (own `TMUX_TMPDIR`, `TMUX` and `TMUX_PANE` unset, a `local` machine whose tmux runs with `-f /dev/null`, a temporary `dataDir`, password login): the scenarios of «The settings fill the phone's screen», «A section opens as a page of its own on the phone», «Back leaves a section before it closes the settings» (back button, Escape and the history's back), «Each row shows its icon and a short value» and «Logging out from the settings asks first»; record the outcome here.
  - With `agent-browser` at 390×844 against an isolated hub (own `TMUX_TMPDIR` and socket, tmux with `-f /dev/null`, `TMUX` and `TMUX_PANE` unset, a fake `ssh` that always refuses, password login, the panel built and served by that hub). «Ajustes» covers 390×844 with no grip; the list shows its four blocks, «Conectores» titled, values «Oscuro», «3», «Desactivado» and «1.42.2», and the red «Cerrar sesión». Scrolled down, «Ajustes» shows in the bar. «Máquinas» slides in (`page-in`, 90 px from its place at 60 ms) with the focus on «Volver a Ajustes»; Escape slides it out (`leaving`) and leaves «Ajustes» open. The browser's back from a section shows the list still scrolled, the focus on the «Máquinas» row; a second back closes «Ajustes». «Cerrar sesión» asks «¿Cerrar sesión en este dispositivo?»: «Cancelar» keeps «Ajustes» open, confirming shows the login screen. With reduced motion, no animation and the page leaves at once. The values «Claro» and «Nueva: …» are checked in 5.6 and by `settings-sections.test.ts`.
- [x] 4.6 Run `pnpm --filter web typecheck` and `pnpm --filter server test`; commit the group with `/ka:commit`.
  - Typecheck clean; `pnpm --filter server test`: 1019 pass, 0 fail. «Claude Code» and «Acerca de twb» are still empty pages in this commit: group 5 fills them.

## 5. The sections by topic, as cards, on both layouts

- [ ] 5.1 Split the section components as D6 says: `AppearanceSettings` and `NotificationSettings` out of `DeviceSettings`; `MachineSettings` with `MachinesList` and `HubConnection` only; a new `ClaudeCodeSettings` with `AccountRotationSettings`, «Límites en la status line» and «Título de las ventanas a partir del primer prompt»; a new `AboutSettings` with the hub's version (and its branch, when it runs one) and «Buscar actualizaciones»; `MachineWideSettings` removed. Each setting's JSX, texts and messages to the hub moved as they are.
- [ ] 5.2 Add `ScopeLabel` (D5) and use it in place of every `settings-scope` paragraph: two labels in «Apariencia» and «Notificaciones», one line at the top of a section whose settings all apply to every device («Claude Code», «Dictado», «Acerca de twb», and those that had one).
- [ ] 5.3 Turn `.setting` into a card in `web/src/styles.css` (D5) on both layouts, and adjust the blocks of other sections that are not `.setting` where they look out of place on the new background.
- [ ] 5.4 Rewrite the computer branch of `Settings`: the column of sections in the same blocks and order, with their icons and block titles, «Apariencia» shown first, and with a password login a red «Cerrar sesión» at the column's foot (D7).
- [ ] 5.5 Check that `openFolderSettings` («Nuevo espacio») and «Cambiarlo en Atajos» (`DictationSettings`) open their page with the list under it.
- [ ] 5.6 Check every section by hand against the isolated hub of 4.5, at a phone-sized and a wide viewport, in the dark and the light theme: the scenarios of «Each section's settings are in that section», «A page splits this device's settings from every device's», «Each setting is a card», «A way into a section opens its page» and «The settings on a computer keep the sections at the side»; a machine's form, the folders, the keybar's editor and an automation's form; a dialog over the settings (a machine's removal). Record the outcome here, then stop the hub and its tmux and remove the temporary folder.
- [ ] 5.7 Run `pnpm --filter web typecheck` and `pnpm --filter server test`; commit the group with `/ka:commit`.

## 6. Every text that names a moved setting

- [ ] 6.1 Update the code comments that name a moved path (`grep -rn "Ajustes › Máquinas\|Ajustes › Este\|Ajustes › Dispositivo\|Ajustes › Estado"` over `web/src`, `server/src` and `shared`): the account switch to «Ajustes › Claude Code», the list view to «Ajustes › Apariencia»; the ones about adding or editing machines stay.
- [ ] 6.2 Run `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; commit the group with `/ka:commit`.

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 7.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
- [ ] 7.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.

## 8. Documentation and changelog
<!-- ka-step: 5 -->

- [ ] 8.1 Run `/ka:update-docs`: `docs/dev-standards/web-standards.md` («A new Settings section»: its id, block and label in `shared/settings-sections.ts`, its icon in `icons.tsx` and its component in `Settings.tsx`; «A new per-device preference»: the control goes in the section of its topic; settings are `.setting` cards under a `ScopeLabel`; `Sheet`'s `screen` mode in «Structure»), and `README.md` (⚙️ «Ajustes › Dispositivo › Notificaciones» and «Enviar prueba» become «Ajustes › Notificaciones»; «Añadir una cuenta de Claude» in «Ajustes › Claude Code»; «Ajustes › Estado» becomes «Ajustes › Ruta de estado»; the status line's limits in «Ajustes › Claude Code»; the update check in «Ajustes › Acerca de twb»).
- [ ] 8.2 Add the changelog entry with `/ka:changelog` (a flow visible to the user), referring to Issue #188.
- [ ] 8.3 Commit the group with `/ka:commit` once `ka docs-check` passes.

## 9. Review loop
<!-- ka-step: 6 -->

- [ ] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [ ] 9.2 Run `/ka:adversarial-review settings-full-screen-by-topic`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
- [ ] 9.3 Open the pull request with `/ka:commit --pr`.
- [ ] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 10. Feature catalogue
<!-- ka-step: 7 -->

- [ ] 10.1 Run `/ka:update-features settings-full-screen-by-topic`: the new `settings-screen` capability, and the sections of `window-title`, `account-auto-switch`, `claude-accounts`, `machine-stats` and `status-api` whose requirements changed or were renamed.
- [ ] 10.2 Run `ka features-check --strict`; verify the exit code is 0.
- [ ] 10.3 Commit it with `/ka:commit`.

## 11. E2E pipeline
<!-- ka-step: 8 -->

- [ ] 11.1 The project has no E2E suite; this step does not apply.

## 12. Human review
<!-- ka-step: 9 -->

- [ ] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
- [ ] 12.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #188 and the worktree removal.
