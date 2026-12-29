// Trello's design tokens (--ds-*) reach the shadow root too, since custom properties
// inherit: the dialog follows Trello's light and dark themes. The fallbacks are the light
// ones, which the dialog takes on GitHub. The buttons on GitHub's pages use its own tokens.

/** On Trello: the button on each card, shown while the card is hovered or the button focused. */
export const TRELLO_PAGE_CSS = `
li[data-testid="list-card"] { position: relative; }
.twb-launch {
  position: absolute;
  top: 6px;
  right: 40px;
  z-index: 30;
  display: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--ds-surface-overlay, #fff);
  color: var(--ds-icon-subtle, #626f86);
  box-shadow: var(--ds-shadow-raised, 0 1px 1px #091e4240, 0 0 1px #091e424f);
  cursor: pointer;
}
li[data-testid="list-card"]:hover > .twb-launch,
.twb-launch:focus-visible,
.twb-launch.twb-return { display: flex; }
.twb-launch:hover { background: var(--ds-surface-overlay-hovered, #f1f2f4); color: var(--ds-icon, #44546f); }
.twb-launch:focus-visible { outline: 2px solid var(--ds-border-focused, #388bff); outline-offset: 1px; }
`;

/**
 * On GitHub: the button beside an issue's title (floating at the top right when the page has
 * no title the extension finds), and the one on each row of the issue list, shown on hover.
 */
export const GITHUB_PAGE_CSS = `
.twb-launch-issue, .twb-launch-row {
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--borderColor-default, #d1d9e0);
  border-radius: 6px;
  background: var(--bgColor-default, #fff);
  color: var(--fgColor-muted, #59636e);
  cursor: pointer;
}
.twb-launch-issue { display: inline-flex; margin-left: 8px; vertical-align: middle; }
.twb-launch-issue.floating { position: fixed; top: 72px; right: 16px; z-index: 100; box-shadow: var(--shadow-resting-medium, 0 1px 3px #1f232826); }
[data-twb-row] { position: relative; }
.twb-launch-row { position: absolute; top: 50%; right: 56px; z-index: 2; display: none; transform: translateY(-50%); }
[data-twb-row]:hover > .twb-launch-row,
.twb-launch-row:focus-visible,
.twb-launch-row.twb-return { display: flex; }
.twb-launch-issue:hover, .twb-launch-row:hover { background: var(--bgColor-muted, #f6f8fa); color: var(--fgColor-default, #1f2328); }
.twb-launch-issue:focus-visible, .twb-launch-row:focus-visible { outline: 2px solid var(--focus-outlineColor, #0969da); outline-offset: 1px; }
`;

/**
 * In the content script's shadow root: the modal dialog that holds the extension's page, which
 * covers the window and shows nothing of its own (the hub's page draws the veil and the card),
 * and the toasts.
 */
export const OVERLAY_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.dialog {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  background: transparent;
  /* A browser paints a frame opaque when its colour scheme differs from its page's. */
  color-scheme: light;
}
.dialog:not([open]) { display: none; }
.dialog::backdrop { background: transparent; }
.dialog iframe { display: block; width: 100%; height: 100%; border: 0; color-scheme: light; }
/* A popover, to show over the dialog too: its own look replaces the browser's. */
.toasts {
  position: fixed;
  inset: auto auto 16px 16px;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: visible;
  background: transparent;
  max-width: min(420px, calc(100vw - 32px));
  font: 14px/20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", Ubuntu, sans-serif;
}
.toasts:popover-open { display: flex; flex-direction: column; gap: 8px; }
.toast {
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--ds-background-neutral-bold, #44546f);
  color: var(--ds-text-inverse, #fff);
  box-shadow: var(--ds-shadow-overlay, 0 8px 12px #091e4226, 0 0 1px #091e424f);
  cursor: pointer;
}
.toast.warn { background: var(--ds-background-warning-bold, #f5cd47); color: var(--ds-text-warning-inverse, #172b4d); }
.toast.error { background: var(--ds-background-danger-bold, #c9372c); }
`;

/**
 * The extension's page (shell.html): the frame of the hub's dialog, and the card shown when
 * there is none, in twb's colours (Catppuccin Frappé and Latte).
 */
export const SHELL_CSS = `
:root { color-scheme: light; }
html, body { margin: 0; height: 100%; overflow: hidden; background: transparent; }
iframe { display: block; width: 100%; height: 100%; border: 0; color-scheme: light; }
.veil {
  position: fixed;
  inset: 0;
  display: flex;
  padding: 16px;
  overflow-y: auto;
  background: #11111b99;
  font: 15px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --card: #292c3c;
  --text: #c6d0f5;
  --button: #414559;
  --accent: #ca9ee6;
  --on-accent: #232634;
}
.veil[data-theme='light'] {
  background: #4c4f6959;
  --card: #e6e9ef;
  --text: #4c4f69;
  --button: #ccd0da;
  --accent: #8839ef;
  --on-accent: #dce0e8;
}
.card {
  box-sizing: border-box;
  width: min(380px, 100%);
  margin: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  border-radius: 16px;
  background: var(--card);
  color: var(--text);
  box-shadow: 0 8px 24px #0006;
  color-scheme: dark;
}
.veil[data-theme='light'] .card { color-scheme: light; }
.card p { margin: 0; overflow-wrap: anywhere; }
.buttons { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
button { padding: 8px 14px; border: 0; border-radius: 8px; background: var(--button); color: inherit; font: inherit; cursor: pointer; }
button.primary { background: var(--accent); color: var(--on-accent); }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
`;
