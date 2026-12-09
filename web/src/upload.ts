import { signal } from '@preact/signals';
import { toast } from './state';

const MAX_BYTES = 25 * 1024 * 1024;

/** Files on their way to a pane: a reload now would cut them (panelBuild.ts waits for 0). */
export const uploading = signal(0);

/**
 * 📎's file picker is open. On a phone it sends the page to the background, where a reload
 * would lose what is picked: it ends with the picker's answer or the page back in front.
 */
export const pickingFiles = signal(false);
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') pickingFiles.value = false;
});

/**
 * Sends files for Claude to the pane's machine (/tmp/twb-uploads). The hub types
 * each path into the pane, without Enter: you write the message around it.
 */
export async function uploadFiles(hostId: string, paneId: string, files: File[]): Promise<void> {
  uploading.value += files.length;
  for (const file of files) {
    const name = file.name || 'imagen.png';
    if (file.size > MAX_BYTES) {
      toast(`${name}: pasa de 25 MB`, 'error');
      uploading.value--;
      continue;
    }
    try {
      const res = await fetch(`/api/upload?${new URLSearchParams({ host: hostId, pane: paneId, name })}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? data.message ?? `Error ${res.status}`);
      toast(`Subido: ${name}`);
    } catch (err) {
      toast(`${name}: ${(err as Error).message}`, 'error');
    } finally {
      uploading.value--;
    }
  }
}
