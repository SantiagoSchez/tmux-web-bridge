# Proposal

## Why

A dictation types its text into the pane and stops there: the owner has to reach for Enter every time, which defeats talking to Claude Code hands-free. And the dictation shortcut ignores the recording mode chosen for the 🎤 button: it records while held and also toggles on a short press, so a quick press meant as push-to-talk starts a recording that does not stop on release. GitHub Issue #88.

## What Changes

- A new hub setting in Ajustes › Dictado, «Enviar al terminar», off by default: when on, the hub presses Enter in the pane right after typing the dictated text, but only when a poll right before typing finds the pane running Claude Code, marked by the kit as waiting (🤖) or finished (✅), and not in tmux's copy mode. While Claude Code works, in a permission or a question, in a terminal, in copy mode, or when the poll fails, the text is typed without Enter, as today. A dictation that heard nothing types nothing and sends nothing.
- A dictation sent with Enter goes without the trailing space a dictation adds today to keep the next one apart.
- The dictation shortcut follows the recording mode of the 🎤 button. «Mantener pulsado»: the shortcut records while held and sends on release; a press too short to say anything discards and says so. «Tocar y volver a tocar»: one press starts, the next press sends, and the release does nothing. Escape still discards in both.
- Ajustes › Dictado names the mode «Modo de grabación», for the button and the shortcut, and describes the shortcut according to the mode chosen.

## Capabilities

### New Capabilities

- `dictation`: how a dictation is started, stopped and delivered to the pane: the recording mode of the 🎤 button and of the shortcut, and sending the text with Enter.

### Modified Capabilities

None. `dictation-button` (what the button shows) and `keyboard-shortcuts` (which combination starts a dictation) keep their requirements.

## Impact

- Layers: `server` (`server/src/settings.ts`, the `/api/dictate` route, the paste into a pane) and `shared` (`HubSettings`, the shortcut's decision), `web` (`web/src/dictation.ts`, `web/src/components/Settings.tsx`).
- Contracts: `HubSettings` gains `dictationSend: boolean`. The panel and the hub ship together in one bundle, and the settings websocket message carries the new key; an older `settings.json` without it reads as `false`. No new endpoint and no environment variable.
- External services: none.

## Non-goals

- A per-device choice of sending: the setting is the hub's, like the rest of the dictation.
- A way to send one dictation and not the next (a modifier key, a second button).
- Changing what the 🎤 button shows (`dictation-button`).
