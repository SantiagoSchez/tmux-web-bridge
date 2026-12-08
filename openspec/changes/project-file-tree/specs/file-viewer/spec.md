# Spec Delta

## ADDED Requirements

### Requirement: The changed files show as a tree on demand

«Ficheros cambiados» SHALL have a switch between the list and a tree of folders. Each device SHALL remember the switch across reloads; a device that never used it SHALL show the list. The tree SHALL show the same files as the list, search included, under their folders, folders before files, each group in name order, ignoring letter case. Each file SHALL keep its status, its type's icon and its former path when renamed.

#### Scenario: Switching to the tree

- **GIVEN** «Ficheros cambiados» listing `web/src/app.ts`, `web/src/styles.css` and `README.md`
- **WHEN** the owner turns the tree on
- **THEN** it shows the folder `web/src` holding `app.ts` and `styles.css`, and then `README.md` at the root, each file with its status

#### Scenario: The choice survives a reload

- **GIVEN** the tree turned on in «Ficheros cambiados» on one computer
- **WHEN** the owner reloads the panel and opens «Ficheros cambiados» again
- **THEN** it shows the tree

#### Scenario: Searching in the tree

- **GIVEN** the tree of «Ficheros cambiados» with `web/src/app.ts`, `web/src/styles.css` and `server/src/app.ts`
- **WHEN** the owner types `app` in the search box
- **THEN** the tree shows `web/src` with `app.ts` and `server/src` with `app.ts`, and no `styles.css`

### Requirement: The tree of changed files joins single folders and folds

In the tree of «Ficheros cambiados», a folder whose only content is one folder SHALL show joined to it in one row (`web/src/components`), and each folder row SHALL show how many changed files it holds. Every folder SHALL start unfolded, and tapping a folder row SHALL fold or unfold it. What is folded SHALL be kept going into a diff and back, and cleared when «Ficheros cambiados» opens again.

#### Scenario: A chain of single folders

- **GIVEN** the changed files `web/src/components/Files.tsx` and `web/src/components/Tree.tsx`, and no other file under `web`
- **WHEN** the tree shows them
- **THEN** one folder row reads `web/src/components` with «2», holding `Files.tsx` and `Tree.tsx`

#### Scenario: Folding a folder

- **GIVEN** the tree showing the folder `web/src` with 3 files
- **WHEN** the owner taps the `web/src` row
- **THEN** its files are no longer shown, and the row still reads «3»

#### Scenario: A diff keeps the folds

- **GIVEN** the tree with `server/src` folded
- **WHEN** the owner opens the diff of `web/src/app.ts` and goes back
- **THEN** `server/src` is still folded
