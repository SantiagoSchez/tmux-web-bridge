import { Fragment, type ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { chosenOption, dropdownPlacement, edgeOption, filterOptions, optionRuns, showsSearch, stepOption, typeAhead, type SelectOption } from '../../../shared/dropdown';
import { finePointer } from '../prefs';
import { openDropdown } from '../state';
import { Sheet } from './Sheet';

export type { SelectOption };

/**
 * Whether a drop-down is open: a listener that catches Escape on its way down, before
 * the list's own (the explorer's preview), lets it reach the list instead.
 */
export function dropdownOpen(): boolean {
  return openDropdown.value !== null;
}

interface SelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /** The field's name: the title of its sheet on a touch screen, and what names it to a screen reader. */
  name: string;
  class?: string;
  disabled?: boolean;
  /**
   * A drawing per option, before its text, in the closed drop-down and in its list. It only
   * decorates: the text names the option.
   */
  icon?: (value: string) => ComponentChildren;
}

/**
 * An option's name, with what tells it apart (`detail`) at the right: the one drawing of the
 * closed drop-down, the mouse's list and the sheet. The space keeps a screen reader from reading
 * both as one word.
 */
function optionContent({ label, detail, warn }: Pick<SelectOption, 'label' | 'detail' | 'warn'>, extra = '') {
  return (
    <span class={`option-text ${extra}`}>
      <span class="dropdown-label">{label}</span>
      {detail && (
        <>
          {' '}
          <span class={`dropdown-detail ${warn ? 'warn' : ''}`}>{detail}</span>
        </>
      )}
    </span>
  );
}

/**
 * The panel's drop-down, with a search field when it is long: with a mouse it opens its list
 * beside it, in the style of the «⋯» menus; on a touch screen, a sheet from the bottom edge.
 * The trigger is a button with the combobox role, so a `<label>` around it opens it with a click
 * on the label's text. Options of one group come one after another.
 *
 * The list goes in a portal on the dialog that holds the trigger, else on the body, placed
 * `fixed` from the trigger, so no dialog cuts it; the focus stays on the trigger (or on the
 * search field), which points at the highlighted option. The sheet goes in a portal on the app's
 * root, outside whatever holds the drop-down, since a sheet rising or dragged has a transform,
 * which `fixed` would be measured from; its list takes the focus, so the keyboard stays down.
 */
export function Select(p: SelectProps) {
  const { value, options, onChange } = p;
  const sheet = !finePointer.value;
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-o${i}`;
  const trigger = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const ul = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  // The list's width and side, kept from its opening so the search does not make it jump.
  const width = useRef(0);
  const side = useRef<'above' | 'below' | undefined>(undefined);
  // The window's size when the list was last placed.
  const placedIn = useRef({ width: 0, height: 0 });
  // Where the drop-down and its list were then. The list's own position tells that it was placed
  // inside a sheet still rising, whose transform makes it, for a moment, what `fixed` is measured from.
  const placedAt = useRef('');
  // Where the portal goes. The list, in the drop-down's dialog, since a screen reader may leave
  // out what is outside a modal one; the sheet is a modal dialog of its own.
  const host = useRef<Element>(document.body);
  // Set by the keys, cleared by the mouse: only the keys scroll the list to the highlighted option.
  const byKeys = useRef(true);

  const search = showsSearch(options.length);
  const visible = search ? filterOptions(options, query) : options;
  const chosen = chosenOption(options, value);
  const drawing = (v: string) =>
    p.icon && (
      <span class="select-icon" aria-hidden="true">
        {p.icon(v)}
      </span>
    );

  const close = (focusTrigger: boolean) => {
    setOpen(false);
    if (focusTrigger) trigger.current?.focus({ preventScroll: true });
  };
  const openList = () => {
    const at = options.findIndex((o) => o.value === value && !o.disabled);
    setQuery('');
    setActive(at >= 0 ? at : edgeOption(options, 'first'));
    width.current = 0;
    side.current = undefined;
    byKeys.current = true;
    host.current = trigger.current?.closest(sheet ? '.layout' : '[aria-modal="true"]') ?? document.body;
    setOpen(true);
    // A tap does not focus a button in every browser: the keys, Escape among them, have to reach
    // the drop-down, and a text field that had the focus loses it, which hides the keyboard.
    trigger.current?.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    const o = visible[i];
    if (!o || o.disabled) return;
    close(true);
    if (o.value !== value) onChange(o.value);
  };

  useEffect(() => {
    if (p.disabled && open) close(false);
  }, [p.disabled]);
  // A mouse plugged in or taken away: the open one is the other's.
  useEffect(() => {
    if (open) close(false);
  }, [sheet]);

  // The open drop-down, for whatever leaves Escape to it (dropdownOpen) and for the back button,
  // which closes it. A layout effect: it is counted as soon as it shows, and no longer once gone.
  useLayoutEffect(() => {
    if (!open) return;
    const shut = () => close(true);
    openDropdown.value = shut;
    return () => {
      if (openDropdown.peek() === shut) openDropdown.value = null;
    };
  }, [open]);

  // The drop-down's box and the list's position: not the list's size, which the search changes without moving anything.
  const where = () => {
    const list = box.current?.getBoundingClientRect();
    return JSON.stringify([trigger.current?.getBoundingClientRect(), list?.x, list?.y]);
  };

  // Puts the open list beside its drop-down. It reads and writes only refs, as `where` and
  // `follow` do, so the listeners of the open list may keep those of the render it opened on.
  const place = () => {
    const el = box.current;
    const t = trigger.current;
    // A drop-down with no box (detached, not displayed) gives nothing to place by.
    if (!el || !t || !t.getClientRects().length) return;
    el.style.maxHeight = 'none';
    if (!width.current) {
      el.style.width = '';
      el.style.minWidth = `${t.offsetWidth}px`;
      width.current = el.offsetWidth;
    }
    placedIn.current = { width: innerWidth, height: innerHeight };
    const at = dropdownPlacement(t.getBoundingClientRect(), { width: width.current, height: el.offsetHeight }, placedIn.current, side.current);
    side.current = at.above ? 'above' : 'below';
    Object.assign(el.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, maxHeight: `${at.maxHeight}px` });
    placedAt.current = where();
  };

  // Places the open list again by a drop-down that moved, or has another room around it.
  const follow = () => {
    // The side is chosen again.
    side.current = undefined;
    // Measuring the list takes its height limit off, which loses where it was scrolled.
    const scrolled = ul.current?.scrollTop ?? 0;
    place();
    if (ul.current) ul.current.scrollTop = scrolled;
  };

  // The list is placed when it opens and whenever the search changes its height.
  useLayoutEffect(() => {
    if (!open || sheet) return;
    place();
    if (search) field.current?.focus({ preventScroll: true });
  }, [open, visible.length]);

  // The sheet opens with the focus on its list, not on the search field, so the keyboard stays
  // down, and with the chosen option in the middle.
  useLayoutEffect(() => {
    const list = ul.current;
    if (!open || !sheet || !list) return;
    list.focus({ preventScroll: true });
    const item = list.querySelector<HTMLElement>('.chosen');
    if (item) list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
  }, [open]);

  // The option the keys highlight stays in sight, scrolling the list and nothing else. Not the
  // one under the mouse: scrolling then would move another option under the pointer.
  useEffect(() => {
    const list = ul.current;
    const item = open && active >= 0 && byKeys.current ? document.getElementById(optionId(active)) : null;
    if (!list || !item) return;
    // In the sheet the group's name stays at the top of the list, over what is scrolled there.
    const heading = sheet ? item.parentElement?.querySelector<HTMLElement>(':scope > .dropdown-group') : null;
    const top = item.offsetTop - (heading?.offsetHeight ?? 0);
    if (top < list.scrollTop) list.scrollTop = top;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [open, active, query]);

  // A press outside the list closes it and gives the focus back, and does nothing else. Resizing
  // the window and scrolling the page close it too; it follows a drop-down that moves with
  // neither. The sheet has its own backdrop and stays through both.
  useEffect(() => {
    if (!open || sheet) return;
    const inside = (n: EventTarget | null) => n instanceof Node && (!!box.current?.contains(n) || !!trigger.current?.contains(n));
    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onDown = (e: PointerEvent) => {
      if (inside(e.target)) return;
      close(true);
      // The press moves no focus (its mousedown) and clicks nothing (its click).
      addEventListener('mousedown', swallow, { capture: true, once: true });
      addEventListener('click', swallow, { capture: true, once: true });
      // A press that ends without a click (a drag, a scroll) must not take the next one. Timed from
      // its end: a finger's click comes after it lifts, however long it rested.
      const release = () => {
        removeEventListener('mousedown', swallow, { capture: true });
        removeEventListener('click', swallow, { capture: true });
        removeEventListener('pointerup', lifted, { capture: true });
        removeEventListener('pointercancel', release, { capture: true });
        removeEventListener('pointerdown', release, { capture: true });
        removeEventListener('contextmenu', release, { capture: true });
      };
      const lifted = () => void setTimeout(release, 600);
      addEventListener('pointerup', lifted, { capture: true, once: true });
      addEventListener('pointercancel', release, { capture: true, once: true });
      // A right click's menu takes the `pointerup`, so the menu ends it too, and at the latest the next
      // press. Not the menu of a finger's long press, whose click may still come. This press is past the
      // window's capture, so it does not end its own.
      addEventListener('pointerdown', release, { capture: true, once: true });
      if (e.pointerType === 'mouse') addEventListener('contextmenu', release, { capture: true, once: true });
    };
    let frame = 0;
    const moved = () => {
      cancelAnimationFrame(frame);
      close(!!box.current?.contains(document.activeElement));
    };
    // A dialog can move the drop-down with no scroll and no resize (what it lists arrives): each
    // frame looks whether it did. A scroll or a resize is heard before the frame's turn, so it has
    // closed the list by then.
    const watch = () => {
      if (!box.current) return;
      frame = requestAnimationFrame(watch);
      if (where() !== placedAt.current) follow();
    };
    frame = requestAnimationFrame(watch);
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Node && box.current?.contains(e.target))) moved();
    };
    document.addEventListener('pointerdown', onDown, { capture: true });
    addEventListener('resize', moved);
    addEventListener('scroll', onScroll, { capture: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onDown, { capture: true });
      removeEventListener('resize', moved);
      removeEventListener('scroll', onScroll, { capture: true });
    };
  }, [open]);

  /** The keys of the trigger, the sheet's list and the search field: the ones it handles go no further, so a dialog's Escape does not close the dialog. */
  const onKey = (e: KeyboardEvent, inField: boolean) => {
    const claim = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    byKeys.current = true;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        claim();
        openList();
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      claim();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 ? edgeOption(visible, dir === 1 ? 'first' : 'last') : stepOption(visible, active, dir));
    } else if (e.key === 'Home' || e.key === 'End') {
      claim();
      setActive(edgeOption(visible, e.key === 'Home' ? 'first' : 'last'));
    } else if (e.key === 'Enter' || (e.key === ' ' && !inField)) {
      claim();
      choose(active);
    } else if (e.key === 'Escape') {
      claim();
      close(true);
    } else if (e.key === 'Tab') {
      // From the trigger the browser moves on; from a portal (at the end of the dialog or of the page) it moves on from the trigger.
      close(false);
      if (inField || sheet) trigger.current?.focus({ preventScroll: true });
    } else if (!inField && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      claim();
      setActive(typeAhead(visible, active, e.key));
    }
  };

  const mono = /\bmono\b/.test(p.class ?? '') ? 'mono' : '';
  const descendant = open && active >= 0 && visible[active] ? optionId(active) : undefined;
  const option = (o: SelectOption, i: number) => (
    <li
      key={`${i}:${o.value}`}
      id={optionId(i)}
      role="option"
      class={`dropdown-option ${i === active ? 'active' : ''} ${o.value === value ? 'chosen' : ''} ${o.disabled ? 'disabled' : ''}`}
      aria-selected={o.value === value}
      aria-disabled={o.disabled || undefined}
      onMouseMove={() => {
        byKeys.current = false;
        if (!o.disabled && i !== active) setActive(i);
      }}
      onClick={() => choose(i)}
    >
      {drawing(o.value)}
      {optionContent(o)}
    </li>
  );
  const content = open && (
    <>
      {search && (
        <input
          ref={field}
          class="text-input dropdown-search"
          role="combobox"
          aria-label="Buscar"
          aria-autocomplete="list"
          aria-expanded={true}
          aria-controls={listId}
          aria-activedescendant={descendant}
          placeholder="Buscar…"
          autocomplete="off"
          spellcheck={false}
          value={query}
          onInput={(e) => {
            const q = e.currentTarget.value;
            byKeys.current = true;
            // While a search filters, the sheet keeps the height it had, so nothing jumps under the finger.
            const list = ul.current;
            if (sheet && list) list.style.height = q ? list.style.height || `${list.scrollHeight}px` : '';
            setQuery(q);
            setActive(edgeOption(filterOptions(options, q), 'first'));
          }}
          onKeyDown={(e) => onKey(e, true)}
        />
      )}
      <ul
        ref={ul}
        class={`dropdown-list ${mono}`}
        id={listId}
        role="listbox"
        aria-label={p.name}
        tabIndex={sheet ? -1 : undefined}
        aria-activedescendant={sheet ? descendant : undefined}
        onKeyDown={sheet ? (e) => onKey(e, false) : undefined}
      >
        {optionRuns(visible).map((run) => {
          const items = run.options.map((o, k) => option(o, run.from + k));
          // A group holds its name and its options, so its name can stay in view while they scroll.
          return run.group ? (
            <li key={`g${run.from}:${run.group}`} class="dropdown-section" role="group" aria-label={run.group}>
              <ul role="presentation">
                <li class="dropdown-group" role="presentation">
                  {run.group}
                </li>
                {items}
              </ul>
            </li>
          ) : (
            <Fragment key={`o${run.from}`}>{items}</Fragment>
          );
        })}
        {!visible.length && <li class="dropdown-empty">Ninguna opción coincide</li>}
      </ul>
    </>
  );
  return (
    <>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        class={`select-trigger ${p.class ?? ''}`}
        aria-label={p.name}
        aria-haspopup={sheet ? 'dialog' : 'listbox'}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={sheet || search ? undefined : descendant}
        disabled={p.disabled}
        onClick={() => (open ? close(true) : openList())}
        onKeyDown={(e) => onKey(e, false)}
        // Space activates a button on its release: the list already handled it.
        onKeyUp={(e) => e.key === ' ' && e.preventDefault()}
      >
        {chosen && drawing(chosen.value)}
        {/* A value no option has shows nothing; the space keeps the line's height. */}
        {optionContent(chosen ?? { label: '\u00a0' }, 'select-value')}
      </button>
      {open &&
        createPortal(
          sheet ? (
            <Sheet title={p.name} picker onClose={() => close(true)}>
              {content}
            </Sheet>
          ) : (
            <div
              ref={box}
              class={`dropdown ${mono}`}
              // A press on an option keeps the focus where it is; the search field takes it.
              onMouseDown={(e) => e.target !== field.current && e.preventDefault()}
            >
              {content}
            </div>
          ),
          host.current,
        )}
    </>
  );
}
