/** A rectangle in pixels of `.term-main`. */
export interface AreaBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Something on the terminal that takes a tap, and the bytes the tap sends to the pane. */
export interface Area extends AreaBox {
  label: string;
  seq: string;
}

/**
 * The areas over a choice menu Claude Code draws (TerminalView finds them with choiceMenu and
 * questionTabs): its options, the row that moves on in a multiple-choice question, a question's
 * tabs and its arrows.
 */
export interface ChoiceAreasState {
  /** `free`: the option that takes text, whose tap also gives the keyboard to the terminal. */
  options: (Area & { free: boolean })[];
  submit: Area | null;
  /** The tabs other than the part on screen. */
  tabs: Area[];
  back: Area | null;
  forward: Area | null;
}

interface Props {
  areas: ChoiceAreasState;
  onPress: (seq: string, free: boolean) => void;
}

/**
 * Transparent buttons over a choice menu's options and a question's tabs, so they take a tap or a
 * click on every device; the terminal's text shows through. They sit beside the terminal's box, not in
 * it, so a tap on them never reaches its touch handling, and the press keeps the keyboard where it is.
 */
export function ChoiceAreas({ areas, onPress }: Props) {
  const button = (a: Area, cls: string, free = false) => (
    <button
      key={`${cls}:${a.x},${a.y}`}
      type="button"
      class={`choice-area ${cls}`}
      style={{ left: `${a.x}px`, top: `${a.y}px`, width: `${a.w}px`, height: `${a.h}px` }}
      aria-label={a.label}
      title={a.label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={() => onPress(a.seq, free)}
    />
  );
  return (
    <div class="choice-areas">
      {areas.options.map((o) => button(o, 'choice-option', o.free))}
      {areas.submit && button(areas.submit, 'choice-submit')}
      {areas.tabs.map((t) => button(t, 'choice-tab'))}
      {areas.back && button(areas.back, 'choice-arrow')}
      {areas.forward && button(areas.forward, 'choice-arrow')}
    </div>
  );
}
