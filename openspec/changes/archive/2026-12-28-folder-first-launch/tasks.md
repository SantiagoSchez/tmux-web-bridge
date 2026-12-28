# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/folder-first-launch` from `master` in its own worktree with `/ka:git-worktree create`. There is no GitHub issue: the owner asked for it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/launch-choices.test.ts`, `new-space.test.ts`, `space-list.test.ts`, `actions.test.ts` (the space name of a folder), `board-rules.test.ts` (the load) and `browser-extension/src/logic.test.ts`, and write one line per file under this task: up to date, or updated in this change
  - `launch-choices.test.ts`: updated in this change (one machine's choices give way to the merged list)
  - `new-space.test.ts`: up to date (its merging is reused as it is)
  - `space-list.test.ts`: updated in this change (the scheduling machine goes away)
  - `actions.test.ts`: updated in this change (it reads the open mark of the old folder list)
  - `board-rules.test.ts`: up to date (the load and its texts do not change)
  - `browser-extension/src/logic.test.ts`: updated in this change (the folder list, the keys and the memory)

## 3. The folder list, the proposal and the memory (shared)

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.5, `design.md` (D1 to D5) and the spec delta `launch-place`
- [x] 3.2 In `shared/launch-choices.ts`, test-first, `launchFolders`: the rows of every connected machine merged as «Nuevo espacio» does, the labels with one machine and with several, the folders gone and the empty headings left out, «Carpeta temporal» first. Verify with `server/src/launch-choices.test.ts`, each scenario of «Launch forms choose the folder first» in a test of its own
- [x] 3.3 `leastLoaded` and `machineFor`, test-first: the share of the limit, both tie-breaks, a load not known, a machine over its limit, the machine chosen by hand with and without the folder. Verify with the same file
- [x] 3.4 `rememberedFolder` and the `name` of `TaskLaunchMemory`, test-first: the machine's own folder, another machine by name, a memory from before without `name`, the temporary folder, a folder nobody has. Verify with the same file
- [x] 3.5 The place of what is being edited when its machine or its folder is missing (D5), and the machines whose folders are missing with their reason, test-first. Verify with the same file
- [x] 3.6 Commit the group with `/ka:commit` once `launch-choices.test.ts` and `new-space.test.ts` pass. This commit carries the change's artifacts

## 4. The forms of the panel (web)

- [x] 4.1 Delegate this group to `ka-developer`: layers `web` and `server` (`shared/space-list.ts` and its test), tasks 4.2 to 4.5, `design.md` (D2, D5, D6, D7) and the spec deltas `launch-place`, `task-board`, `work-item-explorer`, `task-queue` and `scheduled-messages`
- [x] 4.2 `useLaunchFields` and `LaunchPlaceFields`: the folder, then the machines that have it with their load, the path and the live count under the field, and the note on the folders missing. Verify with `pnpm --filter web typecheck` and in 6.1
- [x] 4.3 `TaskForm` and `NewTask`: the memory without the machine, the draft, the first folder of «Nueva tarea» and an edited task keeping its place. Verify in 6.1
- [x] 4.4 `Automations` and `Scheduled`: the new fields, an edited one keeping its place, and the scheduling form opening with nothing chosen and suggesting times once there is a machine. Remove `schedulingMachine` and its tests. Verify with `server/src/space-list.test.ts` and in 6.1
- [x] 4.5 Remove the options of the hook that nothing uses any more (D5) and verify with a search that none is left
- [x] 4.6 In a new task the remembered base branch gives way to the project's base once origin has lost it (D7, scenario «Remembered branch gone from the remote» of `worktree-base`), and a task being edited keeps its own. Verify with `server/src/worktree-base.test.ts`, test-first
- [x] 4.7 Commit the group with `/ka:commit` once the tests it touched and the typecheck of `web` pass

## 5. The extension's dialog (browser-extension)

- [x] 5.1 Delegate this group to `ka-developer`: layers `browser-extension` and `server` (`shared/`), tasks 5.2 to 5.4, `design.md` (D1 to D4, D7) and the spec deltas `launch-place` and `browser-extension`
- [x] 5.2 The dialog asks for the folder, then the machine, with its load, its path and the note on the folders missing; the agent and the branches follow the place. Verify with `browser-extension/src/logic.test.ts` for what is logic and in 6.2
- [x] 5.3 `PlaceMemory` with `name`, read from earlier versions, and the machine no longer proposed from it. Verify with `logic.test.ts`, test-first
- [x] 5.4 Remove `folderGroups` and `folderTarget` of `shared/launch.ts`, and `folderChoices` and `choiceTarget` of `shared/launch-choices.ts`, with their re-exports and tests, keeping in `actions.test.ts` what it checks about the space's name. Verify with a search that nothing uses them
- [x] 5.5 Commit the group with `/ka:commit` once `logic.test.ts`, `launch-choices.test.ts`, `actions.test.ts` and both typechecks pass

## 6. Check on real screens

- [x] 6.1 With a hub of its own (its data folder, port and `TMUX_TMPDIR`), two machines that share some folders and one without connection: go through the scenarios of `launch-place` in the four forms of the panel, at 1280 px and at 360 px, and write the result under this task
  - Seen in Chrome on «Nueva tarea», the form of a card, the edit of a queued task, «Programar mensaje» and an automation, at both widths: the grouped folders, the least loaded machine proposed, the machine chosen by hand kept while the next folder is on it, the path and count of each machine, the limit exceeded in red, the notes of the machines left out, and nothing chosen when no machine is connected. A task and an automation of a machine that lost its connection show it and are saved on it.
  - The last place of a card's board was written by hand in the browser's memory, as the test hub has no Trello account: the task of a card was not added from the panel. The machines without a connection, or whose folders could not be read, came in part from an answer replaced in the page.
  - Two faults: with no folder chosen the machine field of the system's selector showed blank, and at 360 px the folder path of an automation's card made the settings scroll sideways.
- [x] 6.2 With the same hub and the extension built from the branch in Chrome: the dialog on a card, with a memory saved by the released version, and against a hub that gives no loads. Write the result under this task
  - Seen on a public Trello board, with a stand-in between the extension and the test hub that answered the card and the added task: no folder at first, the same choices as the panel, the task sent with the folder of the chosen machine, and the next card with the folder and the base branch remembered on the least loaded machine. A memory of the released version finds its folder, with its machine connected or not, and the temporary one. Without loads the machines show no count. Not seen on a GitHub issue. No fault.
- [x] 6.3 Fix what they show, test-first where it is logic, and commit with `/ka:commit` once the tests touched pass; with nothing to fix, say so here
  - Both faults are of the page alone (`Select.tsx` and `styles.css`), which has no test runner: seen again in Chrome after the fix

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: layers server (`shared/`), web and browser-extension, findings R1-03, R1-04 and R1-05, tasks F.3 to F.5, `design.md` (D5, D7) and the deltas of `launch-place` and `launch-agent`
- [x] F.2 R1-01, R1-02 and the nitpick on the machine chosen by hand, in the artifacts: the deltas of `panel-dropdowns` and `worktree-base` say what the forms do, and «A machine chosen by hand stays» speaks of another machine than the one shown. The code already does it, with its tests in `server/src/launch-choices.test.ts`
- [x] F.3 R1-03: with no folder chosen, the forms of the panel propose the agent of the open window's machine, else of the first connected one that starts an agent, and the extension's dialog the default agent of the first connected one. Verify in `browser-extension/src/logic.test.ts`, failing first; the panel's reuses `referenceMachine`, already tested
- [x] F.4 R1-04: an edited task, automation or message shows its place and can be saved while `/api/targets` is read and when it fails. Verify in `server/src/launch-choices.test.ts`, failing first
- [x] F.5 R1-05: a saved place its machine no longer offers is proposed last. Verify in `server/src/launch-choices.test.ts`, failing first
- [x] F.6 Check F.3 and F.4 in the browser on an isolated hub, with the answer of `/api/targets` held and refused, and write the result under this task
  - Seen in Chrome at 1280 px. With the request held, a scheduled message, an automation and two queued tasks of a machine without connection, one of them in the temporary folder, show their folder and machine at once and are saved; the text typed before the folders arrive stays. With the request refused, an automation is saved the same, and a new form says «No se han podido leer las carpetas». With a window of a machine of Antigravity open, a new automation shows Antigravity, and Claude Code once a folder of the other machine is chosen.
  - The extension on a public Trello board: with nothing chosen it shows the agent of the first connected machine, and one picked by hand stays. No fault.
- [x] F.7 Run the full test commands and commit the group with `/ka:commit`

## Fix of round 2

- [x] G.1 Delegate this group to `ka-developer`: layers server (`shared/`) and web, finding R2-01, tasks G.2 and G.3, `design.md` (D7) and the delta of `worktree-base`
- [x] G.2 R2-01: the saved base branch is kept, marked or unread, only while the folder of what is edited stays chosen. The rule is a function of `shared/launch-choices.ts`. Verify in `server/src/launch-choices.test.ts`, failing first
- [x] G.3 The three forms that edit (an Inbox task, an automation, a scheduled message) use it, in the list of branches and in what they save when the list is not read
- [x] G.4 Check the four scenarios of the requirement in the browser on an isolated hub, and write the result under this task
  - Seen in Chrome at 1280 px, with a second repository whose origin has only `main`. An automation from `release/2.0` shows «Base del proyecto (main)» on the other folder, `release/2.0` again on its own and on its folder's other machine, and is saved on the other folder with no base. A task whose `release/1.9` is gone from origin shows «release/1.9 (ya no está en origin)» and keeps it when only its text changes; moved to the other folder, it is saved with none. A message moved while the branches of the other folder never arrive is saved with none. No fault.
- [x] G.5 Run the full test commands and commit the group with `/ka:commit`

## Change of scope: the drop-downs on a touch screen

The owner tried the branch on a phone, approved the folder-first forms and asked for this in the same pull request.

- [x] H.1 Read `server/src/dropdown.test.ts` and `launch-choices.test.ts` against the new behaviour, and write one line per file under this task
  - `dropdown.test.ts`: updated in this change (`listFollows` loses its touch branch; the search reads the detail)
  - `launch-choices.test.ts`: updated in this change (a row's machines leave its label for `detail`)
- [x] H.2 Delegate this group to `ka-developer`: layers server (`shared/`), web and browser-extension, tasks H.3 to H.6, `design.md` (D1, D9) and the delta of `panel-dropdowns`
- [x] H.3 In `shared/`, test-first: `detail` and `warn` of an option, `optionText`, the search over both texts, the `detail` of a folder row and of a machine with its load, and the end of the touch branch of `listFollows`. Verify with `dropdown.test.ts`, `launch-choices.test.ts` and `board-rules.test.ts`
- [x] H.4 `Select` opens the sheet on a touch screen (D9), with the field's name required, and `NativeSelect` and the code of the finger's list go away. Verify with `pnpm --filter web typecheck` and in H.7
- [x] H.5 Every drop-down passes its name and, where its text was «a · b», its detail. Verify with a search that none joins them by hand
- [x] H.6 The extension's dialog keeps its texts, joined by `optionText`. Verify with `browser-extension/src/logic.test.ts`
- [x] H.7 On an isolated hub in Chrome with touch emulation, at 360 and 412 px and on a tablet's width, light and dark: go through the scenarios of the delta, open every drop-down of the panel, change the window's height with the sheet open, and look at the mouse list at 1280 px. Write the result under this task and fix what it shows
  - Chrome with touch emulation, 32 folders, long names included: at 320, 360, 390 and 412 px the sheet fits with no sideways scroll, each option is at least 44 px high, the chosen one is centred and marked and the group's name stays on top; at 1024 px it is a centred card. Light and dark looked at
  - Opened: folder and machine (task form, automation, settings), agent, base branch, «Tecla», «Horas» and «Comparar con la rama». Not opened: the hub's address, which the isolated hub hides because it cannot install the kit, and the Gemini accounts; both use the same component
  - It closes with a tap outside, Escape, the back button and a drag, and only the sheet closes. The search takes the focus only when tapped, finds folders by machine too, and the sheet stays whole with the window shrunk to 480 px as by a keyboard, and open when turned
  - A machine at its limit (1/1) shows its count in the warning colour. The mouse list at 1280 px keeps its look, its texts and its keyboard
  - Not looked at: Safari, Firefox and a real phone's keyboard
- [x] H.8 Commit the group with `/ka:commit` once the tests it touched and the typechecks pass

## Fix of round 5

- [x] I.1 R5-01 and R5-02, by the session, since no finding lies in a layer: the delta of `panel-dropdowns` brings up to date «The focus goes back to the drop-down» (Tab goes from the folder to the machine) and «Options that cannot be chosen» (a machine without connection is no longer listed, or can be chosen when it is the saved one), and with them «Grouped options keep their groups», which still spoke of one machine's folders. The code does not change
- [x] I.2 Check the scenarios «Tab out of the list» and «The placeholder of the folder list» in the browser at 1280 px with a mouse, and write the result under this task
  - Seen in Chrome at 1280 px with a fine pointer, on an isolated hub with a third machine that never connects. With a folder chosen, Tab closes its list and focuses the machine drop-down; the machine list holds only the two connected ones, and ↓ goes from one to the other; with «Carpeta temporal» highlighted, ↑ stays on it, and a click on the dimmed placeholder does nothing
- [x] I.3 Bring the sections of the three requirements up to date with `/ka:update-features folder-first-launch`, run `/opsx:verify` and the full test commands, and commit the group with `/ka:commit`

## Fix of the owner's second trial

The owner tried the sheet on a phone: it flickers while it opens. Frozen at 50 ms in Chrome, the sheet is see-through and its texts mix with those of the form behind, since `fade` acts on the opacity of the backdrop that holds the sheet, and `rise` on the sheet's own.

- [x] J.1 Delegate this group to `ka-developer`: layer web, task J.2, `design.md` (D9) and the scenario «The sheet while it opens» of the delta of `panel-dropdowns`
- [x] J.2 The drop-downs' sheet slides in from the bottom edge of the screen with no change of opacity, and its backdrop fades only its colour, as a drag does. Centred on a wide screen it comes from the same edge. The panel's other sheets keep their animation. Verify with `pnpm --filter web typecheck` and in J.3
- [x] J.3 In Chrome with touch emulation, at 412 px and at 1024 px, light and dark, freeze the opening at several moments and check that nothing of the form shows through the sheet; check too that it still closes with a drag, a tap outside and the back button, and that it shows at once with reduced motion. Write the result under this task
  - Frozen at 0, 50 and 120 ms at 412 px and at 0 and 60 ms at 1024 px, and at 50 ms in light: the sheet is opaque in every one, the form is only darker around it, and at 0 ms the sheet is outside the screen, also the centred card. The page gets no scroll
  - It closes with a tap outside, a drag past the limit and the back button, goes back up when let go near, and the form keeps its folder. With reduced motion it is in its place from the first frame
  - Not looked at: a real phone, which the owner tries
- [x] J.4 Bring the section of the requirement up to date with `/ka:update-features folder-first-launch`, run `/opsx:verify` and the full test commands, and commit the group with `/ka:commit` once they pass

## Fix of the owner's third trial

The flicker goes on. The owner's recording of the phone shows it when the opening ends, not during it: for a frame the sheet's background and the shade are missing and the options are drawn over the form. The compositor's layers in Chrome agree: when the animation ends, the layers of the shade and the sheet are dropped and one new layer replaces them, while the options keep theirs.

- [x] K.1 Delegate this group to `ka-developer`: layer web, task K.2, `design.md` (D9) and the scenario «The sheet while it opens» of the delta of `panel-dropdowns`
- [x] K.2 The drop-downs' sheet keeps its compositor layer while it is open. Verify with `pnpm --filter web typecheck` and in K.3
- [x] K.3 In Chrome with touch emulation, at 412 px and at 1024 px, record the compositor's layers from the tap until the sheet has stopped, and check that the ones of the shade and the sheet are the same all along, also after a short drag that goes back up. Write the result under this task
  - At 412 px and at 1024 px both layers are the same from the first frame until the sheet has stopped. With `will-change: auto` put back in the page, they are dropped at 277 ms and 325 ms, when the animation ends, as in the recording
  - After a short drag at 412 px the sheet's layer is the same all along. The shade's is made again when the finger lets go: it is one flat colour, with no text or border of its own to paint. At 1024 px the centred card is not dragged
  - Not looked at: a real phone, which is where the flicker shows; headless Chrome shows the change of layers, not the missing frame
- [x] K.4 Bring the section of the requirement up to date with `/ka:update-features folder-first-launch`, run `/opsx:verify` and the full test commands, and commit the group with `/ka:commit` once they pass

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify they pass
- [x] 7.2 Run `pnpm --filter web typecheck` and verify it passes
- [x] 7.3 Run `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`, and verify they pass
- [x] 7.4 Run `ka pr-check --before-review` and fix every failure

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 With `/ka:update-docs`, bring the standards of `server`, `web` and `browser-extension` and the READMEs that describe the dialog up to date with the new order and the functions that went away
- [x] 8.2 Add the changelog entry with `/ka:changelog`
- [x] 8.3 Commit the group with `/ka:commit`

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 9.2 Run `/ka:adversarial-review folder-first-launch`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
  - Round 1 at 14a689d: three REQUIRED, two suggestions and a nitpick, all handled in «Fix of the review before the pull request». `/opsx:verify` again: every new scenario has its test or the browser check of F.6; the server has 2948 tests passing and the extension 55
- [x] 9.3 Open the pull request with `/ka:commit --pr`
- [x] 9.5 Run `/opsx:verify` on the new scope and fix what it reports through the artifacts
  - Every requirement of the new scope has its code and its test or the check of H.7; no divergence from D1 and D9. Server 2958 tests pass, extension 56
- [x] 9.6 Rewrite the pull request's description to the new scope with `gh pr edit`
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - Round 1 at 836a072: one suggestion, fixed in «Fix of round 2». Round 2 at 57dafa8: nothing. The gate passes, with no follow-up to offer
  - New budget after the change of scope. Round 1 at 347fbb8: one nitpick, a stale line of the web standards, corrected with the catalogue. Round 2 at b727aa1: two REQUIRED on scenarios of the main spec that the new order left behind, fixed in «Fix of round 5». Round 3 at 52deb3e: nothing. The gate passes, with no follow-up to offer
  - Round of `--source human` at 2b96116, for «Fix of the owner's second trial»: nothing. The gate passes
  - Round of `--source human` at 659b66b, for «Fix of the owner's third trial»: nothing. The gate passes

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features folder-first-launch` and verify `ka features-check --strict` exits 0
- [x] 10.2 Run the test commands of `server` and `browser-extension` and commit with `/ka:commit` once they pass

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at c0049bef: the owner said yes; the hub answers with that commit. Before the trial it ran 75e6fd3c (1.57.0)
  - at 30aa61a7, with the drop-downs' sheet and `master` merged in: the owner said yes; the hub answers with that commit. Before the trial it ran 75e6fd3c (1.57.0)
  - at 52981671, with the opaque opening: the owner said yes; the hub answers with that commit
  - at e46941d5, with the sheet's layer kept: the owner said yes; the hub answers with that commit
- [x] 12.2 Ask the owner who reviews the pull request and record the answer
  - A person reviews it: the owner, who tried it on the hub and on a phone, found two flickers that are fixed, and approved it

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive folder-first-launch -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- Then, in the email client's own repository, its dialog with the same rules.
