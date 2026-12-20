import { useEffect, useState } from 'preact/hooks';
import type { HostInfo } from '../../../shared/types';
import { api } from '../api';
import { dialog, hosts, hubSettings, toast } from '../state';
import { newer } from '../../../shared/versions';
import { hub } from '../ws';
import { TokenSettings } from './TokenSettings';

// Settings › Extensión: the browser extension of twb, which launches a Claude on a Trello
// card or a GitHub issue. Its token, and the machines whose kit downloads it.

/** The token of the extension. */
export function ExtTokenSettings() {
  return (
    <TokenSettings
      path="/api/ext-token"
      title="Extensión de twb"
      description={
        <>
          La extensión de Chrome añade a cada tarjeta de Trello y a cada issue de GitHub un botón que lanza un agente con la tarjeta o el issue en la máquina y el espacio que elijas. Con las
          cuentas de <strong>Ajustes › Trello</strong> y <strong>Ajustes › GitHub</strong>, el panel mueve la tarjeta a Doing, o se asigna el issue, y lo comenta. Se conecta a
          este panel con su propio token: pégalo en las opciones de la extensión junto con la dirección del panel.
        </>
      }
      none="Sin token: la extensión no puede lanzar tareas."
      replaceMessage="El token actual dejará de funcionar: tendrás que pegar el nuevo en las opciones de la extensión."
      revokeMessage="La extensión de twb dejará de poder lanzar tareas hasta que generes otro."
      extras={() => [{ label: 'Dirección del panel', text: location.origin, button: 'Copiar dirección', what: 'Dirección' }]}
    />
  );
}

/** The first kit whose install.sh downloads the extension of twb (--browser-extension). */
const EXTENSION_KIT = '1.40.0';

/** A folder of the extension from before it was renamed: the kit's next update moves it. */
const oldFolder = (dir: string) => dir.endsWith('/trello-extension');

/**
 * The machines whose kit downloads the extension of its release (and again on every
 * update), into a folder to load once in chrome://extensions.
 */
export function ExtensionMachines() {
  const list = hosts.value;
  const on = hubSettings.value?.browserExtension ?? {};
  const [busy, setBusy] = useState<string | null>(null);

  const toggle = async (h: HostInfo, want: boolean) => {
    setBusy(h.id);
    try {
      const res = await hub.action<{ dir: string | null }>(h.id, { op: 'browserExtension', on: want });
      toast(want ? `Extensión descargada en ${h.name}: ${res.dir}` : `${h.name} ya no pone al día la extensión`);
    } catch {
      // the error is already a toast
    } finally {
      setBusy(null);
    }
  };
  const copy = (dir: string) =>
    navigator.clipboard.writeText(dir).then(
      () => toast('Carpeta copiada'),
      () => toast('No se pudo copiar', 'error'),
    );

  return (
    <section class="setting">
      <h3>Instalarla en las máquinas</h3>
      <p class="dim small">
        En la máquina donde usas Chrome, el kit descarga la extensión de su versión y la pone al día en cada actualización. Cárgala una vez en{' '}
        <code>chrome://extensions</code> › <strong>Cargar descomprimida</strong>, eligiendo su carpeta: cuando haya otra versión, la extensión avisa y se recarga
        con un clic (o al reiniciar Chrome).
      </p>
      <p class="dim small">
        Si tenías la extensión de Trello, la extensión de twb la sustituye en otra carpeta, <code>browser-extension</code>, que el kit descarga en su próxima
        actualización. Hazlo una vez en cada máquina: en <code>chrome://extensions</code> quita la extensión de antes, carga la carpeta nueva y vuelve a poner en sus
        opciones la dirección del panel y el token (el de antes sigue valiendo). La carpeta de antes, <code>trello-extension</code>, se queda: bórrala cuando quieras.
      </p>
      <ul class="ext-hosts">
        {list.map((h) => {
          const dir = on[h.id];
          const oldKit = !h.kit || newer(EXTENSION_KIT, h.kit);
          const why = h.status !== 'ok' ? 'Sin conexión.' : oldKit && !dir ? `Necesita el kit ${EXTENSION_KIT} o posterior: actualízalo desde el menú de la máquina.` : null;
          const hint = dir && oldFolder(dir) ? `${dir} · actualiza su kit para pasar a la extensión de twb` : dir || why;
          return (
            <li key={h.id}>
              <div class="ext-host">
                <span class="ext-host-text">
                  <span class="project-name">{h.name}</span>
                  {hint && <span class="project-hint">{hint}</span>}
                </span>
                {dir && !oldFolder(dir) && (
                  <button class="btn" onClick={() => void copy(dir)}>
                    Copiar carpeta
                  </button>
                )}
                <button
                  class={`switch ${dir ? 'on' : ''}`}
                  role="switch"
                  aria-checked={!!dir}
                  aria-label={`Extensión de twb en ${h.name}`}
                  disabled={busy !== null || (!dir && !!why)}
                  onClick={() => void toggle(h, !dir)}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
