import { useEffect, useMemo, useState } from 'preact/hooks';
import type { PanePreview, PreviewsResponse } from '../../../shared/types';
import { renderAnsi } from '../ansi';
import { appearance } from '../theme';

// The screens of panes as the hub reads them, to look at: the windows grid draws every pane's,
// the detail of a task only its agent's.

const POLL_MS = 2000;

/**
 * Screens of the panes, polled from the hub while the caller is mounted and the page visible:
 * every pane's, or with `pane` (`<machine>:<%pane>`) only that one's, and with null none. Only
 * the panes that changed since the previous poll come down.
 */
export function usePreviews(pane?: string | null): Record<string, PanePreview> {
  const [previews, setPreviews] = useState<Record<string, PanePreview>>({});
  useEffect(() => {
    if (pane === null) return;
    const only = pane === undefined ? '' : `&pane=${encodeURIComponent(pane)}`;
    let rev = 0;
    let known: Record<string, PanePreview> = {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const poll = async () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch(`/api/previews?since=${rev}${only}`);
          if (res.ok) {
            const data = (await res.json()) as PreviewsResponse;
            const gone = Object.keys(known).length !== data.alive.length;
            if (!stopped && (gone || Object.keys(data.panes).length)) {
              known = Object.fromEntries(data.alive.flatMap((k) => (data.panes[k] ?? known[k] ? [[k, data.panes[k] ?? known[k]]] : [])));
              setPreviews(known);
            }
            rev = data.rev;
          }
        } catch {
          /* hub unreachable: try again on the next poll */
        }
      }
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [pane]);
  return previews;
}

/** One pane's screen with its colours, placed in its window by cells. */
export function PaneShot({ preview: p }: { preview: PanePreview }) {
  const theme = appearance.value;
  const content = useMemo(() => renderAnsi(p.text, theme), [p.text, theme]);
  return (
    <span class="tile-pane" style={{ '--l': p.left, '--t': p.top, '--w': p.width, '--h': p.height }}>
      {content}
    </span>
  );
}
