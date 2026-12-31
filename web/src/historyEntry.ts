// What the current history entry holds, kept to give it back when the browser replaces it:
// opening the address on screen again (a link to it, the address typed once more) takes the
// entry that was current, and Firefox leaves it with no state, where Chromium and WebKit
// keep it. That entry can be a page's or a layer's (backButton.ts). Every entry the app
// writes goes through here, and this popstate listener is the first: the back button's and
// the router's read the state as it was. An entry the browser adds is left as it comes.

let href = location.href;
let state: unknown = history.state;
let length = history.length;

function remember(): void {
  href = location.href;
  state = history.state;
  length = history.length;
}

export function pushEntry(next: unknown, url?: string): void {
  history.pushState(next, '', url);
  remember();
}

export function replaceEntry(next: unknown, url?: string): void {
  history.replaceState(next, '', url);
  remember();
}

window.addEventListener('popstate', () => {
  // Replaced, not added: the history is as long as it was. An added one, with the same
  // address too, has no state to get back.
  if (history.state === null && location.href === href && history.length === length) history.replaceState(state, '');
  remember();
});
