import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { init } from './client';

/** Whether a key writes a character where it lands: AltGr's do, and the dead key an accent starts with. */
const writes = (ev: KeyboardEvent) =>
  (ev.key.length === 1 || ev.key === 'Dead') && (ev.getModifierState('AltGraph') || !(ev.ctrlKey || ev.metaKey || ev.altKey));

/**
 * The focus of the dialog just opened, on its first field: at `init` (`drawn`), once the client has
 * given the frame the focus. WebKit ignores that in a frame of another origin until something in it
 * is pressed, though its keys arrive: with nothing focused, the first key that writes takes the focus
 * there during its `keydown`, and the character lands in the field.
 */
function useOpeningFocus(field: RefObject<HTMLElement | null>, drawn: boolean) {
  useLayoutEffect(() => field.current?.focus(), [drawn]);
  useLayoutEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((document.activeElement ?? document.body) === document.body && writes(ev)) field.current?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

/** The veil over the client's page and, on it, the dialog's card. */
export function LaunchDialog() {
  const given = init.value;
  const prompt = useRef<HTMLTextAreaElement>(null);
  useOpeningFocus(prompt, !!given);
  if (!given) return null;
  return (
    <div class="ld-veil">
      <div class="ld-card" role="dialog" aria-modal="true" aria-label={given.title}>
        <h2>{given.title}</h2>
        <label class="folder-name">
          <span class="dim small">Prompt</span>
          <textarea class="text-input" rows={4} ref={prompt} />
        </label>
      </div>
    </div>
  );
}
