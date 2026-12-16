// Which name heads a space with a single window, shown as one row that is both: the list's row,
// the open window's header, its menu and the palette all ask here, so they agree.

import type { SessionInfo, WindowInfo } from './types.js';

export interface OneWindowNames {
  /** The name that heads the row, the header's title, the menu's title, the palette's entry. */
  lead: string;
  /** The other name, shown small; empty when both names are the same. */
  other: string;
  /** The leading name is a window's name set by hand (never the case of an automatic name): it carries the pinned mark. */
  pinned: boolean;
  /** The window's name is the one tmux gave on its own (its pane's command): a small line that shows the command leaves `other` out. */
  auto: boolean;
}

/**
 * The window's name leads, since it changes with the work (a title Claude Code gives, a name set
 * by hand), unless tmux named it after the command of its active pane (`automatic-rename`):
 * then the space's leads, so a list of shells does not read «zsh», «zsh», «zsh».
 */
export function oneWindowNames(session: SessionInfo, window: WindowInfo): OneWindowNames {
  const active = window.panes.find((p) => p.active) ?? window.panes[0];
  const auto = !window.pinned && window.name === active?.command;
  const [lead, other] = auto ? [session.name, window.name] : [window.name, session.name];
  return { lead, other: other === lead ? '' : other, pinned: window.pinned, auto };
}
