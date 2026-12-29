import type { RefObject } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';

// Which cards of the board are scrolled out of view, read for all of them together (design D17): a
// moving mascot costs the main thread every frame, on screen or off it. Not an IntersectionObserver:
// while one observes, Chrome runs the main thread for every frame of any animation, the starfield's
// too.

interface Watched {
  /** What can scroll it out of view: its column, up and down, and the strip of the columns, sideways. */
  boxes: readonly Element[];
  /** What was last told of it; nothing until its first look. */
  out?: boolean;
  tell: (out: boolean) => void;
}

const watched = new Map<Element, Watched>();
/** How many of the watched are in each box, and in each list. */
const uses = new Map<Element, number>();
/** Over the boxes and the lists, while something is watched. */
let sizes: ResizeObserver | undefined;
let asked = false;

/** Cards on their way by a transform, each with what says it is there: drawn elsewhere than they are. */
let moving = new WeakMap<Element, Promise<unknown>>();

/**
 * Reads where everything is, and then tells what changed: a render between two reads would have the
 * browser lay the board out again for each card. A card on its way keeps what was read before it left.
 */
function look(): void {
  asked = false;
  const rects = new Map<Element, DOMRect>();
  const rectOf = (el: Element) => rects.get(el) ?? rects.set(el, el.getBoundingClientRect()).get(el)!;
  const changed: Watched[] = [];
  for (const [el, card] of watched) {
    if (card.out !== undefined && moving.has(el.closest('.tb-card')!)) continue;
    const a = el.getBoundingClientRect();
    const out = card.boxes.some((box) => {
      const b = rectOf(box);
      return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right;
    });
    if (out === card.out) continue;
    card.out = out;
    changed.push(card);
  }
  for (const card of changed) card.tell(card.out!);
}

/** One look for all that is asked at the same moment: once every card has rendered, before the paint. */
function askLook(): void {
  if (asked) return;
  asked = true;
  queueMicrotask(() => asked && look());
}

/** Reads every card where it is, for who has none on its way and is about to move some. */
export function lookNow(): void {
  moving = new WeakMap();
  look();
}

/** For who moves `card` with a transform until `there` settles: it is read again then, finished or cut. */
export function lookOnceThere(card: Element, there: Promise<unknown>): void {
  moving.set(card, there);
  const arrived = () => {
    // A later move of the same card is the one to wait for.
    if (moving.get(card) !== there) return;
    moving.delete(card);
    askLook();
  };
  there.then(arrived, arrived);
}

/** Watches an element of a card until what it returns is called. */
function watch(el: Element, tell: (out: boolean) => void): () => void {
  const boxes = [el.closest('.tb-column-scroll')!, el.closest('.tb-columns')!];
  // A list changes size when one of its cards grows by itself, which moves those below.
  const used = [...boxes, el.closest('.tb-list')!];
  watched.set(el, { boxes, tell });
  sizes ??= new ResizeObserver(look);
  for (const it of used) {
    const n = uses.get(it) ?? 0;
    uses.set(it, n + 1);
    if (n) continue;
    sizes.observe(it);
    if (boxes.includes(it)) it.addEventListener('scroll', look, { passive: true });
  }
  return () => {
    watched.delete(el);
    for (const it of used) {
      const n = uses.get(it)! - 1;
      if (n) {
        uses.set(it, n);
        continue;
      }
      uses.delete(it);
      sizes!.unobserve(it);
      it.removeEventListener('scroll', look);
    }
    if (watched.size) return;
    sizes!.disconnect();
    sizes = undefined;
  };
}

/** Whether the element is scrolled wholly out of its column, or of the strip of the columns, read while `watching`. */
export function useScrolledOut(ref: RefObject<HTMLElement | null>, watching: boolean): boolean {
  const [out, setOut] = useState(false);
  useLayoutEffect(() => (watching ? watch(ref.current!, setOut) : undefined), [watching]);
  // After every render, since a card that changes place or grows moves those around it.
  useLayoutEffect(() => {
    if (watching) askLook();
  });
  return out;
}
