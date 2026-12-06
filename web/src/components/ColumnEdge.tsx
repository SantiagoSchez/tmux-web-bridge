import { batch } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { COLUMN_DEFAULT, COLUMN_MAX, COLUMN_MIN, columnLimit, dragWidth, keyWidth, type Column } from '../../../shared/column-width';
import { columnDrag, columnState, FOLDED_PREF, WIDTH_PREF } from '../columns';
import { setPref } from '../prefs';

const LABEL: Record<Column, string> = { list: 'Ancho de la lista', pads: 'Ancho de los scratchpads' };

/** How far the pointer goes before a press on the edge becomes a drag, so a click changes nothing. */
const DRAG_SLOP = 3;

interface Drag {
  pointer: number;
  startX: number;
  moved: boolean;
  /** The layout's left and right edges and the other column's rendered width, when the drag began. */
  left: number;
  right: number;
  other: number;
  /** The column's width before the drag, kept when the drag folds it. */
  before: number;
}

/** The layout around the edge and the rendered width of the column on the other side. */
function measure(el: HTMLElement, column: Column): { left: number; right: number; other: number; own: number } {
  const layout = el.closest('.layout');
  const box = layout?.getBoundingClientRect();
  const other = layout?.querySelector(column === 'list' ? ':scope > .pads-side' : ':scope > .sidebar')?.getBoundingClientRect().width ?? 0;
  const own = el.parentElement?.getBoundingClientRect().width ?? 0;
  return { left: box?.left ?? 0, right: box?.right ?? window.innerWidth, other, own };
}

/** Keeps the column's new state on this device. */
function save(column: Column, folded: boolean, width: number): void {
  batch(() => {
    setPref(WIDTH_PREF[column], width);
    setPref(FOLDED_PREF[column], folded);
  });
}

/**
 * The draggable inner edge of a side column on a wide screen (the list's right edge, the
 * scratchpads' left edge): dragging changes the column's width or folds it into its strip,
 * a double click brings back its default width, and the arrow keys change it with the edge focused.
 */
export function ColumnEdge({ column }: { column: Column }) {
  const drag = useRef<Drag | null>(null);
  const { folded, width } = columnState(column);

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const el = e.currentTarget as HTMLElement;
    const { left, right, other } = measure(el, column);
    el.setPointerCapture(e.pointerId);
    drag.current = { pointer: e.pointerId, startX: e.clientX, moved: false, left, right, other, before: width };
    // No text selection and no focus change from the press.
    e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < DRAG_SLOP) return;
    d.moved = true;
    const raw = column === 'list' ? e.clientX - d.left : d.right - e.clientX;
    const result = dragWidth(raw, columnLimit(d.right - d.left, d.other));
    columnDrag.value = result.folded ? { column, folded: true, width: d.before } : { column, folded: false, width: result.width };
  };

  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    const live = columnDrag.value;
    batch(() => {
      if (d.moved && live?.column === column) save(column, live.folded, live.width);
      columnDrag.value = null;
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Folded, the arrows leave it alone: its strip's button and the shortcut unfold it.
    if (folded) return;
    const { left, right, other, own } = measure(e.currentTarget as HTMLElement, column);
    // From the width it shows: a narrow browser window may show it narrower than the stored one.
    const next = keyWidth(Math.round(own), e.key, column, columnLimit(right - left, other));
    if (next === null) return;
    e.preventDefault();
    save(column, false, next);
  };

  return (
    <div
      class={`column-edge ${columnDrag.value?.column === column ? 'active' : ''}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={LABEL[column]}
      aria-valuemin={COLUMN_MIN}
      aria-valuemax={COLUMN_MAX}
      aria-valuenow={width}
      aria-valuetext={folded ? `Plegada; se despliega a ${width} px` : `${width} px`}
      tabIndex={0}
      title="Arrastra para cambiar el ancho; doble clic para el ancho de siempre"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onDblClick={() => save(column, false, COLUMN_DEFAULT[column])}
      onKeyDown={onKeyDown}
    />
  );
}
