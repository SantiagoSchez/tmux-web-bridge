# Proposal

## Why

A permission's notification has answer buttons. The hub types the answer only if the pane still shows «the very same menu», but it compares just the question's line and the options' labels. Most permissions of Claude Code ask the same («Do you want to proceed?») with the same options, and what changes, the command, is drawn above and never compared. So a late tap on the notice of one command approves whatever command is waiting now. Sampled on a real Claude Code 2.1.357, with its ordinary tools and in Code Mode: the permissions of `touch uno.txt` and `touch dos.txt` read as the same menu.

A security audit of the code found it before the 1.54.0 release. There is no GitHub issue: the owner asked for the fix in the chat.

## What Changes

- The identity of a menu covers the whole request on screen: everything in its box, from the box's top to the last option (the command, the diff, the folder, the question, the options with their descriptions), instead of the question's line and the labels cut to 90 characters.
- It holds while the cursor moves over the options and while the conversation above the box changes (Claude Code counts seconds there).
- It is compared through a SHA-256 made by the hub, instead of a 32-bit hash that two different commands can be made to share.
- Nothing changes in how the menu is read (question, options) nor in the keys that answer it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `push-notifications`: a new requirement says what an answer button is tied to, for every agent.

## Non-goals

- Telling apart two requests that look exactly the same on screen, such as the same command asked twice in a row: the button of the first answers the second, which is the same request.
- Telling apart two requests cut by a low pane that show the same rows: the hub compares only what the screen shows. See the design's risks.
- Closing the time between the hub's reading of the screen and its keystroke, which tmux gives no way to join.
- Showing the command in the notification's text.
- Changing which menus get buttons, or how many.

## Impact

- Layers: `server` (`shared/choices.ts`, `shared/agent-copilot.ts`, `server/src/notifications.ts` and their tests). `web` imports `shared/` but does not read a menu; its service worker passes `respond.fingerprint` through untouched.
- Contract: `PushPayload.respond.fingerprint` and `RespondRequest.fingerprint` stay strings, 64 characters long instead of 8. In `shared/`, `ChoicePrompt.fingerprint` becomes `ChoicePrompt.identity`, the text itself, which never leaves the hub.
- A notice sent before the hub is updated is refused after it («la pregunta ya no está»): the tap opens the panel, as with any stale button.
- External services: none new. The push services carry the payload, encrypted, as before.
