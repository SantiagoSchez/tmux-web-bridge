import { useRef } from 'preact/hooks';
import { pickingFiles, uploadFiles } from '../upload';

/**
 * 📎: pick files (on a phone: gallery, camera or files) and send them to the pane for Claude.
 * onPointerDown lets the terminal keep the phone keyboard as it is.
 */
export function AttachButton({ hostId, paneId, class: cls, onPointerDown }: { hostId: string; paneId: string; class: string; onPointerDown?: (e: Event) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    pickingFiles.value = true;
    input.current?.click();
  };
  return (
    <>
      <button type="button" class={cls} aria-label="Adjuntar ficheros" title="Adjuntar ficheros para Claude" onPointerDown={onPointerDown} onClick={openPicker}>
        📎
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onCancel={() => (pickingFiles.value = false)}
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          // Counted as an upload first: on Android the files can arrive with the page still in the background.
          if (files.length) void uploadFiles(hostId, paneId, files);
          pickingFiles.value = false;
        }}
      />
    </>
  );
}
