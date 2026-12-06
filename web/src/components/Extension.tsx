import { useEffect, useState } from 'preact/hooks';
import type { ExtTokenInfo, HostInfo } from '../../../shared/types';
import { api } from '../api';
import { dialog, hosts, hubSettings, toast } from '../state';
import { newer } from '../updates';
import { hub } from '../ws';

// Settings › Extensión: the browser extension of twb, which launches a Claude on a Trello
// card or a GitHub issue. Its token, and the machines whose kit downloads it.

const since = (t?: number) => (t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** The token of the extension. Shown once, when made; the hub keeps only its hash. */
export function ExtTokenSettings() {
  const [info, setInfo] = useState<ExtTokenInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ExtTokenInfo>('/api/ext-token').then(setInfo, () => setInfo(null));
  }, []);

  const generate = async () => {
    setBusy(true);
    try {
      const res = await api<{ token: string; info: ExtTokenInfo }>('/api/ext-token', {});
      setToken(res.token);
      setInfo(res.info);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmGenerate = () => {
    if (!info?.active) return void generate();
    dialog.value = {
      kind: 'confirm',
      title: '¿Generar otro token?',
      message: 'El token actual dejará de funcionar: tendrás que pegar el nuevo en las opciones de la extensión.',
      confirm: 'Generar otro',
      onSubmit: () => void generate(),
    };
  };

  const revoke = () => {
    dialog.value = {
      kind: 'confirm',
      title: '¿Revocar el token?',
      message: 'La extensión de twb dejará de poder lanzar tareas hasta que generes otro.',
      confirm: 'Revocar',
      danger: true,
      onSubmit: () => {
        api<ExtTokenInfo>('/api/ext-token/revoke', {}).then(
          (i) => {
            setInfo(i);
            setToken(null);
            toast('Token revocado');
          },
          (err: Error) => toast(err.message, 'error'),
        );
      },
    };
  };

  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${what} copiado`),
      () => toast('No se pudo copiar', 'error'),
    );

  if (!info) return null;
  return (
    <section class="setting">
      <h3>Extensión de twb</h3>
      <p class="dim small">
        La extensión de Chrome añade a cada tarjeta de Trello y a cada issue de GitHub un botón que lanza un Claude con la tarjeta o el issue en la máquina y el espacio que elijas. Con las
        cuentas de <strong>Ajustes › Trello</strong> y <strong>Ajustes › GitHub</strong>, el panel mueve la tarjeta a Doing, o se asigna el issue, y lo comenta. Se conecta a
        este panel con su propio token: pégalo en las opciones de la extensión junto con la dirección del panel.
      </p>

      {token ? (
        <>
          <p class="settings-state">Copia el token ahora: no se volverá a mostrar.</p>
          <code class="ext-token">{token}</code>
          <p class="dim small">
            Dirección del panel: <code>{location.origin}</code>
          </p>
          <div class="row-btns">
            <button class="btn" onClick={() => copy(location.origin, 'Dirección')}>
              Copiar dirección
            </button>
            <button class="btn btn-primary" onClick={() => copy(token, 'Token')}>
              Copiar token
            </button>
          </div>
        </>
      ) : (
        <p class="settings-state">{info.active ? `Hay un token activo desde el ${since(info.createdAt)}.` : 'Sin token: la extensión no puede lanzar tareas.'}</p>
      )}

      <div class="row-btns">
        {info.active && (
          <button class="btn" onClick={revoke} disabled={busy}>
            Revocar
          </button>
        )}
        <button class={`btn ${info.active ? '' : 'btn-primary'}`} onClick={confirmGenerate} disabled={busy}>
          {info.active ? 'Generar otro' : 'Generar token'}
        </button>
      </div>
    </section>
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
