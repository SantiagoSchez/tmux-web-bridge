import { signal } from '@preact/signals';
import { storedWidth, type Column } from '../../shared/column-width';
import { prefs } from './prefs';

/** The side column being dragged by its edge, as it shows while the drag lasts; null when none is. */
export const columnDrag = signal<{ column: Column; folded: boolean; width: number } | null>(null);

/** The preference that keeps each column's width and the one that keeps it folded. */
export const WIDTH_PREF = { list: 'listWidth', pads: 'padsWidth' } as const;
export const FOLDED_PREF = { list: 'sidebarCollapsed', pads: 'scratchpadsCollapsed' } as const;

/** A side column as it shows now: the drag's state while one is on, else the device's preferences. */
export function columnState(column: Column): { folded: boolean; width: number } {
  const drag = columnDrag.value;
  if (drag?.column === column) return { folded: drag.folded, width: drag.width };
  return { folded: prefs.value[FOLDED_PREF[column]], width: storedWidth(prefs.value[WIDTH_PREF[column]], column) };
}
