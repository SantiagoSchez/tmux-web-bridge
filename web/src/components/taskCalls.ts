import { clearedText } from '../../../shared/board-clear';
import type { BoardTask, ClearDoneRequest, ClearDoneResult } from '../../../shared/types';
import { api } from '../api';
import { toast } from '../state';

// What the actions on a task of the «Agentes» board ask of the hub (their buttons are in taskActions.tsx).

/** A call to a task's route; what fails is a notice. */
async function call<T = BoardTask>(path: string, body?: unknown, method?: 'DELETE'): Promise<T | null> {
  try {
    return await api<T>(path, body, method);
  } catch (err) {
    toast((err as Error).message, 'error');
    return null;
  }
}

/** What the actions on a task ask of the hub, which sends back the board as it then stands. */
export const taskCalls = {
  /** «Ejecutar ya» and «Reintentar»: a launch that fails says why. */
  run: (t: BoardTask) => void call(`/api/tasks/${t.id}/run`, {}).then((r) => r?.error && toast(`No se ha podido lanzar: ${r.error}`, 'error')),
  /** «Marcar como leída»: every finished turn the card waits for counts as seen. */
  seen: (t: BoardTask) => void call(`/api/tasks/${t.id}/seen`, {}),
  done: (t: BoardTask) => void call(`/api/tasks/${t.id}/move`, { to: 'done' }),
  back: (t: BoardTask) => void call(`/api/tasks/${t.id}/move`, { to: 'doing' }),
  remove: (t: BoardTask) => void call(`/api/tasks/${t.id}`, undefined, 'DELETE'),
  /** «Limpiar»: the done tasks the dialog counted. What of them stayed, the hub having decided, is a notice. */
  clearDone: (ids: string[]) =>
    void call<ClearDoneResult>('/api/tasks/clear-done', { ids } satisfies ClearDoneRequest).then((r) => {
      const stayed = r && clearedText(r);
      if (stayed) toast(stayed);
    }),
  /** «Separar»: the card leaves its family; those it opened stay with it. */
  separate: (t: BoardTask) => void call(`/api/tasks/${t.id}/separate`, {}),
};
