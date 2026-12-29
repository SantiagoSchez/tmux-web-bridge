# Name the question of a lone answer in Copilot CLI

## Why

Copilot CLI can ask several questions at once in a form. When only one of them is answered, its model gets the answer without its question: `User responded: 3`, where two answers read `User responded: base=PostgreSQL, copias=3`. The screen of Copilot CLI does show «Copias: 3», so nobody sees that the model has to guess. It happens both from the card of «Agentes» and in the window itself, with Copilot CLI 1.0.129 (Issue [#265](https://github.com/SantiagoSchez/tmux-web-bridge/issues/265)).

## What Changes

- **From the card.** When only one question of a Copilot CLI form has an answer, the hub writes «(sin contestar)» in another one, so the model gets `nota=(sin contestar), copias=3`. Until now it did so only when the last question has options and takes one answer; a last question with a text, a number or several answers was left out.
- **From the window.** The kit's `PostToolUse` hook for Copilot CLI adds a note for the model to such a result: how many questions the form had, that only one was answered and that Copilot CLI does not say which.
- With two answers or more, or in a form with one question, nothing changes. Claude Code and Antigravity change nothing either.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `task-agent-reply`: a lone answer sent from the card reaches Copilot CLI with its question, at the cost of a «(sin contestar)» in another one, also where the last question could go without an answer.
- `agent-providers`: the kit tells Copilot CLI's model when a form with several questions got a lone answer with no name.

## Impact

- **Layers**: `server` (`server/src/answers.ts`, `shared/agents.ts`, `shared/agent-copilot.ts`) and `host-kit` (`host-kit/copilot-hook.sh`).
- **External services**: none. The tool is the Copilot CLI installed on each machine.
- **Contracts**: the kit's `PostToolUse` hook for Copilot CLI may now answer `{"additionalContext": "…"}`, which Copilot CLI already reads, instead of `{}`. No API payload, stored data or environment variable changes.
- **Rollout**: the part of the card comes with the hub. The part of the window reaches each machine when its kit is updated.

## Non-goals

- Naming the question of an answer given in the window: the hook gets the same text as the model and cannot know which one it was.
- A lone answer so long that Copilot CLI replaces it with «Output too large to read at once»: the kit adds nothing to it.
- Changing what the card shows or when «Enviar» is active.
