# Dictate the prompt when launching an agent

Issue: [#287](https://github.com/SantiagoSchez/tmux-web-bridge/issues/287)

## Why

The owner dictates to an agent that is already open, but has to type the prompt of a new one. The forms that launch an agent have no 🎤: neither the panel's, nor the shared dialog that the browser extension shows on Trello and GitHub and a mail client shows on a message. On a phone, where typing costs the most, the prompt is the longest text of the form.

## What Changes

- Every prompt field of a launch form gets the 🎤 button and the dictation shortcut: «Nueva tarea», the form of a card or an issue, automations, scheduled messages, «Nuevo worktree» and the shared launch dialog.
- They follow the hub's dictation settings with nothing to set again: on or off, recording mode, shortcut, voice model, cleanup, glossary and time limit. «Enviar al terminar» does not apply: a dictation never launches anything.
- Each phrase goes in at the cursor as it is heard. At the end, the cleaned text replaces what was dictated and nothing else of the field.
- The hub gains a dictation that returns text instead of typing it into a pane.
- The shared dialog, which has no session, dictates with a permission that the hub hands to its client together with the machines. That permission opens the dictation and nothing else, and lasts as long as the client's access token.
- The extension lets its dialog use the microphone. A client that does not do so yet keeps its dialog as it is today, with no 🎤.

Contract changes, all optional and additive:

- `ExtTargets`, the answer of `GET /api/ext/targets`, gains `dictation?`: the permission, the recording mode and the shortcut. It comes only with dictation on and a read-write token.
- `init`, the client's first message to the dialog, gains `microphone?`: the client's frame lets the dialog use the microphone.
- `/ws/dictate` takes `to=text` in place of `host` and `pane`, and its `stop` message gains an optional `context`.
- New websocket `/ws/ext/dictate`, opened with that permission.

No stored data, environment variable or push payload changes.

## Capabilities

### New Capabilities

- `prompt-dictation`: dictating into the prompt field of a launch form, in the panel and in the shared dialog: where the 🎤 is, where the text goes, which settings apply, and the dialog's permission to dictate.

### Modified Capabilities

- `shared-launch-dialog`: the dialog may open one connection to the hub, the dictation's; Escape discards a dictation before it closes anything; and the client says whether its frame has the microphone.
- `browser-extension`: the extension gives its dialog the microphone, and Escape discards a dictation before it closes the dialog.
- `trello-launch-dialog`: on a Trello board, Escape discards a dictation before it closes the dialog.
- `task-board`: an Escape that a dictation takes closes none of the windows over the board.

## Non-goals

- The mail client's own change: its frame has to allow the microphone and say so. It lives in another repository and ships on its own, after the release that has this.
- Other text fields: notes, the answers to an agent from the board, the prompt templates of the settings.
- The text fields of Trello and GitHub themselves.
- Dictating with a hub on `http://`: browsers give the microphone to secure pages only, as in the panel today.
- New dictation settings, or settings of their own for these forms.

## Impact

- **server** (with `shared/`): `live-dictation.ts`, the two websockets and the targets route of `index.ts`, the permission in `access-tokens.ts`, `types.ts`, `launch-dialog.ts`, `dictation.ts`, and a new module with the rules of the text in the field.
- **web**: `dictation.ts` splits into what records and what each place does with the text; `Mic.tsx`, `WindowView.tsx` and the five prompt fields; the dialog's page, its content policy in `one-file.ts` and its boundary rule.
- **browser-extension**: the permission of its two frames and the new field of `init`.
- **Documents**: `docs/launch-dialog.md`, the example client, `README.md`, the standards of the three layers, the changelog and the feature catalogue.
- **External services**: none is called. Trello and GitHub are the pages the extension's dialog opens on.
