import { signal } from '@preact/signals';
import { hideHoverTip } from './components/HoverTip';

// Dragging a row of the list (a machine, a space, a window) to a new place among its
// siblings. Pointer events rather than HTML drag and drop: Firefox does not start a drag on
// a button, and phones do not drag at all. With a mouse the drag starts after a few pixels;
// on a touch screen, after a long press, so a tap still taps and a swipe still scrolls.

export type DragKind = 'host' | 'space' | 'window';

/** A row that can be dragged: its element carries data-drag, data-group and data-id with these. */
export interface DragItem {
  kind: DragKind;
  /** Host id, session id or window id. */
  id: string;
  /** What its siblings share: '' for machines, the host id for spaces, host and session ids for windows. */
  group: string;
  /** A drop that moves it: it lands before the sibling now at `index` (their count: last). */
  drop: (index: number) => void;
}

/** The row being dragged: where it was among its siblings and where it would land (null: nowhere). */
export const listDrag = signal<{ kind: DragKind; id: string; group: string; from: number; index: number | null } | null>(null);

/** The attributes that make an element a row `startListDrag` finds among its siblings. */
export function dragAttrs(kind: DragKind, group: string, id: string) {
  return { 'data-drag': kind, 'data-group': group, 'data-id': id };
}

/**
 * The class of the row at `index` of its siblings (`last`: the last one): the dragged one
 * fades, and a line shows where it would land; nothing when it would not move.
 */
export function dropClass(kind: DragKind, group: string, id: string, index: number, last: boolean): string {
  const drag = listDrag.value;
  if (!drag || drag.kind !== kind || drag.group !== group) return '';
  if (drag.id === id) return 'dragged';
  if (drag.index === null || drag.index === drag.from || drag.index === drag.from + 1) return '';
  if (drag.index === index) return 'drop-before';
  return last && drag.index === index + 1 ? 'drop-after' : '';
}

/** How long a finger holds a row before it lifts, and how far it may move meanwhile. */
const LONG_PRESS_MS = 400;
const TOUCH_SLOP = 8;
/** How far a mouse moves before the drag starts. */
const MOUSE_SLOP = 6;
/** Near the list's top or bottom edge (px), it scrolls by SCROLL_STEP px a frame. */
const EDGE = 48;
const SCROLL_STEP = 8;
/** How long after a drop the click it leaves (and Android's after a long press) is swallowed. */
const SWALLOW_MS = 500;

/** A row is lifted, or was just dropped: the list does not scroll and no browser menu opens. */
let lifted = false;

/**
 * Stops a touch from scrolling `tree` while a row is lifted, and the long press's browser menu.
 * Registered once, before any touch: Chrome decides at touchstart whether a touch's scroll
 * can be cancelled, so a listener added when the row lifts may come too late.
 */
export function guardTouch(tree: HTMLElement): () => void {
  const block = (e: Event) => {
    if (lifted) e.preventDefault();
  };
  tree.addEventListener('touchmove', block, { passive: false });
  tree.addEventListener('contextmenu', block);
  return () => {
    tree.removeEventListener('touchmove', block);
    tree.removeEventListener('contextmenu', block);
  };
}

/** For a `pointerdown` on a row: drags it among its siblings, if the pointer goes on to drag. */
export function startListDrag(down: PointerEvent, item: DragItem): void {
  if (down.button !== 0 || listDrag.value) return;
  const tree = (down.currentTarget as HTMLElement).closest<HTMLElement>('.tree');
  if (!tree) return;
  const siblings = () => [...tree.querySelectorAll<HTMLElement>(`[data-drag="${item.kind}"]`)].filter((e) => e.dataset.group === item.group);
  const from = siblings().findIndex((e) => e.dataset.id === item.id);
  if (from < 0) return;
  const touch = down.pointerType !== 'mouse';
  let dragging = false;
  let y = down.clientY;
  let frame = 0;

  const follow = () => {
    const box = tree.getBoundingClientRect();
    if (y < box.top + EDGE) tree.scrollTop -= SCROLL_STEP;
    else if (y > box.bottom - EDGE) tree.scrollTop += SCROLL_STEP;
    const els = siblings();
    // Only over its own machine (spaces) or space (windows): elsewhere it lands nowhere.
    const zone = els[0]?.parentElement?.getBoundingClientRect();
    let index: number | null = null;
    if (zone && y >= zone.top && y <= zone.bottom) {
      const at = els.findIndex((e) => {
        const r = e.getBoundingClientRect();
        return y < r.top + r.height / 2;
      });
      index = at < 0 ? els.length : at;
    }
    const drag = listDrag.value;
    if (drag && drag.index !== index) listDrag.value = { ...drag, index };
    frame = requestAnimationFrame(follow);
  };
  const begin = () => {
    dragging = true;
    lifted = touch;
    hideHoverTip();
    getSelection()?.removeAllRanges();
    document.body.classList.add('list-dragging');
    if (touch) navigator.vibrate?.(10);
    listDrag.value = { kind: item.kind, id: item.id, group: item.group, from, index: from };
    frame = requestAnimationFrame(follow);
  };
  const timer = touch ? setTimeout(begin, LONG_PRESS_MS) : undefined;

  const move = (e: PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    y = e.clientY;
    if (dragging) return;
    const far = Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY);
    if (touch && far > TOUCH_SLOP) end(e); // a swipe: the list scrolls
    else if (!touch && far >= MOUSE_SLOP) begin();
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    clearTimeout(timer);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    if (!dragging) return;
    cancelAnimationFrame(frame);
    const drop = listDrag.value?.index ?? null;
    listDrag.value = null;
    document.body.classList.remove('list-dragging');
    // The click the release leaves would open the row or fold it; on Android it also comes
    // after a long press released without moving.
    const swallow = (ev: Event) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    addEventListener('click', swallow, { capture: true });
    setTimeout(() => {
      removeEventListener('click', swallow, { capture: true });
      lifted = false;
    }, SWALLOW_MS);
    if (e.type === 'pointerup' && drop !== null) item.drop(drop);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}
