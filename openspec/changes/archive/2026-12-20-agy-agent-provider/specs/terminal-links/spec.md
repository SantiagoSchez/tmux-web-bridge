## ADDED Requirements

### Requirement: agy's image lines open the images they stand for

In a pane running `agy`, the terminal SHALL link each line `📎 N image(s) (T)` of a sent message to the images of that message: the latest user message of the pane's conversation with N images that add up to T. Tapping it SHALL open each image in the panel's file viewer; with a mouse, resting on it SHALL preview the first. The hub SHALL only answer files the conversation saved as uploads. When no message matches, the panel SHALL show an error toast and open nothing.

#### Scenario: One image sent

- **GIVEN** a pane running `agy` whose conversation sent a screenshot of 75 B, shown as `▸ 📎 1 image(s) (75 B)`
- **WHEN** the user taps that line
- **THEN** the panel's file viewer opens that screenshot

#### Scenario: Two images in one message

- **GIVEN** a pane running `agy` whose conversation sent two images in one message, shown as `▸ 📎 2 image(s) (1.2 MB)`
- **WHEN** the user taps that line
- **THEN** the panel opens both images in the file viewer

#### Scenario: The same count and size twice

- **GIVEN** a conversation that sent two messages shown as `▸ 📎 1 image(s) (75 B)`
- **WHEN** the user taps either line
- **THEN** the viewer opens the image of the later message

#### Scenario: Nothing matches

- **GIVEN** a pane running `agy` whose conversation has no message with 3 images
- **WHEN** the user taps a line `▸ 📎 3 image(s) (2 MB)` left on the screen
- **THEN** the panel shows an error toast saying it cannot find those images and opens nothing

#### Scenario: A line in a Claude Code pane

- **GIVEN** a pane running Claude Code whose screen shows the text `📎 1 image(s) (75 B)`
- **WHEN** the user looks at the terminal
- **THEN** the text is not a link
