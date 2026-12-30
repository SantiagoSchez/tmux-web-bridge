import { effect, signal, untracked } from '@preact/signals';
import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { clampInto, jumpArc, placeChanges, planMoves, TRAIL_FADE_MS, TRAIL_PX, trailPoints, trailRows, trailShows, type Box, type Movement, type PlaceChange, type Point, type TrailPoint } from '../../shared/board-jump';
import type { BoardPlace } from '../../shared/board-teams';
import type { BoardColumn } from '../../shared/types';
import { isDesktop, prefs, reducedMotion } from './prefs';
import { lookNow, lookOnceThere } from './scrolledOut';
import { dialog, paletteOpen, settingsTab, sheet, taskDetail, taskLayer, wsStatus } from './state';
import { boardFilter } from './taskBoard';

// How a card of the board is seen to change column (design D6, D7, D8): its mascot leaps over a layer
// laid on the board while it does, or the card fades from one into the other. The places are measured
// before the board renders the new columns (beforeCardsMove) and again right after it (useBoardJumps),
// and all of it is moved with the Web Animations API, which leaves no style behind.

/** What the mascot takes to crouch before it leaves. */
const LEAD_MS = 120;
/** What it takes to stand again once landed. */
const LAND_MS = 200;
const FADE_MS = 240;
/** After the board appears, its tab comes back or the hub answers again, changes come with no movement. */
const GRACE_MS = 1000;
/** What can hold the focus on a card. */
const FOCUSABLE = 'button, a[href], input, textarea, select';

interface Move {
  from: BoardColumn;
  to: BoardColumn;
  movement: Movement;
  /** Where the mascot was, and the card as it was, to fade away, when they were in view. */
  mascot: DOMRect;
  card: DOMRect;
  ghost?: HTMLElement;
}

/** What was measured before a render that moves cards, until the render is done. */
interface Pending {
  moves: Map<string, Move>;
  /** Where every card was, when something jumps: the others slide from there. */
  cards: Map<string, DOMRect>;
  focus?: Focused & { to: BoardColumn };
}

/** A card and what had the focus in it. */
interface Focused {
  id: string;
  mark: string;
}

interface Trail {
  run: Animation;
  duration: number;
  dots: TrailPoint[];
  ink: readonly string[];
  /** The first of its dots still alive. */
  first: number;
}

interface Flight {
  flyer: HTMLElement;
  /** Takes away all the jump put on the board; `cut`, its trail too, which else goes out by itself. */
  end: (cut?: boolean) => void;
}

/** The board on screen, if any. */
let board: HTMLElement | null = null;
/** A change first seen before this comes with no movement: nobody was looking when it happened. */
let quietUntil = 0;
let pending: Pending | null = null;
/** What had the focus in a card and lost it to nothing: a control that disables itself while it sends. */
let dropped: Focused | null = null;
const flights = new Map<string, Flight>();
/** The old cards still fading, each as what removes it. */
const fading = new Set<() => void>();
const slides = new Set<Animation>();
const trails = new Set<Trail>();
let canvas: HTMLCanvasElement | null = null;

/** The mascots that have not landed: each column counts them where they come from until then. */
const inTheAir = signal<ReadonlyMap<string, { from: BoardColumn; to: BoardColumn }>>(new Map());

/** What to add to a column's count while mascots are on their way out of it or into it. */
export const heldCount = (column: BoardColumn): number => [...inTheAir.value.values()].reduce((n, m) => n + Number(m.from === column) - Number(m.to === column), 0);

function landed(id: string): void {
  if (!inTheAir.peek().has(id)) return;
  const left = new Map(inTheAir.peek());
  left.delete(id);
  inTheAir.value = left;
}

const columnOf = (column: BoardColumn) => board!.querySelector<HTMLElement>(`#tb-panel-${column}`)!;
const scrollerOf = (column: BoardColumn) => columnOf(column).querySelector<HTMLElement>('.tb-column-scroll')!;
const tabOf = (column: BoardColumn) => board!.querySelector<HTMLElement>(`#tb-tab-${column}`);
const cardOf = (id: string) => board!.querySelector<HTMLElement>(`.tb-columns .tb-card[data-task="${CSS.escape(id)}"]`);
const mascotOf = (card: HTMLElement) => card.querySelector<HTMLElement | SVGElement>('.tb-card-top > .mascot');

/** A computer has every column on the board; a phone, the one its strip is at. */
const inView = (column: BoardColumn) => isDesktop.peek() || !columnOf(column).inert;

/** Whether something lies over the board. */
const covered = () =>
  !!(sheet.value || settingsTab.value || taskLayer.value || paletteOpen.value || (dialog.value && (!isDesktop.value || dialog.value.kind !== 'menu')) || (!isDesktop.value && taskDetail.value));

const meets = (a: DOMRect, b: DOMRect) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
const inSight = (card: DOMRect, column: BoardColumn) => inView(column) && meets(card, scrollerOf(column).getBoundingClientRect()) && meets(card, board!.getBoundingClientRect());

/** What tells an element of a card from the others, in the card that takes its place. */
const markOf = (el: Element) => `${el.tagName} ${el.classList[0] ?? ''} ${el.getAttribute('href') ?? el.textContent}`;

/** A copy of a card that nothing can reach, to fade where the card was. */
function ghostOf(card: HTMLElement): HTMLElement {
  const ghost = card.cloneNode(true) as HTMLElement;
  for (const name of ['data-task', 'data-arriving', 'data-layer']) ghost.removeAttribute(name);
  for (const el of ghost.querySelectorAll('[id]')) el.removeAttribute('id');
  ghost.inert = true;
  return ghost;
}

/** The places of a board where every task has a card of its own. */
const asCards = (columns: ReadonlyMap<string, BoardColumn>) => new Map([...columns].map(([id, column]): [string, BoardPlace] => [id, { in: 'column', column }]));

/**
 * Called with the columns the board shows and those it is about to, while the page still shows the
 * former: what moves is measured from it. `since` says when a task's change was first seen.
 */
export function beforeCardsMove(shown: ReadonlyMap<string, BoardColumn>, next: ReadonlyMap<string, BoardColumn>, since: (id: string) => number): void {
  if (!board) return;
  for (const [id, flight] of flights) if (!next.has(id)) flight.end(true);
  const changes = placeChanges(asCards(shown), asCards(next));
  if (!changes.length) return;
  pending ??= { moves: new Map(), cards: new Map() };
  keepFocus(pending, changes);

  const watched = !document.hidden && !covered();
  // A card the board's filter leaves out has no element, and nothing to move.
  const plan = planMoves(watched ? changes.filter((c) => since(c.id) >= quietUntil && cardOf(c.id)) : [], {
    still: reducedMotion() || !prefs.value.mascots,
    limit: prefs.value.mascotJumps,
    flying: [...flights.keys()].filter((id) => !changes.some((c) => c.id === id)).length,
    inView,
  });
  if ([...plan.values()].includes('jump'))
    for (const card of board.querySelectorAll<HTMLElement>('.tb-columns .tb-card')) pending.cards.set(card.dataset.task!, card.getBoundingClientRect());

  const up = new Map(inTheAir.peek());
  // Ended once every card is measured: ending one changes the page.
  const overtaken: Flight[] = [];
  for (const {
    id,
    from: { column: from },
    to: { column: to },
  } of changes) {
    const card = cardOf(id);
    const flight = flights.get(id);
    const movement = plan.get(id);
    if (card && movement) {
      const rect = card.getBoundingClientRect();
      // A mascot that was still on its way leaves from where it is.
      const mascot = (flight?.flyer ?? mascotOf(card)!).getBoundingClientRect();
      pending.moves.set(id, { from, to, movement, mascot, card: rect, ghost: inSight(rect, from) ? ghostOf(card) : undefined });
    } else {
      pending.moves.delete(id);
    }
    if (flight) overtaken.push(flight);
    up.delete(id);
    if (movement === 'jump') up.set(id, { from, to });
  }
  for (const flight of overtaken) flight.end(true);
  inTheAir.value = up;
}

/** The card of the board an element is in, and how to find the element again in it. */
function focusedIn(el: Element): Focused | null {
  const id = board!.contains(el) ? el.closest<HTMLElement>('.tb-card')?.dataset.task : undefined;
  return id ? { id, mark: markOf(el) } : null;
}

/** A card that changes column is another element there: the focus it had is noted, to give it back. */
function keepFocus(into: Pending, changes: readonly PlaceChange[]): void {
  const active = document.activeElement;
  const held = active && active !== document.body ? focusedIn(active) : dropped;
  const change = changes.find((c) => c.id === held?.id);
  if (held && change) into.focus = { ...held, to: change.to.column };
}

const focusLost = (e: FocusEvent) => {
  if (!e.relatedTarget) dropped = focusedIn(e.target as Element);
};
/** The focus is somewhere again, or a press says where the owner is: nothing to give back. */
const focusSettled = () => (dropped = null);

/** Puts the focus on the card's new place, without scrolling to it: no column moves by itself. */
function giveFocusBack({ id, to, mark }: NonNullable<Pending['focus']>): void {
  const card = cardOf(id);
  if (!card || (document.activeElement && document.activeElement !== document.body)) return;
  // Out of a phone's view, the card takes no focus: the tab of its column does.
  const target = card.closest('[inert]') ? tabOf(to) : ([...card.querySelectorAll<HTMLElement>(FOCUSABLE)].find((el) => markOf(el) === mark) ?? card.querySelector<HTMLElement>('.tb-card-hit'));
  target?.focus({ preventScroll: true });
}

function layer(): HTMLElement {
  let el = board!.querySelector<HTMLElement>(':scope > .tb-jumps');
  if (!el) {
    el = document.createElement('div');
    el.className = 'tb-jumps';
    el.setAttribute('aria-hidden', 'true');
    board!.append(el);
  }
  return el;
}

/** The layer is there only while something is on it. */
function tidy(): void {
  const el = board?.querySelector(':scope > .tb-jumps');
  if (el && !el.childElementCount) el.remove();
}

const div = (className: string) => {
  const el = document.createElement('div');
  el.className = className;
  return el;
};

/**
 * What a movement changes in the page, once every movement is measured: a measure taken after a
 * change lays the page out again, once per card.
 */
type Write = () => void;

/** The old card fades where it was, clipped to its column. */
function leave({ ghost, card, from }: Move, keyframe: Keyframe, timing: KeyframeAnimationOptions): Write {
  if (!ghost) return () => {};
  const origin = board!.getBoundingClientRect();
  const box = scrollerOf(from).getBoundingClientRect();
  return () => {
    const clip = div('tb-jumps-clip');
    Object.assign(clip.style, { left: `${box.left - origin.left}px`, top: `${box.top - origin.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    Object.assign(ghost.style, { left: `${card.left - box.left}px`, top: `${card.top - box.top}px`, width: `${card.width}px`, height: `${card.height}px` });
    clip.append(ghost);
    layer().append(clip);
    const remove = () => {
      fading.delete(remove);
      clip.remove();
      tidy();
    };
    fading.add(remove);
    ghost.animate([keyframe], { ...timing, fill: 'forwards' }).finished.then(remove, remove);
  };
}

function fade(id: string, move: Move): Write {
  const gone = leave(move, { opacity: 0 }, { duration: FADE_MS });
  return () => {
    gone();
    cardOf(id)?.animate([{ opacity: 0, offset: 0 }], { duration: FADE_MS });
  };
}

/** The cards that make room go from where they were to where they are. */
function slide(were: ReadonlyMap<string, DOMRect>, moved: ReadonlyMap<string, Move>): Write {
  // Before measuring: a card still sliding would be measured halfway.
  for (const run of slides) run.cancel();
  slides.clear();
  // And before any card moves: one that slides is read where it is going, not where it starts.
  lookNow();
  const writes: Write[] = [];
  for (const card of board!.querySelectorAll<HTMLElement>('.tb-columns .tb-card')) {
    const id = card.dataset.task!;
    const was = were.get(id);
    if (!was || moved.has(id)) continue;
    const now = card.getBoundingClientRect();
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    const column = card.closest<HTMLElement>('.tb-column-scroll')!.getBoundingClientRect();
    if ((!dx && !dy) || card.closest('[inert]') || !(meets(was, column) || meets(now, column))) continue;
    writes.push(() => {
      // Its own layer from now on: dropping it when the slide ends makes a phone's Chrome flicker.
      card.dataset.layer = '';
      const run = card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, delay: 90, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
      slides.add(run);
      lookOnceThere(card, run.finished);
      run.finished.then(
        () => slides.delete(run),
        () => {},
      );
    });
  }
  return () => {
    for (const write of writes) write();
  };
}

/** A box, `by` px in from each side. */
const inset = (box: Box, by: number): Box => ({ left: box.left + by, top: box.top + by, right: box.right - by, bottom: box.bottom - by });

const centre = (r: DOMRect): Point => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/**
 * Where a jump starts or ends in the window: the mascot's place, brought to the edge of its column
 * when it is out of sight there; a column a phone does not show is its tab (design D8).
 */
function endOf(column: BoardColumn, mascot: DOMRect, half: number): { at: Point; tab: boolean } {
  const tab = inView(column) ? null : tabOf(column);
  if (tab) {
    const r = tab.getBoundingClientRect();
    return { at: { x: r.left + r.width / 2, y: r.bottom - 12 }, tab: true };
  }
  const strip = board!.querySelector('.tb-columns')!.getBoundingClientRect();
  return { at: clampInto(clampInto(centre(mascot), inset(scrollerOf(column).getBoundingClientRect(), half)), inset(strip, half)), tab: false };
}

/** The count of a column grows for an instant as a mascot lands in it. */
function mark(column: BoardColumn, color: string): void {
  const count = isDesktop.peek() ? columnOf(column).querySelector('.tb-count') : tabOf(column)?.querySelector('.tb-count');
  count?.animate([{ transform: 'scale(1.5)', color, offset: 0.35 }], { duration: 380, easing: 'ease-out' });
}

function jump(id: string, move: Move): Write {
  const card = cardOf(id);
  const mascot = card && mascotOf(card);
  if (!card || !mascot) return () => landed(id);
  const origin = board!.getBoundingClientRect();
  const home = mascot.getBoundingClientRect();
  const side = home.width;
  const half = side / 2;
  const strip = board!.querySelector('.tb-columns')!.getBoundingClientRect();
  const from = endOf(move.from, move.mascot, half);
  const to = endOf(move.to, home, half);
  const local = ({ x, y }: Point) => ({ x: x - origin.left, y: y - origin.top });
  const area = inset({ left: strip.left - origin.left, top: 0, right: strip.right - origin.left, bottom: strip.bottom - origin.top }, half);
  const arc = jumpArc(local(from.at), local(to.at), area);
  const land = LEAD_MS + arc.duration;

  const r = card.getBoundingClientRect();
  // Where the card opens from, seen from its corner; none for a card that nobody would see open.
  const opening = !to.tab && inSight(r, move.to) ? `${home.left + half - r.left}px ${home.top + home.height / 2 - r.top}px` : null;
  const color = getComputedStyle(card).getPropertyValue('--c');
  const gone = leave(move, { opacity: 0, transform: 'scale(.97)' }, { duration: 200, delay: 40 });
  return () => {
    const flyer = div('tb-flyer');
    flyer.style.width = flyer.style.height = `${side}px`;
    const body = div('tb-flyer-body');
    const copy = mascot.cloneNode(true) as SVGElement;
    copy.style.setProperty('--side', `${side}px`);
    copy.style.setProperty('--line', `${side}px`);
    body.append(copy);
    flyer.append(body);
    layer().append(flyer);
    card.dataset.arriving = '';

    // A card of «Hechas» draws its mascot smaller: it grows or shrinks on the way.
    const start = from.tab ? 1 : move.mascot.width / side;
    const travel = flyer.animate(
      Array.from({ length: 31 }, (_, i) => {
        const p = arc.at(i / 30);
        return { transform: `translate(${p.x - half}px, ${p.y - half}px) scale(${start + ((1 - start) * i) / 30})` };
      }),
      { duration: arc.duration, delay: LEAD_MS, fill: 'both' },
    );
    const total = land + LAND_MS;
    const squash = body.animate(
      [
        { transform: 'none', offset: 0 },
        { transform: 'scale(1.14, 0.78)', offset: (LEAD_MS * 0.7) / total },
        { transform: 'none', offset: (LEAD_MS + 60) / total },
        { transform: 'none', offset: land / total },
        { transform: 'scale(1.16, 0.8)', offset: (land + 80) / total },
        { transform: 'none', offset: 1 },
      ],
      { duration: total, fill: 'forwards' },
    );
    const runs = [travel, squash];
    if (from.tab) runs.push(flyer.animate([{ opacity: 0, offset: 0 }], { duration: LEAD_MS }));
    if (to.tab) runs.push(flyer.animate([{ opacity: 0 }], { duration: LAND_MS, delay: land, fill: 'forwards' }));
    else if (opening) {
      card.dataset.layer = '';
      runs.push(card.animate([{ clipPath: `circle(0px at ${opening})` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${opening})` }], { duration: 340, delay: land - 60, easing: 'cubic-bezier(.3, .6, .3, 1)', fill: 'backwards' }));
    }
    gone();
    // The trail runs under the mascot's feet, not through its middle.
    const trail: Trail = { run: travel, duration: arc.duration, dots: trailPoints((u) => ({ x: arc.at(u).x, y: arc.at(u).y + side * 0.15 })), ink: card.dataset.ink!.split(' '), first: 0 };
    addTrail(trail);

    const flight: Flight = {
      flyer,
      end: (cut = false) => {
        if (flights.get(id) !== flight) return;
        flights.delete(id);
        if (cut) {
          trails.delete(trail);
          for (const run of runs) run.cancel();
        }
        flyer.remove();
        delete card.dataset.arriving;
        landed(id);
        tidy();
      },
    };
    flights.set(id, flight);
    travel.finished.then(
      () => {
        landed(id);
        mark(move.to, color);
      },
      () => {},
    );
    squash.finished.then(
      () => flight.end(),
      () => {},
    );
  };
}

/**
 * The trails of every jump share one canvas of one pixel per square of the grid, scaled up by the
 * stylesheet: squares drawn side by side leave no hairlines, and there is little to paint.
 */
function addTrail(trail: Trail): void {
  if (!canvas) {
    canvas = document.createElement('canvas');
    const { width, height } = board!.getBoundingClientRect();
    canvas.width = Math.ceil(width / TRAIL_PX);
    canvas.height = Math.ceil(height / TRAIL_PX);
    canvas.style.width = `${canvas.width * TRAIL_PX}px`;
    canvas.style.height = `${canvas.height * TRAIL_PX}px`;
    layer().prepend(canvas);
    requestAnimationFrame(draw);
  }
  trails.add(trail);
}

function draw(): void {
  if (!canvas) return;
  const pen = canvas.getContext('2d')!;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  const now = Number(document.timeline.currentTime);
  for (const trail of trails) {
    const { run, duration, dots, ink } = trail;
    // Not started yet: no dot of it is born.
    const t = run.startTime === null ? 0 : now - Number(run.startTime) - LEAD_MS;
    while (trail.first < dots.length && t - dots[trail.first]!.u * duration >= TRAIL_FADE_MS) trail.first++;
    if (trail.first === dots.length) {
      trails.delete(trail);
      continue;
    }
    for (let i = trail.first; i < dots.length; i++) {
      const dot = dots[i]!;
      const age = t - dot.u * duration;
      // The dots are in the order the mascot passes them.
      if (age <= 0) break;
      const life = 1 - age / TRAIL_FADE_MS;
      const rows = trailRows(life);
      const x = Math.round(dot.x / TRAIL_PX);
      const y = Math.round(dot.y / TRAIL_PX) - Math.floor(rows / 2);
      pen.globalAlpha = Math.min(1, life * 1.3) * 0.85;
      for (let row = 0; row < rows; row++) {
        if (!trailShows(i, row, life)) continue;
        pen.fillStyle = ink[Math.floor((row / rows) * ink.length)]!;
        pen.fillRect(x, y + row, 1, 1);
      }
    }
  }
  if (trails.size) requestAnimationFrame(draw);
  else removeCanvas();
}

function removeCanvas(): void {
  canvas?.remove();
  canvas = null;
  tidy();
}

/** Every card is in its column at once: nothing stays in the air. */
function cancelAll(): void {
  for (const flight of flights.values()) flight.end(true);
  for (const remove of fading) remove();
  for (const run of slides) run.cancel();
  slides.clear();
  trails.clear();
  removeCanvas();
  if (inTheAir.peek().size) inTheAir.value = new Map();
}

/** After the render: what was measured before it moves to where it is now. */
function play(): void {
  const moved = pending;
  if (!moved || !board) return;
  pending = null;
  if (moved.focus) giveFocusBack(moved.focus);
  const writes: Write[] = [];
  if ([...moved.moves.values()].some((m) => m.movement === 'jump')) writes.push(slide(moved.cards, moved.moves));
  for (const [id, move] of moved.moves) writes.push((move.movement === 'jump' ? jump : fade)(id, move));
  for (const write of writes) write();
}

/** Moves the cards of the board at `root` as they change column, while it is on screen. */
export function useBoardJumps(root: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    board = root.current!;
    document.addEventListener('focusout', focusLost);
    document.addEventListener('focusin', focusSettled);
    document.addEventListener('pointerdown', focusSettled, true);
    const quiet = () => (quietUntil = Date.now() + GRACE_MS);
    quiet();
    const shownAgain = () => (document.hidden ? cancelAll() : quiet());
    document.addEventListener('visibilitychange', shownAgain);
    const hubBack = effect(() => {
      if (wsStatus.value === 'open') quiet();
    });
    const hidden = effect(() => {
      if (covered()) untracked(cancelAll);
    });
    // A change of filter takes cards away and brings others: what was on its way is not.
    const refiltered = effect(() => {
      void boardFilter.value;
      untracked(cancelAll);
    });
    // A jump is between two places measured as it starts: a swipe of the strip or a change of width leaves them behind.
    const strip = board.querySelector<HTMLElement>('.tb-columns')!;
    strip.addEventListener('scroll', cancelAll, { passive: true });
    let width = strip.clientWidth;
    const sizes = new ResizeObserver(() => {
      if (strip.clientWidth === width) return;
      width = strip.clientWidth;
      cancelAll();
    });
    sizes.observe(strip);
    return () => {
      document.removeEventListener('focusout', focusLost);
      document.removeEventListener('focusin', focusSettled);
      document.removeEventListener('pointerdown', focusSettled, true);
      dropped = null;
      document.removeEventListener('visibilitychange', shownAgain);
      strip.removeEventListener('scroll', cancelAll);
      sizes.disconnect();
      hubBack();
      hidden();
      refiltered();
      cancelAll();
      pending = null;
      board = null;
    };
  }, []);
  useLayoutEffect(play);
}
