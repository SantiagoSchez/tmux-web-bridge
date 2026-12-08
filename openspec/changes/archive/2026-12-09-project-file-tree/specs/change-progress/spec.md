# Spec Delta

## MODIFIED Requirements

### Requirement: The open window's header fits its width

The header of an open window SHALL never be wider than the room the page gives it, so the page is never wider than the screen. Of the parts the header has (a computer's has no back button), back, a minimum of the window's name, the ± button and «⋯» SHALL always show. The change buttons SHALL give up their room first: one that does not fit whole cuts its text with «…», and one with no room left is not shown.

#### Scenario: A phone with a change and changed files

- **GIVEN** a phone 411 px wide showing window «feat/74-estado», whose pane's folder has the change «show-progress» at 116 of 121 tasks and changed files counted «+18,8k −1,5k»
- **WHEN** its header shows
- **THEN** back, part of the window's name, «☑ 95 %», «+18,8k» over «−1,5k» and «⋯» all show inside the screen, and the page does not scroll sideways

#### Scenario: Two changes on a narrow phone

- **GIVEN** a phone 360 px wide showing a window whose pane's folder has two active changes with tasks and changed files
- **WHEN** its header shows
- **THEN** back, part of the window's name, the ± button and «⋯» show inside the screen, the change buttons take the room left (a button cut with «…», or left out when no room is left), and the page does not scroll sideways

#### Scenario: A sheet over the window on a phone

- **GIVEN** the window of the first scenario open on that phone
- **WHEN** the owner opens «Ficheros cambiados» from the header
- **THEN** its tab is as wide as the screen and none of its controls is cut on the right
