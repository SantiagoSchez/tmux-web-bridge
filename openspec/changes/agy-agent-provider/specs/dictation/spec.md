## MODIFIED Requirements

### Requirement: An input box with an attachment is not emptied

Before emptying an agent's input box, the hub SHALL read it from the screen. When it holds an attachment (an image or a long paste, which Claude Code shows as `[Image #n]` or `[Pasted text #n …]` in its box, and Antigravity as a line `📎 … media attached` right above its box), the hub SHALL leave the box and the phrases as they are and the panel SHALL say why.

#### Scenario: Not replaced when the box holds an attachment

- **GIVEN** «Limpieza» on and Claude Code waiting with `[Pasted text #1 +30 lines]` (or `[Image #1]`) in its input box
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** no key is sent to empty the box, the attachment and the phrases stay as they were, and the panel says the text was left as heard because the box holds an attachment

#### Scenario: An attachment earlier in the conversation does not count

- **GIVEN** «Limpieza» on and Claude Code waiting with an empty input box, and `[Image #1]` in an earlier message shown above it
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** the box holds only the cleaned text

#### Scenario: An Antigravity box with a pending image

- **GIVEN** «Limpieza» on and `agy` waiting with `▸ 📎 1 media attached (file, 75 B, image/png)` right above its input box
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** no key is sent to empty the box, the attachment and the phrases stay as they were, and the panel says why

#### Scenario: An image sent earlier in an Antigravity conversation

- **GIVEN** «Limpieza» on and `agy` waiting with an empty input box, and `▸ 📎 1 image(s) (75 B)` in an earlier message shown above it
- **WHEN** the owner dictates five words, the dictation ends and the cleanup succeeds
- **THEN** the box holds only the cleaned text
