# Design

## Context

See proposal.md, Why. The dialog lives in a shadow root attached to a `div` the content script appends to `document.body` (`#twb-launcher-root`). For any listener outside the shadow root, a key event typed in one of its fields is retargeted to that `div`, so a page that ignores keys typed into `input` and `textarea` does not recognise them as typing.

`openDialog()` in `trello-extension/src/content.ts` adds one `keydown` listener on `document` in the capture phase while the dialog is open. It answers Escape and Ctrl/Cmd+Enter and calls `stopPropagation()` on every `keydown`.

What Trello listens to was read on a public board through the DevTools protocol (`DOMDebugger.getEventListeners`), on 2026-12-03:

| Target | Listeners |
|---|---|
| `window` | `keydown` (capture), `keydown` |
| `document` | `keydown`, `keyup`, `keypress` (three listeners) |

With a stand-in for the dialog (a `textarea` in a shadow root and the same `keydown` stopper), pressing `w`, `q` and `f` with real key events left «w» in the field: `q` and `f` reached Trello's `keypress` listeners on `document`, Trello acted on them, and `f` moved the focus to Trello's own filter field. Stopping `keypress` and `keyup` too, the same way, let `w q f b t l m d a c` and a space reach the field, with the focus kept.

## Goals / Non-Goals

**Goals:**

- Trello's listeners on `document` and below see no key event while the dialog is open.

**Non-Goals:**

- Keeping Trello's listeners on `window` from seeing the keys: what they do today does not break typing (see Risks).

## Decisions

### D1. The dialog stops keydown, keypress and keyup in the capture phase of document

**Context.** `keypress` and `keyup` are separate events: stopping `keydown` does not keep them from reaching Trello, and Trello's shortcuts answer `keypress`.

**Decision.** While the dialog is open, the content script listens to `keydown`, `keypress` and `keyup` on `document` in the capture phase and calls `stopPropagation()` on each; only the `keydown` listener answers Escape and Ctrl/Cmd+Enter. Closing the dialog removes all three listeners. `stopPropagation()` keeps the default action, so the character is still written into the field. Escape closes the dialog on its `keydown`, before its `keyup` comes, so closing by Escape leaves one more `keyup` listener on `document` in the capture phase, with `once`, that stops that `keyup` and goes away.

**Alternatives.**

- Listening on `window` in the capture phase. The content script runs at `document_idle`, after Trello registered its own `window` capture listener, which would still run first; it gains nothing over `document` and also hides the keys from Trello's `window` bubble listener, which the fix does not need.
- Stopping the events on the shadow host in the bubble phase. It stops Trello's `document` listeners as well, but leaves out any capture listener Trello adds to `document` later.
- Moving the dialog into an iframe of the extension, where key events never reach the page. It isolates the keyboard completely but changes how the dialog is built, styled and closed, for a bug three listeners fix.

**Consequences.** Stopping the event at `document` also keeps it from the dialog's own elements, so a key listener added to one of them would never run. The dialog has none today (its fields listen to `input`, `change` and `click`, which are other events). A later change that needs a key inside the dialog handles it in the `document` listener, as Escape and Ctrl/Cmd+Enter already are.

### D2. The fix is checked in Chrome on a public Trello board, not by an automated test

**Context.** The behaviour depends on Trello's page and its listeners. `content.ts` has no automated tests in the repository, by the layer's standards, and `logic.ts` must stay free of the DOM.

**Decision.** The extension is built with `TWB_EXTRA_HOSTS` and loaded in a headless Chrome on a public Trello board; the dialog is opened against a stand-in for the hub's `/api/ext/*` routes (fixed answers, launches logged), since the hub is not what the check is about, and real key events check each scenario of the spec. The check is seen failing first: with only `keydown` stopped, `q` and `f` do not reach the prompt.

**Consequences.** Nothing in CI guards the behaviour; a regression shows only in Chrome. The layer's standards gain a convention naming the three events, so a review asks for them.

## Risks / Trade-offs

- [Trello's `window` listeners still see `keydown`] → Checked: with them running, every key reached the field and the focus stayed. If Trello moves its shortcuts to `window`, the fix stops working; the convention in the layer's standards says where to look.
- [Stopping the events on `document` keeps them from a key listener on a dialog element] → The dialog has none today; D1's consequences say where a new one goes.
