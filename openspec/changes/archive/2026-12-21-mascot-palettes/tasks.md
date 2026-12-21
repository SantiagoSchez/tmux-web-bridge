# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/219-paletas-de-color-para-las-mascotas-por-espacio` from `origin/master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches (`server/src/mascots.test.ts`, `server/src/settings.test.ts`, `server/src/status.test.ts`, `stream-deck-plugin/src/keys.test.ts`, `stream-deck-plugin/src/svg.test.ts`; the web layer has no unit tests), confirm they describe the intended behaviour, and write one line per module here: «tests up to date» or «tests updated/added in this change»
  - `server/src/mascots.test.ts`: tests up to date; the palette cases are added in group 3 (new `server/src/mascot-palettes.test.ts` too).
  - `server/src/settings.test.ts`: tests up to date; the `mascotPalettes` cases are added in group 4.
  - `server/src/status.test.ts`: tests updated in this change (group 4): the pane `deepEqual` gains `palette`, and the palette cases are added.
  - `stream-deck-plugin/src/keys.test.ts`: tests updated in this change (group 6): the `mascot` `deepEqual` of «the key follows only the busy panes its filter keeps» gains `palette`, and the palette cases are added.
  - `stream-deck-plugin/src/svg.test.ts`: tests up to date; the palette cases are added in group 6.

## 3. The palettes and the recoloured poses

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/mascot-palettes.ts`, `shared/mascots.ts`, `server/src/mascots.test.ts` and a new `server/src/mascot-palettes.test.ts`), tasks 3.2 to 3.3, `design.md` (D1, D2) and the spec delta of `agent-mascots` (requirement «The mascots come in 20 numbered palettes»)
- [x] 3.2 Write failing tests: `MASCOT_PALETTES` holds 20 entries with the names and colours of D1's table, palette 1 the identity; `isPalette` accepts 1..20 integers only; `spacePalette` gives the stored number and 1 for a missing machine or space; `gradientAt` gives the first stop at 0, the last at 1 and the middle stop at 0.5; `mascotPose(agent, state)` and `mascotPose(agent, state, 1)` return the same object as today for both agents and every state, and `mascotRestPose` likewise; with palette 2, Clawd's busy frames carry `#e8452c` where they carried `#d97757`, its eyes keep `#232634`, and the hammer and anvil colours stay; with palette 9, Clawd's and Antigravity's eyes are `#e6e9ff`; with palette 3, Antigravity's idle frames carry no colour of today's arch, and the arch colour nearest the left foot maps near `#90e0ef` and the one nearest the right foot near `#023e8a`; bubbles and particles are equal to palette 1's; a second call with the same arguments returns the same object (memoised); for every palette, agent and pose, the eye colour has a WCAG contrast ratio of at least 2.5 against the colour of each body cell next to an eye cell (today's Antigravity is at 2.94; the lowest approved palette, 14 «Cobre» on Antigravity, at 2.62)
- [x] 3.3 Implement `shared/mascot-palettes.ts` and the `palette` parameter of `mascotPose` and `mascotRestPose` with the arch positions computed at load, as D1 and D2 say; verify 3.2 passes
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm --filter stream-deck-plugin typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. The space's palette in the hub

- [x] 4.1 Delegate this group to `ka-developer`: layer server (`shared/types.ts`, `server/src/settings.ts`, a new `server/src/mascot-palette-renames.ts`, `server/src/index.ts`, `server/src/status.ts` and their tests), tasks 4.2 to 4.5, `design.md` (D3, D4, D5) and the spec deltas of `agent-mascots` (requirement «The hub keeps each space's palette by machine and name») and `status-api`
- [x] 4.2 Write failing tests: `SettingsStore.setSpacePalette` stores 2..20 under machine and name, removes the entry (and an emptied machine) for 1, saves and emits `change`; `update({ mascotPalettes })` changes nothing; loading a `settings.json` without the field gives `{}`, and one with a palette 0, 21, a string or an empty name keeps only the valid entries; `renameSpacePalette` moves an entry, overwrites the new name's, and does nothing when the old name has none; `forgetHost` drops the machine's palettes; `renamedSpaces` pairs sessions by `id` and `created`, lists a changed name, and ignores a session whose `created` differs (a new tmux server), a new session and a removed one; `hubStatus` gives each pane its space's palette and 1 for a space without one (the `status-api` scenarios)
- [x] 4.3 Add `mascotPalettes` to `HubSettings`, the `spacePalette` variant to `ClientMessage` and `palette` to `StatusPane` in `shared/types.ts`; implement the store methods, `renamedSpaces`, the `spacePalette` case in the websocket handler of `index.ts` with D3's validation, the rename detection in the host `change` listener (D4), and the palettes argument of `hubStatus` passed by `index.ts`; verify 4.2 passes
- [x] 4.4 Boot smoke test: start the hub on a temporary data folder and a free port with an isolated `TMUX_TMPDIR` and no machine, wait for its ready log line, send a `spacePalette` message over `/ws` for an unknown machine and check `settings.json` is unchanged, request `GET /api/status` and stop it, killing its process group; record the log line here
  - Ready line: `tmux-web-bridge escuchando en http://127.0.0.1:23684 (0 máquinas, config <tmp>/config.yaml)`. `spacePalette` for host `nope` and for an empty session left no `settings.json`; `GET /api/status` gave `machines: []`. A second run with an isolated local machine: palette 21, `"7"` and an unknown host wrote nothing; palette 7 for «web» saved `{box: {web: 7}}`; tmux `rename-session` to «tienda» moved it to `{box: {tienda: 7}}`; palette 1 left `{}`; a question pane in a space with palette 12 had `"palette": 12` in `/api/status`.
- [x] 4.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck` and `pnpm --filter stream-deck-plugin typecheck` pass

## 5. The palette in the panel

- [x] 5.1 Delegate this group to `ka-developer`: layer web (`web/src/**`), tasks 5.2 to 5.4, `design.md` (D6, D7) and the spec delta of `agent-mascots` (requirements «A space's mascots use its palette» and «The space menu chooses its mascots' palette»)
- [x] 5.2 Add the `palette` prop to `Mascot` and `StateIcon`, the `spacePaletteOf(hostId, sessionName)` helper in `state.ts`, and pass the space's palette from every caller of `StateIcon` (`Rail.tsx`, `Tree.tsx`, `WindowView.tsx`, `HoverTip.tsx`, `Tasks.tsx`, `Palette.tsx`, `Grid.tsx`, `Assist.tsx`); `AgentPicker.tsx` stays on palette 1
- [x] 5.3 Add «Colores de las mascotas» to `sessionMenu` and to the one-window branch of `windowMenu` in `menus.ts`, the `mascotPalette` dialog variant in `state.ts`, and its dialog in `Dialogs.tsx` with its styles in `styles.css` (a grid of 20 buttons with number, name and both mascots standing in that palette, `aria-label` «Paleta <n>: <name>», `aria-pressed` on the current one, sending `spacePalette` and closing; a toast when the socket is closed)
- [x] 5.4 Check the panel in a browser against a local hub with an isolated tmux (every call with `-S <socket>` and `-f /dev/null`, never `install.sh`), at a phone width and a computer width, in the dark and light themes: choosing palette 7 for a space recolours its mascots in the tree, the tabs, «Pendientes», the grid and the ⌘K palette and not another space's; a second browser sees it without reloading; the agent selector of «Nuevo espacio» keeps palette 1; with «Mascotas de los agentes» off the emojis show; renaming the space from the panel and with tmux's `rename-session` keeps the palette; record the screenshots' paths here
  - Checked against a hub built from the branch with an isolated local machine (own tmux socket, `-f /dev/null`), at 390 px and 1300 px, dark and light: palette 7 for «web» recoloured the tree, window header, pane tabs, «Pendientes», grid, ⌘K palette and hover tip, and not «blog» or «shop»; a second browser saw it without reloading; the agent selector kept palette 1; with mascots off the emojis showed; renaming from the panel and with `tmux rename-session` kept palette 7; with the hub stopped the dialog showed the no-connection toast. Not reproduced: the task board's doing card (no task with a window), a real phone. Screenshots (outside the repository): `<scratchpad>/shots/01-…png` to `23-…png`.
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` and `pnpm --filter server test` pass

## 6. The palette on the Stream Deck key

- [x] 6.1 Delegate this group to `ka-developer`: layer stream-deck-plugin (`stream-deck-plugin/src/keys.ts`, `svg.ts` and their tests), tasks 6.2 to 6.3, `design.md` (D8) and the spec delta of `stream-deck-plugin`
- [x] 6.2 Write failing tests: `agentView` gives the shown waiting pane's palette, the busy pane's, 1 for the default mascot asleep and 1 for a pane without `palette`; the key's SVG for a question pane with palette 12 carries Clawd's body colour of palette 12 and not `#d97757`, and the one for palette 1 is byte for byte today's
- [x] 6.3 Add `palette` to `KeyMascot`, set it in `agentView` and pass it to `mascotPose` in `svg.ts`; verify 6.2 passes
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck` pass

## 7. Payload audit

- [x] 7.1 List here every producer and consumer of `HubSettings.mascotPalettes`, the `spacePalette` client message and `StatusPane.palette` (the store, the websocket handler, the settings broadcast, the panel's `hubSettings` readers and senders, `hubStatus`, the README's «Ruta de estado», the plugin's `agentView`), and confirm each was updated
  - `HubSettings.mascotPalettes`: produced by `SettingsStore` (`server/src/settings.ts`: default, load-time sanitising, `setSpacePalette`, `renameSpacePalettes`, `forgetHost`; `update()` ignores it); sent whole in the `settings` broadcast and on connection (`server/src/index.ts:456`, `:652`); read by the panel through `spacePaletteOf` (`web/src/state.ts`) and the dialog's current choice, and by `hubStatus` through `index.ts:878`. All updated.
  - `ClientMessage` `spacePalette`: sent only by the palette dialog (`web/src/components/Dialogs.tsx`); handled only by the websocket `switch` (`server/src/index.ts:709`) with D3's validation. Both updated.
  - `StatusPane.palette`: produced by `hubStatus` (`server/src/status.ts`); consumed by the plugin's `PluginPane` (optional, `stream-deck-plugin/src/poll.ts`) and `agentView` (`stream-deck-plugin/src/keys.ts`). Both updated. The README's «Ruta de estado» is updated in group 9. The browser extension and the host kit read none of the three.
- [x] 7.2 Commit the group with `/ka:commit` if it changed any file
  - The audit changed no code: its record in this file goes with the next commit.

## 8. Fix of the review before the pull request

- [x] 8.1 Delegate this group to `ka-developer`: layer server (`server/src/settings.ts`, `server/src/index.ts` and their tests), findings R1-01, tasks 8.2 to 8.3, `design.md` (D4) and the spec delta of `agent-mascots` (scenario «Two renames seen at once»)
- [x] 8.2 Write failing tests: `SettingsStore.renameSpacePalettes(host, pairs)` applies a chain (`blog→notas`, `web→blog` with `{web: 7, blog: 3}` gives `{blog: 7, notas: 3}`) and a swap (`{web: 7, blog: 3}` gives `{web: 3, blog: 7}`) in either order of the pairs, keeps a name no renamed space left, drops a renamed space's entry when its old name had none, saves once and emits `change` once, and does nothing (no save, no event) when no pair carries a palette
- [x] 8.3 Replace `renameSpacePalette` with `renameSpacePalettes`, building the machine's map from its entries before the snapshot, and call it once per snapshot from the host `change` listener of `index.ts`; verify 8.2 passes
- [x] 8.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 9. Fix of round 2

- [x] 9.1 Delegate this group to `ka-developer`: layer server (`server/src/mascot-palette-renames.ts`, `server/src/settings.ts`, `server/src/index.ts` and their tests), findings R1-02 and the round's NITPICK on `__proto__`, tasks 9.2 to 9.3, `design.md` (D3, D4) and the spec delta of `agent-mascots` (scenarios «Renamed while the machine was disconnected», «Two renames seen at once» and «An invalid choice»)
- [x] 9.2 Write failing tests: `SpaceRenames.see` gives no pair for a machine's first snapshot or one that is not connected, the renames between two connected snapshots, and a rename made while the machine was disconnected once it reconnects, per machine; `spacePaletteChoice` gives the choice for a known machine, a name of 1 to 256 characters and a palette of 1 to 20, and null for an unknown machine, an empty or longer name, a non-string name, palette 0, 21, 2.5 or `"7"`; a `settings.json` with a space named `__proto__` keeps its palette after loading, and a rename to `__proto__` keeps it
- [x] 9.3 Implement `SpaceRenames` and `spacePaletteChoice` in `mascot-palette-renames.ts`, make the host `change` listener and the `spacePalette` case of `index.ts` only call them, and write the palette maps of `settings.ts` as own properties; verify 9.2 passes
- [x] 9.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 10. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 10.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify both pass
- [x] 10.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 10.3 Run `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`, and verify both pass
- [x] 10.4 Run `ka pr-check --before-review`, and fix every failure it reports

## 11. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 11.1 Run `/ka:update-docs`: the web standards say a mascot drawn for a pane, window or space passes its space's palette (`spacePaletteOf`) and one drawn for no space uses palette 1; the server standards name `shared/mascot-palettes.ts` as the palettes' home and `setSpacePalette` as a setting outside `update()`; the stream-deck-plugin standards say the key draws the pane's palette; the README's «Ruta de estado» documents `palette`; verify `ka docs-check` passes
- [x] 11.2 Add a changelog entry with `/ka:changelog` (es-ES): each space can choose one of 20 colour palettes for its mascots from its menu, kept by the hub across restarts and renames, also on the Stream Deck key
- [x] 11.3 Commit the group with `/ka:commit`

## 12. Review loop
<!-- ka-step: 6 -->

- [x] 12.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - 29/40 tasks done (the 11 open ones are steps 6 to 10, after this one); the 6 requirements are implemented and their 25 scenarios covered: the server and plugin ones by tests (`mascots.test.ts`, `mascot-palettes.test.ts`, `mascot-palette-renames.test.ts`, `settings.test.ts`, `status.test.ts`, `keys.test.ts`, `svg.test.ts`), the panel ones by the browser check of 5.4 (`web` has no runner); D1 to D8 followed, D4 and D7 updated to what was built. Nothing to fix.
- [x] 12.2 Run `/ka:adversarial-review mascot-palettes`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers through the artifacts
  - Round recorded as pre-pr (1 REQUIRED, 1 SUGGESTION). R1-01 (chained or swapped renames in one snapshot lose a palette) fixed in group 8 with the scenario «Two renames seen at once», re-verified with `/opsx:verify` (the scenario is covered by `settings.test.ts`, the listener calls `renameSpacePalettes` once per snapshot) and committed in b6ba495. R1-02 (tests for the logic in `index.ts`) routed to follow-up by the triage. No QUESTION.
- [x] 12.3 Open the pull request with `/ka:commit --pr`
- [x] 12.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered
  - Round 1 (full, e564add): approved; R1-01 resolved, R1-02 offered and escalated by the owner, fixed in group 9 with the round's `__proto__` NITPICK. Round 2 (incremental, 93aa575): approved, R1-02 and R2-01 resolved. `ka review-rounds gate` passed on 93aa575; no follow-up left to offer.

## 13. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 13.1 Run `/ka:update-features mascot-palettes` for the capabilities it modifies
- [x] 13.2 Run `ka features-check --strict`, and verify it exits 0
- [x] 13.3 Run the test command of each layer the change touches, and commit with `/ka:commit` once they pass

## 14. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 14.1 The project has no E2E suite; this step does not apply
  - Not applicable: the project has no E2E suite.

## 15. Human review
<!-- ka-step: 9 -->

- [x] 15.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 82e8d3c: the owner said yes; deploy run 50803687526 deployed the branch on the hub (success). Before the trial the hub ran v1.50.0.
- [x] 15.2 Ask the owner with `AskUserQuestion` who reviews the pull request, naming any before-human-review action that failed, and record the answer here
  - The owner reviewed it on the hub and approved it in the chat («todo bien»).

## 16. features-check before the archive
<!-- ka-step: 10 -->

- [x] 16.1 Run `ka features-check --strict` as the last task before `/opsx:archive`, and verify it exits 0
  - `ka features-check --strict`: in sync (491 sections).

## Workflow follow-up

- Archive with `openspec archive mascot-palettes -y`, run `ka pr-check --archived`, commit the archive moves, merge with `--squash`, run `/ka:harness-feedback` and the post-merge actions.
