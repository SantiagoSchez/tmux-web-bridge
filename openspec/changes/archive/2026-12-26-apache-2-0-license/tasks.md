# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/apache-2-0-license` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Look for tests of `browser-extension/scripts/build.mjs`, `stream-deck-plugin/scripts/build.mjs` and the `Dockerfile`, and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `browser-extension/scripts/build.mjs`, `stream-deck-plugin/scripts/build.mjs` and the `Dockerfile`: no tests; tests up to date. Building each package proves the copy (D1)

## 3. The license and its notice

- [x] 3.1 Add `LICENSE` with `gh api licenses/apache-2.0` and verify its text is the one of `https://www.apache.org/licenses/LICENSE-2.0.txt`, leading and trailing blank lines aside
- [x] 3.2 Verify in the git history that 2026 is the first year, and add `NOTICE` with the text the owner gave
- [x] 3.3 Add `"license": "Apache-2.0"` to the root `package.json` and verify `pnpm install --frozen-lockfile` still passes
- [x] 3.4 Add the section «Licencia» at the end of `README.md` and its link in the index at the top, and verify both links of the section point to files that exist
- [x] 3.5 Write the exception of D3 in `AGENTS.md` and in principle 8 of the base standards, and verify `git grep` finds the author's full name only in `NOTICE` and `README.md`
- [x] 3.6 Commit the group with `/ka:commit`; the commit carries the change's OpenSpec artifacts

## 4. The packages carry them

- [x] 4.1 Delegate this group to `ka-developer`: layers `server`, `web`, `browser-extension` and `stream-deck-plugin`, tasks 4.2 to 4.4, `design.md` (D1); the change has no spec delta
- [x] 4.2 Add `"license": "Apache-2.0"` to the `package.json` of the four layers
- [x] 4.3 Copy `LICENSE` and `NOTICE` in `browser-extension/scripts/build.mjs`, and verify `pnpm --filter browser-extension package` leaves both, identical to the root ones, at the root of the zip
- [x] 4.4 Copy them in `stream-deck-plugin/scripts/build.mjs`, and verify `pnpm --filter stream-deck-plugin package` validates the plugin and leaves both inside the `.streamDeckPlugin`, with `sdpi-components.LICENSE` still beside its library
- [x] 4.5 Copy them in the `Dockerfile` beside `VERSION`, and verify the image builds and holds both in `/app`
- [x] 4.6 Commit the group with `/ka:commit` once the tests of `browser-extension` and `stream-deck-plugin` pass

## Fix of round 1

- [x] F1.1 R1-01: «Licencia» of `README.md` names the fonts and `sdpi-components` with their licenses (D4), and both links point to folders that hold the license files
- [x] F1.2 Commit the group with `/ka:commit` once the tests of the layers pass

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run the test and typecheck commands of `server`, `web`, `browser-extension` and `stream-deck-plugin` and verify they pass
- [x] 5.2 Run `ka pr-check --before-review` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 With `/ka:update-docs`, add `LICENSE` and `NOTICE` to the documents table of the documentation standards, and to the release standards that every package handed out carries both from the root
- [x] 6.2 Add the changelog entry with `/ka:changelog` and verify it says what someone who uses or shares twb may do now
- [x] 6.3 Commit the group with `/ka:commit`

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - nothing to fix: D1 to D3 followed, and no spec delta to check
- [x] 7.2 The adversarial review does not apply: the change skips specs
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - round 1: approved, one suggestion fixed (R1-01); round 2: approved, nothing open; no follow-up to offer

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Verify that no requirement changes, so the catalogue needs no update, and that `ka features-check --strict` exits 0

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 24a574e: deployed on the owner's yes; the hub answers with that commit
- [x] 10.2 Ask the owner who reviews the pull request and record the answer: taken as good by the owner, with no manual review

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive apache-2-0-license -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
