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
  - No `.tasks-layout` copy: the `screen` class only goes on on the phone, and its rules do not hang from `.layout.mobile`, so they also apply under «Tareas» (`styles.css`, the comment above `.sheet.screen`).
- [x] 4.2 Add one `Icon…` per section to `web/src/components/icons.tsx` (24 px grid, `currentColor`, `aria-hidden`) and a round close icon and back arrow if none fits.
- [x] 4.3 Write `ScreenPage` (D4) in `web/src/components/Settings.tsx`: the top bar with its round button and small title, the large title and the scrolling body, with the `IntersectionObserver` that shows the small title once the large one is under the bar.
- [x] 4.4 Rewrite the phone branch of `Settings` (D3): the list page always mounted, built from `settingsBlocks`, each row a button with its icon, name and `sectionValue` (facts from `prefs`, `machinesInfo`, `hubSettings` and `updateInfo`), the block titles, and with a password login the red row «Cerrar sesión» (D7); over it the section page that slides in, the local `shown` state that keeps it for the slide out, the list `inert` while covered, no slide under `prefers-reduced-motion: reduce`, and the `Sheet`'s `onClose` going back to the list from a section and closing from the list.
- [x] 4.5 Check in a browser at a phone-sized viewport against an isolated hub (own `TMUX_TMPDIR`, `TMUX` and `TMUX_PANE` unset, a `local` machine whose tmux runs with `-f /dev/null`, a temporary `dataDir`, password login): the scenarios of «The settings fill the phone's screen», «A section opens as a page of its own on the phone», «Back leaves a section before it closes the settings» (back button, Escape and the history's back), «Each row shows its icon and a short value» and «Logging out from the settings asks first»; record the outcome here.
  - With `agent-browser` at 390×844 against an isolated hub (own `TMUX_TMPDIR` and socket, tmux with `-f /dev/null`, `TMUX` and `TMUX_PANE` unset, a fake `ssh` that always refuses, password login, the panel built and served by that hub). «Ajustes» covers 390×844 with no grip; the list shows its four blocks, «Conectores» titled, values «Oscuro», «3», «Desactivado» and «1.42.2», and the red «Cerrar sesión». Scrolled down, «Ajustes» shows in the bar. «Máquinas» slides in (`page-in`, 90 px from its place at 60 ms) with the focus on «Volver a Ajustes»; Escape slides it out (`leaving`) and leaves «Ajustes» open. The browser's back from a section shows the list still scrolled, the focus on the «Máquinas» row; a second back closes «Ajustes». «Cerrar sesión» asks «¿Cerrar sesión en este dispositivo?»: «Cancelar» keeps «Ajustes» open, confirming shows the login screen. With reduced motion, no animation and the page leaves at once. The values «Claro» and «Nueva: …» are checked in 5.6 and by `settings-sections.test.ts`.
- [x] 4.6 Run `pnpm --filter web typecheck` and `pnpm --filter server test`; commit the group with `/ka:commit`.
  - Typecheck clean; `pnpm --filter server test`: 1019 pass, 0 fail. «Claude Code» and «Acerca de twb» are still empty pages in this commit: group 5 fills them.

## 5. The sections by topic, as cards, on both layouts

- [x] 5.1 Split the section components as D6 says: `AppearanceSettings` and `NotificationSettings` out of `DeviceSettings`; `MachineSettings` with `MachinesList` and `HubConnection` only; a new `ClaudeCodeSettings` with `AccountRotationSettings`, «Límites en la status line» and «Título de las ventanas a partir del primer prompt»; a new `AboutSettings` with the hub's version (and its branch, when it runs one) and «Buscar actualizaciones»; `MachineWideSettings` removed. Each setting's JSX, texts and messages to the hub moved as they are.
  - `AboutSettings` also links the running version's release notes when it has some (`UpdateInfo.released`), which the old «Buscar actualizaciones» did not show.
- [x] 5.2 Add `ScopeLabel` (D5) and use it in place of every `settings-scope` paragraph: two labels in «Apariencia» and «Notificaciones», one line at the top of a section whose settings all apply to every device («Claude Code», «Dictado», «Acerca de twb», and those that had one).
  - `ScopeLabel` lives in `web/src/components/ScopeLabel.tsx`, so `KeybarSettings` and `ShortcutSettings` use it without importing `Settings.tsx`. «Atajos» gets both labels (its panel shortcuts are this device's, the dictation's every device's); «Teclas» one, with «La barra sale bajo la terminal en las pantallas táctiles.» as its note; «Notificaciones» notes that the hours are the hub's. The opening paragraph of «Carpetas» is not a scope and becomes `.settings-intro`.
- [x] 5.3 Turn `.setting` into a card in `web/src/styles.css` (D5) on both layouts, and adjust the blocks of other sections that are not `.setting` where they look out of place on the new background.
  - Cards over `--crust` (the phone's page and the computer's panel); none of the other blocks needed a change (5.6).
- [x] 5.4 Rewrite the computer branch of `Settings`: the column of sections in the same blocks and order, with their icons and block titles, «Apariencia» shown first, and with a password login a red «Cerrar sesión» at the column's foot (D7).
  - The column is 214 px wide and cuts a long name with «…».
- [x] 5.5 Check that `openFolderSettings` («Nuevo espacio») and «Cambiarlo en Atajos» (`DictationSettings`) open their page with the list under it.
  - The gear of «Nuevo espacio» (with a folder added to the machine) opens the «Carpetas» page with the list mounted and inert under it; the browser's back shows the list with «Ajustes» open. «Cambiarlo en Atajos» only shows with dictation on, which would download the voice models on the test hub: it sets `settingsTab` exactly as a row does, the path the rows exercise. The focus after the gear stays where the closing dialog puts it back (its opener under «Ajustes»), not on the page's back button.
- [x] 5.6 Check every section by hand against the isolated hub of 4.5, at a phone-sized and a wide viewport, in the dark and the light theme: the scenarios of «Each section's settings are in that section», «A page splits this device's settings from every device's», «Each setting is a card», «A way into a section opens its page» and «The settings on a computer keep the sections at the side»; a machine's form, the folders, the keybar's editor and an automation's form; a dialog over the settings (a machine's removal). Record the outcome here, then stop the hub and its tmux and remove the temporary folder.
  - Every section at 390×844 in the dark theme, and the list, «Apariencia» and «Máquinas» in the light one: each setting a card, «Apariencia» with «En este dispositivo» (theme, list view) and «En todos los dispositivos» (one-window spaces, the load and its interval), «Notificaciones» with the push and presence switches and then the quiet schedule, «Claude Code» with the account switch, the status line's limits and the window titles, «Máquinas» with the machines and «Conexión con las máquinas» only, «Acerca de twb» with the version and the update switch. Choosing «Claro» in «Apariencia» shows «Claro» on its row. A machine's list, the folders, the keybar's editor and the automations read well on the new background. At 1280×800, light and dark: the column in its blocks with icons, «Apariencia» first, «Cerrar sesión» at its foot. A confirm dialog opened from «Cuenta» stacks over the page, and Escape closes only the dialog. Hub, vite, the isolated tmux and the browser stopped, the folder removed; no tmux-resurrect file holds the test server.
- [x] 5.7 Run `pnpm --filter web typecheck` and `pnpm --filter server test`; commit the group with `/ka:commit`.
  - Typecheck clean; `pnpm --filter server test`: 1019 pass, 0 fail.
- [x] 5.8 The review before the pull request: the «Acerca de twb» row takes its newer release from `latestRelease` (`web/src/updates.ts`), empty while «Buscar actualizaciones» is off, instead of `updateInfo.latest`, so it shows the hub's version then (scenario «A newer release with the check off»). Check it with the isolated hub: the check on with a newer release seen, then off.
  - Isolated hub with a saved check that had found 9.9.9: the row showed «Nueva: 9.9.9»; after «Buscar actualizaciones» was turned off in «Acerca de twb» (the hub kept 9.9.9 with `enabled: false`), it showed «1.42.2». Hub, tmux and browser stopped, folder removed.
- [x] 5.9 Run `pnpm --filter web typecheck`; commit with `/ka:commit`.
  - Typecheck clean.

## 6. Every text that names a moved setting

- [x] 6.1 Update the code comments that name a moved path (`grep -rn "Ajustes › Máquinas\|Ajustes › Este\|Ajustes › Dispositivo\|Ajustes › Estado"` over `web/src`, `server/src` and `shared`): the account switch to «Ajustes › Claude Code», the list view to «Ajustes › Apariencia»; the ones about adding or editing machines stay.
  - To «Ajustes › Claude Code»: `web/src/accounts.tsx`, `AccountRotation.tsx`, `shared/rotation.ts`, `server/src/index.ts`, `shared/types.ts`. To «Ajustes › Apariencia»: the condensed list and the load's checkboxes in `styles.css`. «Settings › Estado» to «Settings › Ruta de estado» in `TokenSettings.tsx`, `StatusToken.tsx`, `server/src/bearer-token.ts`, `index.ts`, `auth.ts`, `status.ts` and `shared/types.ts`. No text the owner sees named a moved path.
- [x] 6.2 Run `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; commit the group with `/ka:commit`.
  - Both typechecks clean.

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
  - At 7828ecf: server test 1019 pass, 0 fail; both typechecks clean.
- [x] 7.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - `ka scope`: all three apply. `ka features-check` passes (the change's requirements pending for step 7), `ka docs-check` finds no dead reference, `pnpm boundaries` finds no violation (284 modules).

## 8. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs`: `docs/dev-standards/web-standards.md` («A new Settings section»: its id, block and label in `shared/settings-sections.ts`, its icon in `icons.tsx` and its component in `Settings.tsx`; «A new per-device preference»: the control goes in the section of its topic; settings are `.setting` cards under a `ScopeLabel`; `Sheet`'s `screen` mode in «Structure»), and `README.md` (⚙️ «Ajustes › Dispositivo › Notificaciones» and «Enviar prueba» become «Ajustes › Notificaciones»; «Añadir una cuenta de Claude» in «Ajustes › Claude Code»; «Ajustes › Estado» becomes «Ajustes › Ruta de estado»; the status line's limits in «Ajustes › Claude Code»; the update check in «Ajustes › Acerca de twb»).
  - `web-standards.md`: «Structure» (`Sheet`'s `screen`), «A new hub setting with its control», «A new per-device preference» and «A new Settings section» rewritten. `README.md`: the nine moved paths (also «Carga de las máquinas» in «Apariencia», the window titles in «Claude Code» and «Ajustes › Notificaciones › Enviar prueba» in «Problemas»). `docs/FEATURES.md` and `openspec/specs/status-api` still name the old paths: step 7 and the archive rewrite them from the deltas.
- [x] 8.2 Add the changelog entry with `/ka:changelog` (a flow visible to the user), referring to Issue #188.
  - `changed`, scope `web`, `--issue 188`. The pending entry of the status route (not released yet) said «Ajustes › Estado»: corrected to «Ajustes › Ruta de estado».
- [x] 8.3 Commit the group with `/ka:commit` once `ka docs-check` passes.
- [x] 8.4 The review before the pull request: `README.md` still says the Claude accounts are managed «desde la franja de límites y desde ⚙️ Ajustes › Máquinas»; it becomes «Ajustes › Claude Code». The claude-accounts delta also carries «The removed account's login is not adopted again», whose scenario adds the account again from «Ajustes › Claude Code». Run `ka docs-check` and commit with `/ka:commit`.
  - `ka docs-check`: no dead reference.

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - At 0265007: tasks 27/38 (the rest are steps 6 to 10); every ADDED and MODIFIED requirement found in the code, both renames kept. Two warnings, fixed in the artifacts: D5 named `--mantle` and a «Vale para todos los dispositivos.» line where the code has `--crust` and the «En todos los dispositivos» label, and the requirement «A page splits this device's settings from every device's» asked for a label in every all-device section, which the sections that list the hub's things (machines, folders, automations, connectors, login) do not show; it now names both kinds, with a scenario each. The UI scenarios are checked by hand (the web layer has no test runner, 5.6); `sectionValue` and `settingsBlocks` by `server/src/settings-sections.test.ts`.
- [x] 9.2 Run `/ka:adversarial-review settings-full-screen-by-topic`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - At 368b86c, recorded with `--source pre-pr`: three REQUIRED, fixed through the artifacts (5.8 and 8.4, the claude-accounts delta, the about scenario): the about row showed «Nueva: …» with the check off; a main-spec scenario of claude-accounts and a README line still named «Ajustes › Máquinas» for the accounts. The QUESTION on a label for the connectors' prompt was withdrawn on the owner's answer (no label: a connector is the hub's). The release-notes link is now in D6 and the about scenario; D4's text and a note under 4.1 fix the two nitpicks.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
  - PR #189; the changelog entry references it.
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says, until `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 10. Feature catalogue
<!-- ka-step: 7 -->

  - Round 1 of 3 (full) on PR #189 at aed77e2: approved, R1-01 to R1-03 found fixed, no new blocker; `ka review-rounds gate` passed. Its suggestion R2-01 scored 3 by `ka-evaluator` (dropped); the two nitpicks dropped.
- [x] 10.1 Run `/ka:update-features settings-full-screen-by-topic`: the new `settings-screen` capability, and the sections of `window-title`, `account-auto-switch`, `claude-accounts`, `machine-stats` and `status-api` whose requirements changed or were renamed.
  - New area «Ajustes» (index line added) with the eleven sections of `settings-screen`; the two renamed anchors (claude-accounts «Añadir una cuenta nueva», status-api «Generar y revocar el token») and the bodies that named the old paths (account-auto-switch, machine-stats, the window-title heading and body) rewritten.
- [x] 10.2 Run `ka features-check --strict`; verify the exit code is 0.
  - Exit 0: 347 sections verified.
- [x] 10.3 Commit it with `/ka:commit`.

## 11. E2E pipeline
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply.

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 9558ea4: deployed on the owner's yes, `deploy` run 49322489693 succeeded. Before the trial the hub ran `v1.42.2` (run 49310746460).
- [x] 12.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner tried the branch on the hub and approved it in the chat («está perfecto»), at 260b60c.

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive`; verify the exit code is 0.
  - Exit 0: 347 sections verified.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived` and commit the archive moves with `/ka:commit`.
- Check the pull request's head matches `git rev-parse HEAD`, merge with `gh pr merge <n> --squash --delete-branch --match-head-commit <sha>`, and check it shows merged.
- Run the after-merge action «Restore the hub after a branch trial», then offer the comment on Issue #188 and the worktree removal.
