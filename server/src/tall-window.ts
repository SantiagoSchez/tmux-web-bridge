// A question that does not fit in its pane is drawn in part, as when a phone's keyboard left the window
// low. While the hub reads or answers one it makes that window tall, if no client shows it, and then
// puts it back.

import type { TmuxExec } from './exec.js';

/** A pane this high has room for any question: its window is left as it is. */
const ROOM_ROWS = 80;
/** The height a window is made. */
const TALL_ROWS = 200;

/**
 * How long a program is given to draw itself in its new size: `min`, since tmux brings lines of the
 * scrollback back at once, and tells the program of a size up to 250 ms late when another came just
 * before, so two looks say nothing yet; then until two looks `step` apart are the same, up to
 * `limit`. Put back, it is left `settle` to draw itself again.
 */
const REDRAW = { min: 500, step: 100, limit: 2000, settle: 500 };

/**
 * The room a pane was given: its window is `tall`; it is left at its `own` size, which has room or is
 * the owner's; a terminal shows it (`shown`), so it stays low; or it could not be made tall now
 * (`later`): a zoom hides the pane, or tmux did not do it.
 */
export type Room = 'tall' | 'own' | 'shown' | 'later';

/** A window made tall, and what it was before. */
interface Hold {
  window: string;
  height: string;
  layout: string;
  zoomed: boolean;
  panes: string[];
  /** How many are inside: the last one out puts the window back. */
  users: number;
  drawn: Promise<void>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One tmux command: the height, and the window's own `window-size`, which the resize sets to manual,
 * taken back at once. A hub that stops in the middle leaves a window the next terminal gives its size.
 */
const resize = (window: string, rows: string) => ['resize-window', '-t', window, '-y', rows, ';', 'set-option', '-wu', '-t', window, 'window-size'];

/** The windows the hub has made tall, on every machine. */
export class TallWindows {
  /** By "host window". */
  private readonly held = new Map<string, Hold>();
  /** Until when each pane just put back may be drawing itself, by "host pane". */
  private readonly back = new Map<string, number>();
  /** What makes and unmakes the windows of each machine tall, one at a time: two holds of a window resize it once. */
  private readonly turns = new Map<string, Promise<unknown>>();

  /**
   * Runs `use` with the window of `pane` tall, when the pane is low and it can be, and with the window
   * as it is otherwise: what it is given says which. A window some terminal shows, or whose size the
   * owner fixed, is never touched. Nothing tmux refuses of the resizing makes this fail.
   */
  async hold<T>(host: string, exec: TmuxExec, pane: string, use: (room: Room) => Promise<T>): Promise<T> {
    const entered = await this.turn(host, () => this.enter(host, exec, pane)).catch(() => 'later' as const);
    if (typeof entered === 'string') return use(entered);
    try {
      await entered.drawn;
      return await use('tall');
    } finally {
      await this.turn(host, () => this.leave(host, exec, entered)).catch(() => {});
    }
  }

  /** Whether the screen of a pane is not the one of its own size: its window is tall, or was just put back. */
  holds(host: string, pane: string): boolean {
    for (const [key, hold] of this.held) if (key.startsWith(`${host} `) && hold.panes.includes(pane)) return true;
    return (this.back.get(`${host} ${pane}`) ?? 0) > Date.now();
  }

  private turn<T>(host: string, run: () => Promise<T>): Promise<T> {
    const next = (this.turns.get(host) ?? Promise.resolve()).then(run, run);
    this.turns.set(host, next);
    return next;
  }

  /** The hold of the window of `pane`, joined or made, or why the window stays as it is. */
  private async enter(host: string, exec: TmuxExec, pane: string): Promise<Hold | Exclude<Room, 'tall'>> {
    // As tmux has them now: the hub's reading of the machine may be seconds old.
    const [info = '', ...rest] = (
      await exec.run([
        'display-message', '-p', '-t', pane, '#{pane_id} #{window_id} #{window_active_clients} #{pane_height} #{pane_active} #{window_zoomed_flag} #{window_height} #{window_layout}', ';',
        'list-panes', '-t', pane, '-F', '#{pane_id}', ';',
        'show-options', '-wqv', '-t', pane, 'window-size', ';',
        'show-options', '-gwqv', 'window-size',
      ])
    ).trim().split('\n');
    const [id, window = '', clients, rows, active, zoomed, height = '', ...layout] = info.split(' ');
    // tmux answers about another pane for one it does not have.
    if (id !== pane) return 'later';
    const key = `${host} ${window}`;
    const held = this.held.get(key);
    if (held) {
      held.users++;
      return held;
    }
    // The window's own value, when it has one, then the global one: either way the owner fixed a size.
    const sizes = rest.filter((line) => !line.startsWith('%'));
    if (Number(rows) >= ROOM_ROWS || sizes.length > 1 || sizes[0] === 'manual') return 'own';
    if (clients !== '0') return 'shown';
    // A zoom hides the other panes, whose size the window's then does not change.
    if (zoomed === '1' && active !== '1') return 'later';
    const hold: Hold = { window, height, layout: layout.join(' '), zoomed: zoomed === '1', panes: rest.filter((line) => line.startsWith('%')), users: 1, drawn: Promise.resolve() };
    this.held.set(key, hold);
    try {
      await exec.run(resize(window, String(TALL_ROWS)));
    } catch (err) {
      // A machine that stopped answering may have done it.
      await this.leave(host, exec, hold).catch(() => {});
      throw err;
    }
    hold.drawn = this.redrawn(exec, pane);
    return hold;
  }

  private async redrawn(exec: TmuxExec, pane: string): Promise<void> {
    const look = () => exec.run(['capture-pane', '-p', '-e', '-t', pane]);
    try {
      const end = Date.now() + REDRAW.limit;
      await sleep(REDRAW.min);
      for (let last = await look(); Date.now() < end; ) {
        await sleep(REDRAW.step);
        const now = await look();
        if (now === last) return;
        last = now;
      }
    } catch {
      // What runs in the hold reads the pane itself, and tells what fails.
    }
  }

  private async leave(host: string, exec: TmuxExec, hold: Hold): Promise<void> {
    if (--hold.users) return;
    try {
      const [clients, height] = (await exec.run(['display-message', '-p', '-t', hold.window, '#{window_active_clients} #{window_height}'])).trim().split(' ');
      // A terminal that opened the window gave it its size, and so did whoever resized it since.
      if (clients !== '0' || height !== String(TALL_ROWS)) return;
      const layout = await exec.run([...resize(hold.window, hold.height), ';', 'display-message', '-p', '-t', hold.window, '#{window_layout}']);
      if (layout.trim() === hold.layout) return;
      // Choosing a layout undoes a zoom.
      await exec.run(['select-layout', '-t', hold.window, hold.layout, ...(hold.zoomed ? [';', 'resize-pane', '-Z', '-t', hold.window] : [])]);
    } finally {
      this.held.delete(`${host} ${hold.window}`);
      for (const pane of hold.panes) this.back.set(`${host} ${pane}`, Date.now() + REDRAW.settle);
    }
  }
}
