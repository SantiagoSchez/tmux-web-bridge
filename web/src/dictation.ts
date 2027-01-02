// The panel's dictation (recorder.ts): its configuration, from the hub's settings, and a pane as
// what is dictated into.

import { signal } from '@preact/signals';
import { agentOf } from '../../shared/agents';
import { dictationShortcutOf } from '../../shared/dictation';
import type { Shortcut } from '../../shared/shortcuts';
import type { DictateFallback, DictationInfo } from '../../shared/types';
import { useDictationField } from './dictationField';
import { heardText, type DictationTarget, type RecorderConfig } from './recorder';
import { recordingShortcut } from './shortcuts';
import { dictationInfo, hosts, hubSettings, toast } from './state';

/** The pane a dictation just ended on (typed, discarded or failed): the terminal takes the focus back. */
export const dictationEnded = signal<{ pane: string; at: number } | null>(null);

/** The hub's shortcut (Ajustes › Atajos), or the default one. */
export function dictationShortcut(): Shortcut {
  return dictationShortcutOf(hubSettings.value?.dictationShortcut);
}

/** Why the hub cannot transcribe yet, for a tap on the microphone. */
export function notReady(info: DictationInfo | null): string | null {
  switch (info?.state) {
    case 'ready':
      return null;
    case 'downloading':
      return `Descargando el modelo de voz: ${Math.round((info.progress ?? 0) * 100)} %`;
    case 'loading':
      return 'Cargando el modelo de voz…';
    case 'error':
      return `El modelo de voz falló: ${info.error ?? 'error desconocido'}`;
    default:
      return 'El dictado está desactivado (Ajustes → Dictado)';
  }
}

/** How every dictation of the panel records. */
export const panelRecorder: RecorderConfig = {
  button: () => (hubSettings.value?.dictation ? (hubSettings.value.dictationButton ?? 'hold') : null),
  shortcut: dictationShortcut,
  // Ajustes › Atajos is waiting for a new combination.
  keysOff: () => !!recordingShortcut.value,
  unready: () => notReady(dictationInfo.value),
  notice: toast,
  blocked: 'Has bloqueado el micrófono para este sitio. Actívalo en los ajustes del navegador.',
};

/** The prompt field of a form of the panel: dictated into as text, which the hub types nowhere. */
export function usePromptDictation(value: string, setValue: (text: string) => void) {
  return useDictationField({ value, setValue, config: panelRecorder, socket: () => ({ path: '/ws/dictate?to=text' }) });
}

/** The name of the agent a pane of `host` runs («Claude Code», «Antigravity», «GitHub Copilot CLI»), or null when the panel does not know the pane or it runs none. */
function agentNameOf(host: string, pane: string): string | null {
  for (const h of hosts.value) {
    if (h.id !== host) continue;
    for (const session of h.sessions)
      for (const window of session.windows) {
        const found = window.panes.find((p) => p.id === pane);
        if (found) return agentOf(found)?.name ?? null;
      }
  }
  return null;
}

/** Why a dictation went as heard instead of cleaned; the agent of `pane` is named where the text speaks of it. */
function fallbackText(fallback: DictateFallback, host: string, pane: string): string {
  switch (fallback) {
    case 'pane':
      return 'El panel no es un agente listo para recibirlo: va tal y como se oyó';
    case 'attachment': {
      const agent = agentNameOf(host, pane);
      return `La caja ${agent ? `de ${agent}` : 'del agente'} tiene un adjunto: va tal y como se oyó`;
    }
    default:
      return heardText(fallback);
  }
}

/** A dictation into a pane: the hub types each phrase there as soon as it is heard. */
export function paneTarget(host: string, pane: string): DictationTarget {
  return {
    config: panelRecorder,
    pane: { host, pane },
    socket: () => ({ path: `/ws/dictate?${new URLSearchParams({ host, pane })}` }),
    done: (_text, fallback) => {
      if (fallback) panelRecorder.notice(fallbackText(fallback, host, pane));
    },
    ended: () => {
      dictationEnded.value = { pane, at: Date.now() };
    },
  };
}
