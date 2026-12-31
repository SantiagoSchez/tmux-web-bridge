import { effect, signal, untracked } from '@preact/signals';
import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { clampInto, jumpArc, placeChanges, planMoves, TRAIL_FADE_MS, TRAIL_PX, trailPoints, trailRows, trailShows, type Box, type Movement, type PlaceChange, type PlaceEnd, type Point, type TrailPoint } from '../../shared/board-jump';
import type { BoardPlace } from '../../shared/board-teams';
import type { BoardColumn } from '../../shared/types';
import { isDesktop, prefs, reducedMotion } from './prefs';
import { lookNow, lookOnceThere } from './scrolledOut';
import { dialog, paletteOpen, settingsTab, sheet, taskDetail, taskLayer, taskTalk, wsStatus } from './state';
import { boardDrawn, boardFilter } from './taskBoard';

// How an agent of the board is seen to change place (design D6, D7, D8), from one column to another or
// between a card and a row of a team: its mascot leaps over a layer laid on the board while it does,
// or the one fades into the other. The places are measured before the board renders the new ones
// (beforeCardsMove) and again right after it (useBoardJumps), and all of it is moved with the Web
// Animations API, which leaves no style behind.

/** What the mascot takes to crouch before it leaves. */
const LEAD_MS = 120;
/** What it takes to stand again once landed. */
const LAND_MS = 200;
const FADE_MS = 240;
/** After the board appears, its tab comes back or the hub answers again, changes come with no movement. */
const GRACE_MS = 1000;
/** What can hold the focus on a card. */
const FOCUSABLE = 'button, a[href], input, textarea, select';
/** What draws an agent whole, and so fades out where it was: its card or its row. */
const WHOLE = '.tb-card, .tb-team-row';
/** How much of the head of a team stands for the mascot of an agent it draws none of. */
const HEAD_START_PX = 60;

interface Move {
  from: PlaceEnd;
  to: PlaceEnd;
  movement: Movement;
  /** Where the mascot was, or the head of the folded team that stood for it. */
  at: DOMRect;
  /** The mascot it had, none for that head, and the colours of its trail. */
  figure?: HTMLElement | SVGElement;
  ink?: string;
  color: string;
  /** Where its card or row was and, when in view, a copy of it to fade away. */
  card: DOMRect;
  ghost?: HTMLElement;
}

/** What was measured before a render that moves cards, until the render is done. */
interface Pending {
  moves: Map<string, Move>;
  /** Where every card was, when something jumps: the others slide from there. */
  cards: Map<string, DOMRect>;
  focus?: Focused & { to: PlaceEnd };
}

/** What had the focus on the board. */
interface Focused {
  /** The agent of the innermost card, row or gap it was in, and the card that one is part of. */
  id: string;
  card: string;
  gap: boolean;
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
  /** The card whose team it lands in, none for a card of its own. */
  card?: string;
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
/** What is on the layer and goes once it has played (old cards, envelopes), each as what removes it. */
const passing = new Set<() => void>();
const slides = new Set<Animation>();
const trails = new Set<Trail>();
let canvas: HTMLCanvasElement | null = null;

/** The mascots that have not landed: each column counts the cards among them where they come from until then. */
const inTheAir = signal<ReadonlyMap<string, { from?: BoardColumn; to?: BoardColumn }>>(new Map());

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
const onBoard = (selector: string) => board!.querySelector<HTMLElement>(`.tb-columns ${selector}`);
/** What stands for an agent on the board, so that whatever follows it looks nowhere else: its card, or its row in a team. */
const agentOf = (id: string) => onBoard(`.tb-card[data-task="${CSS.escape(id)}"]`) ?? onBoard(`.tb-team-row[data-task="${CSS.escape(id)}"]`);
const gapOf = (id: string) => onBoard(`.tb-team-gap[data-gap="${CSS.escape(id)}"]`);

/**
 * Where an agent is seen at one end of a move: its card or row; in a team that draws no row for it,
 * its mascot among those of the folded team, or else the team's head (design D5).
 */
function spotOf(id: string, { card }: Pick<PlaceEnd, 'card'>): HTMLElement | null {
  const own = agentOf(id);
  if (own || card === undefined) return own;
  const holder = agentOf(card);
  return holder?.querySelector<HTMLElement>(`[data-mini="${CSS.escape(id)}"]`) ?? holder?.querySelector<HTMLElement>('.tb-team-head') ?? null;
}

const mascotOf = (spot: Element) => spot.querySelector<HTMLElement | SVGElement>(':scope > .tb-card-top > .mascot, :scope > .tb-team-mascot > .mascot, :scope[data-mini] > .mascot');

/** A computer has every column on the board; a phone, the one its strip is at. */
const inView = (column: BoardColumn) => isDesktop.peek() || !columnOf(column).inert;

/** Whether something lies over the board. */
const covered = () =>
  !!(sheet.value || settingsTab.value || taskLayer.value || paletteOpen.value || (dialog.value && (!isDesktop.value || dialog.value.kind !== 'menu')) || (!isDesktop.value && (taskDetail.value || taskTalk.value)));

const meets = (a: DOMRect, b: DOMRect) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
export const inSight = (card: DOMRect, column: BoardColumn) => inView(column) && meets(card, scrollerOf(column).getBoundingClientRect()) && meets(card, board!.getBoundingClientRect());

/** The board while what changes on it is seen: on screen, with nothing over it, and past the grace of its start, of its tab coming back and of the hub answering again. */
export const watchedBoard = (): HTMLElement | null => (board && !document.hidden && !covered() && Date.now() >= quietUntil ? board : null);

/** Whether a card is not still yet: its mascot is in the air, or cards are about to move or sliding. */
export const stillMoving = (id: string): boolean => pending !== null || flights.has(id) || slides.size > 0;

/** Where the board draws an agent now: the column, and the box of its mascot or, in the head of a team that draws none for it, of its start. */
export function seatOf(id: string): { column: BoardColumn; box: DOMRect } | null {
  const place = boardDrawn.peek().places.get(id);
  if (!board || !place) return null;
  const spot = spotOf(id, place.in === 'team' ? { card: place.card } : {});
  const section = spot?.closest('.tb-column');
  if (!spot || !section) return null;
  const mascot = mascotOf(spot);
  const { left, top, width, height } = (mascot ?? spot).getBoundingClientRect();
  return { column: section.id.slice('tb-panel-'.length) as BoardColumn, box: new DOMRect(left, top, mascot ? width : Math.min(width, HEAD_START_PX), height) };
}

/** What tells an element of a card from the others, in the card that takes its place. */
const markOf = (el: Element) => `${el.tagName} ${el.classList[0] ?? ''} ${el.getAttribute('href') ?? el.textContent}`;

/** A copy of a card or a row that nothing can reach nor find, to fade where it was. */
function ghostOf(spot: HTMLElement): HTMLElement {
  const ghost = spot.cloneNode(true) as HTMLElement;
  for (const el of [ghost, ...ghost.querySelectorAll('*')]) for (const name of ['id', 'data-task', 'data-gap', 'data-mini', 'data-arriving', 'data-layer', 'data-mailed']) el.removeAttribute(name);
  ghost.inert = true;
  return ghost;
}

/**
 * Called with the places the board shows and those it is about to (boardPlaces), while the page still
 * shows the former: what moves is measured from it. `since` says when a task's change was first seen.
 */
export function beforeCardsMove(were: ReadonlyMap<string, BoardPlace>, next: ReadonlyMap<string, BoardPlace>, since: (id: string) => number): void {
  if (!board) return;
  for (const [id, flight] of flights) if (!next.has(id)) flight.end(true);
  const changes = placeChanges(were, next);
  if (!changes.length) return;
  pending ??= { moves: new Map(), cards: new Map() };
  keepFocus(pending, changes);

  const watched = !document.hidden && !covered();
  // What a change takes over: the jumps of those that change again, and of those landing in the team
  // of a card that moves, which is another element there.
  const overtaken = [...flights].filter(([id, flight]) => changes.some((c) => c.id === id || c.id === flight.card));
  // An agent the board's filter leaves out has no element, and nothing to move.
  const plan = planMoves(watched ? changes.filter((c) => since(c.id) >= quietUntil && spotOf(c.id, c.from)) : [], {
    still: reducedMotion() || !prefs.value.mascots,
    limit: prefs.value.mascotJumps,
    flying: flights.size - overtaken.length,
    inView,
  });
  if ([...plan.values()].includes('jump'))
    for (const card of board.querySelectorAll<HTMLElement>('.tb-columns .tb-card')) pending.cards.set(card.dataset.task!, card.getBoundingClientRect());

  const up = new Map(inTheAir.peek());
  for (const [id] of overtaken) up.delete(id);
  for (const { id, from, to } of changes) {
    const spot = spotOf(id, from);
    const movement = plan.get(id);
    if (spot && movement) {
      const flyer = flights.get(id)?.flyer;
      const figure = (flyer ? flyer.querySelector<HTMLElement | SVGElement>('.mascot') : mascotOf(spot)) ?? undefined;
      // A mascot that was still on its way leaves from where it is.
      const at = (flyer ?? figure ?? spot).getBoundingClientRect();
      const card = spot.getBoundingClientRect();
      const color = getComputedStyle(spot).getPropertyValue('--c');
      pending.moves.set(id, { from, to, movement, at, figure, ink: spot.dataset.ink, color, card, ghost: spot.matches(WHOLE) && inSight(card, from.column) ? ghostOf(spot) : undefined });
    } else {
      pending.moves.delete(id);
    }
    up.delete(id);
    // A column counts its cards, so a row holds neither of its counts.
    if (movement === 'jump') up.set(id, { from: from.card === undefined ? from.column : undefined, to: to.card === undefined ? to.column : undefined });
  }
  // Ended once every one is measured: ending one changes the page.
  for (const [, flight] of overtaken) flight.end(true);
  inTheAir.value = up;
}

/** The card of the board an element is in, the agent it is of there and how to find the element again. */
function focusedIn(el: Element): Focused | null {
  const card = board!.contains(el) ? el.closest<HTMLElement>('.tb-card')?.dataset.task : undefined;
  if (card === undefined) return null;
  const line = el.closest<HTMLElement>('.tb-team-row, .tb-team-gap');
  return { id: line?.dataset.task ?? line?.dataset.gap ?? card, card, gap: line?.dataset.gap !== undefined, mark: markOf(el) };
}

/** What changes place is another element there: the focus it had is noted, to give it back. */
function keepFocus(into: Pending, changes: readonly PlaceChange[]): void {
  const active = document.activeElement;
  const held = active && active !== document.body ? focusedIn(active) : dropped;
  if (!held) return;
  const change = changes.find((c) => c.id === held.id) ?? changes.find((c) => c.id === held.card);
  if (change) into.focus = { ...held, to: change.to };
}

/** Whether what is about to play gives the focus back itself: a card that lost it gives way. */
export const focusFollows = () => !!pending?.focus;

const focusLost = (e: FocusEvent) => {
  if (!e.relatedTarget) dropped = focusedIn(e.target as Element);
};
/** The focus is somewhere again, or a press says where the owner is: nothing to give back. */
const focusSettled = () => (dropped = null);

/** Puts the focus on the agent's new place, without scrolling to it: no column moves by itself. */
function giveFocusBack({ id, card, gap, mark, to }: NonNullable<Pending['focus']>): void {
  if (document.activeElement && document.activeElement !== document.body) return;
  // The gap it was on, while there is one; else the agent's card or row, or the card whose team holds it unseen.
  const left = gapOf(id);
  const spot = (gap ? left : null) ?? agentOf(id) ?? left ?? agentOf(to.card ?? card);
  if (!spot) return;
  const within = () => [...spot.querySelectorAll<HTMLElement>(FOCUSABLE)].find((el) => markOf(el) === mark) ?? spot.querySelector<HTMLElement>('.tb-card-hit');
  // Out of a phone's view, nothing there takes the focus: the tab of its column does.
  const target = spot.closest('[inert]') ? tabOf(to.column) : spot.matches(FOCUSABLE) ? spot : within();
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

/** Puts on the layer what `play` moves, takes it away once it has, and only then tells `done`: not when it is cancelled. */
export function passOnLayer(el: HTMLElement, play: () => Animation, done?: () => void): void {
  layer().append(el);
  const remove = () => {
    passing.delete(remove);
    el.remove();
    tidy();
  };
  passing.add(remove);
  play().finished.then(() => {
    if (!passing.has(remove)) return;
    remove();
    done?.();
  }, remove);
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
  const box = scrollerOf(from.column).getBoundingClientRect();
  return () => {
    const clip = div('tb-jumps-clip');
    Object.assign(clip.style, { left: `${box.left - origin.left}px`, top: `${box.top - origin.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    Object.assign(ghost.style, { left: `${card.left - box.left}px`, top: `${card.top - box.top}px`, width: `${card.width}px`, height: `${card.height}px` });
    clip.append(ghost);
    passOnLayer(clip, () => ghost.animate([keyframe], { ...timing, fill: 'forwards' }));
  };
}

function fade(id: string, move: Move): Write {
  const gone = leave(move, { opacity: 0 }, { duration: FADE_MS });
  return () => {
    gone();
    const spot = spotOf(id, move.to);
    // The head of a team stands for it unchanged.
    if (spot && mascotOf(spot)) spot.animate([{ opacity: 0, offset: 0 }], { duration: FADE_MS });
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
export function endOf(column: BoardColumn, mascot: DOMRect, half: number): { at: Point; tab: boolean } {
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
  const spot = spotOf(id, move.to);
  const mascot = spot && mascotOf(spot);
  // Where nothing draws a mascot for it, in the head of its team, the one it had flies there.
  const figure = mascot ?? move.figure;
  if (!spot || !figure) return () => landed(id);
  const origin = board!.getBoundingClientRect();
  const home = (mascot ?? spot).getBoundingClientRect();
  const side = mascot ? home.width : move.at.width;
  const half = side / 2;
  const strip = board!.querySelector('.tb-columns')!.getBoundingClientRect();
  const from = endOf(move.from.column, move.at, half);
  const to = endOf(move.to.column, home, half);
  const local = ({ x, y }: Point) => ({ x: x - origin.left, y: y - origin.top });
  const area = inset({ left: strip.left - origin.left, top: 0, right: strip.right - origin.left, bottom: strip.bottom - origin.top }, half);
  const arc = jumpArc(local(from.at), local(to.at), area);
  const land = LEAD_MS + arc.duration;

  const r = spot.getBoundingClientRect();
  // Where the card opens from, seen from its corner; none for one that nobody would see open. A row
  // takes the place of its gap, which would be a hole until the mascot lands.
  const opening = mascot && spot.matches('.tb-card') && !to.tab && inSight(r, move.to.column) ? `${home.left + half - r.left}px ${home.top + home.height / 2 - r.top}px` : null;
  const own = spot.dataset.ink;
  const ink = (own ?? move.ink ?? '').split(' ');
  const color = own === undefined ? move.color : getComputedStyle(spot).getPropertyValue('--c');
  const gone = leave(move, { opacity: 0, transform: 'scale(.97)' }, { duration: 200, delay: 40 });
  return () => {
    const flyer = div('tb-flyer');
    flyer.style.width = flyer.style.height = `${side}px`;
    const body = div('tb-flyer-body');
    const copy = figure.cloneNode(true) as SVGElement;
    copy.style.setProperty('--side', `${side}px`);
    copy.style.setProperty('--line', `${side}px`);
    body.append(copy);
    flyer.append(body);
    layer().append(flyer);
    spot.dataset.arriving = '';

    // A card of «Hechas», a row and a folded team draw the mascot smaller: it grows or shrinks on the way.
    const start = from.tab || !move.figure ? 1 : move.at.width / side;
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
    // With no mascot to hand over to, in a tab or a team's head, the flyer goes out where it lands.
    if (to.tab || !mascot) runs.push(flyer.animate([{ opacity: 0 }], { duration: LAND_MS, delay: land, fill: 'forwards' }));
    else if (opening) {
      spot.dataset.layer = '';
      runs.push(spot.animate([{ clipPath: `circle(0px at ${opening})` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${opening})` }], { duration: 340, delay: land - 60, easing: 'cubic-bezier(.3, .6, .3, 1)', fill: 'backwards' }));
    }
    gone();
    // The trail runs under the mascot's feet, not through its middle.
    const trail: Trail = { run: travel, duration: arc.duration, dots: trailPoints((u) => ({ x: arc.at(u).x, y: arc.at(u).y + side * 0.15 })), ink, first: 0 };
    addTrail(trail);

    const flight: Flight = {
      flyer,
      card: move.to.card,
      end: (cut = false) => {
        if (flights.get(id) !== flight) return;
        flights.delete(id);
        if (cut) {
          trails.delete(trail);
          for (const run of runs) run.cancel();
        }
        flyer.remove();
        delete spot.dataset.arriving;
        landed(id);
        tidy();
      },
    };
    flights.set(id, flight);
    travel.finished.then(
      () => {
        landed(id);
        if (move.to.card === undefined) mark(move.to.column, color);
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
  for (const remove of passing) remove();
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
  // Once the whole render is done, and still before it paints: the team of a card renders on its own,
  // after the board, so its rows are not the new ones yet as the board's effects run.
  useLayoutEffect(() => queueMicrotask(play));
}
