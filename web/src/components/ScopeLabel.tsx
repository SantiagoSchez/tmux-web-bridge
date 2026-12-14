import type { ComponentChildren } from 'preact';

const SCOPES = { device: 'En este dispositivo', all: 'En todos los dispositivos' } as const;

/**
 * Who a section's settings below it apply to: this device or every device. A section that mixes
 * both has one of each, this device's first; one whose settings all apply to every device has one at
 * its top. The note says more about them (the hub's clock, where the bar shows).
 */
export function ScopeLabel({ scope, note }: { scope: keyof typeof SCOPES; note?: ComponentChildren }) {
  return (
    <div class="scope-label">
      <h3>{SCOPES[scope]}</h3>
      {note && <p class="dim small">{note}</p>}
    </div>
  );
}
